######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, String, Boolean, Enum, Integer, Float
import uuid
from app.models.base import Base



class User(Base):
    __tablename__ = "users"

    #Declare the collumns (properties of users)
    ## Credentials
    user_id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))    #UUID

    username = Column(String(50), primary_key = True)   #username as primary key
    password = Column(String(50))
    
    name = Column(String(50))
    surname = Column(String(50))

    email = Column(String(50))
    phone = Column(String(20))   #maybe this would be better if String (+30 6969696969), για να πιάνει και χώρες όπως +391 κτλ

    address = Column(String(100))
    city = Column(String(50))
    country = Column(String(50))
    #GEOLOCATION
    latitude = Column(Float)
    longitude = Column(Float)

    vat = Column(String(20))   #αφμ

    # Statuses
    role = Column(String(20))    #admin/organizer/participant
    onBoarding_status = Column(Boolean)   #registration status
    

