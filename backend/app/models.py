import datetime
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Float,
    Boolean,
    DateTime,
    ForeignKey,
    Table
)
from sqlalchemy.orm import relationship
from .database import Base

# Association table for Recipe <-> Tag many-to-many relationship
recipe_tags = Table(
    "recipe_tags",
    Base.metadata,
    Column("recipe_id", Integer, ForeignKey("recipes.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", Integer, ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)


class Recipe(Base):
    __tablename__ = "recipes"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)
    category = Column(String(100), default="Plat", index=True)
    prep_time_min = Column(Integer, default=15)
    cook_time_min = Column(Integer, default=0)
    rest_time_min = Column(Integer, default=0)
    base_servings = Column(Integer, default=4)
    difficulty = Column(String(50), default="Moyen")
    cost = Column(String(50), default="Moyen")
    image_url = Column(String(1000), nullable=True)
    source_url = Column(String(1000), nullable=True)
    notes = Column(Text, nullable=True)
    is_favorite = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc), onupdate=lambda: datetime.datetime.now(datetime.timezone.utc))

    # Relationships
    ingredients = relationship(
        "Ingredient",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="Ingredient.position"
    )
    steps = relationship(
        "Step",
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="Step.step_number"
    )
    tags = relationship(
        "Tag",
        secondary=recipe_tags,
        back_populates="recipes"
    )


class Ingredient(Base):
    __tablename__ = "ingredients"

    id = Column(Integer, primary_key=True, index=True)
    recipe_id = Column(Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False)
    section = Column(String(100), nullable=True, default=None)
    quantity = Column(Float, nullable=True)
    unit = Column(String(50), nullable=True)
    name = Column(String(255), nullable=False)
    notes = Column(String(255), nullable=True)
    position = Column(Integer, default=0)

    recipe = relationship("Recipe", back_populates="ingredients")


class Step(Base):
    __tablename__ = "steps"

    id = Column(Integer, primary_key=True, index=True)
    recipe_id = Column(Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False)
    section = Column(String(100), nullable=True, default=None)
    step_number = Column(Integer, default=1)
    instruction = Column(Text, nullable=False)
    timer_seconds = Column(Integer, default=0)

    recipe = relationship("Recipe", back_populates="steps")


class Tag(Base):
    __tablename__ = "tags"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)

    recipes = relationship("Recipe", secondary=recipe_tags, back_populates="tags")


class Store(Base):
    """Commerce ou emplacement d'achat (ex: Costco, IGA, Marché local, Pharmacie)"""
    __tablename__ = "stores"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    icon = Column(String(20), default="🛒")
    color = Column(String(20), default="#C85A32")
    position = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))

    grocery_items = relationship("GroceryItem", back_populates="store")


class GroceryItem(Base):
    """Article dans la liste d'épicerie, totalement autonome des recettes"""
    __tablename__ = "grocery_items"

    id = Column(Integer, primary_key=True, index=True)
    store_id = Column(Integer, ForeignKey("stores.id", ondelete="SET NULL"), nullable=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    quantity = Column(Float, nullable=True)
    unit = Column(String(50), nullable=True)
    category = Column(String(100), default="Autre", index=True)  # Rayon (Fruits & Légumes, Frais...)
    notes = Column(String(255), nullable=True)
    barcode = Column(String(100), nullable=True, index=True)  # Code QR ou code-barres scanné
    is_checked = Column(Boolean, default=False, index=True)
    position = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    updated_at = Column(
        DateTime,
        default=lambda: datetime.datetime.now(datetime.timezone.utc),
        onupdate=lambda: datetime.datetime.now(datetime.timezone.utc)
    )

    store = relationship("Store", back_populates="grocery_items")


class PantryItem(Base):
    """Aliment stocké dans le frigo, congélateur ou garde-manger"""
    __tablename__ = "pantry_items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    quantity = Column(Float, nullable=True)
    unit = Column(String(50), nullable=True)
    location = Column(String(50), default="Frigo", index=True)  # Frigo, Congélateur, Garde-manger
    expiration_date = Column(DateTime, nullable=True)
    status = Column(String(50), default="Disponible")  # Disponible, Bientôt vide, Épuisé
    barcode = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
