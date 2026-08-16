from sqlalchemy import Column, Integer, String

class TicketType(Base):
    __tablename__ = "ticketTypes"

    id = Column(Integer, primary_key = true)

    name = Column(String(255))
    price = Column(Float)
    quantity = Column(Integer)
    available = Column(Integer)
