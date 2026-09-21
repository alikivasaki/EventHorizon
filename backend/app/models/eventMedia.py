from sqlalchemy import Column, String, Integer, ForeignKey
import uuid
from .base import Base

class EventMedia(Base):
    __tablename__ = "eventMedia"

    mediaID = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    eventID = Column(String(36), ForeignKey("events.eventID"), nullable=False)

    url = Column(String(500), nullable=False)   #σχετικό path (π.χ. /images/events/x.svg) ή πλήρες URL
    position = Column(Integer, nullable=False, default=0)   #η πρώτη (0) είναι η φωτογραφία εξωφύλλου
