######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, String, Boolean, Enum, ForeignKey
from app.models.base import Base
import uuid

class Category(Base):
    __tablename__ = "categories"

    categoryID = Column(String(255), primary_key=True, default=lambda: str(uuid.uuid4()))    #UUID
    #eventID = Column(String(36), ForeignKey("events.eventID"), default=lambda: str(uuid.uuid4()))
    
    name = Column(String(50), unique=True, nullable=False)