######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
import uuid
from .base import Base

class Event(Base):
    __tablename__ = "events"

    eventID = Column(String(36), primary_key = True, default=lambda: str(uuid.uuid4()))
    organizerID = Column(String(36), ForeignKey("users.userID"), nullable=False)
    #categoryID = Column(String(36), ForeignKey("categories.categoryID"), default=lambda: str(uuid.uuid4()))
    #ticketTypes = Column(String(36), ForeignKey("ticketTypes.ticketTypeID"), default=lambda: str(uuid.uuid4()))

    title = Column(String(255))
    eventType = Column(String(50))
    venue = Column(String(50))
    address = Column(String(50))
    city = Column(String(50))
    country = Column(String(50))

    #GEOLOCATION
    latitude = Column(Float)
    longitude = Column(Float)

    startDateTime = Column(DateTime)
    endDateTime = Column(DateTime)
    capacity = Column(Integer)

    status = Column(String(50))
    description = Column(Text)   #πλήρης περιγραφή (η εκφώνηση δεν βάζει όριο μεγέθους)
    
    # media =