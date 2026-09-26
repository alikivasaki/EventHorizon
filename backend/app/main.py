# ENDPOINTS
from contextlib import asynccontextmanager

from fastapi import FastAPI  
from fastapi.staticfiles import StaticFiles
from fastapi.responses import PlainTextResponse 
import app.models  # noqa: F401  (κάνει register όλα τα models)
from .core.database import SessionLocal
from .event_status import complete_finished_events
from .uploads import UPLOAD_DIR
from .routers import auth, admin, users, events, category, booking, ticketType, recommendations, messages, media, export


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Εκπαίδευση του recommender στο startup + περιοδικά στο background
    stop_training = recommendations.start_background_training()
    # Οι εκδηλώσεις που έληξαν όσο ήταν κλειστό το backend γίνονται COMPLETED
    with SessionLocal() as db:
        complete_finished_events(db)
    yield
    stop_training.set()


app = FastAPI(lifespan=lifespan)

app.include_router(auth.router) #to be filled after auth.py creation
app.include_router(admin.router)
app.include_router(users.router)
app.include_router(events.router)
app.include_router(category.router)
app.include_router(booking.router)
app.include_router(ticketType.router)
app.include_router(recommendations.router)
app.include_router(messages.router)
app.include_router(media.router)
app.include_router(export.router)

# Οι φωτογραφίες που ανεβάζουν οι διοργανωτές (πίσω από το Caddy: /api/uploads/...)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

#endpoint
@app.get("/health", response_class=PlainTextResponse)
async def health():
    return "Healthy!\n"