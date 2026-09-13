# ENDPOINTS
from fastapi import FastAPI  
from fastapi.responses import PlainTextResponse 
from app.models import __init__ 
from .routers import auth, admin, events, users


app = FastAPI()

app.include_router(auth.router) 
app.include_router(admin.router)
app.include_router(events.router)
app.include_router(users.router)

#endpoint
@app.get("/health", response_class=PlainTextResponse)
async def health():
    return "Healthy!\n"