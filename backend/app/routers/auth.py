"""
    (Θα κοιτάξω μετέπειτα τι γίνεται με τα imports)
    Χρειάζεται κάθε Request το αντίστοιχο Response (1-1)
    
"""

from datetime import datetime, timedelta
from uuid import uuid4
 
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import jwt
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
 
from ..dependencies import get_db, SECRET_KEY, ALGORITHM
from ..general_classes import GeoLocation
from ..models.user import User   #ίσως να μπορούσε εδώ να μπει και το init (?)


############################################################
#
#   Κλάσεις (Requests και Reponses)
#
############################################################
# 1. Request για την Εγγραφή Νέου Χρήστη (Η φόρμα όπως θα είναι και στο frontend)
class RegisterRequest(BaseModel):
    # Credentials 
    username: str
    password: str

    # Ταυτότητα χρήστη
    name: str
    surname: str
    vat: str | None = None  

    # Επικοινωνία
    email: EmailStr
    phone: str   

    # Τοποθεσία
    city: str
    country: str
    address: str | None = None
    geolocation: GeoLocation | None = None

    # ΓΕΝΙΚΕΣ ΣΗΜΕΙΩΣΕΙΣ
    # 1. το password confirmation θα γίνεται μέσω React (UI) επιτόπου
    # 2. Όσα έχουν None = None είναι προαιρετικά πεδία


# 2. Login (REQUEST)
class LoginRequest(BaseModel):
    username: str
    password: str


# 3. Register (Response)
class RegisterResponse(BaseModel):
    username: str
    message: str = "Registration submitted, pending Admin approval"


# 4. Login (Response)
class TokenResponse(BaseModel):
    accessToken: str   #δημιουργείται μέσω security.py -> create_access_token (encoded)
    tokenType: str = "bearer"




    




