"""
    Φωτογραφίες εκδήλωσης (Media/Photo της εκφώνησης). Τις διαχειρίζεται μόνο ο διοργανωτής.
    Permissions: JWT + ownership
"""
import uuid
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..dependencies import get_db, get_owned_event
from ..event_status import EDITABLE_STATUSES
from ..models.event import Event
from ..models.eventMedia import EventMedia
from ..uploads import UPLOADS_URL_PREFIX, event_upload_dir, remove_uploaded_file


router = APIRouter(prefix="/events/{eventID}/media", tags=["media"])

MAX_FILE_BYTES = 5 * 1024 * 1024
MAX_PHOTOS_PER_EVENT = 10

# Το είδος αρχείου κρίνεται από τα πρώτα bytes και όχι από το όνομα ή το Content-Type του client
def _detect_image_type(head: bytes) -> str | None:
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return None


class MediaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    mediaID: str
    url: str
    position: int


def _ensure_editable(event: Event) -> None:
    if event.status not in EDITABLE_STATUSES:
        raise HTTPException(status_code=409, detail="Photos can only be changed on draft or published events")


# Για τη σελίδα διαχείρισης του διοργανωτή (το κοινό βλέπει τα urls μέσα στο GET /events/{eventID})
@router.get("", response_model=List[MediaOut])
def list_media(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    return (
        db.query(EventMedia)
        .filter(EventMedia.eventID == event.eventID)
        .order_by(EventMedia.position.asc())
        .all()
    )


@router.post("", response_model=MediaOut, status_code=status.HTTP_201_CREATED)
async def upload_media(
    file: UploadFile = File(...),
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    _ensure_editable(event)

    current = db.query(func.count(EventMedia.mediaID)).filter(EventMedia.eventID == event.eventID).scalar() or 0
    if current >= MAX_PHOTOS_PER_EVENT:
        raise HTTPException(status_code=409, detail=f"An event can have at most {MAX_PHOTOS_PER_EVENT} photos")

    content = await file.read(MAX_FILE_BYTES + 1)
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="The photo must be at most 5 MB")
    extension = _detect_image_type(content[:16])
    if extension is None:
        raise HTTPException(status_code=415, detail="Only JPEG, PNG, GIF or WebP images are accepted")

    directory = event_upload_dir(event.eventID)
    directory.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4()}.{extension}"
    (directory / filename).write_bytes(content)

    position = (db.query(func.max(EventMedia.position)).filter(EventMedia.eventID == event.eventID).scalar())
    media = EventMedia(
        mediaID=str(uuid.uuid4()),
        eventID=event.eventID,
        url=f"{UPLOADS_URL_PREFIX}/events/{event.eventID}/{filename}",
        position=0 if position is None else position + 1,   # η πρώτη φωτογραφία είναι το εξώφυλλο
    )
    db.add(media)
    db.commit()
    db.refresh(media)
    return media


@router.delete("/{mediaID}", status_code=status.HTTP_204_NO_CONTENT)
def delete_media(
    mediaID: str,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
):
    _ensure_editable(event)
    media = db.query(EventMedia).filter(EventMedia.mediaID == mediaID, EventMedia.eventID == event.eventID).first()
    if media is None:
        raise HTTPException(status_code=404, detail="Photo not found")

    url = media.url
    db.delete(media)
    db.commit()
    remove_uploaded_file(url)
