"""
    Εξαγωγή εκδηλώσεων σε XML (σύμφωνα με το DTD της εκφώνησης) και JSON.
    Permissions: JWT + ADMIN
"""
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from ..dependencies import get_db, require_admin, sweep_finished_events
from ..event_status import STATUS_DRAFT
from ..models.booking import Booking
from ..models.category import Category
from ..models.event import Event
from ..models.eventCategory import EventCategory
from ..models.eventMedia import EventMedia
from ..models.ticketType import TicketType
from ..models.user import User
from .booking import to_booking_out


router = APIRouter(prefix="/admin/export", tags=["admin"])

# Το DTD της εκφώνησης (σημείο 7α). Ενσωματώνεται στο XML ώστε το αρχείο να επικυρώνεται μόνο του.
EVENTS_DTD = """<!ELEMENT Events (Event*)>
<!ELEMENT Event (Title, Category+, EventType, Venue, Address, City,
Country, GeoLocation?, StartDateTime, EndDateTime, Capacity,
TicketTypes, Bookings, Organizer, Status, Description, Media?)>
<!ATTLIST Event EventID CDATA #REQUIRED>

<!ELEMENT Title (#PCDATA)>
<!ELEMENT Category (#PCDATA)>
<!ELEMENT EventType (#PCDATA)>
<!ELEMENT Venue (#PCDATA)>
<!ELEMENT Address (#PCDATA)>
<!ELEMENT City (#PCDATA)>
<!ELEMENT Country (#PCDATA)>

<!ELEMENT GeoLocation EMPTY>
<!ATTLIST GeoLocation Latitude CDATA #REQUIRED Longitude CDATA #REQUIRED>

<!ELEMENT StartDateTime (#PCDATA)>
<!ELEMENT EndDateTime (#PCDATA)>
<!ELEMENT Capacity (#PCDATA)>

<!ELEMENT TicketTypes (TicketType+)>
<!ELEMENT TicketType (Name, Price, Quantity, Available)>
<!ATTLIST TicketType TicketTypeID CDATA #REQUIRED>

<!ELEMENT Name (#PCDATA)>
<!ELEMENT Price (#PCDATA)>
<!ELEMENT Quantity (#PCDATA)>
<!ELEMENT Available (#PCDATA)>

<!ELEMENT Bookings (Booking*)>
<!ELEMENT Booking (Attendee, Time, TicketTypeRef, NumberOfTickets,
TotalCost, BookingStatus)>
<!ATTLIST Booking BookingID CDATA #REQUIRED>

<!ELEMENT Attendee EMPTY>
<!ATTLIST Attendee UserID CDATA #REQUIRED>

<!ELEMENT Time (#PCDATA)>
<!ELEMENT TicketTypeRef (#PCDATA)>
<!ELEMENT NumberOfTickets (#PCDATA)>
<!ELEMENT TotalCost (#PCDATA)>
<!ELEMENT BookingStatus (#PCDATA)>

<!ELEMENT Organizer EMPTY>
<!ATTLIST Organizer UserID CDATA #REQUIRED>

<!ELEMENT Status (#PCDATA)>
<!ELEMENT Description (#PCDATA)>

<!ELEMENT Media (Photo*)>
<!ELEMENT Photo (#PCDATA)>"""


def _iso(value: Optional[datetime]) -> str:
    return value.strftime("%Y-%m-%dT%H:%M:%S") if value else ""


def _load_events(db: Session, organizer: Optional[User], include_drafts: bool) -> List[Dict[str, Any]]:
    """Οι εκδηλώσεις μαζί με όλα τα σχετικά δεδομένα (κατηγορίες, εισιτήρια, κρατήσεις, φωτογραφίες)."""
    query = db.query(Event)
    if organizer is not None:
        query = query.filter(Event.organizerID == organizer.userID)
    if not include_drafts:
        # Τα DRAFT δεν έχουν απαραίτητα κατηγορία/τύπο εισιτηρίου, άρα δεν θα ήταν έγκυρα ως προς το DTD
        query = query.filter(Event.status != STATUS_DRAFT)
    events = query.order_by(Event.startDateTime.asc(), Event.eventID.asc()).all()
    if not events:
        return []

    ids = [e.eventID for e in events]

    categories: Dict[str, List[str]] = {}
    for event_id, name in (
        db.query(EventCategory.eventID, Category.name)
        .join(Category, Category.categoryID == EventCategory.categoryID)
        .filter(EventCategory.eventID.in_(ids))
        .order_by(Category.name.asc())
        .all()
    ):
        categories.setdefault(event_id, []).append(name)

    ticket_types: Dict[str, List[TicketType]] = {}
    for tt in db.query(TicketType).filter(TicketType.eventID.in_(ids)).order_by(TicketType.price.asc(), TicketType.name.asc()).all():
        ticket_types.setdefault(tt.eventID, []).append(tt)

    bookings_orm = db.query(Booking).filter(Booking.eventID.in_(ids)).order_by(Booking.time.asc()).all()
    bookings: Dict[str, list] = {}
    for booking in to_booking_out(bookings_orm, db):
        bookings.setdefault(booking.eventID, []).append(booking)

    media: Dict[str, List[str]] = {}
    for event_id, url in (
        db.query(EventMedia.eventID, EventMedia.url)
        .filter(EventMedia.eventID.in_(ids))
        .order_by(EventMedia.position.asc())
        .all()
    ):
        media.setdefault(event_id, []).append(url)

    usernames = dict(db.query(User.userID, User.username).filter(User.userID.in_({e.organizerID for e in events})).all())

    result = []
    for e in events:
        result.append({
            "eventID": e.eventID,
            "title": e.title or "",
            "categories": categories.get(e.eventID, []),
            "eventType": e.eventType or "",
            "venue": e.venue or "",
            "address": e.address or "",
            "city": e.city or "",
            "country": e.country or "",
            "geoLocation": (
                {"latitude": e.latitude, "longitude": e.longitude}
                if e.latitude is not None and e.longitude is not None else None
            ),
            "startDateTime": _iso(e.startDateTime),
            "endDateTime": _iso(e.endDateTime),
            "capacity": e.capacity,
            "ticketTypes": [
                {"ticketTypeID": t.ticketTypeID, "name": t.name or "", "price": float(t.price or 0),
                 "quantity": t.quantity, "available": t.available}
                for t in ticket_types.get(e.eventID, [])
            ],
            "bookings": [
                {
                    "bookingID": b.bookingID,
                    "attendee": {"userID": b.attendeeUsername or b.userID},
                    "time": _iso(b.time),
                    "ticketTypeRef": b.ticketTypeID,
                    "numberOfTickets": b.numberOfTickets,
                    "totalCost": float(b.totalCost or 0),
                    "bookingStatus": b.status,
                }
                for b in bookings.get(e.eventID, [])
            ],
            "organizer": {"userID": usernames.get(e.organizerID) or e.organizerID},
            "status": e.status,
            "description": e.description or "",
            "media": media.get(e.eventID, []),
        })
    return result


def _text(parent: ET.Element, tag: str, value: Any) -> ET.Element:
    element = ET.SubElement(parent, tag)
    element.text = "" if value is None else str(value)
    return element


def build_xml(events: List[Dict[str, Any]]) -> str:
    root = ET.Element("Events")
    for e in events:
        event = ET.SubElement(root, "Event", EventID=e["eventID"])
        _text(event, "Title", e["title"])
        for category in e["categories"]:
            _text(event, "Category", category)
        _text(event, "EventType", e["eventType"])
        _text(event, "Venue", e["venue"])
        _text(event, "Address", e["address"])
        _text(event, "City", e["city"])
        _text(event, "Country", e["country"])
        if e["geoLocation"]:
            ET.SubElement(
                event, "GeoLocation",
                Latitude=str(e["geoLocation"]["latitude"]), Longitude=str(e["geoLocation"]["longitude"]),
            )
        _text(event, "StartDateTime", e["startDateTime"])
        _text(event, "EndDateTime", e["endDateTime"])
        _text(event, "Capacity", e["capacity"])

        ticket_types = ET.SubElement(event, "TicketTypes")
        for t in e["ticketTypes"]:
            ticket_type = ET.SubElement(ticket_types, "TicketType", TicketTypeID=t["ticketTypeID"])
            _text(ticket_type, "Name", t["name"])
            _text(ticket_type, "Price", f"{t['price']:.2f}")
            _text(ticket_type, "Quantity", t["quantity"])
            _text(ticket_type, "Available", t["available"])

        bookings = ET.SubElement(event, "Bookings")
        for b in e["bookings"]:
            booking = ET.SubElement(bookings, "Booking", BookingID=b["bookingID"])
            ET.SubElement(booking, "Attendee", UserID=b["attendee"]["userID"])
            _text(booking, "Time", b["time"])
            _text(booking, "TicketTypeRef", b["ticketTypeRef"])
            _text(booking, "NumberOfTickets", b["numberOfTickets"])
            _text(booking, "TotalCost", f"{b['totalCost']:.2f}")
            _text(booking, "BookingStatus", b["bookingStatus"])

        ET.SubElement(event, "Organizer", UserID=e["organizer"]["userID"])
        _text(event, "Status", e["status"])
        _text(event, "Description", e["description"])
        if e["media"]:
            media = ET.SubElement(event, "Media")
            for url in e["media"]:
                _text(media, "Photo", url)

    ET.indent(root, space="  ")
    body = ET.tostring(root, encoding="unicode")
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE Events [\n{EVENTS_DTD}\n]>\n{body}\n'


def build_json(events: List[Dict[str, Any]]) -> str:
    return json.dumps({"events": events}, ensure_ascii=False, indent=2)


# GET /admin/export/events?format=xml|json&scope=all|user&username=...
@router.get("/events", dependencies=[Depends(sweep_finished_events)])
def export_events(
    export_format: Literal["xml", "json"] = Query("xml", alias="format"),
    scope: Literal["all", "user"] = "all",
    username: Optional[str] = Query(None, description="απαιτείται όταν scope=user"),
    include_drafts: bool = Query(False, description="τα DRAFT δεν είναι απαραίτητα έγκυρα ως προς το DTD"),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    organizer: Optional[User] = None
    if scope == "user":
        if not username:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="username is required when scope=user")
        organizer = db.query(User).filter(User.username == username).first()
        if organizer is None:
            raise HTTPException(status_code=404, detail="User not found")

    events = _load_events(db, organizer, include_drafts)

    suffix = f"_{re.sub(r'[^A-Za-z0-9_.-]', '_', organizer.username)}" if organizer else ""
    filename = f"events{suffix}.{export_format}"
    if export_format == "xml":
        content, media_type = build_xml(events), "application/xml; charset=utf-8"
    else:
        content, media_type = build_json(events), "application/json; charset=utf-8"

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
