import base64
import json
import httpx
from fastapi import HTTPException
from app.core.config import settings


async def call_gemini_async(prompt: str) -> str:
    if not settings.GEMINI_API_KEY:
        return json.dumps({
            "cleanedText": "mocked response",
            "intent": "billing",
            "confidence": 90.0,
            "customerName": "Cash Customer",
            "items": [],
            "totalAmount": 0.0,
            "speakResponse": "Gemini API key is missing. Please set it in environment variables.",
        })

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={settings.GEMINI_API_KEY}"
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


async def transcribe_audio_with_gemini(audio_bytes: bytes, mime_type: str, language: str = "hi-IN") -> str:
    """Transcribe browser-recorded audio clip using Gemini when SpeechRecognition isn't supported."""
    if not settings.GEMINI_API_KEY:
        return ""
    b64 = base64.b64encode(audio_bytes).decode("ascii")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={settings.GEMINI_API_KEY}"
    prompt = (
        f"Transcribe this Indian grocery store voice command accurately into short plain text "
        f"(Hindi, Hinglish, or English matching {language}). Return ONLY the spoken words, nothing else."
    )
    payload = {
        "contents": [{
            "parts": [
                {"text": prompt},
                {"inlineData": {"mimeType": mime_type or "audio/webm", "data": b64}},
            ]
        }]
    }
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(url, json=payload)
        if resp.status_code != 200:
            return ""
        data = resp.json()
        try:
            return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        except (KeyError, IndexError):
            return ""
