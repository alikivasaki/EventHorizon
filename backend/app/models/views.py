######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, String, ForeignKey
import uuid
from .base import Base

class Views(Base):
    __tablename__ = "views"

    viewID = Column(String(36), primary_key = True, default=lambda: str(uuid.uuid4()))

    userID = Column(String(36), ForeignKey("users.userID"), nullable=False)
    eventID = Column(String(36), ForeignKey("events.eventID"), nullable=False)

