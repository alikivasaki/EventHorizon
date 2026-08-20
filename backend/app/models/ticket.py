######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, String, ForeignKey
import uuid
from .base import Base

class Ticket(Base):
    __tablename__ = "tickets"

    ticketID = Column(String(36), primary_key = True, default=lambda: str(uuid.uuid4()))

    ticketTypeID = Column(String(36), ForeignKey("ticketTypes.ticketTypeID"), default=lambda: str(uuid.uuid4()))
    bookingID = Column(String(36), ForeignKey("bookings.bookingID"), default=lambda: str(uuid.uuid4()))