import asyncio
from unittest.mock import patch, AsyncMock
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.database import Base, get_db
from backend.app.main import app
from backend.app import gemini_service, schemas

SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_clean_json_response():
    # Test standard markdown codeblock
    sample_json = '```json\n{"title": "Tacos Maison", "steps": []}\n```'
    parsed = gemini_service.clean_json_response(sample_json)
    assert parsed["title"] == "Tacos Maison"

    # Test raw text with embedded json
    sample_text = 'Voici la recette : {"title": "Guacamole", "steps": []} Bonne dégustation !'
    parsed = gemini_service.clean_json_response(sample_text)
    assert parsed["title"] == "Guacamole"


def test_build_recipe_prompt():
    recipe = {
        "title": "Old Recipe",
        "description": "Old Desc",
        "ingredients": [{"name": "Pork", "quantity": 2, "unit": "lbs", "notes": None}],
        "steps": [{"step_number": 1, "instruction": "Cook 2 hours"}]
    }
    prompt = gemini_service.build_recipe_prompt(recipe, custom_instructions="Plus piquant")
    assert "Old Recipe" in prompt
    assert "Plus piquant" in prompt
    assert "Pork" in prompt


def test_refine_recipe_without_key_raises():
    with pytest.raises(ValueError, match="clé API"):
        with patch("backend.app.gemini_service.get_api_key", return_value=None):
            asyncio.run(gemini_service.refine_recipe_with_ai({"title": "Test"}))


def test_ai_status_endpoint(client):
    with patch("backend.app.gemini_service.is_configured", return_value=True):
        res = client.get("/api/ai/status")
        assert res.status_code == 200
        assert res.json()["configured"] is True
        assert res.json()["model"] == "gemini-3.6-flash"


def test_ai_refine_recipe_endpoint(client):
    # 1. Create a dummy recipe
    create_res = client.post("/api/recipes", json={
        "title": "Raw English Taco",
        "description": "English description",
        "category": "Plat",
        "prep_time_min": 10,
        "cook_time_min": 120,
        "base_servings": 4,
        "difficulty": "Moyen",
        "cost": "Moyen",
        "ingredients": [{"name": "Pork shoulder", "quantity": 3, "unit": "lbs", "notes": None, "position": 0}],
        "steps": [{"step_number": 1, "instruction": "Bake pork for 3 hours and then shred.", "timer_seconds": 0}]
    })
    assert create_res.status_code == 201
    recipe_id = create_res.json()["id"]

    # 2. Mock call_gemini_api
    mock_ai_json = """{
        "title": "Tacos Carnitas Fondants",
        "description": "Délicieux tacos mexicains au porc confit.",
        "category": "Plat",
        "prep_time_min": 20,
        "cook_time_min": 180,
        "rest_time_min": 10,
        "base_servings": 4,
        "difficulty": "Moyen",
        "cost": "Moyen",
        "notes": "Bien croustiller sous le gril.",
        "tags": ["Mexicain", "Tacos"],
        "ingredients": [
            {"quantity": 1.35, "unit": "kg", "name": "Épaule de porc", "notes": "en cubes", "position": 0}
        ],
        "steps": [
            {"step_number": 1, "instruction": "Enfourner le porc pendant 3 heures.", "timer_seconds": 10800},
            {"step_number": 2, "instruction": "Effilocher la viande avec deux fourchettes.", "timer_seconds": 0}
        ]
    }"""

    with patch("backend.app.gemini_service.call_gemini_api", new_callable=AsyncMock, return_value=mock_ai_json):
        refine_res = client.post(f"/api/recipes/{recipe_id}/ai-refine", json={"api_key": "fake_test_key_123"})
        assert refine_res.status_code == 200
        data = refine_res.json()
        assert data["title"] == "Tacos Carnitas Fondants"
        assert len(data["steps"]) == 2
        assert data["steps"][0]["timer_seconds"] == 10800
        assert data["ingredients"][0]["name"] == "Épaule de porc"
        assert data["ingredients"][0]["quantity"] == 1.35


def test_ai_refine_draft_endpoint(client):
    mock_ai_json = """{
        "title": "Brouillon Amélioré",
        "description": "Nouvelle description",
        "category": "Plat",
        "prep_time_min": 15,
        "cook_time_min": 20,
        "rest_time_min": 0,
        "base_servings": 2,
        "difficulty": "Facile",
        "cost": "Économique",
        "notes": null,
        "tags": ["Rapide"],
        "ingredients": [
            {"quantity": 200, "unit": "g", "name": "Pâtes", "notes": null, "position": 0}
        ],
        "steps": [
            {"step_number": 1, "instruction": "Cuire les pâtes 10 minutes.", "timer_seconds": 600}
        ]
    }"""

    draft_payload = {
        "title": "Brouillon brut",
        "ingredients": [{"name": "Pâtes", "quantity": 200, "unit": "g"}],
        "steps": [{"step_number": 1, "instruction": "cuire 10 min", "timer_seconds": 0}],
        "api_key": "fake_test_key_123"
    }

    with patch("backend.app.gemini_service.call_gemini_api", new_callable=AsyncMock, return_value=mock_ai_json):
        res = client.post("/api/ai/refine-draft", json=draft_payload)
        assert res.status_code == 200
        data = res.json()
        assert data["title"] == "Brouillon Amélioré"
        assert data["steps"][0]["timer_seconds"] == 600
