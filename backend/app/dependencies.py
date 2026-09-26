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

from .core.database import SessionLocal 
from .event_status import complete_finished_events
from .models import User, Event      # SQLAlchemy models


# Configuration + Security files
from .core.security import _decode_token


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
# JWT πάντα (endpoints με Auth = "JWT")
# ---------------------------------------------------------------------------
def get_current_user(
    token: str = Depends(oauth2_scheme),   #retrieve token
    db: Session = Depends(get_db),    #create session στην db 
) -> User:
    if token is None:   #αν δεν βρέθηκε token
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,     #HTTP Response Code
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = _decode_token(token)     #decode -> database lookup -> permission checks (admin|organizer|user)
    user_id: Optional[str] = payload.get("sub")
    if user_id is None:
        raise HTTPException(status_code=401, detail="Invalid token payload")

    user = db.query(User).filter(User.userID == user_id).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")

    # Μόνο "APPROVED" χρήστες περνάνε. "PENDING" = εκκρεμεί έγκριση admin, "REJECTED" = απορρίφθηκε
    # -> δεν πρέπει να μπορούν να χρησιμοποιήσουν protected routes
    if user.onBoarding_status != "APPROVED":
        detail = "Account rejected" if user.onBoarding_status == "REJECTED" else "Account pending admin approval"
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)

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
    if not current_user.isAdmin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin only",
        )
    return current_user


# ---------------------------------------------------------------------------
# Οι δημοσιευμένες εκδηλώσεις που έχουν λήξει γίνονται COMPLETED (βλ. event_status.py).
# Προστίθεται ως dependency στα endpoints που διαβάζουν ή αλλάζουν την κατάσταση μιας εκδήλωσης.
# ---------------------------------------------------------------------------
def sweep_finished_events(db: Session = Depends(get_db)) -> None:
    complete_finished_events(db)


# ---------------------------------------------------------------------------
# JWT + ownership πάνω σε event (endpoints με Auth = "JWT+own")
# ---------------------------------------------------------------------------
def get_owned_event(
    eventID: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Event:
    complete_finished_events(db)   # ώστε να μην ενεργήσει ο διοργανωτής πάνω σε ξεπερασμένη κατάσταση
    event = db.query(Event).filter(Event.eventID == eventID).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.organizerID != current_user.userID:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not the organizer of this event",
        )
    return event