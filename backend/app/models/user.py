######################################################################
#   COMPLETED
#
######################################################################
from sqlalchemy import Column, String, Boolean, Enum, Integer, Float
from app.models.base import Base


class User(Base):
    __tablename__ = "users"

    #Declare the collumns (properties of users)
    ## Credentials
    username = Column(String(50), primary_key = True)   #username as primary key
    password = Column(String(50))
    

    email = Column(String(50))
    phone = Column(String(20))   #maybe this would be better if String (+30 6969696969), για να πιάνει και χώρες όπως +391 κτλ
    address = Column(String(100))
    city = Column(String(50))
    country = Column(String(50))

    #GEOLOCATION
    latitude = Column(Float)
    longitude = Column(Float)

    afm = Column(Integer)   #να το δω με το μέγεθος γιατί μπορεί να δημιουργήσει θέμα

    # Statuses
    isAdmin = Column(Boolean)
    onBoarding_status = Column(Boolean)   #registration status
    

