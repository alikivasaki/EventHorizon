"""
    Το αρχείο αυτό θα χωριστεί potentially / θα μετονομαστεί  
    User Properties 
"""

from pydantic import BaseModel, ConfigDict, EmailStr



class GeoLocation(BaseModel):
    latitude: float   #υποχρεωτικό
    longtitude: float   #υποχρεωτικό
    # υποχρεωτικά και τα 2 αν βάλει GeoLocation ο χρήστης


# (latitude, longtitude) του User -> GeoLocation, ή None αν ο χρήστης δεν έχει δώσει τοποθεσία
def geolocation_of(user) -> GeoLocation | None:
    if user.latitude is None or user.longtitude is None:
        return None
    return GeoLocation(latitude=user.latitude, longtitude=user.longtitude)


# Σύντομη Προεπισκόπηση Χρήστη
class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)   #behaves like SQLAlchemy User model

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








