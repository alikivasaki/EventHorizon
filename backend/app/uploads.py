"""
    Φωτογραφίες εκδηλώσεων που ανεβάζει ο διοργανωτής (αποθηκεύονται στον δίσκο, στο backend/uploads).
    Το backend τις σερβίρει στο /uploads (βλ. main.py). Πίσω από το Caddy το URL είναι /api/uploads/...
"""
import shutil
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent   # backend/
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOADS_URL_PREFIX = "/api/uploads"


def event_upload_dir(event_id: str) -> Path:
    return UPLOAD_DIR / "events" / event_id


def remove_event_uploads(event_id: str) -> None:
    """Σβήνει όλα τα αρχεία μιας εκδήλωσης (όταν διαγράφεται η εκδήλωση)."""
    shutil.rmtree(event_upload_dir(event_id), ignore_errors=True)


def remove_uploaded_file(url: str) -> None:
    """Σβήνει το αρχείο ενός media url, μόνο αν είναι δικό μας upload (όχι στατικά αρχεία του frontend)."""
    if not url.startswith(UPLOADS_URL_PREFIX + "/"):
        return
    path = (UPLOAD_DIR / url[len(UPLOADS_URL_PREFIX) + 1:]).resolve()
    if UPLOAD_DIR.resolve() in path.parents:   # προστασία από ../ στο url
        path.unlink(missing_ok=True)
