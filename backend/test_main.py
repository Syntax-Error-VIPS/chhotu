import pytest
from httpx import AsyncClient
from main_fastapi import app

@pytest.mark.asyncio
async def test_health_check():
    async with AsyncClient(app=app, base_url="http://test") as ac:
        response = await ac.get("/api/v2/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

@pytest.mark.asyncio
async def test_ai_parse_endpoint():
    async with AsyncClient(app=app, base_url="http://test") as ac:
        response = await ac.post("/api/v2/ai/parse", json={"rawText": "20 ki chini"})
    assert response.status_code == 200
    data = response.json()
    assert data["intent"] == "billing"
    assert data["totalAmount"] == 20.0
