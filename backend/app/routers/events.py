from typing import List, Optional
from datetime import datetime
import math
import uuid

from fastapi import APIRouter, Depends, Query, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..dependencies import (
    get_db, get_current_user, get_current_user_optional, get_owned_event, sweep_finished_events,
)
from ..event_status import (
    EDITABLE_STATUSES, PUBLIC_STATUSES,
    STATUS_CANCELLED, STATUS_DRAFT, STATUS_PUBLISHED,
)
from ..uploads import remove_event_uploads
from .booking import BookingOut, to_booking_out
from ..models.event import Event
from ..models.user import User
from ..models.ticketType import TicketType
from ..models.category import Category
from ..models.eventCategory import EventCategory
from ..models.eventMedia import EventMedia
from ..models.views import Views
from ..models.booking import Booking
from ..models.messages import Message


router = APIRouter(prefix="/events", tags=["events"])


# Ελέγχει ότι όλα τα categoryIDs που έστειλε ο client υπάρχουν όντως
# στο κοινό dropdown πριν κάνουμε insert στο EventCategory.
def _validate_category_ids(category_ids: List[str], db: Session) -> None:
    found = db.query(Category.categoryID).filter(Category.categoryID.in_(category_ids)).all()
    found_ids = {row[0] for row in found}
    missing = set(category_ids) - found_ids
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown categoryID(s): {sorted(missing)}",
        )

# Τύπος εισιτηρίου που ορίζεται μαζί με την εκδήλωση (TicketType του DTD)
class TicketTypeIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    price: float = Field(ge=0)
    quantity: int = Field(gt=0)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("name must not be empty")
        return value

# Δεδομένα που αναμένονται κατά τη δημιουργία ενός event.
class EventCreate(BaseModel):
    title: str
    eventType: Optional[str] = None
    venue: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    startDateTime: datetime
    endDateTime: datetime
    capacity: int = Field(gt=0)   # υποχρεωτική (Capacity του DTD)
    description: Optional[str] = None
    categoryIDs: List[str] = Field(min_length=1)   # Category+ του DTD: τουλάχιστον μία κατηγορία
    # Ο διοργανωτής ορίζει "έναν ή περισσότερους τύπους εισιτηρίων" μαζί με την εκδήλωση (TicketType+ του DTD)
    ticketTypes: List[TicketTypeIn] = Field(min_length=1)

    @model_validator(mode="after")
    def end_after_start(self):
        if self.endDateTime <= self.startDateTime:
            raise ValueError("endDateTime must be after startDateTime")
        return self

    # Το άθροισμα των ποσοτήτων των τύπων εισιτηρίων δεν μπορεί να ξεπερνά τη συνολική χωρητικότητα
    @model_validator(mode="after")
    def tickets_fit_capacity(self):
        total = sum(t.quantity for t in self.ticketTypes)
        if total > self.capacity:
            raise ValueError(f"ticket types add up to {total} tickets, more than the capacity ({self.capacity})")
        return self

# Δεδομένα που αναμένονται κατά την ενημέρωση ενός συμβάντος
# Κάθε πεδίο είναι προαιρετικό.
class EventUpdate(BaseModel):
    title: Optional[str] = None
    eventType: Optional[str] = None
    venue: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    country: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    startDateTime: Optional[datetime] = None
    endDateTime: Optional[datetime] = None
    capacity: Optional[int] = Field(default=None, gt=0)
    description: Optional[str] = None
    categoryIDs: Optional[List[str]] = Field(default=None, min_length=1)
    # None -> δεν στάλθηκε, μην αγγίξεις τα categories
    # [...] -> αντικατέστησε το σύνολο των categories με αυτά (πάντα τουλάχιστον μία, βλ. Category+ του DTD)


# Ορίζει τη δομή ενός συμβάντος που επιστρέφεται από το API.
class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
 
    eventID: str
    organizerID: Optional[str]
    title: Optional[str]
    eventType: Optional[str]
    venue: Optional[str]
    address: Optional[str]
    city: Optional[str]
    country: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    startDateTime: Optional[datetime]
    endDateTime: Optional[datetime]
    capacity: Optional[int]
    status: Optional[str]
    description: Optional[str]
    media: List[str] = []   # URLs φωτογραφιών, η πρώτη είναι το εξώφυλλο (δεν είναι στήλη του Event, βλ. _with_media)

# Τύπος εισιτηρίου όπως φαίνεται στη σελίδα του event
class TicketTypeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ticketTypeID: str
    name: Optional[str]
    price: Optional[float]
    available: Optional[int]

# Το event μαζί με τα ονόματα των κατηγοριών του και τους τύπους εισιτηρίων (GET /events/{eventID})
class EventDetailOut(EventOut):
    categories: List[str] = []
    ticketTypes: List[TicketTypeOut] = []
    # Ο συνδεδεμένος χρήστης έχει κράτηση σε αυτή την εκδήλωση; (μετά από κράτηση ανοίγει το messaging με τον διοργανωτή)
    hasBooked: bool = False
    # Το όνομα του διοργανωτή (Organizer της εκφώνησης), ώστε να φαίνεται σε ποιον γράφει ο χρήστης
    organizerUsername: Optional[str] = None

# Container για έναν σταθερό αριθμό event ανά σελίδα
class PaginatedEvents(BaseModel):
    items: List[EventOut]
    total: int
    page: int
    page_size: int

# Μετατρέπει events (ORM) σε EventOut μαζί με τα URLs των φωτογραφιών τους, με ένα query για όλα
def _with_media(events: List[Event], db: Session) -> List[EventOut]:
    media: dict[str, List[str]] = {}
    if events:
        rows = (
            db.query(EventMedia.eventID, EventMedia.url)
            .filter(EventMedia.eventID.in_([e.eventID for e in events]))
            .order_by(EventMedia.position.asc())
            .all()
        )
        for event_id, url in rows:
            media.setdefault(event_id, []).append(url)
    return [EventOut.model_validate(e).model_copy(update={"media": media.get(e.eventID, [])}) for e in events]

# Browse published events με προαιρετικά φίλτρα και pagination.
@router.get("", response_model=PaginatedEvents, dependencies=[Depends(sweep_finished_events)])
def browse_events(
    category: Optional[str] = None,
    title: Optional[str] = None,
    q: Optional[str] = Query(None, description="free-text στο description"),
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    price_min: Optional[float] = None,
    price_max: Optional[float] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius: Optional[float] = Query(None, description="σε km, χρησιμοποιείται μόνο μαζί με lat/lng"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    # μόνο published events
    query = db.query(Event).filter(Event.status == STATUS_PUBLISHED)
 
    if title:
        query = query.filter(Event.title.ilike(f"%{title}%"))

    # free-text search στο description
    if q:
        query = query.filter(Event.description.ilike(f"%{q}%"))
 
    if date_from:
        query = query.filter(Event.startDateTime >= date_from)
 
    if date_to:
        query = query.filter(Event.startDateTime <= date_to)
 
    if category:
        query =  (
            query.join(EventCategory, EventCategory.eventID == Event.eventID)
            .join(Category, Category.categoryID == EventCategory.categoryID)
            .filter(Category.name == category)
        )

    if price_min is not None or price_max is not None:
        query = query.join(TicketType, TicketType.eventID == Event.eventID) # Ενώνει τα tables με βάση το eventID 
        if price_min is not None:
            query = query.filter(TicketType.price >= price_min)
        if price_max is not None:
            query = query.filter(TicketType.price <= price_max)
        query = query.distinct() # Βγάζει τα duplicates που έχουν δημιουργηθέι από το join άμα υπάρχουν διαφορετικά Ticket Types για το ίδιο event 
 

    # Φτιάχνει ένα κουτί γύρω από το location με μήκος radius και φιλτάρει τα events μέσα του
    if lat is not None and lng is not None and radius is not None:
        delta_lat = radius / 111.0  # ~111km ανά μοίρα γεωγρ. πλάτους
        # οι μοίρες γεωγρ. μήκους στενεύουν όσο απομακρυνόμαστε από τον ισημερινό
        delta_lng = radius / (111.0 * max(math.cos(math.radians(lat)), 0.01))
        query = query.filter(
            Event.latitude.between(lat - delta_lat, lat + delta_lat),
            Event.longitude.between(lng - delta_lng, lng + delta_lng),
        )
 
    total = query.count() # απαριθμεί
    events = ( # τα κάνει order με βάση την ημερομηνία έναρξης και τα κάνει limit στο μέγεθος της σελίδας
        query.order_by(Event.startDateTime.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
 
    return PaginatedEvents(items=_with_media(events, db), total=total, page=page, page_size=page_size)


# Επιστρέφει όλα τα events φτιαγμένα απο τον current user
@router.get("/mine", response_model=List[EventOut], dependencies=[Depends(sweep_finished_events)])
def get_my_events(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    events = ( # ταξινομημένα ως προς την ημερομηνία έναρξης(startDateTime)
        db.query(Event)
        .filter(Event.organizerID == current_user.userID)
        .order_by(Event.startDateTime.desc())
        .all() 
    )
    return _with_media(events, db)

# Επιστρέφει συγκεκριμένο event με βάση το id
@router.get("/{eventID}", response_model=EventDetailOut, dependencies=[Depends(sweep_finished_events)])
def get_event_detail(
    eventID: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.eventID == eventID).first()
    # Error code άμα δεν υπάρχει το event
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    # Τα DRAFT/CANCELLED events τα βλέπει μόνο ο organizer (ή admin), για τους υπόλοιπους δεν "υπάρχουν".
    # Οι COMPLETED (έληξαν) παραμένουν ορατές σε όλους ως ιστορικό, αλλά δεν δέχονται κρατήσεις.
    if event.status not in PUBLIC_STATUSES:
        can_see = current_user is not None and (
            current_user.userID == event.organizerID or current_user.isAdmin
        )
        if not can_see:
            raise HTTPException(status_code=404, detail="Event not found")

    # άμα ο χρήστης είναι συνδεδεμένος προσθέτει view στο event
    if current_user:
        db.add(Views(viewID=str(uuid.uuid4()), userID=current_user.userID, eventID=eventID))
        db.commit()

    category_names = [
        name for (name,) in db.query(Category.name)
        .join(EventCategory, EventCategory.categoryID == Category.categoryID)
        .filter(EventCategory.eventID == eventID)
        .order_by(Category.name.asc())
        .all()
    ]
    ticket_types = (
        db.query(TicketType)
        .filter(TicketType.eventID == eventID)
        .order_by(TicketType.price.asc())
        .all()
    )

    has_booked = current_user is not None and (
        db.query(Booking.bookingID)
        .filter(Booking.eventID == eventID, Booking.userID == current_user.userID)
        .first()
        is not None
    )

    return EventDetailOut(
        **_with_media([event], db)[0].model_dump(),
        categories=category_names,
        ticketTypes=[TicketTypeOut.model_validate(t) for t in ticket_types],
        hasBooked=has_booked,
        organizerUsername=db.query(User.username).filter(User.userID == event.organizerID).scalar(),
    )

# Δημιουργεί καινούργιο event
@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = Event(
        eventID=str(uuid.uuid4()),
        organizerID=current_user.userID,
        title=payload.title,
        eventType=payload.eventType,
        venue=payload.venue,
        address=payload.address,
        city=payload.city,
        country=payload.country,
        latitude=payload.latitude,
        longitude=payload.longitude,
        startDateTime=payload.startDateTime,
        endDateTime=payload.endDateTime,
        capacity=payload.capacity,
        description=payload.description,
        status=STATUS_DRAFT,
    )
    db.add(event)
    db.flush()  # χρειαζόμαστε το event.eventID committed στο session πριν τα categories

    # Δημιουργεί links προς τa επιλεγμένa categoryID στο EventCategory.
    if payload.categoryIDs:
        _validate_category_ids(payload.categoryIDs, db)
        for category_id in set(payload.categoryIDs):
            db.add(EventCategory(eventID=event.eventID, categoryID=category_id))

    # Οι τύποι εισιτηρίων δημιουργούνται στο ίδιο transaction με την εκδήλωση (αρχικά όλα διαθέσιμα)
    for ticket_type in payload.ticketTypes:
        db.add(TicketType(
            ticketTypeID=str(uuid.uuid4()),
            eventID=event.eventID,
            name=ticket_type.name,
            price=ticket_type.price,
            quantity=ticket_type.quantity,
            available=ticket_type.quantity,
        ))
 
    db.commit()
    db.refresh(event)
    return _with_media([event], db)[0]

# Κάνει update υπάρχον event
@router.patch("/{eventID}", response_model=EventOut)
def update_event(
    payload: EventUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    if event.status not in EDITABLE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only draft or published events can be edited",
        )

    updates = payload.model_dump(exclude_unset=True) # Δεν αγγίζει τα πεδία που ο χρήστης δεν έβαλε τιμές (None)
    if updates.get("capacity") is None:
        updates.pop("capacity", None)   # η χωρητικότητα δεν σβήνεται, μόνο αλλάζει

    # τα categories δεν είναι column του Event, δεν περνάνε από setattr
    category_ids = updates.pop("categoryIDs", None)

    for field, value in updates.items():
        setattr(event, field, value)

    # Έλεγχος στο τελικό αποτέλεσμα, γιατί μπορεί να στάλθηκε μόνο η μία από τις δύο ημερομηνίες
    # (δεν έχει γίνει commit, το session απορρίπτεται μαζί με το request)
    if event.startDateTime and event.endDateTime and event.endDateTime <= event.startDateTime:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="endDateTime must be after startDateTime",
        )

    # Το άθροισμα των ποσοτήτων των τύπων εισιτηρίων δεν πρέπει να ξεπερνά τη χωρητικότητα
    if "capacity" in updates:
        allocated = db.query(func.sum(TicketType.quantity)).filter(TicketType.eventID == event.eventID).scalar() or 0
        if updates["capacity"] < allocated:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Capacity cannot be lower than the {allocated} tickets already allocated to ticket types",
            )

    if category_ids is not None:
        # None = ο user δεν άλλαξε τα categories (το κενό δεν γίνεται δεκτό, βλ. EventUpdate)
        _validate_category_ids(category_ids, db)

        # Διαγράφονται τα προηγούμενα categories ώστε να μπουν τα καινούργια άμα υπάρχουν
        db.query(EventCategory).filter(EventCategory.eventID == event.eventID).delete() 
        for category_id in set(category_ids):
            db.add(EventCategory(eventID=event.eventID, categoryID=category_id))

 
    db.commit()
    db.refresh(event)
    return _with_media([event], db)[0]
 
 
# Διαγραφή εκδήλωσης. Η εκφώνηση την επιτρέπει "πριν από τη δημοσίευση ή, το αργότερο, πριν από την υποβολή της
# πρώτης κράτησης": ο διοργανωτής μπορεί να διαγράψει (και δημοσιευμένη) εκδήλωση όσο δεν έχει καμία κράτηση.
# Μόλις υπάρξει κράτηση, μένει μόνο η ακύρωση (οι κρατήσεις παραμένουν αποθηκευμένες).
@router.delete("/{eventID}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    has_bookings = db.query(Booking).filter(Booking.eventID == event.eventID).first()
    if has_bookings:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete an event that already has bookings",
        )
 
    # Τα FKs δεν έχουν cascade, οπότε πρώτα σβήνονται οι γραμμές που δείχνουν στο event
    # (χωρίς bookings δεν υπάρχουν ούτε tickets). Όλα στο ίδιο transaction: αν κάτι αποτύχει, δεν σβήνεται τίποτα.
    for model in (EventCategory, EventMedia, Views, TicketType, Message):
        db.query(model).filter(model.eventID == event.eventID).delete(synchronize_session=False)

    event_id = event.eventID
    db.delete(event)
    db.commit()
    remove_event_uploads(event_id)   # μετά το commit: αν αποτύχει η βάση, τα αρχεία μένουν
 
 
# publish event
@router.post("/{eventID}/publish", response_model=EventOut)
def publish_event(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    if event.status == STATUS_PUBLISHED:
        return _with_media([event], db)[0]   # ήδη δημοσιευμένη
    if event.status != STATUS_DRAFT:
        raise HTTPException(status_code=409, detail=f"Cannot publish a {event.status.lower()} event")

    # Μια εκδήλωση χρειάζεται κατηγορία, τύπο εισιτηρίου και μελλοντική λήξη για να δημοσιευτεί
    if not db.query(EventCategory).filter(EventCategory.eventID == event.eventID).first():
        raise HTTPException(status_code=409, detail="Cannot publish an event without a category")
    if not db.query(TicketType).filter(TicketType.eventID == event.eventID).first():
        raise HTTPException(status_code=409, detail="Cannot publish an event without at least one ticket type")
    if event.endDateTime is not None and event.endDateTime < datetime.now():
        raise HTTPException(status_code=409, detail="Cannot publish an event that has already ended")

    event.status = STATUS_PUBLISHED
    db.commit()
    db.refresh(event)
    return _with_media([event], db)[0]
 
# Προαιρετικό μήνυμα του διοργανωτή προς όσους έχουν κράτηση, μαζί με την ειδοποίηση ακύρωσης
class CancelRequest(BaseModel):
    message: Optional[str] = Field(default=None, max_length=1500)

# cancel event
@router.post("/{eventID}/cancel", response_model=EventOut)
def cancel_event(
    payload: Optional[CancelRequest] = None,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    if event.status == STATUS_CANCELLED:
        return _with_media([event], db)[0]   # ήδη ακυρωμένη, δεν στέλνονται ξανά μηνύματα
    # Η ακύρωση αφορά δημοσιευμένη εκδήλωση: ένα draft απλά διαγράφεται, μια ολοκληρωμένη δεν ακυρώνεται
    if event.status != STATUS_PUBLISHED:
        raise HTTPException(status_code=409, detail=f"Cannot cancel a {event.status.lower()} event")

    event.status = STATUS_CANCELLED

    # Ενημέρωση κάθε χρήστη που έχει booking, και σήμανση των κρατήσεων ως ακυρωμένες
    # (οι κρατήσεις μένουν αποθηκευμένες για ιστορικότητα, η εκφώνηση το αφήνει στον σχεδιασμό)
    attendee_ids = [
        user_id for (user_id,) in db.query(Booking.userID)
        .filter(Booking.eventID == event.eventID, Booking.userID != event.organizerID)
        .distinct()
        .all()
    ]
    notice = f"Η εκδήλωση «{event.title or 'χωρίς τίτλο'}» ακυρώθηκε από τον διοργανωτή."
    if payload is not None and payload.message and payload.message.strip():
        notice += "\n\n" + payload.message.strip()
    now = datetime.now()
    for user_id in attendee_ids:
        db.add(Message(
            eventID=event.eventID,
            from_userID=event.organizerID,
            to_userID=user_id,
            text=notice,
            sentAt=now,
            isRead=False,
        ))

    db.query(Booking).filter(Booking.eventID == event.eventID).update(
        {Booking.status: "CANCELLED"}, synchronize_session=False
    )

    db.commit()
    db.refresh(event)
    return _with_media([event], db)[0]
 
# Επιστρέφει όλα τα bookings για το συγκεκριμένο event
@router.get("/{eventID}/bookings", response_model=List[BookingOut])
def get_event_bookings(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    bookings = (
        db.query(Booking)
        .filter(Booking.eventID == event.eventID)
        .order_by(Booking.time.desc())
        .all()
    )
    return to_booking_out(bookings, db)