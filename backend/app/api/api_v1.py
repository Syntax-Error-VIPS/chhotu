from fastapi import APIRouter
from app.api.endpoints import voice, inventory

api_router = APIRouter()
api_router.include_router(voice.router, prefix="/ai", tags=["ai-voice"])
api_router.include_router(inventory.router, tags=["inventory"])
