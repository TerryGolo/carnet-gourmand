import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# Configurable data directory for local development or Docker volume mount
DATA_DIR = os.getenv("CARNET_DATA_DIR")
if DATA_DIR:
    db_path = Path(DATA_DIR) / "carnet_gourmand.db"
    db_path.parent.mkdir(parents=True, exist_ok=True)
    DATABASE_URL = f"sqlite:///{db_path}"
else:
    DEFAULT_DIR = Path(__file__).resolve().parent.parent / "data"
    DEFAULT_DIR.mkdir(parents=True, exist_ok=True)
    DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{DEFAULT_DIR / 'carnet_gourmand.db'}")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Dependency injection helper for database sessions"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Creates all database tables if they do not exist"""
    from . import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
