from fastapi import HTTPException, status
from jose import JWTError, jwt
from passlib.context import CryptContext

from datetime import datetime, timedelta, timezone

from .config import settings


# ---------------------------------------------------------------------------
# 1. Token creation (αντίστροφο του _decode_token)
# ---------------------------------------------------------------------------
def create_access_token(userID: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours= settings.ACCESS_TOKEN_EXPIRE_HOURS)  #current time + time frame until token expired
    payload = {"sub":userID, "exp": expire}   #subject: for who is reffering | expire
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)    #κρυπτογράφηση



# ---------------------------------------------------------------------------
# 2. Αποκωδικοποίηση JWT 
# ---------------------------------------------------------------------------
def _decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])   #αποκρυπτογράφηση (μπορεί να βγάλει error αν token-expired)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return payload




# ---------------------------------------------------------------------------
# 3. Password hashing
# ---------------------------------------------------------------------------
password_context = CryptContext(schemes="bcrypt", deprecated="auto")   


def hash_password(password: str) -> str:  #(τι παίρνει και τι επιστρέφει)
    return password_context.hash(password)     # γίνεται insert στην db μέσω register


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return password_context.verify(plain_password, hashed_password)   #σύγκριση
