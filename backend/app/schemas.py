import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class IngredientBase(BaseModel):
    section: Optional[str] = Field(default=None, description="Section optionnelle (ex: Marinade, Sauce, Pâte)")
    quantity: Optional[float] = Field(default=None, description="Quantité numérique")
    unit: Optional[str] = Field(default=None, description="Unité de mesure (g, ml, c. à soupe, etc.)")
    name: str = Field(..., min_length=1, description="Nom de l'ingrédient")
    notes: Optional[str] = Field(default=None, description="Notes (ex: émincé, râpé)")
    position: Optional[int] = Field(default=0, description="Ordre d'affichage")


class IngredientCreate(IngredientBase):
    pass


class IngredientResponse(IngredientBase):
    id: int
    recipe_id: int

    model_config = ConfigDict(from_attributes=True)


class StepBase(BaseModel):
    section: Optional[str] = Field(default=None, description="Section optionnelle (ex: Marinade, Sauce, Cuisson)")
    step_number: int = Field(default=1, description="Numéro de l'étape")
    instruction: str = Field(..., min_length=1, description="Texte de l'instruction")
    timer_seconds: Optional[int] = Field(default=0, description="Durée de minuteur recommandée en secondes")


class StepCreate(StepBase):
    pass


class StepResponse(StepBase):
    id: int
    recipe_id: int

    model_config = ConfigDict(from_attributes=True)


class TagBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)


class TagCreate(TagBase):
    pass


class TagResponse(TagBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


class RecipeBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255, description="Titre de la recette")
    description: Optional[str] = Field(default="", description="Courte description ou introduction")
    category: str = Field(default="Plat", description="Catégorie (Entrée, Plat, Dessert, etc.)")
    prep_time_min: int = Field(default=15, ge=0, description="Temps de préparation en minutes")
    cook_time_min: int = Field(default=0, ge=0, description="Temps de cuisson en minutes")
    rest_time_min: int = Field(default=0, ge=0, description="Temps de repos en minutes")
    base_servings: int = Field(default=4, ge=1, description="Nombre de portions de référence")
    difficulty: str = Field(default="Moyen", description="Facile, Moyen, Difficile, Expert")
    cost: str = Field(default="Moyen", description="Économique, Moyen, Élevé")
    image_url: Optional[str] = Field(default=None, description="URL de l'image de la recette")
    source_url: Optional[str] = Field(default=None, description="URL source d'origine si importée")
    notes: Optional[str] = Field(default=None, description="Astuces ou secrets de cuisine")
    is_favorite: bool = Field(default=False, description="Marquée comme favorite")


class RecipeCreate(RecipeBase):
    ingredients: List[IngredientCreate] = Field(default_factory=list)
    steps: List[StepCreate] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list, description="Liste de noms de tags")


class RecipeUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    prep_time_min: Optional[int] = None
    cook_time_min: Optional[int] = None
    rest_time_min: Optional[int] = None
    base_servings: Optional[int] = None
    difficulty: Optional[str] = None
    cost: Optional[str] = None
    image_url: Optional[str] = None
    source_url: Optional[str] = None
    notes: Optional[str] = None
    is_favorite: Optional[bool] = None
    ingredients: Optional[List[IngredientCreate]] = None
    steps: Optional[List[StepCreate]] = None
    tags: Optional[List[str]] = None


class RecipeSummaryResponse(RecipeBase):
    id: int
    created_at: datetime.datetime
    updated_at: datetime.datetime
    tags: List[TagResponse] = []
    total_time_min: int = 0
    ingredients_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class RecipeResponse(RecipeBase):
    id: int
    created_at: datetime.datetime
    updated_at: datetime.datetime
    ingredients: List[IngredientResponse] = []
    steps: List[StepResponse] = []
    tags: List[TagResponse] = []
    total_time_min: int = 0

    model_config = ConfigDict(from_attributes=True)


class RecipeImportRequest(BaseModel):
    url: str = Field(..., description="URL de la page de recette à importer")


class RecipeImportPreview(BaseModel):
    title: str
    description: Optional[str] = ""
    category: Optional[str] = "Plat"
    prep_time_min: int = 15
    cook_time_min: int = 0
    base_servings: int = 4
    image_url: Optional[str] = None
    source_url: str
    ingredients: List[IngredientCreate] = []
    steps: List[StepCreate] = []
    tags: List[str] = []


class CategoryCount(BaseModel):
    category: str
    count: int


class TagCount(BaseModel):
    tag: str
    count: int


class AIRefineRequest(BaseModel):
    api_key: Optional[str] = Field(default=None, description="Clé API Gemini ou Token GCP optionnel si non défini sur le serveur")
    custom_instructions: Optional[str] = Field(default=None, description="Consignes additionnelles pour l'IA (ex: 'accentuer le piquant', 'version végétarienne')")


class AIRefineDraftRequest(BaseModel):
    title: str = Field(..., description="Titre brut ou actuel")
    description: Optional[str] = Field(default="", description="Description")
    category: Optional[str] = Field(default="Plat")
    prep_time_min: Optional[int] = Field(default=15)
    cook_time_min: Optional[int] = Field(default=0)
    rest_time_min: Optional[int] = Field(default=0)
    base_servings: Optional[int] = Field(default=4)
    difficulty: Optional[str] = Field(default="Moyen")
    cost: Optional[str] = Field(default="Moyen")
    notes: Optional[str] = Field(default=None)
    tags: Optional[List[str]] = Field(default_factory=list)
    ingredients: List[IngredientCreate] = Field(default_factory=list)
    steps: List[StepCreate] = Field(default_factory=list)
    api_key: Optional[str] = Field(default=None, description="Clé API Gemini optionnelle")
    custom_instructions: Optional[str] = Field(default=None)


class AIStatusResponse(BaseModel):
    configured: bool = Field(..., description="Indique si une clé Gemini/GCP est configurée sur le serveur")
    model: str = Field(default="gemini-3.6-flash", description="Modèle Gemini utilisé")


# ==================== STORES & GROCERY SCHEMAS ====================

class StoreBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Nom du commerce (ex: Costco, IGA, Marché)")
    icon: Optional[str] = Field(default="🛒", description="Emoji ou icône")
    color: Optional[str] = Field(default="#C85A32", description="Couleur du badge hex")
    position: Optional[int] = Field(default=0, description="Ordre d'affichage")


class StoreCreate(StoreBase):
    pass


class StoreUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    icon: Optional[str] = Field(default=None)
    color: Optional[str] = Field(default=None)
    position: Optional[int] = Field(default=None)


class StoreResponse(StoreBase):
    id: int
    created_at: datetime.datetime
    items_count: Optional[int] = Field(default=0, description="Nombre d'articles restants à acheter")

    model_config = ConfigDict(from_attributes=True)


class GroceryItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255, description="Nom de l'article")
    quantity: Optional[float] = Field(default=None, description="Quantité numérique")
    unit: Optional[str] = Field(default=None, description="Unité de mesure (L, kg, unité...)")
    category: Optional[str] = Field(default="Autre", description="Rayon (Fruits & Légumes, Boucherie, etc.)")
    notes: Optional[str] = Field(default=None, description="Notes optionnelles")
    barcode: Optional[str] = Field(default=None, description="Code QR ou code-barres scanné")
    is_checked: Optional[bool] = Field(default=False, description="Article acheté ou coché")
    store_id: Optional[int] = Field(default=None, description="ID du commerce associé")
    position: Optional[int] = Field(default=0, description="Position dans la liste")


class GroceryItemCreate(GroceryItemBase):
    pass


class GroceryItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    quantity: Optional[float] = Field(default=None)
    unit: Optional[str] = Field(default=None)
    category: Optional[str] = Field(default=None)
    notes: Optional[str] = Field(default=None)
    barcode: Optional[str] = Field(default=None)
    is_checked: Optional[bool] = Field(default=None)
    store_id: Optional[int] = Field(default=None)
    position: Optional[int] = Field(default=None)


class GroceryItemBulkCreate(BaseModel):
    items: List[GroceryItemCreate] = Field(..., description="Liste d'articles à insérer en lot (ex: depuis une recette)")
    default_store_id: Optional[int] = Field(default=None, description="Commerce par défaut pour les articles sans commerce spécifié")


class GroceryItemResponse(GroceryItemBase):
    id: int
    created_at: datetime.datetime
    updated_at: datetime.datetime
    store: Optional[StoreResponse] = None

    model_config = ConfigDict(from_attributes=True)


# ==================== PANTRY SCHEMAS (FRIGO & GARDE-MANGER) ====================

class PantryItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    quantity: Optional[float] = Field(default=None)
    unit: Optional[str] = Field(default=None)
    location: Optional[str] = Field(default="Frigo", description="Frigo, Congélateur, Garde-manger")
    expiration_date: Optional[datetime.datetime] = Field(default=None)
    status: Optional[str] = Field(default="Disponible", description="Disponible, Bientôt vide, Épuisé")
    barcode: Optional[str] = Field(default=None)


class PantryItemCreate(PantryItemBase):
    pass


class PantryItemUpdate(BaseModel):
    name: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    location: Optional[str] = None
    expiration_date: Optional[datetime.datetime] = None
    status: Optional[str] = None
    barcode: Optional[str] = None


class PantryItemResponse(PantryItemBase):
    id: int
    created_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


# ==================== BARCODE / QR SCANNER SCHEMAS ====================

class BarcodeLookupResponse(BaseModel):
    code: str
    name: Optional[str] = None
    brand: Optional[str] = None
    category: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    image_url: Optional[str] = None
    found: bool = False
