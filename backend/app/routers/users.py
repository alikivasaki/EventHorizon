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
# PATCH /users/my-profile/{editElement} REQUEST
class editElement(BaseModel):
    username: str | None = None
    email: EmailStr | None = None
    phone: str | None = None 
    city: str | None = None
    country: str | None = None
    address: str | None = None 
    geolocation: GeoLocation | None = None



#-----------------------------------------------------------
#   RESPONSES
#-----------------------------------------------------------
# GET /users/my-profile RESPONSE
class UserProfile(BaseModel):
    # model_config = ConfigDict(from_attributes=True)   #behaves like SQLAlchemy User model / όταν επιστρέφω αντικείμενο τέτοιας κλάσης δε χρειάζεται να το κάνω χειροκίνητα πεδίο-πεδίο

    username: str | None = None
    #πρέπει με κάποιο τρόπο να μπει και το password στο παιχνίδι
    vat: str | None = None
    email: EmailStr
    phone: str | None = None 
    city: str
    country: str
    address: str | None = None 
    geolocation: GeoLocation | None = None


# PATCH /users/my-profile    /username, /country etc
# Αυτό το Response model επιτρέπει επεκτασιμότητα για το μέλλον
# πχ άμα θέλω να φτιάξω ιστορικό (να το βάλω στο README pdf)
class editedProfile_Response(BaseModel):
    userID: str
    editedElement: str
    oldElement: str | GeoLocation
    changedElement: str | GeoLocation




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



#PATCH /users/my-profile   /username, /email etc
# ΠΡΟΣΟΧΗ: ΜΠΟΡΕΙ ΝΑ ΕΧΕΙ ΘΕΜΑ ΤΟ ADDRESS, GEOLOCATION κτλ αν αλλάζουν ένα ένα 
# TODO: Να βγάλω όλα τα elements, old, changed και να το απλοποιήσω γιατί μου δυσλειτουργεί
@router.patch(path="/my-profile", response_model=editedProfile_Response,status_code=status.HTTP_200_OK)   #ίσως να του λείπει το response_model
def editProfile(
    body: editElement,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # 1. Πρέπει να δούμε ποιο στοιχείο θέλει να αλλαχθεί 
    if body.username is not None:   #username edited
        element = "username"
        old = current_user.username
        current_user.username = body.username   #η βασική λειτουργία
        changed = current_user.username 

    if body.email is not None:   #email edited
        element = "email"
        old = current_user.email
        current_user.email = body.email    #η βασική λειτουργία
        changed = current_user.email

    if body.phone is not None:   #phone edited
        element = "phone"
        old = current_user.phone
        current_user.phone = body.phone    #η βασική λειτουργία
        changed = current_user.phone

    if body.address is not None:    #address edited
        element = "address"
        old = current_user.address
        current_user.address = body.address    #η βασική λειτουργία
        changed = current_user.address

    if body.city is not None:    #city edited 
        element = "city"
        old = current_user.city
        current_user.city = body.city   #η βασική λειτουργία
        changed = current_user.city

    if body.country is not None:   #country edited
        element = "country"
        old = current_user.country
        current_user.country = body.country   #η βασική λειτουργία
        changed = current_user.country

    if body.geolocation is not None:
        element = "geolocation"
        old = GeoLocation(
            latitude=current_user.latitude,
            longtitude=current_user.longtitude
        )

        # Μετατροπή GeoLocation -> (latitude, longtitude)
        newLatitude = body.geolocation.latitude
        newLongtitude = body.geolocation.longtitude

        # Εισαγωγή (latitude, longtitude) στον current_user
        current_user.latitude = newLatitude
        current_user.longtitude = newLongtitude

        # Δημιουργία Geolocation από (latitude,longtitude)
        changed = GeoLocation(
            latitude=newLatitude, 
            longtitude=newLongtitude
        )


    # 2. Put it back in the database
    db.commit()
    db.refresh(current_user)


    # 3. Return endpoint response
    return editedProfile_Response(
        userID = current_user.userID,
        editedElement= element,
        oldElement = old,
        changedElement= changed
    )
    

    




# """
    # 1. δεν θα μπορεί να κάνει τα πάντα από το UserPublicDetailed edit 
    # ->θα αποφασίσω ποια
    # 
    # 2. Θα φτιαχτεί ξεχωριστό endpoint για αλλαγή password 
# """
