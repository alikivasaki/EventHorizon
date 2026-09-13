'''
    Permissions: JWT + ADMIN
'''
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import jwt
from pydantic import BaseModel, EmailStr, ConfigDict
from sqlalchemy.orm import Session, query
 
from ..dependencies import get_db, require_admin, User
from ..general_classes import GeoLocation

from ..models.user import User

router = APIRouter(prefix="/admin", tags=["admin"])   #δίνει το prefix στα endpoints


#--------------------------------------------
#   Request Models
#--------------------------------------------
# Για το PATCH /users/{userID}/onBoarding_status
# Ο admin πρέπει να κάνει την ενέργεια απόρριψης/αποδοχής, άρα χρειάζεται αυτό το αίτημα
class ManageOnBoardingStatus_Request(BaseModel):
    approved: bool    #εγκρίθηκε/απορρίφθηκε



#--------------------------------------------
#   Response Models
#--------------------------------------------
# Helper Class για Response Model : Για τα GET /admin/users 
#
# Στόχος των UserPublic + UserPublicDetail είναι να μην κάνουν expose ευαίσθητες πληροφορίες (πχ hashed_password)
# Στο UserPublic μπαίνουν οι πολύ στοιχείωδεις πληροφορίες
class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)   #behaves like SQLAlchemy User model

    userID: str
    username: str
    email: EmailStr
    onBoarding_status: str


# RESPONSE MODEL: GET /admin/user/{userID} 
# Οι λεπτομερείς πληροφορίες για τον χρήστη που δεν περιλαμβάνει το UserPublic
class UserPublicDetailed(UserPublic):
    city: str
    country: str
    vat: str | None = None
    phone: str | None = None 
    address: str | None = None 
    geolocation: GeoLocation | None = None


# RESPONSE MODEL: GET /admin/users
# Λίστα όλων των Users (με metadata)
class AllUsersResponse(BaseModel):
    all_users: list[UserPublic]
    total: int


# RESPONSE MODEL: ΓΙΑ ΤΟ PATCH /users/{userID}/onBoarding_status
class OnBoardingStatus_Response(BaseModel):
    userID: str
    onBoarding_status: str

#--------------------------------------------
#   Endpoints: /admin (prefix)
#--------------------------------------------
# A. OPERATIONS ΕΠΙ USERS (εξαιρούνται οι admin users)
# 1. GET /admin/users   (παίρνει όλους τους χρήστες από την βάση)
@router.get(path="/users", response_model=AllUsersResponse, status_code=status.HTTP_200_OK)
def users(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    # 1. Query από db για να πάρουμε όλους τους χρήστες πέραν των admins
    allUsers = db.query(User).filter(User.isAdmin == False).all()   #για όσους χρήστες δεν είναι admins

    total = len(allUsers)

    return AllUsersResponse(all_users = allUsers, total = total)




@router.get(path="/users/{userID}", response_model=UserPublicDetailed, status_code=status.HTTP_200_OK)
def userDetails(
    userID: str,    #just itself - το παίρνει από το FastAPI (TODO:να το κοιτάξω περισσότερο)
    admin: User = Depends(require_admin),  #admin permission
    db: Session = Depends(get_db)
):
    # 1. Πραγματοποιούμε ερώτημα στην βάση για να πάρουμε τον συγκεκριμένο χρήστη
    user = db.query(User).filter(User.userID == userID).first()   #query με βάση το συγκεκριμένο userID

    # Αν έγινε το query και ο user δεν βρέθηκε
    if user is None:
        raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="User not found"
    )

    # 2. Επιστρέφουμε τα UserPublicDetailed (όλο το user \-hashed_password, isAdmin)
    # Χρειάζονται μια μετατροπή (latitude, longtitude) -> Geolocation

    # Έχουν δοθεί συντεταγμένες (ΠΡΟΣΟΧΗ: ΑΥΤΟ ISOS ΧΡΕΙΆΖΕΤΑΙ ΦΤΙΑΞIΜO)
    if user.latitude is not None and user.longtitude is not None:
        geo = GeoLocation(
            latitude = user.latitude, 
            longtitude = user.longtitude
        )
    # else:
    #     geo = None     #TODO: Να το κοιτάξω αυτό γιατί μπορεί να σκάσει σε πολλές περιπτώσεις

    return UserPublicDetailed(
        userID = user.userID, 
        username = user.username,
        email = user.email,
        phone = user.phone,
        vat = user.vat,
        address= user.address,
        city = user.city,
        country = user.country,
        geolocation = geo,
        onBoarding_status= user.onBoarding_status
    )




# PATCH /admin/users/{userID}/onBoarding_status
# Approve/Reject onBoarding of a user
# Πρέπει να παίρνει τον συγκεκριμένο user
@router.patch(path="/users/{userID}/onBoarding_status", response_model= OnBoardingStatus_Response, status_code=status.HTTP_200_OK)
def edit_onBoarding_status(
        userID: str, 
        body: ManageOnBoardingStatus_Request,
        admin: User = Depends(require_admin), 
        db: Session = Depends(get_db)
    ):

    # 1. Παίρνουμε τον χρήστη με ερώτημα από την βάση
    user = db.query(User).filter(User.userID == userID).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    # 2. Update του onBoarding_status
    if body.approved: 
        user.onBoarding_status = "APPROVED"
    else:
        user.onBoarding_status = "REJECTED"

    # 3. Push στην βάση δεδομένων
    db.commit()
    db.refresh(user)
    

    # 4. Επιστροφή reponse
    return OnBoardingStatus_Response(
        userID = user.userID,
        onBoarding_status = user.onBoarding_status,
    )



# Θα μπει ξεχωριστό endpoint για onBoarding_status = pending
# απλά για φίλτρα να δω αν θα βολέψει, αλλά βασικά ίσως με βόλευε να ήταν /admin/users/admins