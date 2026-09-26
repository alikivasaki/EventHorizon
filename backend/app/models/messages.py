######################################################################
#   Messaging System (COMPLETED)
#
#   Μια "συζήτηση" δεν έχει δικό της πίνακα: ορίζεται από το event και τον άλλο χρήστη
#   (διοργανωτής <-> συμμετέχων), δηλαδή από τα (eventID, from_userID, to_userID) των μηνυμάτων.
######################################################################
from datetime import datetime

from sqlalchemy import Column, String, Boolean, Text, DateTime, ForeignKey, Index
from sqlalchemy.dialects import mysql
import uuid
from app.models.base import Base

class Message(Base):
    __tablename__ = "messages"

    messageID = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))    #UUID
    eventID = Column(String(36), ForeignKey("events.eventID"), nullable=False)
    from_userID = Column(String(36), ForeignKey("users.userID"), nullable=False)   #sender
    to_userID = Column(String(36), ForeignKey("users.userID"), nullable=False)    #receiver
    text = Column(Text, nullable=False)
    # fsp=6: μικροδευτερόλεπτα, ώστε δύο μηνύματα μέσα στο ίδιο δευτερόλεπτο να κρατούν τη σειρά τους
    sentAt = Column(DateTime().with_variant(mysql.DATETIME(fsp=6), "mysql"), nullable=False, default=datetime.now)
    isRead = Column(Boolean, nullable=False, default=False)

    __table_args__ = (
        Index("ix_messages_to_isRead", "to_userID", "isRead"),   #πλήθος αδιάβαστων
        Index("ix_messages_thread", "eventID", "from_userID", "to_userID"),   #φόρτωση συζήτησης
    )
