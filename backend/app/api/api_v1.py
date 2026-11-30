from fastapi import APIRouter
from app.api.endpoints import voice, inventory, auth

api_router = APIRouter()
api_router.include_router(voice.router, prefix="/ai", tags=["ai-voice"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(inventory.router, tags=["inventory"])
