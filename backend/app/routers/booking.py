from typing import List
from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_current_user
from ..models.event import Event
from ..models.ticketType import TicketType
from ..models.booking import Booking
from ..models.ticket import Ticket
from ..models.user import User


router = APIRouter(tags=["bookings"])

STATUS_CONFIRMED = "CONFIRMED"


class BookingCreate(BaseModel):
    ticketTypeID: str
    numberOfTickets: int = Field(gt=0, description="Πρέπει να είναι τουλάχιστον 1")


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    bookingID: str
    userID: str
    eventID: str
    time: datetime
    status: str
    totalCost: float


@router.post("/events/{eventID}/bookings", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_booking(
    eventID: str,
    payload: BookingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.eventID == eventID).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.status != "PUBLISHED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot book tickets for an event that is not published",
        )

    ticket_type = (
        db.query(TicketType)
        .filter(TicketType.ticketTypeID == payload.ticketTypeID, TicketType.eventID == eventID)
        .first()
    )
    if not ticket_type:
        raise HTTPException(status_code=404, detail="Ticket type not found for this event")


    updated_rows = (
        db.query(TicketType)
        .filter(
            TicketType.ticketTypeID == ticket_type.ticketTypeID,
            TicketType.available >= payload.numberOfTickets,
        )
        .update(
            {TicketType.available: TicketType.available - payload.numberOfTickets},
            synchronize_session=False,
        )
    )
    if updated_rows == 0:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Not enough tickets available",
        )

    booking = Booking(
        bookingID=str(uuid.uuid4()),
        userID=current_user.userID,
        eventID=eventID,
        time=datetime.now(),
        status=STATUS_CONFIRMED,
        totalCost=ticket_type.price * payload.numberOfTickets,
    )
    db.add(booking)
    db.flush()  # χρειαζόμαστε το booking.bookingID για τα individual tickets

    for _ in range(payload.numberOfTickets):
        db.add(Ticket(
            ticketID=str(uuid.uuid4()),
            ticketTypeID=ticket_type.ticketTypeID,
            bookingID=booking.bookingID,
        ))

    db.commit()
    db.refresh(booking)
    return booking


@router.get("/bookings/mine", response_model=List[BookingOut])
def get_my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Booking)
        .filter(Booking.userID == current_user.userID)
        .order_by(Booking.time.desc())
        .all()
    )


@router.get("/bookings/{bookingID}", response_model=BookingOut)
def get_booking_detail(
    bookingID: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.bookingID == bookingID).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if booking.userID != current_user.userID:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This booking does not belong to you",
        )

    return booking