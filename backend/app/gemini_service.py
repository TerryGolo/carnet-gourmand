import os
import json
import re
import logging
from typing import Optional, Dict, Any, List
import httpx
from pydantic import BaseModel, Field

from . import schemas

from pathlib import Path

logger = logging.getLogger(__name__)

GEMINI_MODEL = "gemini-3.6-flash"


def load_env_file():
    """Loads variables from local .env files if present"""
    search_paths = [
        Path("/app/.env"),
        Path(__file__).resolve().parent.parent.parent / ".env",
        Path(__file__).resolve().parent.parent / ".env",
        Path.cwd() / ".env"
    ]
    for candidate in search_paths:
        if candidate.exists() and candidate.is_file():
            try:
                with open(candidate, "r", encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if line and not line.startswith("#") and "=" in line:
                            k, v = line.split("=", 1)
                            k = k.strip()
                            v = v.strip().strip('"').strip("'")
                            if k and k not in os.environ:
                                os.environ[k] = v
            except Exception as e:
                logger.warning(f"Could not load .env file {candidate}: {e}")


def get_api_key(provided_key: Optional[str] = None) -> Optional[str]:
    """Resolves Gemini / GCP API key or token from parameter or environment"""
    if provided_key and provided_key.strip():
        return provided_key.strip()
    
    # Check env, if not set try reading from .env file
    key = (
        os.environ.get("GEMINI_API_KEY")
        or os.environ.get("GOOGLE_API_KEY")
        or os.environ.get("GCP_API_KEY")
    )
    if not key:
        load_env_file()
        key = (
            os.environ.get("GEMINI_API_KEY")
            or os.environ.get("GOOGLE_API_KEY")
            or os.environ.get("GCP_API_KEY")
        )
    return key.strip() if key else None


def is_configured(provided_key: Optional[str] = None) -> bool:
    """Checks if a valid key or token is available"""
    key = get_api_key(provided_key)
    return bool(key and len(key.strip()) > 5)


SYSTEM_PROMPT = """Tu es un chef cuisinier expert et un éditeur culinaire professionnel pour 'Carnet Gourmand'.
Ton rôle est d'analyser, restructurer, rediviser et sublimer les recettes de cuisine.

RÈGLES IMPÉRATIVES DE RESTRUCTURATION :
1. DÉCOUPAGE CHRONOLOGIQUE PARFAIT :
   - Divise systématiquement les étapes de préparation trop longues ou monolithiques en sous-étapes précises, claires et séquentielles (idéalement 5 à 10 étapes distinctes).
   - Chaque étape doit représenter UNE action culinaire cohérente (ex: découpe des aromates, assaisonnement, saisie, cuisson mijotée/au four, préparation de la sauce, réchauffage des accompagnements, dressage).
   - Évite les gros pavés de texte regroupant plusieurs actions non reliées.

2. MINUTEURS PRÉCIS (timer_seconds) :
   - Pour chaque étape impliquant un temps d'attente, de cuisson, de repos ou de mijotage (ex: 'au four 3h30', 'mijoter 10 minutes', 'dorer 6 minutes', 'réchauffer 30 secondes'), calcule et renseigne la durée exacte en SECONDES dans `timer_seconds` (ex: 3h30 = 12600, 10 min = 600, 6 min = 360, 30 sec = 30).
   - Indique 0 si l'étape est instantanée ou ne nécessite pas de minuteur.

3. SECTIONS CULINAIRES (OPTIONNELLES MAIS RECOMMANDÉES LORSQUE PERTINENT) :
   - Si la recette comporte des composantes distinctes (ex: 'Marinade', 'Sauce', 'Pâte', 'Garniture & Service', 'Assemblage'), renseigne la propriété `section` pour chaque ingrédient et chaque étape correspondante.
   - Ne crée JAMAIS d'étape de préparation dont l'instruction est simplement le nom d'une section (ex: ne fais pas une étape 'Sauce' ou 'Poulet mariné' avec instruction vide). Renseigne plutôt le champ `section`.
   - Si la recette est simple ou ne nécessite pas de découpage en composantes, laisse `section` à null.

4. TRADUCTION & LOCALISATION EN FRANÇAIS :
   - Tout le contenu (titre, description, nom des ingrédients, notes, instructions, astuces, sections) DOIT être rédigé en français soigné, naturel et professionnel.
   - Si la recette d'origine est en anglais ou autre langue, traduis et adapte avec les termes culinaires français appropriés.

5. NORMALISATION DES INGRÉDIENTS :
   - Sépare distinctement la quantité numérique (ex: 1.5, 250), l'unité de mesure standardisée (g, kg, ml, cl, l, c. à soupe, c. à café, pièce, etc.), le nom de l'ingrédient, et les éventuelles précisions dans les notes (ex: 'finement émincé', 'sans peau').
   - Convertis les unités impériales courantes en unités métriques compréhensibles (ex: lbs -> kg/g, cups -> ml/g si pertinent, tbsp -> c. à soupe, etc.).

6. ASTUCES DU CHEF & TAGS :
   - Rédige un secret ou conseil du chef pertinent dans `notes`.
   - Attribue 3 à 5 tags pertinents (ex: 'Mexicain', 'Mijoté', 'Convivial', 'Zéro Gaspillage').

FORMAT DE SORTIE REQUIS :
Tu dois répondre STRICTEMENT par un objet JSON valide conforme au schéma demandé, sans texte introductif ni balises superflues.
"""


def build_recipe_prompt(recipe_data: Dict[str, Any], custom_instructions: Optional[str] = None) -> str:
    """Creates the user prompt payload from current recipe structure"""
    ingredients_str = "\n".join([
        f"- [{i.get('section') or 'Principal'}] {i.get('quantity') or ''} {i.get('unit') or ''} {i.get('name', '')} ({i.get('notes') or ''})".strip()
        for i in recipe_data.get("ingredients", [])
    ])

    steps_str = "\n".join([
        f"Étape {s.get('step_number', idx+1)} [{s.get('section') or 'Général'}]: {s.get('instruction', '')}"
        for idx, s in enumerate(recipe_data.get("steps", []))
    ])

    prompt = f"""Voici la recette à analyser, traduire en français, rediviser en étapes claires et restructurer :

TITRE ACTUEL: {recipe_data.get('title', '')}
DESCRIPTION: {recipe_data.get('description', '')}
CATÉGORIE: {recipe_data.get('category', 'Plat')}
PORTIONS: {recipe_data.get('base_servings', 4)}
TEMPS PRÉPA: {recipe_data.get('prep_time_min', 15)} min | TEMPS CUISSON: {recipe_data.get('cook_time_min', 0)} min
NOTES ACTUELLES: {recipe_data.get('notes', '')}

INGRÉDIENTS BRUTS :
{ingredients_str or 'Aucun ingrédient fourni'}

INSTRUCTIONS / ÉTAPES BRUTES :
{steps_str or 'Aucune étape fournie'}
"""

    if custom_instructions and custom_instructions.strip():
        prompt += f"\nCONSIGNES SPÉCIFIQUES DU CHEF :\n{custom_instructions.strip()}\n"

    prompt += "\nRestructure entièrement cette recette en JSON selon le schéma suivant :\n"
    prompt += """{
  "title": "Titre élégant en français",
  "description": "Courte description alléchante",
  "category": "Plat",
  "prep_time_min": 20,
  "cook_time_min": 210,
  "rest_time_min": 0,
  "base_servings": 6,
  "difficulty": "Moyen",
  "cost": "Moyen",
  "notes": "Astuce du chef",
  "tags": ["Tag1", "Tag2", "Tag3"],
  "ingredients": [
    {"section": "Poulet mariné", "quantity": 900, "unit": "g", "name": "Hauts de cuisses de poulet", "notes": "coupés en morceaux", "position": 0},
    {"section": "Sauce", "quantity": 1, "unit": "boîte", "name": "Tomates en dés", "notes": "398 ml", "position": 1}
  ],
  "steps": [
    {"section": "Poulet mariné", "step_number": 1, "instruction": "Dans un bol, mélanger les épices avec le yogourt et enrober le poulet...", "timer_seconds": 0},
    {"section": "Sauce", "step_number": 2, "instruction": "Faire suer les oignons dans le beurre pendant 7 minutes...", "timer_seconds": 420}
  ]
}"""

    return prompt


def clean_json_response(raw_text: str) -> Dict[str, Any]:
    """Extracts and parses JSON from model response text"""
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
        text = text.strip()

    match = re.search(r"(\{.*\})", text, re.DOTALL)
    if match:
        text = match.group(1)

    return json.loads(text)


async def call_gemini_api(prompt: str, api_key: str) -> str:
    """Calls Gemini API using google-genai SDK or direct REST HTTP fallback"""
    # 1. Try google-genai SDK if available
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )
        if response and response.text:
            return response.text
    except Exception as e:
        logger.info(f"google-genai SDK invocation fallback due to: {e}. Calling REST API endpoint.")

    # 2. Direct HTTP REST fallback via generativelanguage.googleapis.com
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    headers = {
        "Content-Type": "application/json"
    }

    if api_key.startswith("ya29.") or api_key.startswith("ey"):
        headers["Authorization"] = f"Bearer {api_key}"
        request_url = url
    else:
        request_url = f"{url}?key={api_key}"

    payload = {
        "system_instruction": {
            "parts": [{"text": SYSTEM_PROMPT}]
        },
        "contents": [
            {
                "parts": [{"text": prompt}]
            }
        ],
        "generationConfig": {
            "response_mime_type": "application/json",
            "temperature": 0.2
        }
    }

    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(request_url, headers=headers, json=payload)
        if resp.status_code != 200:
            err_msg = resp.text
            try:
                err_json = resp.json()
                err_msg = err_json.get("error", {}).get("message", resp.text)
            except Exception:
                pass
            raise ValueError(f"Erreur API Gemini ({resp.status_code}): {err_msg}")

        data = resp.json()
        candidates = data.get("candidates", [])
        if not candidates:
            raise ValueError("Aucune réponse générée par Gemini.")
        
        parts = candidates[0].get("content", {}).get("parts", [])
        if not parts:
            raise ValueError("Contenu vide retourné par Gemini.")
        
        return parts[0].get("text", "")


async def refine_recipe_with_ai(
    recipe_dict: Dict[str, Any],
    provided_key: Optional[str] = None,
    custom_instructions: Optional[str] = None
) -> schemas.RecipeCreate:
    """
    Core function to re-divide, translate, and optimize a recipe using Gemini 3.6 Flash.
    Returns a validated schemas.RecipeCreate object.
    """
    key = get_api_key(provided_key)
    if not key:
        raise ValueError(
            "Aucune clé API Gemini ou Token GCP configuré. "
            "Veuillez renseigner votre clé dans l'application ou définir GEMINI_API_KEY."
        )

    prompt = build_recipe_prompt(recipe_dict, custom_instructions=custom_instructions)
    raw_response = await call_gemini_api(prompt, key)
    parsed = clean_json_response(raw_response)

    # Format ingredients list
    raw_ingredients = parsed.get("ingredients", [])
    ingredients = []
    for idx, ing in enumerate(raw_ingredients):
        qty = ing.get("quantity")
        if qty is not None:
            try:
                qty = float(qty)
            except (ValueError, TypeError):
                qty = None

        sec = ing.get("section")
        ingredients.append(schemas.IngredientCreate(
            section=str(sec).strip() if sec else None,
            quantity=qty,
            unit=ing.get("unit") or None,
            name=str(ing.get("name") or "Ingrédient").strip(),
            notes=ing.get("notes") or None,
            position=idx
        ))

    # Format steps list
    raw_steps = parsed.get("steps", [])
    steps = []
    for idx, stp in enumerate(raw_steps):
        timer = stp.get("timer_seconds", 0)
        try:
            timer = int(timer)
        except (ValueError, TypeError):
            timer = 0

        sec = stp.get("section")
        steps.append(schemas.StepCreate(
            section=str(sec).strip() if sec else None,
            step_number=idx + 1,
            instruction=str(stp.get("instruction") or "").strip(),
            timer_seconds=timer
        ))

    # Format tags
    raw_tags = parsed.get("tags", [])
    tags = [str(t).strip() for t in raw_tags if str(t).strip()]

    return schemas.RecipeCreate(
        title=parsed.get("title") or recipe_dict.get("title") or "Recette Optimisée",
        description=parsed.get("description") or recipe_dict.get("description") or "",
        category=parsed.get("category") or recipe_dict.get("category") or "Plat",
        prep_time_min=int(parsed.get("prep_time_min") or recipe_dict.get("prep_time_min") or 15),
        cook_time_min=int(parsed.get("cook_time_min") or recipe_dict.get("cook_time_min") or 0),
        rest_time_min=int(parsed.get("rest_time_min") or recipe_dict.get("rest_time_min") or 0),
        base_servings=int(parsed.get("base_servings") or recipe_dict.get("base_servings") or 4),
        difficulty=parsed.get("difficulty") or recipe_dict.get("difficulty") or "Moyen",
        cost=parsed.get("cost") or recipe_dict.get("cost") or "Moyen",
        image_url=recipe_dict.get("image_url"),
        source_url=recipe_dict.get("source_url"),
        notes=parsed.get("notes") or recipe_dict.get("notes"),
        is_favorite=bool(recipe_dict.get("is_favorite", False)),
        tags=tags,
        ingredients=ingredients,
        steps=steps
    )
