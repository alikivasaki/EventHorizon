######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, String, Integer,  Float, ForeignKey
import uuid
from .base import Base

class TicketType(Base):
    __tablename__ = "ticketTypes"

    ticketTypeID = Column(String(36), primary_key = True, default=lambda: str(uuid.uuid4()))
    eventID = Column(String(36), ForeignKey("events.eventID"), default=lambda: str(uuid.uuid4()))

    name = Column(String(255))
    price = Column(Float)
    quantity = Column(Integer)   #total capacity
    available = Column(Integer)
