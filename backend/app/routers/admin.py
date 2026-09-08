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


router = APIRouter(prefix="/admin", tags=["admin"])   #δίνει το prefix στα endpoints


# REQUESTS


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

#--------------------------------------------
#   Endpoints: /admin (prefix)
#--------------------------------------------
# A. OPERATIONS ΕΠΙ USERS (εξαιρούνται οι admin users)
# 1. GET /admin/users   (παίρνει όλους τους χρήστες από την βάση)
@router.get(path="/users", response_model=AllUsersResponse, status_code=status.HTTP_200_OK)
def users(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    # 1. Query από db για να πάρουμε όλους τους χρήστες πέραν των admins
    allUsers = db.query(User).filter(User.isAdmin == False).all()   #για όσους χρήστες δεν είναι admins

    total = query.count(allUsers)

    return AllUsersResponse(all_users = allUsers, total = total)




# Θα μπει ξεχωριστό endpoint για onBoarding_status = pending
# θα μπει ξεχωριστό endpoint για να μπορεί να δει τους υπόλοιπους admin users χωρίς να μπορεί να δει τις λεπτομέρειές τους