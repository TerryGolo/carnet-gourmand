import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# Configurable data directory for local development or Docker volume mount
DATA_DIR = os.getenv("CARNET_DATA_DIR")
if DATA_DIR:
    data_path = Path(DATA_DIR)
    data_path.mkdir(parents=True, exist_ok=True)
    db_path = data_path / "carnet_gourmand.db"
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
    
    # Ensure permissive file permissions for SQLite data directory & file
    if "sqlite" in DATABASE_URL:
        try:
            target_path = Path(DATA_DIR) if DATA_DIR else (Path(__file__).resolve().parent.parent / "data")
            if target_path.exists():
                try:
                    target_path.chmod(0o777)
                except Exception:
                    pass
                db_file = target_path / "carnet_gourmand.db"
                if db_file.exists():
                    try:
                        db_file.chmod(0o666)
                    except Exception:
                        pass
        except Exception:
            pass

