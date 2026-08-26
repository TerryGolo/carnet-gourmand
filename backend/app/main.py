import os
from pathlib import Path
from typing import List, Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException, Query, Header, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from .database import engine, init_db, get_db
from . import models, schemas, crud, scraper, sample_data, gemini_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize tables and seed sample recipes
    init_db()
    db = next(get_db())
    try:
        sample_data.populate_sample_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Carnet Gourmand API",
    description="API REST moderne pour la gestion de recettes de cuisine personnelles",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_no_cache_headers(request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path.endswith((".js", ".css", ".html")) or path.startswith("/recettes") or path == "/":
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response


# ==================== RECIPE ENDPOINTS ====================

@app.get("/api/recipes", response_model=List[schemas.RecipeSummaryResponse])
def read_recipes(
    search: Optional[str] = Query(None, description="Recherche par titre, ingrédient ou description"),
    category: Optional[str] = Query(None, description="Filtrer par catégorie"),
    tag: Optional[str] = Query(None, description="Filtrer par tag"),
    max_time: Optional[int] = Query(None, description="Temps total maximal en minutes"),
    is_favorite: Optional[bool] = Query(None, description="Afficher uniquement les favoris"),
    sort_by: str = Query("newest", description="Tri: newest, oldest, title, prep_time, total_time"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    db: Session = Depends(get_db)
):
    recipes = crud.get_recipes(
        db,
        search=search,
        category=category,
        tag=tag,
        max_time=max_time,
        is_favorite=is_favorite,
        sort_by=sort_by,
        skip=skip,
        limit=limit
    )

    # Compute total_time_min and ingredients_count for summary
    results = []
    for r in recipes:
        total_time = (r.prep_time_min or 0) + (r.cook_time_min or 0) + (r.rest_time_min or 0)
        summary = schemas.RecipeSummaryResponse(
            id=r.id,
            title=r.title,
            description=r.description,
            category=r.category or "Plat",
            prep_time_min=r.prep_time_min or 0,
            cook_time_min=r.cook_time_min or 0,
            rest_time_min=r.rest_time_min or 0,
            base_servings=r.base_servings or 4,
            difficulty=r.difficulty or "Moyen",
            cost=r.cost or "Moyen",
            image_url=r.image_url,
            source_url=r.source_url,
            notes=r.notes,
            is_favorite=r.is_favorite or False,
            created_at=r.created_at,
            updated_at=r.updated_at,
            tags=[schemas.TagResponse(id=t.id, name=t.name) for t in r.tags],
            total_time_min=total_time,
            ingredients_count=len(r.ingredients)
        )
        results.append(summary)

    return results


@app.get("/api/recipes/{recipe_id}", response_model=schemas.RecipeResponse)
def read_recipe(recipe_id: int, db: Session = Depends(get_db)):
    db_recipe = crud.get_recipe(db, recipe_id=recipe_id)
    if not db_recipe:
        raise HTTPException(status_code=404, detail="Recette introuvable")

    total_time = (db_recipe.prep_time_min or 0) + (db_recipe.cook_time_min or 0) + (db_recipe.rest_time_min or 0)
    response_data = schemas.RecipeResponse.model_validate(db_recipe)
    response_data.total_time_min = total_time
    return response_data


@app.post("/api/recipes", response_model=schemas.RecipeResponse, status_code=status.HTTP_201_CREATED)
def create_new_recipe(recipe_in: schemas.RecipeCreate, db: Session = Depends(get_db)):
    created = crud.create_recipe(db, recipe_in=recipe_in)
    total_time = (created.prep_time_min or 0) + (created.cook_time_min or 0) + (created.rest_time_min or 0)
    response_data = schemas.RecipeResponse.model_validate(created)
    response_data.total_time_min = total_time
    return response_data


@app.put("/api/recipes/{recipe_id}", response_model=schemas.RecipeResponse)
def update_existing_recipe(recipe_id: int, recipe_update: schemas.RecipeUpdate, db: Session = Depends(get_db)):
    updated = crud.update_recipe(db, recipe_id=recipe_id, recipe_update=recipe_update)
    if not updated:
        raise HTTPException(status_code=404, detail="Recette introuvable")
    total_time = (updated.prep_time_min or 0) + (updated.cook_time_min or 0) + (updated.rest_time_min or 0)
    response_data = schemas.RecipeResponse.model_validate(updated)
    response_data.total_time_min = total_time
    return response_data


@app.delete("/api/recipes/{recipe_id}", status_code=status.HTTP_200_OK)
def delete_recipe(recipe_id: int, db: Session = Depends(get_db)):
    success = crud.delete_recipe(db, recipe_id=recipe_id)
    if not success:
        raise HTTPException(status_code=404, detail="Recette introuvable")
    return {"message": f"Recette {recipe_id} supprimée avec succès"}


@app.post("/api/recipes/{recipe_id}/toggle-favorite", response_model=schemas.RecipeResponse)
def toggle_recipe_favorite(recipe_id: int, db: Session = Depends(get_db)):
    updated = crud.toggle_favorite(db, recipe_id=recipe_id)
    if not updated:
        raise HTTPException(status_code=404, detail="Recette introuvable")
    total_time = (updated.prep_time_min or 0) + (updated.cook_time_min or 0) + (updated.rest_time_min or 0)
    response_data = schemas.RecipeResponse.model_validate(updated)
    response_data.total_time_min = total_time
    return response_data


# ==================== AI RECIPE REFINEMENT (GEMINI) ====================

@app.get("/api/ai/status", response_model=schemas.AIStatusResponse)
def get_ai_status(x_gemini_api_key: Optional[str] = Header(None, alias="X-Gemini-Api-Key")):
    configured = gemini_service.is_configured(x_gemini_api_key)
    return schemas.AIStatusResponse(configured=configured, model=gemini_service.GEMINI_MODEL)


@app.post("/api/recipes/{recipe_id}/ai-refine", response_model=schemas.RecipeResponse)
async def ai_refine_recipe(
    recipe_id: int,
    refine_req: Optional[schemas.AIRefineRequest] = None,
    x_gemini_api_key: Optional[str] = Header(None, alias="X-Gemini-Api-Key"),
    db: Session = Depends(get_db)
):
    db_recipe = crud.get_recipe(db, recipe_id=recipe_id)
    if not db_recipe:
        raise HTTPException(status_code=404, detail="Recette introuvable")

    recipe_dict = {
        "title": db_recipe.title,
        "description": db_recipe.description,
        "category": db_recipe.category,
        "prep_time_min": db_recipe.prep_time_min,
        "cook_time_min": db_recipe.cook_time_min,
        "rest_time_min": db_recipe.rest_time_min,
        "base_servings": db_recipe.base_servings,
        "difficulty": db_recipe.difficulty,
        "cost": db_recipe.cost,
        "image_url": db_recipe.image_url,
        "source_url": db_recipe.source_url,
        "notes": db_recipe.notes,
        "is_favorite": db_recipe.is_favorite,
        "tags": [t.name for t in db_recipe.tags],
        "ingredients": [
            {
                "section": i.section,
                "quantity": i.quantity,
                "unit": i.unit,
                "name": i.name,
                "notes": i.notes,
                "position": i.position
            }
            for i in db_recipe.ingredients
        ],
        "steps": [
            {
                "section": s.section,
                "step_number": s.step_number,
                "instruction": s.instruction,
                "timer_seconds": s.timer_seconds
            }
            for s in db_recipe.steps
        ]
    }

    api_key = (refine_req.api_key if refine_req else None) or x_gemini_api_key
    custom_instructions = refine_req.custom_instructions if refine_req else None

    try:
        refined = await gemini_service.refine_recipe_with_ai(
            recipe_dict,
            provided_key=api_key,
            custom_instructions=custom_instructions
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Échec de l'optimisation IA : {str(e)}")

    recipe_update = schemas.RecipeUpdate(
        title=refined.title,
        description=refined.description,
        category=refined.category,
        prep_time_min=refined.prep_time_min,
        cook_time_min=refined.cook_time_min,
        rest_time_min=refined.rest_time_min,
        base_servings=refined.base_servings,
        difficulty=refined.difficulty,
        cost=refined.cost,
        image_url=refined.image_url or db_recipe.image_url,
        source_url=refined.source_url or db_recipe.source_url,
        notes=refined.notes,
        tags=refined.tags,
        ingredients=refined.ingredients,
        steps=refined.steps
    )

    updated = crud.update_recipe(db, recipe_id=recipe_id, recipe_update=recipe_update)
    total_time = (updated.prep_time_min or 0) + (updated.cook_time_min or 0) + (updated.rest_time_min or 0)
    response_data = schemas.RecipeResponse.model_validate(updated)
    response_data.total_time_min = total_time
    return response_data


@app.post("/api/ai/refine-draft", response_model=schemas.RecipeCreate)
async def ai_refine_draft(
    draft_req: schemas.AIRefineDraftRequest,
    x_gemini_api_key: Optional[str] = Header(None, alias="X-Gemini-Api-Key")
):
    api_key = draft_req.api_key or x_gemini_api_key
    recipe_dict = draft_req.model_dump()
    try:
        refined = await gemini_service.refine_recipe_with_ai(
            recipe_dict,
            provided_key=api_key,
            custom_instructions=draft_req.custom_instructions
        )
        return refined
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Échec de l'optimisation IA : {str(e)}")


# ==================== SCRAPER & IMPORT ====================

@app.post("/api/import", response_model=schemas.RecipeImportPreview)
def import_recipe(req: schemas.RecipeImportRequest):
    if not req.url or not req.url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="Veuillez fournir une URL valide commençant par http:// ou https://")
    try:
        preview = scraper.scrape_recipe_url(req.url)
        return preview
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Impossible d'extraire la recette depuis cette URL : {str(e)}")


# ==================== METADATA & FILTERS ====================

@app.get("/api/categories", response_model=List[schemas.CategoryCount])
def get_categories(db: Session = Depends(get_db)):
    return crud.get_categories_with_counts(db)


@app.get("/api/tags", response_model=List[schemas.TagCount])
def get_tags(db: Session = Depends(get_db)):
    return crud.get_tags_with_counts(db)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "Carnet Gourmand API", "version": "1.0.0"}


# ==================== STATIC FRONTEND MOUNTING ====================

# Frontend static files location
FRONTEND_DIR = Path(__file__).resolve().parent.parent.parent / "frontend"

if FRONTEND_DIR.exists():
    app.mount("/css", StaticFiles(directory=str(FRONTEND_DIR / "css")), name="css")
    app.mount("/js", StaticFiles(directory=str(FRONTEND_DIR / "js")), name="js")
    if (FRONTEND_DIR / "assets").exists():
        app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIR / "assets")), name="assets")

    @app.get("/")
    def serve_index():
        return FileResponse(FRONTEND_DIR / "index.html")

    @app.get("/{full_path:path}")
    def serve_frontend_spa(full_path: str):
        target_file = FRONTEND_DIR / full_path
        if target_file.is_file():
            return FileResponse(target_file)
        return FileResponse(FRONTEND_DIR / "index.html")
