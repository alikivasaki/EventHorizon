from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Float
from .base import Base

class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key = True)

    title = Column(String(255))
    category = Column(String(50))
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
    
    ticketTypes = Column(Integer, ForeignKey("ticketTypes.id"))

    # bookings = (μπορεί να προκύπτει από αναζήτηση σε πάνω επίπεδο)

    organizer = Column(String(50), ForeignKey("users.username"))

    status = Column(String(50))
    description = Column(String(255))
    
    # media =