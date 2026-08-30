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


# ==================== STORES CRUD ====================

def get_stores(db: Session) -> List[schemas.StoreResponse]:
    stores = db.query(models.Store).order_by(models.Store.position.asc(), models.Store.name.asc()).all()
    results = []
    for store in stores:
        unchecked_count = (
            db.query(func.count(models.GroceryItem.id))
            .filter(models.GroceryItem.store_id == store.id, models.GroceryItem.is_checked == False)
            .scalar() or 0
        )
        results.append(
            schemas.StoreResponse(
                id=store.id,
                name=store.name,
                icon=store.icon or "🛒",
                color=store.color or "#C85A32",
                position=store.position or 0,
                created_at=store.created_at,
                items_count=unchecked_count
            )
        )
    return results


def get_store(db: Session, store_id: int) -> Optional[models.Store]:
    return db.query(models.Store).filter(models.Store.id == store_id).first()


def create_store(db: Session, store_in: schemas.StoreCreate) -> models.Store:
    clean_name = store_in.name.strip()
    db_store = models.Store(
        name=clean_name,
        icon=store_in.icon or "🛒",
        color=store_in.color or "#C85A32",
        position=store_in.position or 0
    )
    db.add(db_store)
    db.commit()
    db.refresh(db_store)
    return db_store


def update_store(db: Session, store_id: int, store_update: schemas.StoreUpdate) -> Optional[models.Store]:
    db_store = get_store(db, store_id)
    if not db_store:
        return None
    if store_update.name is not None:
        db_store.name = store_update.name.strip()
    if store_update.icon is not None:
        db_store.icon = store_update.icon
    if store_update.color is not None:
        db_store.color = store_update.color
    if store_update.position is not None:
        db_store.position = store_update.position
    db.commit()
    db.refresh(db_store)
    return db_store


def delete_store(db: Session, store_id: int) -> bool:
    db_store = get_store(db, store_id)
    if not db_store:
        return False
    # Set grocery items store_id to NULL to preserve standalone items
    db.query(models.GroceryItem).filter(models.GroceryItem.store_id == store_id).update({models.GroceryItem.store_id: None})
    db.delete(db_store)
    db.commit()
    return True


# ==================== GROCERY ITEMS CRUD ====================

def get_grocery_items(
    db: Session,
    store_id: Optional[int] = None,
    is_checked: Optional[bool] = None,
    category: Optional[str] = None
) -> List[models.GroceryItem]:
    query = db.query(models.GroceryItem)
    if store_id is not None:
        if store_id == 0:  # 0 indicates items with no store assigned
            query = query.filter(models.GroceryItem.store_id.is_(None))
        else:
            query = query.filter(models.GroceryItem.store_id == store_id)
    if is_checked is not None:
        query = query.filter(models.GroceryItem.is_checked == is_checked)
    if category and category.lower() != "tous":
        query = query.filter(func.lower(models.GroceryItem.category) == category.lower())
    
    return query.order_by(
        models.GroceryItem.is_checked.asc(),
        models.GroceryItem.category.asc(),
        models.GroceryItem.position.asc(),
        models.GroceryItem.created_at.desc()
    ).all()


def get_grocery_item(db: Session, item_id: int) -> Optional[models.GroceryItem]:
    return db.query(models.GroceryItem).filter(models.GroceryItem.id == item_id).first()


def create_grocery_item(db: Session, item_in: schemas.GroceryItemCreate) -> models.GroceryItem:
    db_item = models.GroceryItem(
        name=item_in.name.strip(),
        quantity=item_in.quantity,
        unit=item_in.unit.strip() if item_in.unit else None,
        category=item_in.category.strip() if item_in.category else "Autre",
        notes=item_in.notes.strip() if item_in.notes else None,
        barcode=item_in.barcode.strip() if item_in.barcode else None,
        is_checked=item_in.is_checked or False,
        store_id=item_in.store_id,
        position=item_in.position or 0
    )
    db.add(db_item)
    db.commit()
    db.refresh(db_item)
    return db_item


def bulk_create_grocery_items(db: Session, bulk_in: schemas.GroceryItemBulkCreate) -> List[models.GroceryItem]:
    created_items = []
    for item_data in bulk_in.items:
        store_id = item_data.store_id if item_data.store_id is not None else bulk_in.default_store_id
        db_item = models.GroceryItem(
            name=item_data.name.strip(),
            quantity=item_data.quantity,
            unit=item_data.unit.strip() if item_data.unit else None,
            category=item_data.category.strip() if item_data.category else "Autre",
            notes=item_data.notes.strip() if item_data.notes else None,
            barcode=item_data.barcode.strip() if item_data.barcode else None,
            is_checked=item_data.is_checked or False,
            store_id=store_id,
            position=item_data.position or 0
        )
        db.add(db_item)
        created_items.append(db_item)
    db.commit()
    for item in created_items:
        db.refresh(item)
    return created_items


def update_grocery_item(db: Session, item_id: int, item_update: schemas.GroceryItemUpdate) -> Optional[models.GroceryItem]:
    db_item = get_grocery_item(db, item_id)
    if not db_item:
        return None
    if item_update.name is not None:
        db_item.name = item_update.name.strip()
    if item_update.quantity is not None:
        db_item.quantity = item_update.quantity
    if item_update.unit is not None:
        db_item.unit = item_update.unit.strip() if item_update.unit else None
    if item_update.category is not None:
        db_item.category = item_update.category.strip() if item_update.category else "Autre"
    if item_update.notes is not None:
        db_item.notes = item_update.notes.strip() if item_update.notes else None
    if item_update.barcode is not None:
        db_item.barcode = item_update.barcode.strip() if item_update.barcode else None
    if item_update.is_checked is not None:
        db_item.is_checked = item_update.is_checked
    if item_update.store_id is not None:
        db_item.store_id = item_update.store_id if item_update.store_id != 0 else None
    if item_update.position is not None:
        db_item.position = item_update.position

    db.commit()
    db.refresh(db_item)
    return db_item


def toggle_grocery_item(db: Session, item_id: int) -> Optional[models.GroceryItem]:
    db_item = get_grocery_item(db, item_id)
    if not db_item:
        return None
    db_item.is_checked = not db_item.is_checked
    db.commit()
    db.refresh(db_item)
    return db_item


def delete_grocery_item(db: Session, item_id: int) -> bool:
    db_item = get_grocery_item(db, item_id)
    if not db_item:
        return False
    db.delete(db_item)
    db.commit()
    return True


def clear_checked_grocery_items(db: Session, store_id: Optional[int] = None) -> int:
    query = db.query(models.GroceryItem).filter(models.GroceryItem.is_checked == True)
    if store_id is not None:
        if store_id == 0:
            query = query.filter(models.GroceryItem.store_id.is_(None))
        else:
            query = query.filter(models.GroceryItem.store_id == store_id)
    deleted_count = query.delete(synchronize_session=False)
    db.commit()
    return deleted_count


def uncheck_all_grocery_items(db: Session, store_id: Optional[int] = None) -> int:
    query = db.query(models.GroceryItem).filter(models.GroceryItem.is_checked == True)
    if store_id is not None:
        if store_id == 0:
            query = query.filter(models.GroceryItem.store_id.is_(None))
        else:
            query = query.filter(models.GroceryItem.store_id == store_id)
    updated_count = query.update({models.GroceryItem.is_checked: False}, synchronize_session=False)
    db.commit()
    return updated_count
