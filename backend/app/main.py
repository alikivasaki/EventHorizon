# ENDPOINTS
from fastapi import FastAPI  
from fastapi.responses import PlainTextResponse 
import app.models  # noqa: F401  (κάνει register όλα τα models)
from .routers import auth, admin, users, events, category, booking, ticketType, recommendations


app = FastAPI()

app.include_router(auth.router) #to be filled after auth.py creation
app.include_router(admin.router)
app.include_router(users.router)
app.include_router(events.router)
app.include_router(category.router)
app.include_router(booking.router)
app.include_router(ticketType.router)
app.include_router(recommendations.router)

#endpoint
@app.get("/health", response_class=PlainTextResponse)
async def health():
    return "Healthy!\n"