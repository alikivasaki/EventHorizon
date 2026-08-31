# ENDPOINTS
from fastapi import FastAPI  
from fastapi.responses import PlainTextResponse 
from app.models import __init__ 
from app.routers import auth, events  #αυτό να δω αν χρειάζεται


app = FastAPI()

app.include_router(auth.router) #to be filled after auth.py creation
app.include_router(events.router)

#endpoint
@app.get("/health", response_class=PlainTextResponse)
async def health():
    return "Healthy!\n"