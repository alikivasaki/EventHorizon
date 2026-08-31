# ENDPOINTS
from fastapi import FastAPI  
from fastapi.responses import PlainTextResponse 
from app.models import __init__ 
from app.routers import auth  #αυτό να δω αν χρειάζεται


app = FastAPI()

app.include_router(auth.router, prefix="/auth", tags=["auth"]) #to be filled after auth.py creation


#endpoint
@app.get("/health", response_class=PlainTextResponse)
async def health():
    return "Healthy!\n"