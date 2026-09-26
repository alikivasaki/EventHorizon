"""
    Χρειάζεται κάθε Request το αντίστοιχο Response σε γενικές γραμμές (1-1)

    ΓΕΝΙΚΟΣ ΣΚΕΛΕΤΟΣ:
    - Requests
    - Responses
    - Endpoints (Register, Login etc)
"""

from datetime import datetime, timedelta
from uuid import uuid4
 
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import jwt
from pydantic import BaseModel, EmailStr, field_validator
from sqlalchemy.orm import Session
 
from ..dependencies import get_db
from ..core.security import hash_password, verify_password, create_access_token
from ..general_classes import GeoLocation
from ..models.user import User   


router = APIRouter(prefix="/auth", tags=["auth"])



#-----------------------------------------------------------
#   Κλάσεις (Requests και Reponses)
#-----------------------------------------------------------
# 1. Request για την Εγγραφή Νέου Χρήστη (Η φόρμα όπως θα είναι και στο frontend)
class RegisterRequest(BaseModel):
    # Credentials 
    username: str
    password: str

    # Ταυτότητα χρήστη
    name: str
    surname: str
    vat: str   # υποχρεωτικό (ΑΦΜ)

    # Επικοινωνία
    email: EmailStr
    phone: str   # υποχρεωτικό (τηλέφωνο επικοινωνίας, βλ. εκφώνηση)

    # Τοποθεσία
    city: str
    country: str
    address: str | None = None
    geolocation: GeoLocation | None = None

    # Το ΑΦΜ και το τηλέφωνο είναι υποχρεωτικά: δεν δεχόμαστε κενό ή μόνο κενά. Τα μέγιστα μήκη είναι
    # αυτά των στηλών (app/models/user.py), ώστε να μην κόβεται σιωπηλά η τιμή στη βάση.
    @field_validator("vat", "phone")
    @classmethod
    def required_and_short(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be empty")
        if len(value) > 20:
            raise ValueError("must be at most 20 characters")
        return value

    # ΓΕΝΙΚΕΣ ΣΗΜΕΙΩΣΕΙΣ
    # 1. το password confirmation θα γίνεται μέσω React (UI) επιτόπου
    # 2. Όσα έχουν None = None είναι προαιρετικά πεδία



# 3. Register (Response)
class RegisterResponse(BaseModel):
    userID: str
    message: str = "Registration submitted, pending Admin approval"


# 4. Login (Response)
class TokenResponse(BaseModel):
    access_token: str   #δημιουργείται μέσω security.py -> create_access_token (encoded)
    token_type: str = "bearer"


# 5. Availability (Request/Response) - live έλεγχος διαθεσιμότητας στη φόρμα εγγραφής
class AvailabilityRequest(BaseModel):
    username: str | None = None
    email: EmailStr | None = None   #στέλνεται στο body (όχι στο URL) για να μην καταγράφεται στα access logs


class AvailabilityResponse(BaseModel):
    username: bool | None = None    #True = διαθέσιμο, False = πιασμένο, None = δεν ζητήθηκε
    email: bool | None = None





#--------------------------------------------
#   Endpoints: /auth (prefix)
#--------------------------------------------
# A. POST /auth/register
@router.post(path="/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    # 1. ΑΚΡΑΙΕΣ ΠΕΡΙΠΤΩΣΕΙΣ (Ίδιο username ή ίδιο email (addition))
    if db.query(User).filter(User.username == body.username).first():   #query από τους Users, με κριτήριο User.username == bodyOfRequest.name
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already taken")
    if db.query(User).filter(User.email == body.email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already in use")

    # 2. Δημιουργία νέου χρήστη
    # (μετατροπή geolocation σε (Latitude, Longtitude) για εισαγωγή στην βάση)
    if body.geolocation is None:
        new_latitude = None
        new_longtitude = None
    else:
        new_latitude = body.geolocation.latitude
        new_longtitude = body.geolocation.longtitude

    newUser = User(
        userID =str(uuid4()),

        # Credentials
        username = body.username,
        hashed_password = hash_password(body.password),  

        # Ταυτότητα χρήστη
        name = body.name,
        surname = body.surname,
        vat = body.vat,

        # Επικοινωνία 
        email = body.email,
        phone = body.phone,

        # Τοποθεσία
        city = body.city,
        country = body.country,
        address = body.address,
        latitude = new_latitude,
        longtitude = new_longtitude,

        # Διαδικαστικά λογαριασμού
        onBoarding_status = "PENDING",   #απαιτείται έγκριση διαχειριστή
        isAdmin = False    #είναι απλός χρήστης
    )

    # 3. Εισαγωγή στην Βάση Δεδομένων
    db.add(newUser)
    db.commit()
    db.refresh(newUser)

    return RegisterResponse(userID = newUser.userID)



# B. POST /auth/login
# Σημείωση: Ο χρήστης κάνει login με Username:Password
@router.post(path="/login", response_model=TokenResponse)
def login(formData: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):    #OAuth2PasswordRequestForm από dependencies
    # 1. Ερώτημα στην Βάση Δεδομένων για τον συγκεκριμένο χρήστη της φόρμας του login
    user = db.query(User).filter(User.username == formData.username).first()    #username λόγω σημείωσης

    # 2. ΑΚΡΑΙΕΣ ΠΕΡΙΠΤΩΣΕΙΣ
    # Για περισσότερη ασφάλεια το μήνυμα του ελέγχου σωστού username και password αφορά και τα 2 μαζί (όχι σκέτο Λάθος Κωδικός) 
    if user is None or not verify_password(formData.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
            headers={"WWW-Authenticate": "Bearer"}   #για το OAuth2PasswordBearer
        )

    if user.onBoarding_status != "APPROVED":
        detail = "Account rejected" if user.onBoarding_status == "REJECTED" else "Account pending Admin approval"
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)

    # 3. Αν όλα πήγαν καλά (σωστά credentials + onBoarding_status == "APPROVED")
    token = create_access_token(user.userID)   #δημιουργία JWT token
    return TokenResponse(access_token= token)



# C. POST /auth/availability
# Μόνο ανάγνωση (χρησιμοποιεί POST ώστε το email να μην μπαίνει στο URL). Το POST /auth/register
# ελέγχει ξανά στο τέλος, γιατί η διαθεσιμότητα μπορεί να αλλάξει μεταξύ του ελέγχου και της υποβολής.
@router.post(path="/availability", response_model=AvailabilityResponse)
def check_availability(body: AvailabilityRequest, db: Session = Depends(get_db)):
    response = AvailabilityResponse()
    if body.username is not None:
        response.username = db.query(User).filter(User.username == body.username).first() is None
    if body.email is not None:
        response.email = db.query(User).filter(User.email == body.email).first() is None
    return response
