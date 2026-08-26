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
    root_data = Path(__file__).resolve().parent.parent.parent / "data"
    backend_data = Path(__file__).resolve().parent.parent / "data"
    if (root_data / "carnet_gourmand.db").exists():
        chosen_dir = root_data
    elif (backend_data / "carnet_gourmand.db").exists():
        chosen_dir = backend_data
    elif root_data.exists():
        chosen_dir = root_data
    else:
        chosen_dir = backend_data
        chosen_dir.mkdir(parents=True, exist_ok=True)
    DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{chosen_dir / 'carnet_gourmand.db'}")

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
    """Creates all database tables if they do not exist and runs migrations"""
    from . import models  # noqa: F401
    from sqlalchemy import text, inspect
    Base.metadata.create_all(bind=engine)

    # Lightweight migration for existing SQLite databases
    with engine.connect() as conn:
        try:
            # Check ingredients table
            result = conn.execute(text("PRAGMA table_info(ingredients)")).fetchall()
            col_names = [row[1] for row in result]
            if "section" not in col_names and len(col_names) > 0:
                conn.execute(text("ALTER TABLE ingredients ADD COLUMN section VARCHAR(100)"))
                conn.commit()

            # Check steps table
            result_steps = conn.execute(text("PRAGMA table_info(steps)")).fetchall()
            col_names_steps = [row[1] for row in result_steps]
            if "section" not in col_names_steps and len(col_names_steps) > 0:
                conn.execute(text("ALTER TABLE steps ADD COLUMN section VARCHAR(100)"))
                conn.commit()
        except Exception as e:
            # Table might not exist yet or not SQLite
            pass
    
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

