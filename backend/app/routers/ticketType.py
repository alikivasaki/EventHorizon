from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_owned_event
from ..event_status import EDITABLE_STATUSES
from ..models.event import Event
from ..models.ticketType import TicketType
from ..models.ticket import Ticket



router = APIRouter(prefix="/events/{eventID}/ticket-types", tags=["ticket-types"])


def _ensure_editable(event: Event) -> None:
    """Ακυρωμένη ή ολοκληρωμένη εκδήλωση δεν αλλάζει πια εισιτήρια."""
    if event.status not in EDITABLE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ticket types can only be changed on draft or published events",
        )


def _sold_count(ticket_type_id: str, db: Session) -> int:
    """Πόσα tickets έχουν ήδη εκδοθεί (άρα 'κλειδωμένα') για αυτό το ticket type."""
    return db.query(Ticket).filter(Ticket.ticketTypeID == ticket_type_id).count()


def _validate_capacity(
    event: Event,
    new_quantity: int,
    db: Session,
    exclude_ticket_type_id: Optional[str] = None,
) -> None:
    if event.capacity is None:
        return  # δεν έχει οριστεί capacity -> δεν επιβάλλουμε το constraint

    query = db.query(func.sum(TicketType.quantity)).filter(TicketType.eventID == event.eventID)
    if exclude_ticket_type_id is not None:
        query = query.filter(TicketType.ticketTypeID != exclude_ticket_type_id)
    existing_sum = query.scalar() or 0

    if existing_sum + new_quantity > event.capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Total ticket quantity ({existing_sum + new_quantity}) "
                f"would exceed event capacity ({event.capacity})"
            ),
        )


class TicketTypeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    price: float = Field(ge=0)
    quantity: int = Field(gt=0)


class TicketTypeUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    price: Optional[float] = Field(default=None, ge=0)
    quantity: Optional[int] = Field(default=None, gt=0)


class TicketTypeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ticketTypeID: str
    eventID: Optional[str]
    name: Optional[str]
    price: Optional[float]
    quantity: Optional[int]
    available: Optional[int]


@router.get("", response_model=List[TicketTypeOut])
def list_ticket_types(eventID: str, db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.eventID == eventID).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    return db.query(TicketType).filter(TicketType.eventID == eventID).all()


@router.post("", response_model=TicketTypeOut, status_code=status.HTTP_201_CREATED)
def create_ticket_type(
    payload: TicketTypeCreate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    _ensure_editable(event)
    _validate_capacity(event, payload.quantity, db)

    ticket_type = TicketType(
        ticketTypeID=str(uuid.uuid4()),
        eventID=event.eventID,
        name=payload.name,
        price=payload.price,
        quantity=payload.quantity,
        available=payload.quantity,  # αρχικά όλα διαθέσιμα, καμία κράτηση ακόμα
    )
    db.add(ticket_type)
    db.commit()
    db.refresh(ticket_type)
    return ticket_type


@router.patch("/{ticketTypeID}", response_model=TicketTypeOut)
def update_ticket_type(
    ticketTypeID: str,
    payload: TicketTypeUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    _ensure_editable(event)
    ticket_type = (
        db.query(TicketType)
        .filter(TicketType.ticketTypeID == ticketTypeID, TicketType.eventID == event.eventID)
        .first()
    )
    if not ticket_type:
        raise HTTPException(status_code=404, detail="Ticket type not found")

    updates = payload.model_dump(exclude_unset=True)

    if "quantity" in updates:
        new_quantity = updates["quantity"]
        sold = _sold_count(ticketTypeID, db)

        # Δεν επιτρέπεται να μειώσεις quantity κάτω από όσα ήδη έχουν πουληθεί —
        if new_quantity < sold:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot set quantity below {sold} tickets already sold",
            )

        _validate_capacity(event, new_quantity, db, exclude_ticket_type_id=ticketTypeID)

        # available ακολουθεί το quantity, αφαιρώντας ό,τι έχει ήδη πουληθεί
        ticket_type.available = new_quantity - sold

    for field, value in updates.items():
        setattr(ticket_type, field, value)

    db.commit()
    db.refresh(ticket_type)
    return ticket_type


@router.delete("/{ticketTypeID}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ticket_type(
    ticketTypeID: str,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    _ensure_editable(event)
    ticket_type = (
        db.query(TicketType)
        .filter(TicketType.ticketTypeID == ticketTypeID, TicketType.eventID == event.eventID)
        .first()
    )
    if not ticket_type:
        raise HTTPException(status_code=404, detail="Ticket type not found")

    if _sold_count(ticketTypeID, db) > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a ticket type that already has bookings",
        )

    # Κάθε εκδήλωση έχει έναν ή περισσότερους τύπους εισιτηρίων (TicketType+ του DTD)
    remaining = db.query(func.count(TicketType.ticketTypeID)).filter(TicketType.eventID == event.eventID).scalar() or 0
    if remaining <= 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event must keep at least one ticket type",
        )

    db.delete(ticket_type)
    db.commit()