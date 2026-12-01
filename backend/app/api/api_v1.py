from fastapi import APIRouter
from app.api.endpoints import auth, enterprise, inventory, operations, voice

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(voice.router, tags=["voice"])
api_router.include_router(inventory.router, tags=["inventory"])
api_router.include_router(operations.router, tags=["operations"])
api_router.include_router(enterprise.router, tags=["enterprise"])
