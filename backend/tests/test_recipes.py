import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.database import Base, get_db
from backend.app.main import app

# Create in-memory SQLite database for tests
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


def test_health_check(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"


def test_create_and_read_recipe(client):
    recipe_payload = {
        "title": "Crêpes Suzette Flambées",
        "description": "Délicieuses crêpes nappées d'un caramel d'agrumes et flambées au Grand Marnier.",
        "category": "Dessert",
        "prep_time_min": 20,
        "cook_time_min": 15,
        "rest_time_min": 30,
        "base_servings": 4,
        "difficulty": "Moyen",
        "cost": "Moyen",
        "image_url": "https://example.com/crepes.jpg",
        "notes": "Bien tiédir la liqueur avant de flamber.",
        "is_favorite": True,
        "tags": ["Dessert", "Flambé", "Tradition"],
        "ingredients": [
            {"quantity": 250, "unit": "g", "name": "Farine T45", "notes": "tamisée", "position": 0},
            {"quantity": 3, "unit": "pièces", "name": "Œufs entiers", "notes": None, "position": 1},
            {"quantity": 500, "unit": "ml", "name": "Lait entier", "notes": None, "position": 2},
            {"quantity": 50, "unit": "g", "name": "Beurre noisette", "notes": "fondu", "position": 3}
        ],
        "steps": [
            {
                "step_number": 1,
                "instruction": "Mélanger la farine avec les œufs puis incorporer le lait progressivement.",
                "timer_seconds": 180
            },
            {
                "step_number": 2,
                "instruction": "Laisser reposer la pâte 30 minutes au frais.",
                "timer_seconds": 1800
            }
        ]
    }

    # Create recipe
    create_res = client.post("/api/recipes", json=recipe_payload)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["id"] is not None
    assert created["title"] == "Crêpes Suzette Flambées"
    assert len(created["ingredients"]) == 4
    assert len(created["steps"]) == 2
    assert len(created["tags"]) == 3
    assert created["total_time_min"] == 65  # 20 + 15 + 30

    recipe_id = created["id"]

    # Read recipe by id
    get_res = client.get(f"/api/recipes/{recipe_id}")
    assert get_res.status_code == 200
    fetched = get_res.json()
    assert fetched["title"] == "Crêpes Suzette Flambées"

    # Read recipes list with search filter
    list_res = client.get("/api/recipes?search=Suzette")
    assert list_res.status_code == 200
    items = list_res.json()
    assert len(items) == 1
    assert items[0]["id"] == recipe_id

    # Filter by category
    cat_res = client.get("/api/recipes?category=Dessert")
    assert cat_res.status_code == 200
    assert len(cat_res.json()) == 1

    # Filter by tag
    tag_res = client.get("/api/recipes?tag=Flambé")
    assert tag_res.status_code == 200
    assert len(tag_res.json()) == 1

    # Toggle favorite
    fav_res = client.post(f"/api/recipes/{recipe_id}/toggle-favorite")
    assert fav_res.status_code == 200
    assert fav_res.json()["is_favorite"] is False

    # Update recipe
    update_payload = {
        "title": "Crêpes Suzette Maison",
        "prep_time_min": 25
    }
    update_res = client.put(f"/api/recipes/{recipe_id}", json=update_payload)
    assert update_res.status_code == 200
    assert update_res.json()["title"] == "Crêpes Suzette Maison"
    assert update_res.json()["prep_time_min"] == 25

    # Delete recipe
    del_res = client.delete(f"/api/recipes/{recipe_id}")
    assert del_res.status_code == 200

    # Verify not found after delete
    get_after_del = client.get(f"/api/recipes/{recipe_id}")
    assert get_after_del.status_code == 404


def test_recipe_with_sections(client):
    """Test creating, reading, and updating recipes with sections for ingredients and steps"""
    recipe_payload = {
        "title": "Poulet Tikka au Yogourt",
        "description": "Poulet mariné au yogourt et épices, cuit avec sauce crémeuse.",
        "category": "Plat",
        "prep_time_min": 25,
        "cook_time_min": 35,
        "rest_time_min": 240,
        "base_servings": 4,
        "difficulty": "Moyen",
        "cost": "Moyen",
        "is_favorite": True,
        "tags": ["Indien", "Poulet", "Épicé"],
        "ingredients": [
            {"section": "Poulet mariné", "quantity": 900, "unit": "g", "name": "Hauts de cuisses", "notes": None, "position": 0},
            {"section": "Poulet mariné", "quantity": 180, "unit": "ml", "name": "Yogourt 11%", "notes": None, "position": 1},
            {"section": "Sauce", "quantity": 2, "unit": "pièces", "name": "Oignons", "notes": "émincés", "position": 2},
            {"section": "Sauce", "quantity": 1, "unit": "boîte", "name": "Tomates en dés", "notes": None, "position": 3},
            {"section": "Garniture & Service", "quantity": 1, "unit": "poignée", "name": "Coriandre", "notes": None, "position": 4}
        ],
        "steps": [
            {"section": "Poulet mariné", "step_number": 1, "instruction": "Mélanger le yogourt et les épices et enrober le poulet.", "timer_seconds": 180},
            {"section": "Poulet mariné", "step_number": 2, "instruction": "Laisser mariner 4h au frais.", "timer_seconds": 14400},
            {"section": "Sauce", "step_number": 3, "instruction": "Faire dorer les oignons dans le beurre.", "timer_seconds": 420},
            {"section": "Sauce", "step_number": 4, "instruction": "Ajouter les tomates et laisser mijoter 15 min.", "timer_seconds": 900},
            {"section": "Garniture & Service", "step_number": 5, "instruction": "Dresser et parsemer de coriandre.", "timer_seconds": 0}
        ]
    }

    # Create recipe with sections
    create_res = client.post("/api/recipes", json=recipe_payload)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["id"] is not None
    assert len(created["ingredients"]) == 5
    assert len(created["steps"]) == 5

    # Check ingredient sections
    assert created["ingredients"][0]["section"] == "Poulet mariné"
    assert created["ingredients"][1]["section"] == "Poulet mariné"
    assert created["ingredients"][2]["section"] == "Sauce"
    assert created["ingredients"][3]["section"] == "Sauce"
    assert created["ingredients"][4]["section"] == "Garniture & Service"

    # Check step sections
    assert created["steps"][0]["section"] == "Poulet mariné"
    assert created["steps"][1]["section"] == "Poulet mariné"
    assert created["steps"][2]["section"] == "Sauce"
    assert created["steps"][3]["section"] == "Sauce"
    assert created["steps"][4]["section"] == "Garniture & Service"

    recipe_id = created["id"]

    # Read recipe by id
    get_res = client.get(f"/api/recipes/{recipe_id}")
    assert get_res.status_code == 200
    fetched = get_res.json()
    assert fetched["ingredients"][0]["section"] == "Poulet mariné"
    assert fetched["steps"][2]["section"] == "Sauce"

    # Update recipe sections
    update_payload = {
        "ingredients": [
            {"section": "Base", "quantity": 500, "unit": "g", "name": "Poulet", "notes": None, "position": 0},
            {"section": "Sauce maison", "quantity": 100, "unit": "ml", "name": "Crème", "notes": None, "position": 1}
        ],
        "steps": [
            {"section": "Base", "step_number": 1, "instruction": "Cuire le poulet.", "timer_seconds": 600},
            {"section": "Sauce maison", "step_number": 2, "instruction": "Ajouter la crème.", "timer_seconds": 120}
        ]
    }
    update_res = client.put(f"/api/recipes/{recipe_id}", json=update_payload)
    assert update_res.status_code == 200
    updated = update_res.json()
    assert len(updated["ingredients"]) == 2
    assert updated["ingredients"][0]["section"] == "Base"
    assert updated["ingredients"][1]["section"] == "Sauce maison"
    assert updated["steps"][0]["section"] == "Base"
    assert updated["steps"][1]["section"] == "Sauce maison"
