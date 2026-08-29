from pydantic import BaseModel

class GeoLocation(BaseModel):
    latitude: float   #υποχρεωτικό
    longtitude: float   #υποχρεωτικό
    # υποχρεωτικά και τα 2 αν βάλει GeoLocation ο χρήστης