import json
import httpx
from fastapi import HTTPException
from app.core.config import settings

async def call_gemini_async(prompt: str) -> str:
    if not settings.GEMINI_API_KEY:
        # Return a mock response for development if no key is set
        return json.dumps({
            "cleanedText": "mocked response",
            "intent": "billing",
            "confidence": 90.0,
            "customerName": "Cash Customer",
            "items": [],
            "totalAmount": 0.0,
            "speakResponse": "Gemini API key is missing. Please set it in environment variables."
        })

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={settings.GEMINI_API_KEY}"
    async with httpx.AsyncClient(timeout=15.0) as client:
        payload = {"contents": [{"parts": [{"text": prompt}]}]}
        resp = await client.post(url, json=payload)
        if resp.status_code != 200:
            raise HTTPException(status_code=502, detail=f"Gemini AI Gateway Error: {resp.text}")
        data = resp.json()
        try:
            return data["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError):
            raise HTTPException(status_code=500, detail="Invalid Gemini response structure")
