######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, String, Boolean, Enum, Integer, Float
import uuid
from app.models.base import Base



class User(Base):
    __tablename__ = "users"

    # User ID
    userID = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))    #UUID

    # Credentials
    username = Column(String(255))
    hashed_password = Column(String(255))

    # Personal Info
    name = Column(String(50))
    surname = Column(String(50))

    # Contact
    email = Column(String(50))
    phone = Column(String(20))   #maybe this would be better if String (+30 6969696969), για να πιάνει και χώρες όπως +391 κτλ

    # User Location
    address = Column(String(100))
    city = Column(String(50))
    country = Column(String(50))

    #(geolocation)
    latitude = Column(Float)
    longtitude = Column(Float)

    # Civil Number
    vat = Column(String(20))   #αφμ

    # Account Statuses
    isAdmin = Column(Boolean)   
    onBoarding_status = Column(String(20))   #registration status
    

