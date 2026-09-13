"""
    Το αρχείο αυτό θα χωριστεί potentially / θα μετονομαστεί  
    User Properties 
"""

from pydantic import BaseModel, EmailStr



class GeoLocation(BaseModel):
    latitude: float   #υποχρεωτικό
    longtitude: float   #υποχρεωτικό
    # υποχρεωτικά και τα 2 αν βάλει GeoLocation ο χρήστης


# Σύντομη Προεπισκόπηση Χρήστη
class UserPublic(BaseModel):
    # model_config = ConfigDict(from_attributes=True)   #behaves like SQLAlchemy User model

    userID: str
    username: str
    email: EmailStr
    onBoarding_status: str


# Λεπτομερείς Προεπισκόπηση Χρήστη
class UserPublicDetailed(UserPublic):
    city: str
    country: str
    vat: str | None = None
    phone: str | None = None 
    address: str | None = None 
    geolocation: GeoLocation | None = None








