"""
    Λειτουργίες προφίλ χρήστη
"""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import jwt
from pydantic import BaseModel, EmailStr, ConfigDict, Field, field_validator
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_current_user
from ..general_classes import GeoLocation, UserPublicDetailed, geolocation_of

from ..models.user import User



router = APIRouter(prefix="/users", tags=["users"])



#-----------------------------------------------------------
#   REQUESTS
#-----------------------------------------------------------
# PATCH /users/my-profile/{editElement} REQUEST
# Τα πεδία που στέλνονται αλλάζουν, όσα λείπουν μένουν όπως είναι. Τα μέγιστα μήκη είναι των στηλών (models/user.py)
# και κανένα πεδίο δεν γίνεται κενό (το τηλέφωνο, η πόλη και η χώρα είναι υποχρεωτικά από την εγγραφή).
class editElement(BaseModel):
    username: str | None = Field(default=None, min_length=1, max_length=255)
    email: EmailStr | None = Field(default=None, max_length=50)
    phone: str | None = Field(default=None, min_length=1, max_length=20)
    city: str | None = Field(default=None, min_length=1, max_length=50)
    country: str | None = Field(default=None, min_length=1, max_length=50)
    address: str | None = Field(default=None, min_length=1, max_length=100)
    geolocation: GeoLocation | None = None

    @field_validator("username", "phone", "city", "country", "address", mode="before")
    @classmethod
    def strip_text(cls, value):
        return value.strip() if isinstance(value, str) else value



#-----------------------------------------------------------
#   RESPONSES
#-----------------------------------------------------------
# GET /users/my-profile RESPONSE
class UserProfile(BaseModel):
    # model_config = ConfigDict(from_attributes=True)   #behaves like SQLAlchemy User model / όταν επιστρέφω αντικείμενο τέτοιας κλάσης δε χρειάζεται να το κάνω χειροκίνητα πεδίο-πεδίο

    userID: str   #το frontend το χρειάζεται για να ξέρει ποια events/μηνύματα είναι δικά του
    username: str | None = None
    name: str | None = None
    surname: str | None = None
    #πρέπει με κάποιο τρόπο να μπει και το password στο παιχνίδι
    vat: str | None = None
    email: EmailStr
    phone: str | None = None 
    city: str
    country: str
    address: str | None = None 
    geolocation: GeoLocation | None = None
    isAdmin: bool = False   #το frontend το χρησιμοποιεί για να δείξει το admin panel (ο έλεγχος πρόσβασης γίνεται στο backend μέσω require_admin)


# PATCH /users/my-profile
# Λίστα με όλες τις αλλαγές που έγιναν (επιτρέπει επεκτασιμότητα, πχ ιστορικό αλλαγών)
class ProfileChange(BaseModel):
    element: str
    old: str | GeoLocation | None = None
    new: str | GeoLocation


class editedProfile_Response(BaseModel):
    userID: str
    changes: list[ProfileChange]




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
    # 1. Μετατροπή (latitude, longtitude) -> Geolocation (None αν δεν έχει δώσει τοποθεσία)
    geo = geolocation_of(current_user)

    return UserProfile(
        userID = current_user.userID,
        username = current_user.username,
        name = current_user.name,
        surname = current_user.surname,
        vat = current_user.vat,
        email = current_user.email,
        phone = current_user.phone,
        city= current_user.city,
        country= current_user.country,
        address= current_user.address,
        geolocation= geo,
        isAdmin = bool(current_user.isAdmin)
    )



#PATCH /users/my-profile
# Μπορεί να αλλάξει ένα ή περισσότερα πεδία μαζί, το response επιστρέφει όλες τις αλλαγές
@router.patch(path="/my-profile", response_model=editedProfile_Response, status_code=status.HTTP_200_OK)
def editProfile(
    body: editElement,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # 1. Ακραίες περιπτώσεις
    # a. Δεν στάλθηκε κανένα πεδίο
    if not body.model_dump(exclude_none=True):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update")

    # b. Το username / email ανήκει ήδη σε άλλον χρήστη
    if body.username is not None and db.query(User).filter(
        User.username == body.username, User.userID != current_user.userID
    ).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already taken")
    if body.email is not None and db.query(User).filter(
        User.email == body.email, User.userID != current_user.userID
    ).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use")

    # 2. Εφαρμογή αλλαγών (κρατάμε παλιά και νέα τιμή για το response)
    changes: list[ProfileChange] = []

    for element in ("username", "email", "phone", "address", "city", "country"):
        new = getattr(body, element)
        if new is None:
            continue
        changes.append(ProfileChange(element=element, old=getattr(current_user, element), new=new))
        setattr(current_user, element, new)

    if body.geolocation is not None:
        changes.append(ProfileChange(
            element="geolocation",
            old=geolocation_of(current_user),
            new=body.geolocation
        ))
        # Μετατροπή GeoLocation -> (latitude, longtitude)
        current_user.latitude = body.geolocation.latitude
        current_user.longtitude = body.geolocation.longtitude

    # 3. Put it back in the database
    db.commit()
    db.refresh(current_user)

    # 4. Return endpoint response
    return editedProfile_Response(userID=current_user.userID, changes=changes)







# """
    # 1. δεν θα μπορεί να κάνει τα πάντα από το UserPublicDetailed edit 
    # ->θα αποφασίσω ποια
    # 
    # 2. Θα φτιαχτεί ξεχωριστό endpoint για αλλαγή password 
# """
