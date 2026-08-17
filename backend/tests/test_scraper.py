from bs4 import BeautifulSoup
from backend.app.scraper import (
    parse_duration_to_minutes,
    parse_servings_number,
    detect_timer_seconds,
    parse_ingredient_line,
    extract_from_json_ld
)


def test_parse_duration():
    assert parse_duration_to_minutes("PT1H30M") == 90
    assert parse_duration_to_minutes("PT45M") == 45
    assert parse_duration_to_minutes("PT2H") == 120
    assert parse_duration_to_minutes("1h30") == 90
    assert parse_duration_to_minutes("45 min") == 45
    assert parse_duration_to_minutes("2 heures") == 120
    assert parse_duration_to_minutes(30) == 30


def test_parse_servings():
    assert parse_servings_number(4) == 4
    assert parse_servings_number("6 personnes") == 6
    assert parse_servings_number("pour 8 convives") == 8
    assert parse_servings_number(None) == 4


def test_detect_timer():
    assert detect_timer_seconds("Laisser mijoter pendant 15 min à feu doux.") == 900
    assert detect_timer_seconds("Faire dorer les oignons 5 minutes.") == 300
    assert detect_timer_seconds("Enfourner pendant 1h30.") == 5400
    assert detect_timer_seconds("Mélanger tous les ingrédients sans attendre.") == 0


def test_parse_ingredient_line():
    ing1 = parse_ingredient_line("250 g de farine T55")
    assert ing1.quantity == 250
    assert ing1.unit == "g"
    assert "farine" in ing1.name.lower()

    ing2 = parse_ingredient_line("3 c. à soupe d'huile d'olive")
    assert ing2.quantity == 3
    assert ing2.unit == "c. à soupe"
    assert "huile d'olive" in ing2.name.lower()

    ing3 = parse_ingredient_line("4 œufs entiers (jaunes séparés)")
    assert ing3.quantity == 4
    assert "œufs" in ing3.name.lower() or "oeufs" in ing3.name.lower()
    assert ing3.notes == "jaunes séparés"

    ing4 = parse_ingredient_line("1/2 bouquet de persil frais")
    assert ing4.quantity == 0.5
    assert "persil" in ing4.name.lower()


def test_extract_json_ld_sample():
    sample_html = """
    <html>
    <head>
        <script type="application/ld+json">
        {
            "@context": "https://schema.org",
            "@type": "Recipe",
            "name": "Clafoutis aux Cerises Noires",
            "description": "Un clafoutis moelleux et fondant du Limousin.",
            "recipeCategory": "Dessert",
            "prepTime": "PT15M",
            "cookTime": "PT40M",
            "recipeYield": "6",
            "image": "https://example.com/clafoutis.jpg",
            "recipeIngredient": [
                "500 g de cerises noires",
                "4 œufs",
                "100 g de sucre",
                "125 g de farine"
            ],
            "recipeInstructions": [
                {"@type": "HowToStep", "text": "Préchauffer le four à 180°C."},
                {"@type": "HowToStep", "text": "Mélanger les œufs avec le sucre et la farine."},
                {"@type": "HowToStep", "text": "Verser dans le plat et enfourner 40 minutes."}
            ]
        }
        </script>
    </head>
    <body></body>
    </html>
    """
    soup = BeautifulSoup(sample_html, "html.parser")
    res = extract_from_json_ld(soup, "https://example.com/recette-clafoutis")
    assert res is not None
    assert res.title == "Clafoutis aux Cerises Noires"
    assert res.prep_time_min == 15
    assert res.cook_time_min == 40
    assert res.base_servings == 6
    assert len(res.ingredients) == 4
    assert len(res.steps) == 3
    assert res.steps[2].timer_seconds == 2400
