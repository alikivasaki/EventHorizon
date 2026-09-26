"""
    Μηνύματα μεταξύ του διοργανωτή ενός event και των συμμετεχόντων του.

    Μια συζήτηση ορίζεται από το event και τον άλλο χρήστη (δεν έχει δικό της πίνακα).
    Permissions: JWT
"""
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, field_validator
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_current_user
from ..models.booking import Booking
from ..models.event import Event
from ..models.messages import Message
from ..models.user import User


router = APIRouter(prefix="/messages", tags=["messages"])

STATUS_PUBLISHED = "PUBLISHED"
MAX_TEXT_LENGTH = 2000


#-----------------------------------------------------------
#   REQUESTS
#-----------------------------------------------------------
# POST /messages REQUEST
class MessageCreate(BaseModel):
    eventID: str
    text: str
    # Ο συμμετέχων γράφει πάντα στον διοργανωτή, οπότε το πεδίο είναι προαιρετικό γι' αυτόν.
    # Ο διοργανωτής πρέπει να πει σε ποιον απαντά.
    toUserID: Optional[str] = None

    @field_validator("text")
    @classmethod
    def text_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("text must not be empty")
        if len(value) > MAX_TEXT_LENGTH:
            raise ValueError(f"text must be at most {MAX_TEXT_LENGTH} characters")
        return value


#-----------------------------------------------------------
#   RESPONSES
#-----------------------------------------------------------
class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    messageID: str
    eventID: str
    from_userID: str
    to_userID: str
    text: str
    sentAt: datetime
    isRead: bool


# Μια γραμμή του inbox: η τελευταία κίνηση μιας συζήτησης
class ConversationOut(BaseModel):
    eventID: str
    eventTitle: Optional[str]
    otherUserID: str
    otherUsername: Optional[str]
    iAmOrganizer: bool          # True: ο χρήστης είναι ο διοργανωτής του event, άρα ο άλλος είναι συμμετέχων
    lastMessage: str
    lastMessageAt: datetime
    lastFromMe: bool
    unreadCount: int


# GET /messages/conversations/{eventID}/{otherUserID} RESPONSE
class ThreadOut(BaseModel):
    eventID: str
    eventTitle: Optional[str]
    otherUserID: str
    otherUsername: Optional[str]
    iAmOrganizer: bool
    # Το isRead είναι όπως ήταν πριν ανοίξει η συζήτηση, ώστε το UI να ξεχωρίσει τα νέα.
    # Στα δικά μου μηνύματα δείχνει αν τα έχει διαβάσει ο άλλος.
    messages: List[MessageOut]


class UnreadCountOut(BaseModel):
    unread: int


#-----------------------------------------------------------
#   HELPERS
#-----------------------------------------------------------
def _get_event_or_404(db: Session, eventID: str) -> Event:
    event = db.query(Event).filter(Event.eventID == eventID).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


def _get_user_or_404(db: Session, userID: str) -> User:
    user = db.query(User).filter(User.userID == userID).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


def _has_booking(db: Session, eventID: str, userID: str) -> bool:
    return (
        db.query(Booking.bookingID)
        .filter(Booking.eventID == eventID, Booking.userID == userID)
        .first()
        is not None
    )


# Ποιος μπορεί να μιλήσει σε ποιον:
#   - ο συμμετέχων στον διοργανωτή: αν το event είναι δημοσιευμένο (ερώτηση πριν την αγορά)
#     ή αν έχει κάνει κράτηση (πχ ακυρωμένο event)
#   - ο διοργανωτής σε όποιον έχει κάνει κράτηση ή του έχει ήδη γράψει για αυτό το event
#   - κανένας άλλος συνδυασμός
def _check_can_message(db: Session, event: Event, sender: User, recipient: User) -> None:
    if sender.userID == recipient.userID:
        raise HTTPException(status_code=400, detail="You cannot message yourself")

    if sender.userID == event.organizerID:
        has_booking = _has_booking(db, event.eventID, recipient.userID)
        has_written = (
            db.query(Message.messageID)
            .filter(
                Message.eventID == event.eventID,
                Message.from_userID == recipient.userID,
                Message.to_userID == sender.userID,
            )
            .first()
            is not None
        )
        if not (has_booking or has_written):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only message users who booked this event or wrote to you about it",
            )
    elif recipient.userID == event.organizerID:
        # Τα μη δημοσιευμένα events δεν "υπάρχουν" για όσους δεν έχουν σχέση μαζί τους
        if event.status != STATUS_PUBLISHED and not _has_booking(db, event.eventID, sender.userID):
            raise HTTPException(status_code=404, detail="Event not found")
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Messages are only allowed between the organizer of an event and its participants",
        )


#-----------------------------------------------------------
#   ENDPOINTS
#-----------------------------------------------------------
# POST /messages
@router.post("", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
def send_message(
    body: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = _get_event_or_404(db, body.eventID)

    if body.toUserID is not None:
        recipient = _get_user_or_404(db, body.toUserID)
    elif current_user.userID == event.organizerID:
        raise HTTPException(status_code=400, detail="toUserID is required for the organizer of the event")
    else:
        recipient = _get_user_or_404(db, event.organizerID)

    _check_can_message(db, event, current_user, recipient)

    message = Message(
        eventID=event.eventID,
        from_userID=current_user.userID,
        to_userID=recipient.userID,
        text=body.text,
        sentAt=datetime.now(),
        isRead=False,
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    return message


# GET /messages/conversations   (inbox: η πιο πρόσφατη συζήτηση πρώτη)
@router.get("/conversations", response_model=List[ConversationOut])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    me = current_user.userID
    messages = (
        db.query(Message)
        .filter(or_(Message.from_userID == me, Message.to_userID == me))
        .order_by(Message.sentAt.desc())
        .all()
    )

    # Κάθε συζήτηση = (event, ο άλλος χρήστης). Τα μηνύματα έρχονται νεότερο->παλαιότερο,
    # άρα το πρώτο που βλέπουμε για κάθε κλειδί είναι το τελευταίο της συζήτησης.
    threads: dict[tuple[str, str], dict] = {}
    for m in messages:
        other = m.to_userID if m.from_userID == me else m.from_userID
        thread = threads.setdefault(
            (m.eventID, other),
            {"last": m, "unread": 0},
        )
        if m.to_userID == me and not m.isRead:
            thread["unread"] += 1

    event_ids = {event_id for event_id, _ in threads}
    user_ids = {other for _, other in threads}
    events = {
        e.eventID: e
        for e in db.query(Event).filter(Event.eventID.in_(event_ids)).all()
    } if event_ids else {}
    usernames = dict(
        db.query(User.userID, User.username).filter(User.userID.in_(user_ids)).all()
    ) if user_ids else {}

    return [
        ConversationOut(
            eventID=event_id,
            eventTitle=events[event_id].title if event_id in events else None,
            otherUserID=other,
            otherUsername=usernames.get(other),
            iAmOrganizer=event_id in events and events[event_id].organizerID == me,
            lastMessage=thread["last"].text,
            lastMessageAt=thread["last"].sentAt,
            lastFromMe=thread["last"].from_userID == me,
            unreadCount=thread["unread"],
        )
        for (event_id, other), thread in threads.items()
    ]


# GET /messages/conversations/{eventID}/{otherUserID}
# Επιστρέφει τη συζήτηση (παλαιότερο->νεότερο) και σημαίνει ως διαβασμένα τα μηνύματα που έλαβα.
# Αν δεν υπάρχουν μηνύματα αλλά μπορώ να ξεκινήσω συζήτηση, επιστρέφει κενή λίστα.
@router.get("/conversations/{eventID}/{otherUserID}", response_model=ThreadOut)
def get_conversation(
    eventID: str,
    otherUserID: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    me = current_user.userID
    event = _get_event_or_404(db, eventID)
    other = _get_user_or_404(db, otherUserID)

    messages = (
        db.query(Message)
        .filter(
            Message.eventID == eventID,
            or_(
                and_(Message.from_userID == me, Message.to_userID == other.userID),
                and_(Message.from_userID == other.userID, Message.to_userID == me),
            ),
        )
        .order_by(Message.sentAt.asc())
        .all()
    )
    if not messages:
        _check_can_message(db, event, current_user, other)

    # Το response φτιάχνεται πριν το update, ώστε να κρατήσει το isRead όπως ήταν
    thread = ThreadOut(
        eventID=eventID,
        eventTitle=event.title,
        otherUserID=other.userID,
        otherUsername=other.username,
        iAmOrganizer=event.organizerID == me,
        messages=[MessageOut.model_validate(m) for m in messages],
    )

    db.query(Message).filter(
        Message.eventID == eventID,
        Message.from_userID == other.userID,
        Message.to_userID == me,
        Message.isRead == False,  # noqa: E712
    ).update({Message.isRead: True}, synchronize_session=False)
    db.commit()

    return thread


# GET /messages/unread-count   (για το badge στο header)
@router.get("/unread-count", response_model=UnreadCountOut)
def unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    unread = (
        db.query(Message)
        .filter(Message.to_userID == current_user.userID, Message.isRead == False)  # noqa: E712
        .count()
    )
    return UnreadCountOut(unread=unread)
