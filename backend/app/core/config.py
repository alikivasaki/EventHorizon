import os
from fastapi.security import OAuth2PasswordBearer


# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
SECRET_KEY = os.environ["JWT_SECRET_KEY"]  # ΠΟΤΕ hardcoded — βάλτο σε .env
ALGORITHM = "HS256"

# tokenUrl δείχνει στο login endpoint σου (μόνο για το OpenAPI docs / Swagger "Authorize")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login", auto_error=False)