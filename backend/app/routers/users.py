"""
    Λειτουργίες προφίλ χρήστη
"""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import jwt
from pydantic import BaseModel, EmailStr, ConfigDict
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_current_user
from ..general_classes import GeoLocation, UserPublicDetailed

from ..models.user import User



router = APIRouter(prefix="/users", tags=["users"])



#-----------------------------------------------------------
#   REQUESTS
#-----------------------------------------------------------







#-----------------------------------------------------------
#   RESPONSES
#-----------------------------------------------------------
class UserProfile(BaseModel):
    # model_config = ConfigDict(from_attributes=True)   #behaves like SQLAlchemy User model / όταν επιστρέφω αντικείμενο τέτοιας κλάσης δε χρειάζεται να το κάνω χειροκίνητα πεδίο-πεδίο

    username: str
    #πρέπει με κάποιο τρόπο να μπει και το password στο παιχνίδι
    vat: str | None = None
    email: EmailStr
    phone: str | None = None 
    city: str
    country: str
    address: str | None = None 
    geolocation: GeoLocation | None = None





#-----------------------------------------------------------
#   ENDPOINTS
#-----------------------------------------------------------
#GET /users/my-profile
@router.get(path="/my-profile", response_model=UserProfile, status_code=status.HTTP_200_OK)
def myProfile(
    current_user: User = Depends(get_current_user),   #ίσως χρησιμοποιήσω αυτό αυτούσιο
    db: Session = Depends(get_db)
):
    #TODO έλεγχος για το ποιος το ζητάει (να μην είναι εξωτερικός και σκάσει με 500)
    # δεν ξέρω κι αν είναι απαραίτητο εφόσον παίρνεται από τον current_user

    # 0. Τα στοιχεία του χρήστη έχουν παρθεί από το current_user (token bearer, εφόσον το token είναι αντιστοιχισμένο στο userID, δεν θα μπορεί να το πάρει κάποιος άλλος)
    # 1. Μετατροπή (latitude, longtitude) -> Geolocation
    geo = GeoLocation(
        latitude= current_user.latitude,
        longtitude= current_user.longtitude
    )

    return UserProfile(
        username = current_user.username,
        vat = current_user.vat,
        email = current_user.email,
        phone = current_user.phone,
        city= current_user.city,
        country= current_user.country,
        address= current_user.address,
        geolocation= geo
    )




"""
    1. δεν θα μπορεί να κάνει τα πάντα από το UserPublicDetailed edit 
    ->θα αποφασίσω ποια
    
    2. Θα φτιαχτεί ξεχωριστό endpoint για αλλαγή password 
"""
