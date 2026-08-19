from sqlalchemy import Column, String, Integer,  Float
from .base import Base

class TicketType(Base):
    __tablename__ = "ticketTypes"

    id = Column(Integer, primary_key = True)

    name = Column(String(255))
    price = Column(Float)
    quantity = Column(Integer)
    available = Column(Integer)
