from fastapi import HTTPException, status
from jose import JWTError, jwt

from config import SECRET_KEY, ALGORITHM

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