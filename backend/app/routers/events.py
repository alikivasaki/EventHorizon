from typing import List, Optional
from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, Query, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_current_user, get_current_user_optional, get_owned_event
from ..models.event import Event
from ..models.user import User
from ..models.ticketType import TicketType
from ..models.category import Category
from ..models.views import Views
from ..models.booking import Booking


router = APIRouter(prefix="/events", tags=["events"])

# Iσως να γίνει enum
STATUS_DRAFT = "DRAFT"
STATUS_PUBLISHED = "PUBLISHED"
STATUS_CANCELLED = "CANCELLED"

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
    capacity: Optional[int] = None
    description: Optional[str] = None
    categories: List[str] = []

# Διαφορλα με το Create, όλα τα πεδία είναι optional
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
    capacity: Optional[int] = None
    description: Optional[str] = None
    categories: Optional[List[str]] = None
    # None -> δεν στάλθηκε, μην αγγίξεις τα categories
    # [] -> στάλθηκε κενή λίστα, σβήσε όλα τα categories
    # [...] -> αντικατέστησε το σύνολο των categories με αυτά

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

# Container for a fixed number of events per page
class PaginatedEvents(BaseModel):
    items: List[EventOut]
    total: int
    page: int
    page_size: int

class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
 
    bookingID: str
    userID: Optional[str]
    eventID: Optional[str]
    time: Optional[datetime]
    status: Optional[str]
    totalCost: Optional[float]


@router.get("", response_model=PaginatedEvents)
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
    query = db.query(Event).filter(Event.status == STATUS_PUBLISHED)
 
    if title:
        query = query.filter(Event.title.ilike(f"%{title}%"))
 
    if q:
        query = query.filter(Event.description.ilike(f"%{q}%"))
 
    if date_from:
        query = query.filter(Event.startDateTime >= date_from)
 
    if date_to:
        query = query.filter(Event.startDateTime <= date_to)
 
    if category:
        query = query.join(Category, Category.eventID == Event.eventID).filter(
            Category.name == category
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
        delta = radius / 111.0  # ~111km ανά μοίρα γεωγρ. πλάτους
        query = query.filter(
            Event.latitude.between(lat - delta, lat + delta),
            Event.longitude.between(lng - delta, lng + delta),
        )
 
    total = query.count() # απαριθμεί
    events = ( # τα κάνει order με βάση την ημερομηνία έναρξης και τα κάνει limit στο μέγεθος της σελίδας
        query.order_by(Event.startDateTime.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
 
    return PaginatedEvents(items=events, total=total, page=page, page_size=page_size)


# Επιστρέφει όλα τα events του current user
@router.get("/mine", response_model=List[EventOut])
def get_my_events(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return ( # ταξινομημένα ως προς την ημερομηνία έναρξης(startDateTime)
        db.query(Event)
        .filter(Event.organizerID == current_user.userID)
        .order_by(Event.startDateTime.desc())
        .all() 
    )

# Επιστρέφει συγκεκριμένο event με βάση το id
@router.get("/{eventID}", response_model=EventOut)
def get_event_detail(
    eventID: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.eventID == eventID).first()
    # Error code άμα δεν υπάρχει το event
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    # άμα ο χρήστης είναι συνδεδεμένος προσθέτει view στο event
    if current_user:
        db.add(Views(viewID=str(uuid.uuid4()), userID=current_user.userID, eventID=eventID))
        db.commit()
 
    return event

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
 
    for name in payload.categories:
        db.add(Category(categoryID=str(uuid.uuid4()), eventID=event.eventID, name=name))
 
    db.commit()
    db.refresh(event)
    return event

# Κάνει update υπάρχον event
@router.patch("/{eventID}", response_model=EventOut)
def update_event(
    payload: EventUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True) # Δεν αγγίζει τα πεδία που ο χρήστης δεν έβαλε τιμές (None)

    for field, value in updates.items():
        setattr(event, field, value)

    # τα categories δεν είναι column του Event, δεν περνάνε από setattr
    categories = updates.pop("categories", None)

    if categories is not None:
        # Υπάρχει περίπτωση ο user απλά να βγάλει τα categories χωρίς να βάλει καινούργια, 
        # διαφορετικό από το None που σημαίνει ότι ο user δεν άλλαξε τα categories

        # Διαγράφονται τα προηγούμενα categories ώστε να μπουν τα καινούργια άμα υπάρχουν
        db.query(Category).filter(Category.eventID == event.eventID).delete() 
        for name in categories:
            db.add(Category(categoryID=str(uuid.uuid4()), eventID=event.eventID, name=name))

 
    db.commit()
    db.refresh(event)
    return event
 
 

@router.delete("/{eventID}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    if event.status == STATUS_PUBLISHED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a published event",
        )
 
    has_bookings = db.query(Booking).filter(Booking.eventID == event.eventID).first()
    if has_bookings:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete an event that already has bookings",
        )
 
    db.delete(event)
    db.commit()
 
 

@router.post("/{eventID}/publish", response_model=EventOut)
def publish_event(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    if event.status == STATUS_CANCELLED:
        raise HTTPException(status_code=409, detail="Cannot publish a cancelled event")
 
    event.status = STATUS_PUBLISHED
    db.commit()
    db.refresh(event)
    return event
 
 

@router.post("/{eventID}/cancel", response_model=EventOut)
def cancel_event(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    event.status = STATUS_CANCELLED
 
    # TODO: όταν υπάρχει το Message model, στείλε μήνυμα σε κάθε user που έχει booking σε αυτό το event
 
    db.commit()
    db.refresh(event)
    return event
 
 
@router.get("/{eventID}/bookings", response_model=List[BookingOut])
def get_event_bookings(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    return db.query(Booking).filter(Booking.eventID == event.eventID).all()