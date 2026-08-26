"""
dependencies.py

Κοινά FastAPI dependencies για auth / db / ownership checks.
Βασισμένο στο schema: users.userID, users.role ('admin' | 'user'), events.organizerID.
"""

import os
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from core.database import SessionLocal  # άσε το όπως το έχεις ήδη ορίσει (engine/session setup)
from models import User, Event      # τα SQLAlchemy models σου

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
SECRET_KEY = os.environ["JWT_SECRET_KEY"]  # ΠΟΤΕ hardcoded — βάλτο σε .env
ALGORITHM = "HS256"

# tokenUrl δείχνει στο login endpoint σου (μόνο για το OpenAPI docs / Swagger "Authorize")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login", auto_error=False)


# ---------------------------------------------------------------------------
# Database session
# ---------------------------------------------------------------------------
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Αποκωδικοποίηση JWT (κοινό helper, δεν είναι dependency από μόνο του)
# ---------------------------------------------------------------------------
def _decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return payload


# ---------------------------------------------------------------------------
# JWT — υποχρεωτικό (endpoints με Auth = "JWT")
# ---------------------------------------------------------------------------
def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    if token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = _decode_token(token)
    user_id: Optional[str] = payload.get("sub")
    if user_id is None:
        raise HTTPException(status_code=401, detail="Invalid token payload")

    user = db.query(User).filter(User.userID == user_id).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")

    # onBoarding_status == False σημαίνει "εκκρεμεί έγκριση admin"
    # -> ένας pending χρήστης δεν πρέπει να μπορεί να χρησιμοποιήσει protected routes
    if not user.onBoarding_status:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account pending admin approval",
        )

    return user


# ---------------------------------------------------------------------------
# JWT — προαιρετικό (π.χ. GET /events/{id}: visitor βλέπει, participant loggάρεται στο views)
# ---------------------------------------------------------------------------
def get_current_user_optional(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if token is None:
        return None
    try:
        return get_current_user(token=token, db=db)
    except HTTPException:
        # άκυρο/ληγμένο token σε public endpoint -> απλά αγνόησέ το, μη ρίξεις 401
        return None


# ---------------------------------------------------------------------------
# JWT + admin (endpoints με Auth = "JWT+admin")
# ---------------------------------------------------------------------------
def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin only",
        )
    return current_user


# ---------------------------------------------------------------------------
# JWT + ownership πάνω σε event (endpoints με Auth = "JWT+own")
# ---------------------------------------------------------------------------
def get_owned_event(
    event_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Event:
    event = db.query(Event).filter(Event.eventID == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.organizerID != current_user.userID:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not the organizer of this event",
        )
    return event