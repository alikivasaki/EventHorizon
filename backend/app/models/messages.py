######################################################################
#   Messaging System (COMPLETED)
#
######################################################################
from sqlalchemy import Column, String, Boolean, Enum, Integer, Float, Text, Datetime, ForeignKey
import uuid
from app.models.base import Base

class Message(Base):
    __tablename__ = "messages"

    messageID = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))    #UUID
    eventID = Column(String(36), ForeignKey("events.eventID"))
    from_userID = Column(String(36), ForeignKey("users.userID"))   #sender
    to_userID = Column(String(36), ForeignKey("users.userID"))    #receiver
    text = Column(Text)
    sentAt = Column(Datetime)
    isRead = Column(Boolean)