import os
from fastapi.security import OAuth2PasswordBearer
from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path

# Απόλυτο path προς το .env, ανεξάρτητα από το πού τρέχεις το uvicorn.
# core/config.py -> core/ -> project root -> .env
BASE_DIR = Path(__file__).resolve().parent.parent.parent   #ΠΡΟΣΟΧΗ: Αυτό μπορεί να θέλει φτιάξιμο
ENV_PATH = BASE_DIR / ".env"


# ---------------------------------------------------------------------------
# Config (Γενικά envirenment πράγματα που δεν μας πειράζει να είναι γνωστά)
# ---------------------------------------------------------------------------
class JWTSettings(BaseSettings):
    SECRET_KEY: str    # SECRET_KEY = os.environ["JWT_SECRET_KEY"] από .env
    ALGORITHM: str = "HS256"  
    ACCESS_TOKEN_EXPIRE_HOURS: int = 24
    DATABASE_URL: str    #από .env

    model_config = SettingsConfigDict(
        env_file=ENV_PATH, 
        env_file_encoding="utf-8"
    )


settings = JWTSettings()



