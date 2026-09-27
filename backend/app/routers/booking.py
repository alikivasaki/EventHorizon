from typing import List, Optional
from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_current_user, sweep_finished_events
from ..event_status import STATUS_COMPLETED, STATUS_PUBLISHED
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



# Η Booking δεν κρατάει ticketTypeID/numberOfTickets σαν στήλες
# μία booking αντιστοιχεί σε Ν γραμμές στο Ticket όλα του ίδιου TicketType. 
# Τα παρακάτω "extra" πεδία γεμίζουν επιπλέον στο to_booking_out(),
# κάνοντας join/aggregate πάνω στα σχετικά tables
class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    bookingID: str
    userID: str
    eventID: str
    time: datetime
    status: str
    totalCost: float
    # Τα παρακάτω δεν είναι στήλες του Booking, βγαίνουν από τα tickets
    # Μια κράτηση αφορά έναν τύπο εισιτηρίου (TicketTypeRef) και ένα πλήθος (NumberOfTickets).
    ticketTypeID: Optional[str] = None
    ticketTypeName: Optional[str] = None
    numberOfTickets: int = 0
    attendeeUsername: Optional[str] = None
    eventTitle: Optional[str] = None
    eventStartDateTime: Optional[datetime] = None
    eventStatus: Optional[str] = None
    eventOrganizerID: Optional[str] = None   # για σύνδεσμο "μήνυμα στον διοργανωτή" στη σελίδα των κρατήσεων μου
    eventOrganizerUsername: Optional[str] = None


def to_booking_out(bookings: List[Booking], db: Session) -> List[BookingOut]:
    if not bookings:
        return []

    booking_ids = [b.bookingID for b in bookings]
    ticket_rows = (
        db.query(Ticket.bookingID, Ticket.ticketTypeID, func.count(Ticket.ticketID))
        .filter(Ticket.bookingID.in_(booking_ids))
        .group_by(Ticket.bookingID, Ticket.ticketTypeID)
        .all()
    )
    tickets = {booking_id: (type_id, count) for booking_id, type_id, count in ticket_rows}

    # Ονόματα ticket types, μόνο για τα type_id που πραγματικά εμφανίστηκαν παραπάνω
    type_names = dict(
        db.query(TicketType.ticketTypeID, TicketType.name)
        .filter(TicketType.ticketTypeID.in_({type_id for type_id, _ in tickets.values()}))
        .all()
    ) if tickets else {}

    # Events των bookings, keyed by eventID, για τίτλο/ημερομηνία/status/organizer
    events = {
        e.eventID: e
        for e in db.query(Event).filter(Event.eventID.in_({b.eventID for b in bookings})).all()
    }

    # Usernames και για τον χρήστη που έκανε την κράτηση και για τον organizer του κάθε event
    user_ids = {b.userID for b in bookings} | {e.organizerID for e in events.values()}
    usernames = dict(db.query(User.userID, User.username).filter(User.userID.in_(user_ids)).all())

    result = []
    for b in bookings:
        type_id, count = tickets.get(b.bookingID, (None, 0))
        result.append(
            BookingOut.model_validate(b).model_copy(update={
                "ticketTypeID": type_id,
                "ticketTypeName": type_names.get(type_id),
                "numberOfTickets": count,
                "attendeeUsername": usernames.get(b.userID),
                "eventTitle": events[b.eventID].title if b.eventID in events else None,
                "eventStartDateTime": events[b.eventID].startDateTime if b.eventID in events else None,
                "eventStatus": events[b.eventID].status if b.eventID in events else None,
                "eventOrganizerID": events[b.eventID].organizerID if b.eventID in events else None,
                "eventOrganizerUsername": usernames.get(events[b.eventID].organizerID) if b.eventID in events else None,
            })
        )
    return result


@router.post(
    "/events/{eventID}/bookings",
    response_model=BookingOut,
    status_code=status.HTTP_201_CREATED,
    # Πριν δεχτούμε νέα κράτηση, βάζουμε COMPLETED τα events που έχουν ήδη τελειώσει
    dependencies=[Depends(sweep_finished_events)],
)
def create_booking(
    eventID: str,
    payload: BookingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.eventID == eventID).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    # 'Ελεγχος λήξης: status COMPLETED ή endDateTime
    if event.status == STATUS_COMPLETED or (event.endDateTime is not None and event.endDateTime < datetime.now()):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot book tickets for an event that has already ended",
        )

    # Κρατήσεις επιτρέπονται μόνο σε δημοσιευμένα events
    if event.status != STATUS_PUBLISHED:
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

    # το UPDATE παίρνει τη γραμμή μόνο αν available >= numberOfTickets τη στιγμή που τρέχει στη ΒΔ,
    # όχι με βάση την τιμή που διαβάσαμε παραπάνω (ticket_type). 
    # Αυτό αποτρέπει το πρόβλημα όταν δύο requests κλείνουν ταυτόχρονα τα τελευταία εισιτήρια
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
        # Το update δεν πηρε καμία γραμμή, άρα δεν υπήρχε αρκετή διαθεσιμότητα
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

    # Δημιουργούμε ενα Ticket ανά μονάδα, όχι ένα Ticket με ποσότητα,
    # ώστε καθενα να έχει δικό του ticketID
    for _ in range(payload.numberOfTickets):
        db.add(Ticket(
            ticketID=str(uuid.uuid4()),
            ticketTypeID=ticket_type.ticketTypeID,
            bookingID=booking.bookingID,
        ))

    db.commit()
    db.refresh(booking)
    return to_booking_out([booking], db)[0]


@router.get("/bookings/mine", response_model=List[BookingOut])
def get_my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Οι κρατήσεις του τρέχοντος χρήστη, πιο πρόσφατες πρώτα
    bookings = (
        db.query(Booking)
        .filter(Booking.userID == current_user.userID)
        .order_by(Booking.time.desc())
        .all()
    )
    return to_booking_out(bookings, db)


@router.get("/bookings/{bookingID}", response_model=BookingOut)
def get_booking_detail(
    bookingID: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Λεπτομέρειες μιας κράτησης που μόνο ο ιδιοκτήτης της μπορεί να τη δει
    booking = db.query(Booking).filter(Booking.bookingID == bookingID).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if booking.userID != current_user.userID:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This booking does not belong to you",
        )

    return to_booking_out([booking], db)[0]