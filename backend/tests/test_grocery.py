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


def test_stores_crud(client):
    # 1. Create stores
    res1 = client.post("/api/stores", json={"name": "Costco", "icon": "📦", "color": "#2563EB", "position": 1})
    assert res1.status_code == 201
    store1 = res1.json()
    assert store1["name"] == "Costco"
    assert store1["icon"] == "📦"

    res2 = client.post("/api/stores", json={"name": "Marché Local", "icon": "🥬", "color": "#16A34A", "position": 0})
    assert res2.status_code == 201
    store2 = res2.json()

    # 2. List stores (should be ordered by position: Marché Local first, then Costco)
    res_list = client.get("/api/stores")
    assert res_list.status_code == 200
    stores = res_list.json()
    assert len(stores) == 2
    assert stores[0]["name"] == "Marché Local"
    assert stores[1]["name"] == "Costco"

    # 3. Update store
    res_up = client.put(f"/api/stores/{store1['id']}", json={"name": "Costco Grossiste", "icon": "🛒"})
    assert res_up.status_code == 200
    assert res_up.json()["name"] == "Costco Grossiste"
    assert res_up.json()["icon"] == "🛒"

    # 4. Delete store
    res_del = client.delete(f"/api/stores/{store2['id']}")
    assert res_del.status_code == 200
    stores_after = client.get("/api/stores").json()
    assert len(stores_after) == 1


def test_grocery_items_crud_and_decoupling(client):
    # Create store
    store_res = client.post("/api/stores", json={"name": "IGA", "icon": "🛒", "color": "#C85A32"}).json()
    store_id = store_res["id"]

    # 1. Create grocery items
    item1 = client.post("/api/grocery", json={
        "name": "Lait 2%",
        "quantity": 2,
        "unit": "L",
        "category": "Produits Laitiers",
        "notes": "Sans lactose de préférence",
        "store_id": store_id
    }).json()

    item2 = client.post("/api/grocery", json={
        "name": "Pommes Honeycrisp",
        "quantity": 6,
        "unit": "unités",
        "category": "Fruits & Légumes",
        "store_id": None
    }).json()

    assert item1["id"] is not None
    assert item1["is_checked"] is False
    assert item1["category"] == "Produits Laitiers"
    assert item2["store_id"] is None

    # 2. Toggle check
    toggle_res = client.post(f"/api/grocery/{item1['id']}/toggle")
    assert toggle_res.status_code == 200
    assert toggle_res.json()["is_checked"] is True

    # 3. Filter by store_id
    items_store = client.get(f"/api/grocery?store_id={store_id}").json()
    assert len(items_store) == 1
    assert items_store[0]["name"] == "Lait 2%"

    # 4. Delete store and verify item1 is not deleted, only store_id becomes null (Decoupled!)
    client.delete(f"/api/stores/{store_id}")
    item1_check = client.get("/api/grocery").json()
    assert len(item1_check) == 2
    item1_after_store_del = [i for i in item1_check if i["id"] == item1["id"]][0]
    assert item1_after_store_del["store_id"] is None


def test_grocery_bulk_create(client):
    # Simulates adding ingredients from a recipe
    bulk_payload = {
        "items": [
            {"name": "Farine T55", "quantity": 500, "unit": "g", "category": "Épicerie & Condiments"},
            {"name": "Beurre doux", "quantity": 250, "unit": "g", "category": "Produits Laitiers"},
            {"name": "Œufs", "quantity": 4, "unit": "unités", "category": "Produits Laitiers"}
        ],
        "default_store_id": None
    }
    res = client.post("/api/grocery/bulk", json=bulk_payload)
    assert res.status_code == 201
    items = res.json()
    assert len(items) == 3
    assert items[0]["name"] == "Farine T55"
    assert items[1]["quantity"] == 250


def test_grocery_clear_checked_and_uncheck_all(client):
    # Create 3 items
    i1 = client.post("/api/grocery", json={"name": "Item 1", "is_checked": True}).json()
    i2 = client.post("/api/grocery", json={"name": "Item 2", "is_checked": True}).json()
    i3 = client.post("/api/grocery", json={"name": "Item 3", "is_checked": False}).json()

    # Uncheck all
    res_uncheck = client.post("/api/grocery-uncheck-all")
    assert res_uncheck.status_code == 200
    assert res_uncheck.json()["uncheck_count"] == 2

    # Re-check item 1
    client.post(f"/api/grocery/{i1['id']}/toggle")

    # Clear checked
    res_clear = client.delete("/api/grocery-clear-checked")
    assert res_clear.status_code == 200
    assert res_clear.json()["deleted_count"] == 1

    remaining = client.get("/api/grocery").json()
    assert len(remaining) == 2
    assert all(not i["is_checked"] for i in remaining)


def test_barcode_lookup_endpoint(client):
    # Check barcode response structure
    res = client.get("/api/barcode/1234567890123")
    assert res.status_code == 200
    data = res.json()
    assert data["code"] == "1234567890123"
    assert "name" in data
