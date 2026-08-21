# ENDPOINTS
from fastapi import FastAPI  
from fastapi.responses import PlainTextResponse 
from app.models import init  

app = FastAPI()

#endpoint
@app.get("/health", response_class=PlainTextResponse)
async def health():
    return "Healthy!\n"