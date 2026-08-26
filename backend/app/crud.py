from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from . import models, schemas


def get_or_create_tag(db: Session, tag_name: str) -> models.Tag:
    clean_name = tag_name.strip()
    tag = db.query(models.Tag).filter(func.lower(models.Tag.name) == clean_name.lower()).first()
    if not tag:
        tag = models.Tag(name=clean_name)
        db.add(tag)
        db.flush()
    return tag


def get_recipes(
    db: Session,
    search: Optional[str] = None,
    category: Optional[str] = None,
    tag: Optional[str] = None,
    max_time: Optional[int] = None,
    is_favorite: Optional[bool] = None,
    sort_by: str = "newest",  # newest, oldest, title, prep_time, total_time
    skip: int = 0,
    limit: int = 100
) -> List[models.Recipe]:
    query = db.query(models.Recipe)

    # Search filter
    if search:
        search_pattern = f"%{search.strip()}%"
        # Match title, description, or ingredient name
        query = query.filter(
            or_(
                models.Recipe.title.ilike(search_pattern),
                models.Recipe.description.ilike(search_pattern),
                models.Recipe.notes.ilike(search_pattern),
                models.Recipe.ingredients.any(models.Ingredient.name.ilike(search_pattern)),
                models.Recipe.tags.any(models.Tag.name.ilike(search_pattern))
            )
        )

    # Category filter
    if category and category.lower() != "toutes":
        query = query.filter(func.lower(models.Recipe.category) == category.lower())

    # Tag filter
    if tag:
        query = query.filter(models.Recipe.tags.any(func.lower(models.Tag.name) == tag.lower()))

    # Max total time filter (prep_time + cook_time)
    if max_time and max_time > 0:
        query = query.filter((models.Recipe.prep_time_min + models.Recipe.cook_time_min) <= max_time)

    # Favorite filter
    if is_favorite is not None:
        query = query.filter(models.Recipe.is_favorite == is_favorite)

    # Sorting
    if sort_by == "title":
        query = query.order_by(models.Recipe.title.asc())
    elif sort_by == "oldest":
        query = query.order_by(models.Recipe.created_at.asc())
    elif sort_by == "prep_time":
        query = query.order_by(models.Recipe.prep_time_min.asc())
    elif sort_by == "total_time":
        query = query.order_by((models.Recipe.prep_time_min + models.Recipe.cook_time_min).asc())
    else:  # newest
        query = query.order_by(models.Recipe.created_at.desc())

    # Unique to avoid duplicates from joins
    return query.distinct().offset(skip).limit(limit).all()


def get_recipe(db: Session, recipe_id: int) -> Optional[models.Recipe]:
    return db.query(models.Recipe).filter(models.Recipe.id == recipe_id).first()


def create_recipe(db: Session, recipe_in: schemas.RecipeCreate) -> models.Recipe:
    recipe_data = recipe_in.model_dump(exclude={"ingredients", "steps", "tags"})
    db_recipe = models.Recipe(**recipe_data)

    # Add ingredients
    for idx, ing in enumerate(recipe_in.ingredients):
        db_ingredient = models.Ingredient(
            section=ing.section,
            quantity=ing.quantity,
            unit=ing.unit,
            name=ing.name,
            notes=ing.notes,
            position=ing.position if ing.position is not None else idx
        )
        db_recipe.ingredients.append(db_ingredient)

    # Add steps
    for idx, stp in enumerate(recipe_in.steps):
        db_step = models.Step(
            section=stp.section,
            step_number=stp.step_number if stp.step_number else (idx + 1),
            instruction=stp.instruction,
            timer_seconds=stp.timer_seconds or 0
        )
        db_recipe.steps.append(db_step)

    # Add tags
    for tag_name in recipe_in.tags:
        if tag_name.strip():
            tag = get_or_create_tag(db, tag_name)
            db_recipe.tags.append(tag)

    db.add(db_recipe)
    db.commit()
    db.refresh(db_recipe)
    return db_recipe


def update_recipe(db: Session, recipe_id: int, recipe_update: schemas.RecipeUpdate) -> Optional[models.Recipe]:
    db_recipe = get_recipe(db, recipe_id)
    if not db_recipe:
        return None

    update_data = recipe_update.model_dump(exclude_unset=True)

    # Update basic fields
    for field in [
        "title", "description", "category", "prep_time_min", "cook_time_min",
        "rest_time_min", "base_servings", "difficulty", "cost", "image_url",
        "source_url", "notes", "is_favorite"
    ]:
        if field in update_data:
            setattr(db_recipe, field, update_data[field])

    # Replace ingredients if specified
    if "ingredients" in update_data and update_data["ingredients"] is not None:
        db_recipe.ingredients.clear()
        for idx, ing in enumerate(recipe_update.ingredients):
            db_ingredient = models.Ingredient(
                section=ing.section,
                quantity=ing.quantity,
                unit=ing.unit,
                name=ing.name,
                notes=ing.notes,
                position=ing.position if ing.position is not None else idx
            )
            db_recipe.ingredients.append(db_ingredient)

    # Replace steps if specified
    if "steps" in update_data and update_data["steps"] is not None:
        db_recipe.steps.clear()
        for idx, stp in enumerate(recipe_update.steps):
            db_step = models.Step(
                section=stp.section,
                step_number=stp.step_number if stp.step_number else (idx + 1),
                instruction=stp.instruction,
                timer_seconds=stp.timer_seconds or 0
            )
            db_recipe.steps.append(db_step)

    # Replace tags if specified
    if "tags" in update_data and update_data["tags"] is not None:
        db_recipe.tags.clear()
        for tag_name in recipe_update.tags:
            if tag_name.strip():
                tag = get_or_create_tag(db, tag_name)
                db_recipe.tags.append(tag)

    db.commit()
    db.refresh(db_recipe)
    return db_recipe


def delete_recipe(db: Session, recipe_id: int) -> bool:
    db_recipe = get_recipe(db, recipe_id)
    if not db_recipe:
        return False
    db.delete(db_recipe)
    db.commit()
    return True


def toggle_favorite(db: Session, recipe_id: int) -> Optional[models.Recipe]:
    db_recipe = get_recipe(db, recipe_id)
    if not db_recipe:
        return None
    db_recipe.is_favorite = not db_recipe.is_favorite
    db.commit()
    db.refresh(db_recipe)
    return db_recipe


def get_categories_with_counts(db: Session) -> List[schemas.CategoryCount]:
    results = (
        db.query(models.Recipe.category, func.count(models.Recipe.id))
        .group_by(models.Recipe.category)
        .all()
    )
    return [schemas.CategoryCount(category=cat, count=cnt) for cat, cnt in results if cat]


def get_tags_with_counts(db: Session) -> List[schemas.TagCount]:
    results = (
        db.query(models.Tag.name, func.count(models.recipe_tags.c.recipe_id))
        .join(models.recipe_tags, models.Tag.id == models.recipe_tags.c.tag_id)
        .group_by(models.Tag.name)
        .order_by(func.count(models.recipe_tags.c.recipe_id).desc())
        .all()
    )
    return [schemas.TagCount(tag=tag, count=cnt) for tag, cnt in results]
