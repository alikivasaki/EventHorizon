######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, String, DateTime, ForeignKey, Float
import uuid
from .base import Base

class Booking(Base):
    __tablename__ = "bookings"

    bookingID = Column(String(36), primary_key = True, default=lambda: str(uuid.uuid4()))

    userID = Column(String(36), ForeignKey("users.userID"), default=lambda: str(uuid.uuid4()))
    eventID = Column(String(36), ForeignKey("events.eventID"), default=lambda: str(uuid.uuid4()))

    time = Column(DateTime)
    status = Column(String(50))
    totalCost = Column(Float)