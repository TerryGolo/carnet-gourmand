import re
import json
import logging
from typing import Optional, List, Dict, Any, Tuple
import requests
from bs4 import BeautifulSoup
from . import schemas

logger = logging.getLogger(__name__)

# Common units dictionary for regex parsing in French & English
COMMON_UNITS = [
    "g", "kg", "ml", "cl", "l", "litre", "litres", "gramme", "grammes",
    "kilo", "kilos", "c. à soupe", "cuillère à soupe", "cuillères à soupe", "cas", "càs",
    "c. à café", "cuillère à café", "cuillères à café", "cac", "càc",
    "verre", "verres", "tasse", "tasses", "pincée", "pincées", "tranche", "tranches",
    "gousse", "gousses", "branche", "branches", "feuille", "feuilles", "brin", "brins",
    "boîte", "boîtes", "sachet", "sachets", "pot", "pots", "morceau", "morceaux",
    "poignée", "poignées", "filet", "filets", "noix", "boule", "boules",
    "tsp", "tbsp", "cup", "cups", "oz", "lb", "pinch"
]


def parse_duration_to_minutes(iso_or_str: Any) -> int:
    """Parses ISO 8601 duration (PT1H30M, PT45M) or string to minutes"""
    if not iso_or_str:
        return 0
    if isinstance(iso_or_str, (int, float)):
        return int(iso_or_str)

    text = str(iso_or_str).strip().upper()
    if text.startswith("PT") or text.startswith("P"):
        hours = 0
        minutes = 0
        h_match = re.search(r'(\d+)\s*H', text)
        if h_match:
            hours = int(h_match.group(1))
        m_match = re.search(r'(\d+)\s*M', text)
        if m_match:
            minutes = int(m_match.group(1))
        return hours * 60 + minutes

    # Try normal text matching (ex: "1h30", "1h 30min", "45 min", "1 heure")
    text_lower = str(iso_or_str).lower()
    hm_match = re.search(r'(\d+)\s*(?:h|heure|heures|hr|hrs)\s*(\d+)?\s*(?:min|minute|minutes)?', text_lower)
    if hm_match:
        hours = int(hm_match.group(1))
        minutes = int(hm_match.group(2)) if hm_match.group(2) else 0
        return hours * 60 + minutes

    m_match = re.search(r'(\d+)\s*(?:min|minute|minutes)', text_lower)
    if m_match:
        return int(m_match.group(1))

    num_match = re.search(r'(\d+)', text_lower)
    if num_match:
        return int(num_match.group(1))

    return 0


def parse_servings_number(servings_raw: Any) -> int:
    """Extracts integer number of servings from raw string/list"""
    if not servings_raw:
        return 4
    if isinstance(servings_raw, (int, float)):
        return max(1, int(servings_raw))
    if isinstance(servings_raw, list):
        servings_raw = " ".join(str(x) for x in servings_raw)

    match = re.search(r'(\d+)', str(servings_raw))
    if match:
        val = int(match.group(1))
        return val if 1 <= val <= 100 else 4
    return 4


def detect_timer_seconds(instruction_text: str) -> int:
    """Detects duration mentioned in step instruction to recommend timer (in seconds)"""
    text = instruction_text.lower()
    # Match phrases like: "pendant 15 min", "laisser mijoter 20 minutes", "cuire 1 h 30", "pendant 45 secondes"
    sec_match = re.search(r'(?:pendant|durant|environ)?\s*(\d+)\s*(?:s|sec|seconde|secondes)\b', text)
    if sec_match:
        return int(sec_match.group(1))

    # Match hour + minutes: "1h30", "1 heure 15 minutes"
    hm_match = re.search(r'(\d+)\s*(?:h|heure|heures)\s*(?:et)?\s*(\d+)\s*(?:min|minute|minutes)?', text)
    if hm_match:
        hours = int(hm_match.group(1))
        mins = int(hm_match.group(2))
        return (hours * 60 + mins) * 60

    # Match only hours: "2 heures", "1h"
    h_match = re.search(r'(?:pendant|durant|environ)?\s*(\d+)\s*(?:h|heure|heures|hr)\b', text)
    if h_match:
        return int(h_match.group(1)) * 3600

    # Match minutes: "15 min", "30 minutes"
    m_match = re.search(r'(?:pendant|durant|environ|environ\s+de)?\s*(\d+)\s*(?:min|minute|minutes)\b', text)
    if m_match:
        mins = int(m_match.group(1))
        if 1 <= mins <= 480:  # Reasonable range (up to 8 hours)
            return mins * 60

    return 0


def parse_ingredient_line(line: str) -> schemas.IngredientCreate:
    """Intelligently splits a raw ingredient string into quantity, unit, name, and notes"""
    clean = re.sub(r'\s+', ' ', line).strip()
    if not clean:
        return schemas.IngredientCreate(name="Ingrédient", quantity=None, unit=None, notes=None)

    # Fractions support: ½, ⅓, ¼, ¾, 1/2, 3/4
    fraction_map = {"½": 0.5, "⅓": 0.33, "¼": 0.25, "¾": 0.75, "⅔": 0.67, "⅛": 0.125}
    for char, val in fraction_map.items():
        if char in clean:
            clean = clean.replace(char, str(val))

    # Pattern: [quantity] [unit] [de / d' / of] [name] [(notes)]
    # Example: "250 g de farine T55", "3 c. à soupe d'huile d'olive", "4 œufs (jaunes uniquement)"

    # Extract parenthesized notes
    notes = None
    note_match = re.search(r'\((.*?)\)', clean)
    if note_match:
        notes = note_match.group(1).strip()
        clean = re.sub(r'\(.*?\)', '', clean).strip()

    # Match leading quantity (e.g. "1.5", "1/2", "200")
    qty = None
    unit = None
    name = clean

    qty_match = re.match(r'^(\d+\s*/\s*\d+|\d+(?:[.,]\d+)?)\s*(.*)', clean)
    if qty_match:
        raw_qty = qty_match.group(1).replace(',', '.')
        if '/' in raw_qty:
            num, den = raw_qty.split('/')
            try:
                qty = round(float(num) / float(den), 2)
            except ZeroDivisionError:
                qty = None
        else:
            try:
                qty = float(raw_qty)
            except ValueError:
                qty = None

        rest = qty_match.group(2).strip()

        # Check for unit in rest
        matched_unit = None
        for u in sorted(COMMON_UNITS, key=len, reverse=True):
            pattern = rf'^{re.escape(u)}\b(?:\s+d[\'e]\s+|\s+of\s+|\s+)?(.*)'
            u_match = re.match(pattern, rest, re.IGNORECASE)
            if u_match:
                matched_unit = u
                name = u_match.group(1).strip()
                break

        if matched_unit:
            unit = matched_unit
        else:
            # Remove possible leading "de " or "d'"
            name = re.sub(r'^(?:d[\'e]\s+|of\s+)', '', rest, flags=re.IGNORECASE).strip()
            if not name:
                name = rest

    # Clean up name
    name = re.sub(r'^(?:d[\'e]\s+|of\s+)', '', name, flags=re.IGNORECASE).strip()
    if not name:
        name = clean

    return schemas.IngredientCreate(
        quantity=qty,
        unit=unit,
        name=name.capitalize() if name else "Ingrédient",
        notes=notes
    )


def extract_from_json_ld(soup: BeautifulSoup, source_url: str) -> Optional[schemas.RecipeImportPreview]:
    """Extracts recipe data from Schema.org JSON-LD tags"""
    scripts = soup.find_all("script", type="application/ld+json")
    for script in scripts:
        try:
            if not script.string:
                continue
            data = json.loads(script.string.strip())

            # Handle @graph wrapper
            items = []
            if isinstance(data, dict):
                if "@graph" in data:
                    items = data["@graph"]
                else:
                    items = [data]
            elif isinstance(data, list):
                items = data

            for item in items:
                if not isinstance(item, dict):
                    continue
                type_val = item.get("@type", "")
                if isinstance(type_val, list):
                    is_recipe = "Recipe" in type_val
                else:
                    is_recipe = type_val == "Recipe"

                if is_recipe:
                    title = item.get("name") or "Recette importée"
                    description = item.get("description") or ""

                    # Category
                    category = "Plat"
                    raw_cat = item.get("recipeCategory")
                    if raw_cat:
                        if isinstance(raw_cat, list) and raw_cat:
                            category = str(raw_cat[0])
                        else:
                            category = str(raw_cat)

                    # Times
                    prep_time = parse_duration_to_minutes(item.get("prepTime"))
                    cook_time = parse_duration_to_minutes(item.get("cookTime"))
                    total_time = parse_duration_to_minutes(item.get("totalTime"))
                    if prep_time == 0 and cook_time == 0 and total_time > 0:
                        prep_time = min(15, total_time)
                        cook_time = total_time - prep_time

                    # Servings
                    servings = parse_servings_number(item.get("recipeYield"))

                    # Image
                    image_url = None
                    raw_img = item.get("image")
                    if isinstance(raw_img, str):
                        image_url = raw_img
                    elif isinstance(raw_img, list) and raw_img:
                        first_img = raw_img[0]
                        image_url = first_img if isinstance(first_img, str) else first_img.get("url")
                    elif isinstance(raw_img, dict):
                        image_url = raw_img.get("url")

                    # Ingredients
                    ingredients = []
                    raw_ings = item.get("recipeIngredient") or []
                    for ing_line in raw_ings:
                        if isinstance(ing_line, str) and ing_line.strip():
                            ingredients.append(parse_ingredient_line(ing_line))

                    # Instructions / Steps
                    steps = []
                    raw_steps = item.get("recipeInstructions") or []
                    step_num = 1

                    if isinstance(raw_steps, str):
                        for s in raw_steps.split("\n"):
                            if s.strip():
                                steps.append(schemas.StepCreate(
                                    step_number=step_num,
                                    instruction=s.strip(),
                                    timer_seconds=detect_timer_seconds(s)
                                ))
                                step_num += 1
                    elif isinstance(raw_steps, list):
                        for st in raw_steps:
                            if isinstance(st, str) and st.strip():
                                steps.append(schemas.StepCreate(
                                    step_number=step_num,
                                    instruction=st.strip(),
                                    timer_seconds=detect_timer_seconds(st)
                                ))
                                step_num += 1
                            elif isinstance(st, dict):
                                text = st.get("text") or st.get("name") or ""
                                if text.strip():
                                    steps.append(schemas.StepCreate(
                                        step_number=step_num,
                                        instruction=text.strip(),
                                        timer_seconds=detect_timer_seconds(text)
                                    ))
                                    step_num += 1

                    # Tags / Keywords
                    tags = []
                    keywords = item.get("keywords")
                    if keywords:
                        if isinstance(keywords, str):
                            tags = [t.strip() for t in keywords.split(",") if t.strip()][:5]
                        elif isinstance(keywords, list):
                            tags = [str(t).strip() for t in keywords if str(t).strip()][:5]

                    return schemas.RecipeImportPreview(
                        title=title.strip(),
                        description=description.strip() if description else "",
                        category=category.strip() if category else "Plat",
                        prep_time_min=prep_time or 15,
                        cook_time_min=cook_time or 0,
                        base_servings=servings,
                        image_url=image_url,
                        source_url=source_url,
                        ingredients=ingredients,
                        steps=steps,
                        tags=tags
                    )
        except Exception as e:
            logger.warning(f"Error parsing JSON-LD in {source_url}: {e}")
            continue

    return None


def scrape_recipe_url(url: str) -> schemas.RecipeImportPreview:
    """Main scraping function supporting recipe-scrapers library and JSON-LD fallback"""
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/122.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
    }

    # 1. Try recipe_scrapers library if available
    try:
        from recipe_scrapers import scrape_me
        scraper = scrape_me(url)
        title = scraper.title()
        image = scraper.image()
        servings = parse_servings_number(scraper.yields())
        total_time = scraper.total_time() or 30
        prep_time = min(15, total_time)
        cook_time = max(0, total_time - prep_time)
        category = scraper.category() or "Plat"

        raw_ings = scraper.ingredients()
        ingredients = [parse_ingredient_line(i) for i in raw_ings if i.strip()]

        raw_inst = scraper.instructions()
        steps = []
        if isinstance(raw_inst, str):
            inst_lines = [s.strip() for s in raw_inst.split("\n") if s.strip()]
        else:
            inst_lines = list(raw_inst)

        for idx, inst in enumerate(inst_lines):
            steps.append(schemas.StepCreate(
                step_number=idx + 1,
                instruction=inst,
                timer_seconds=detect_timer_seconds(inst)
            ))

        return schemas.RecipeImportPreview(
            title=title or "Recette importée",
            description=scraper.description() or "",
            category=category,
            prep_time_min=prep_time,
            cook_time_min=cook_time,
            base_servings=servings,
            image_url=image,
            source_url=url,
            ingredients=ingredients,
            steps=steps,
            tags=[]
        )
    except Exception as err:
        logger.info(f"recipe_scrapers did not handle URL {url}: {err}. Falling back to HTML/JSON-LD.")

    # 2. Fallback: Fetch page HTML and extract JSON-LD Schema.org Recipe
    resp = requests.get(url, headers=headers, timeout=12)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.content, "html.parser")

    preview = extract_from_json_ld(soup, url)
    if preview:
        return preview

    # 3. Final Fallback: Basic meta tag extraction
    title_tag = soup.find("meta", property="og:title") or soup.find("title")
    title = title_tag.get("content", "") if title_tag and title_tag.name == "meta" else (title_tag.text if title_tag else "Recette importée")
    title = re.sub(r'\s*[-|–]\s*(?:Marmiton|750g|CuisineAZ|Chefclub).*', '', title, flags=re.IGNORECASE).strip()

    img_tag = soup.find("meta", property="og:image")
    image_url = img_tag.get("content") if img_tag else None

    desc_tag = soup.find("meta", property="og:description") or soup.find("meta", attrs={"name": "description"})
    description = desc_tag.get("content", "") if desc_tag else ""

    return schemas.RecipeImportPreview(
        title=title or "Recette importée",
        description=description,
        category="Plat",
        prep_time_min=20,
        cook_time_min=25,
        base_servings=4,
        image_url=image_url,
        source_url=url,
        ingredients=[],
        steps=[],
        tags=[]
    )
