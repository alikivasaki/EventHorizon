#JUNCTION TABLE (ενδιάμεσος)
from sqlalchemy import Column, String, Boolean, Enum, ForeignKey
from app.models.base import Base
import uuid


class EventCategory(Base):
    __tablename__ = "eventCategories"

    eventID = Column(String(36), ForeignKey("events.eventID"), primary_key=True)
    categoryID = Column(String(36), ForeignKey("categories.categoryID"), primary_key=True)
