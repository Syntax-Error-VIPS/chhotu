from typing import Optional, Any
from app.core.config import settings


def get_supabase() -> Optional[Any]:
    if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
        return None
    from supabase import create_client
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
