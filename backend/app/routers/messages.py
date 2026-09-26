"""
    Messaging μεταξύ διοργανωτή και συμμετεχόντων (σημείο 10 της εκφώνησης).

    - Η επικοινωνία επιτρέπεται ΜΟΝΟ μετά από κράτηση: ο ένας από τους δύο είναι ο διοργανωτής της
      εκδήλωσης και ο άλλος έχει κάνει κράτηση σε αυτήν.
    - Τα μηνύματα οργανώνονται σε καταλόγους Εισερχόμενα (/inbox) και Απεσταλμένα (/sent).
    - Ένδειξη νέων μηνυμάτων: isRead ανά μήνυμα και /unread-count για το header.
    - Οι χρήστες διαγράφουν μηνύματα από τους καταλόγους ΤΟΥΣ. Ο άλλος χρήστης δεν επηρεάζεται.
      Όταν το έχουν διαγράψει και οι δύο, η γραμμή σβήνεται οριστικά.

    Permissions: JWT
"""
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_current_user
from ..models.booking import Booking
from ..models.event import Event
from ..models.messages import Message
from ..models.user import User


router = APIRouter(prefix="/messages", tags=["messages"])

MAX_TEXT_LENGTH = 2000


#-----------------------------------------------------------
#   REQUESTS
#-----------------------------------------------------------
# POST /messages REQUEST
class MessageCreate(BaseModel):
    eventID: str
    text: str
    # Ο συμμετέχων γράφει πάντα στον διοργανωτή, οπότε το πεδίο είναι προαιρετικό γι' αυτόν.
    # Ο διοργανωτής πρέπει να πει σε ποιον γράφει.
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
    messageID: str
    eventID: str
    eventTitle: Optional[str] = None
    from_userID: str
    fromUsername: Optional[str] = None
    to_userID: str
    toUsername: Optional[str] = None
    text: str
    sentAt: datetime
    isRead: bool


class UnreadCountOut(BaseModel):
    unread: int


#-----------------------------------------------------------
#   HELPERS
#-----------------------------------------------------------
def _to_out(messages: List[Message], db: Session) -> List[MessageOut]:
    """Message (ORM) -> MessageOut, με ένα query ανά σχετικό πίνακα για όλα τα μηνύματα μαζί."""
    if not messages:
        return []
    user_ids = {m.from_userID for m in messages} | {m.to_userID for m in messages}
    usernames = dict(db.query(User.userID, User.username).filter(User.userID.in_(user_ids)).all())
    titles = dict(
        db.query(Event.eventID, Event.title).filter(Event.eventID.in_({m.eventID for m in messages})).all()
    )
    return [
        MessageOut(
            messageID=m.messageID,
            eventID=m.eventID,
            eventTitle=titles.get(m.eventID),
            from_userID=m.from_userID,
            fromUsername=usernames.get(m.from_userID),
            to_userID=m.to_userID,
            toUsername=usernames.get(m.to_userID),
            text=m.text,
            sentAt=m.sentAt,
            isRead=m.isRead,
        )
        for m in messages
    ]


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


# Ποιος μπορεί να μιλήσει σε ποιον: ο διοργανωτής της εκδήλωσης και όσοι έχουν κάνει κράτηση σε αυτήν.
# Μια κράτηση που σημάνθηκε CANCELLED (λόγω ακύρωσης της εκδήλωσης) μετράει, ώστε να μπορεί ο χρήστης να απαντήσει.
def _check_can_message(db: Session, event: Event, sender: User, recipient: User) -> None:
    if sender.userID == recipient.userID:
        raise HTTPException(status_code=400, detail="You cannot message yourself")

    if sender.userID == event.organizerID:
        if not _has_booking(db, event.eventID, recipient.userID):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only message users who have booked this event",
            )
    elif recipient.userID == event.organizerID:
        if not _has_booking(db, event.eventID, sender.userID):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can message the organizer only after booking this event",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Messages are only allowed between the organizer of an event and users who booked it",
        )


# Το μήνυμα, αν ανήκει στον χρήστη (αποστολέας ή παραλήπτης) και δεν το έχει διαγράψει από τον κατάλογό του.
# Διαφορετικά 404, ώστε να μη φαίνεται καν ότι υπάρχει.
def _get_own_message(db: Session, messageID: str, user: User) -> Message:
    message = db.query(Message).filter(Message.messageID == messageID).first()
    visible = message is not None and (
        (message.from_userID == user.userID and not message.deletedBySender)
        or (message.to_userID == user.userID and not message.deletedByRecipient)
    )
    if not visible:
        raise HTTPException(status_code=404, detail="Message not found")
    return message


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
    return _to_out([message], db)[0]


# GET /messages/inbox   (Εισερχόμενα, το νεότερο πρώτο, με isRead ανά μήνυμα)
@router.get("/inbox", response_model=List[MessageOut])
def inbox(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    messages = (
        db.query(Message)
        .filter(Message.to_userID == current_user.userID, Message.deletedByRecipient == False)  # noqa: E712
        .order_by(Message.sentAt.desc())
        .all()
    )
    return _to_out(messages, db)


# GET /messages/sent   (Απεσταλμένα, το νεότερο πρώτο)
@router.get("/sent", response_model=List[MessageOut])
def sent(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    messages = (
        db.query(Message)
        .filter(Message.from_userID == current_user.userID, Message.deletedBySender == False)  # noqa: E712
        .order_by(Message.sentAt.desc())
        .all()
    )
    return _to_out(messages, db)


# GET /messages/unread-count   (ένδειξη νέων μηνυμάτων, για το header)
@router.get("/unread-count", response_model=UnreadCountOut)
def unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    unread = (
        db.query(Message)
        .filter(
            Message.to_userID == current_user.userID,
            Message.isRead == False,  # noqa: E712
            Message.deletedByRecipient == False,  # noqa: E712
        )
        .count()
    )
    return UnreadCountOut(unread=unread)


# GET /messages/{messageID}   (χωρίς παρενέργειες: δεν σημαίνει το μήνυμα ως διαβασμένο)
@router.get("/{messageID}", response_model=MessageOut)
def get_message(
    messageID: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _to_out([_get_own_message(db, messageID, current_user)], db)[0]


# PATCH /messages/{messageID}/read   (μόνο ο παραλήπτης)
@router.patch("/{messageID}/read", response_model=MessageOut)
def mark_read(
    messageID: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = _get_own_message(db, messageID, current_user)
    if message.to_userID != current_user.userID:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the recipient can mark a message as read")
    if not message.isRead:
        message.isRead = True
        db.commit()
        db.refresh(message)
    return _to_out([message], db)[0]


# DELETE /messages/{messageID}   (διαγραφή από τον κατάλογο του χρήστη, Εισερχόμενα ή Απεσταλμένα)
@router.delete("/{messageID}", status_code=status.HTTP_204_NO_CONTENT)
def delete_message(
    messageID: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = _get_own_message(db, messageID, current_user)
    if message.from_userID == current_user.userID:
        message.deletedBySender = True
    if message.to_userID == current_user.userID:
        message.deletedByRecipient = True

    # Όταν το έχουν διαγράψει και οι δύο πλευρές, δεν χρειάζεται να μείνει
    if message.deletedBySender and message.deletedByRecipient:
        db.delete(message)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
