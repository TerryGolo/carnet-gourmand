from sqlalchemy.orm import Session
from . import models, crud, schemas

SAMPLE_RECIPES = [
    {
        "title": "Risotto Crémeux aux Champignons des Bois",
        "description": "Un risotto italien authentique, onctueux et parfumé au vin blanc, parmesan affiné et champignons sautés au beurre persillé.",
        "category": "Plat",
        "prep_time_min": 15,
        "cook_time_min": 25,
        "rest_time_min": 5,
        "base_servings": 4,
        "difficulty": "Moyen",
        "cost": "Moyen",
        "image_url": "https://images.unsplash.com/photo-1633964913295-ceb43826e7c9?auto=format&fit=crop&w=1000&q=80",
        "source_url": None,
        "notes": "Utilisez impérativement du riz Carnaroli ou Arborio et maintenez le bouillon bien chaud pendant toute la cuisson.",
        "is_favorite": True,
        "tags": ["Italien", "Végétarien", "Automne", "Réconfortant"],
        "ingredients": [
            {"quantity": 320, "unit": "g", "name": "Riz Arborio ou Carnaroli", "notes": None, "position": 0},
            {"quantity": 400, "unit": "g", "name": "Champignons variés (cèpes, chanterelles, girolles)", "notes": "nettoyés et émincés", "position": 1},
            {"quantity": 1, "unit": "l", "name": "Bouillon de légumes chaud", "notes": "gardé frémissant", "position": 2},
            {"quantity": 1, "unit": "pièce", "name": "Échalote", "notes": "finement ciselée", "position": 3},
            {"quantity": 15, "unit": "cl", "name": "Vin blanc sec", "notes": None, "position": 4},
            {"quantity": 60, "unit": "g", "name": "Parmigiano Reggiano", "notes": "fraîchement râpé", "position": 5},
            {"quantity": 40, "unit": "g", "name": "Beurre doux", "notes": "bien froid coupé en dés", "position": 6},
            {"quantity": 2, "unit": "c. à soupe", "name": "Huile d'olive extra vierge", "notes": None, "position": 7},
            {"quantity": 2, "unit": "gousses", "name": "Ail", "notes": "hachées", "position": 8},
            {"quantity": 1, "unit": "poignée", "name": "Persil plat frais", "notes": "haché", "position": 9},
            {"quantity": None, "unit": None, "name": "Sel et poivre du moulin", "notes": "selon votre goût", "position": 10}
        ],
        "steps": [
            {
                "step_number": 1,
                "instruction": "Dans une poêle bien chaude, faites sauter les champignons avec 1 cuillère à soupe d'huile d'olive, l'ail haché et le persil pendant 6 à 8 minutes jusqu'à ce qu'ils soient dorés. Salez, poivrez et réservez.",
                "timer_seconds": 420
            },
            {
                "step_number": 2,
                "instruction": "Dans une sauteuse ou une cocotte à fond épais, faites suer l'échalote ciselée dans 1 cuillère à soupe d'huile d'olive et 10g de beurre à feu doux pendant 3 minutes sans coloration.",
                "timer_seconds": 180
            },
            {
                "step_number": 3,
                "instruction": "Ajoutez le riz et faites-le nacrer à feu moyen pendant 2 minutes jusqu'à ce que les grains deviennent translucides avec un cœur blanc opaque.",
                "timer_seconds": 120
            },
            {
                "step_number": 4,
                "instruction": "Déglacez avec le vin blanc sec et remuez doucement jusqu'à absorption complète de l'alcool.",
                "timer_seconds": 120
            },
            {
                "step_number": 5,
                "instruction": "Versez une louche de bouillon chaud frémissant sur le riz. Laissez absorber en remuant régulièrement. Répétez l'opération louche par louche pendant environ 18 minutes.",
                "timer_seconds": 1080
            },
            {
                "step_number": 6,
                "instruction": "Éteignez le feu (l'étape cruciale de la 'mantecatura'). Incorporez le parmesan râpé et les dés de beurre très froid en fouettant délicatement pour créer l'émulsion crémeuse. Ajoutez les 3/4 des champignons.",
                "timer_seconds": 120
            },
            {
                "step_number": 7,
                "instruction": "Couvrez la casserole et laissez reposer 2 minutes. Servez immédiatement dans des assiettes creuses chaudes, surmonté des champignons restants et d'un tour de moulin à poivre.",
                "timer_seconds": 120
            }
        ]
    },
    {
        "title": "Tarte Tatin Caramélisée Traditionnelle",
        "description": "La célèbre tarte renversée aux pommes fondantes et caramélisées au beurre demi-sel, sur une pâte feuilletée croustillante et dorée.",
        "category": "Dessert",
        "prep_time_min": 30,
        "cook_time_min": 45,
        "rest_time_min": 15,
        "base_servings": 6,
        "difficulty": "Moyen",
        "cost": "Économique",
        "image_url": "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&w=1000&q=80",
        "source_url": None,
        "notes": "Les variétés Reine des Reinettes, Golden ou Boskoop tiennent particulièrement bien la cuisson.",
        "is_favorite": True,
        "tags": ["Pâtisserie", "Classique", "Tradition", "Gourmand"],
        "ingredients": [
            {"quantity": 1, "unit": "rouleau", "name": "Pâte feuilletée pur beurre", "notes": "ou pâte brisée maison", "position": 0},
            {"quantity": 2, "unit": "kg", "name": "Pommes fermes et acidulées", "notes": "épluchées, épépinées et coupées en quartiers", "position": 1},
            {"quantity": 150, "unit": "g", "name": "Sucre en poudre", "notes": None, "position": 2},
            {"quantity": 80, "unit": "g", "name": "Beurre demi-sel", "notes": "en morceaux", "position": 3},
            {"quantity": 1, "unit": "c. à café", "name": "Extrait de vanille pure", "notes": "ou 1 gousse grattée", "position": 4},
            {"quantity": 0.5, "unit": "c. à café", "name": "Cannelle moulue", "notes": "optionnel", "position": 5}
        ],
        "steps": [
            {
                "step_number": 1,
                "instruction": "Préchauffez votre four à 180°C (thermostat 6).",
                "timer_seconds": 0
            },
            {
                "step_number": 2,
                "instruction": "Dans un moule à manqué ou une poêle allant au four de 24 cm, versez le sucre et faites chauffer à sec sur feu moyen sans remuer jusqu'à l'obtention d'un beau caramel ambré.",
                "timer_seconds": 360
            },
            {
                "step_number": 3,
                "instruction": "Hors du feu, ajoutez le beurre demi-sel en dés et mélangez vivement au fouet pour lier le caramel. Ajoutez la vanille.",
                "timer_seconds": 60
            },
            {
                "step_number": 4,
                "instruction": "Disposez les quartiers de pommes bien serrés verticalement, le dos arrondi contre le fond du moule. N'hésitez pas à tasser, les pommes réduisent à la cuisson.",
                "timer_seconds": 300
            },
            {
                "step_number": 5,
                "instruction": "Faites précuire les pommes sur le feu doux pendant 10 minutes pour qu'elles s'imprègnent du caramel.",
                "timer_seconds": 600
            },
            {
                "step_number": 6,
                "instruction": "Recouvrez avec le disque de pâte feuilletée en rentrant soigneusement les bords vers l'intérieur du moule le long de la paroi. Piquez la pâte avec une fourchette.",
                "timer_seconds": 0
            },
            {
                "step_number": 7,
                "instruction": "Enfournez à 180°C pendant 35 minutes jusqu'à ce que la pâte soit bien dorée et gonflée.",
                "timer_seconds": 2100
            },
            {
                "step_number": 8,
                "instruction": "Sortez du four, laissez tiédir 10 à 15 minutes, puis démoulez d'un geste franc et rapide sur un plat de service. Dégustez tiède avec une boule de glace vanille ou de la crème fraîche épaisse.",
                "timer_seconds": 600
            }
        ]
    },
    {
        "title": "Soupe Thaï Coco Citronnelle (Tom Kha Gai)",
        "description": "Une explosion de saveurs d'Asie du Sud-Est : bouillon de lait de coco crémeux, parfumé à la citronnelle fraîche, gingembre, coriandre et citron vert.",
        "category": "Entrée",
        "prep_time_min": 15,
        "cook_time_min": 15,
        "rest_time_min": 0,
        "base_servings": 4,
        "difficulty": "Facile",
        "cost": "Moyen",
        "image_url": "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=1000&q=80",
        "source_url": None,
        "notes": "Pour une version végétarienne, remplacez le poulet par du tofu ferme et la sauce poisson par de la sauce soja claire.",
        "is_favorite": False,
        "tags": ["Thaï", "Exotique", "Soupe", "Express", "Sans Gluten"],
        "ingredients": [
            {"quantity": 400, "unit": "g", "name": "Blancs de poulet fermier", "notes": "coupés en fines lamelles", "position": 0},
            {"quantity": 400, "unit": "ml", "name": "Lait de coco entier", "notes": None, "position": 1},
            {"quantity": 500, "unit": "ml", "name": "Bouillon de volaille", "notes": None, "position": 2},
            {"quantity": 2, "unit": "tiges", "name": "Citronnelle", "notes": "écrasées et coupées en tronçons", "position": 3},
            {"quantity": 30, "unit": "g", "name": "Gingembre frais ou Galanga", "notes": "tranché finement", "position": 4},
            {"quantity": 150, "unit": "g", "name": "Champignons de Paris ou shiitakés", "notes": "émincés", "position": 5},
            {"quantity": 3, "unit": "c. à soupe", "name": "Sauce Nuoc-mâm (fish sauce)", "notes": None, "position": 6},
            {"quantity": 1, "unit": "c. à soupe", "name": "Sucre de canne", "notes": None, "position": 7},
            {"quantity": 2, "unit": "pièces", "name": "Citrons verts", "notes": "pressés en jus", "position": 8},
            {"quantity": 1, "unit": "bouquet", "name": "Coriandre fraîche", "notes": "effeuillée", "position": 9},
            {"quantity": 1, "unit": "pièce", "name": "Piment rouge doux", "notes": "finement émincé (optionnel)", "position": 10}
        ],
        "steps": [
            {
                "step_number": 1,
                "instruction": "Dans une casserole, portez à frémissement le bouillon de volaille avec la citronnelle écrasée et les tranches de gingembre pendant 5 minutes pour libérer tous les arômes.",
                "timer_seconds": 300
            },
            {
                "step_number": 2,
                "instruction": "Versez le lait de coco, la sauce nuoc-mâm et le sucre. Mélangez bien et laissez chauffer à feu doux 3 minutes sans faire bouillir à gros bouillons.",
                "timer_seconds": 180
            },
            {
                "step_number": 3,
                "instruction": "Ajoutez les lamelles de poulet et les champignons émincés. Laissez pocher doucement à couvert pendant 6 à 8 minutes jusqu'à ce que le poulet soit tendre et cuit à cœur.",
                "timer_seconds": 420
            },
            {
                "step_number": 4,
                "instruction": "Retirez du feu. Ajoutez le jus des citrons verts et mélangez. Ajustez l'assaisonnement selon vos préférences (plus de jus pour l'acidité, plus de nuoc-mâm pour le salé).",
                "timer_seconds": 0
            },
            {
                "step_number": 5,
                "instruction": "Servez bien chaud dans des bols avec beaucoup de coriandre fraîche et quelques lamelles de piment rouge.",
                "timer_seconds": 0
            }
        ]
    },
    {
        "title": "Spaghetti Cacio e Pepe à la Romaine",
        "description": "L'un des plus grands classiques romains avec seulement 3 ingrédients : pâtes al dente, pecorino romano râpé et poivre noir fraîchement concassé.",
        "category": "Plat",
        "prep_time_min": 5,
        "cook_time_min": 12,
        "rest_time_min": 0,
        "base_servings": 2,
        "difficulty": "Facile",
        "cost": "Économique",
        "image_url": "https://images.unsplash.com/photo-1621996346565-e3d5d62811b7?auto=format&fit=crop&w=1000&q=80",
        "source_url": None,
        "notes": "Le secret réside dans l'eau de cuisson des pâtes riche en amidon, qui émulsionne le fromage sans faire de grumeaux.",
        "is_favorite": False,
        "tags": ["Italien", "Express", "Pâtes", "Tradition"],
        "ingredients": [
            {"quantity": 250, "unit": "g", "name": "Spaghetti ou Tonnarelli de qualité", "notes": "tréfilées au bronze", "position": 0},
            {"quantity": 120, "unit": "g", "name": "Pecorino Romano AOP", "notes": "finement râpé", "position": 1},
            {"quantity": 1.5, "unit": "c. à soupe", "name": "Grains de poivre noir entier", "notes": "concassés au mortier", "position": 2},
            {"quantity": None, "unit": None, "name": "Gros sel marin", "notes": "pour l'eau de cuisson (avec modération)", "position": 3}
        ],
        "steps": [
            {
                "step_number": 1,
                "instruction": "Faites bouillir une grande casserole d'eau légèrement moins salée que d'habitude. Plongez les pâtes et faites cuire 2 minutes de moins que le temps indiqué sur l'emballage.",
                "timer_seconds": 600
            },
            {
                "step_number": 2,
                "instruction": "Dans une grande poêle à sec, torréfiez le poivre concassé à feu moyen pendant 1 minute jusqu'à ce qu'il dégage tous ses parfums.",
                "timer_seconds": 60
            },
            {
                "step_number": 3,
                "instruction": "Versez 2 louches d'eau bouillante de cuisson des pâtes dans la poêle avec le poivre. L'eau va mousser et s'aromatiser.",
                "timer_seconds": 0
            },
            {
                "step_number": 4,
                "instruction": "Dans un bol, mélangez le Pecorino râpé avec une louche d'eau de cuisson tiédie pour former une pâte crémeuse dense.",
                "timer_seconds": 0
            },
            {
                "step_number": 5,
                "instruction": "Égouttez les pâtes directement dans la poêle et faites-les sauter à feu vif 1 minute avec le poivre pour qu'elles s'enrobent de l'amidon.",
                "timer_seconds": 60
            },
            {
                "step_number": 6,
                "instruction": "Retirez impérativement la poêle du feu (la chaleur résiduelle suffit). Versez la crème de Pecorino et remuez énergiquement pour créer une sauce soyeuse et brillante.",
                "timer_seconds": 60
            },
            {
                "step_number": 7,
                "instruction": "Servez aussitôt avec un surplus de Pecorino râpé et de poivre fraîchement moulu.",
                "timer_seconds": 0
            }
        ]
    },
    {
        "title": "Guacamole Authentique & Pico de Gallo",
        "description": "Le véritable guacamole mexicain : avocats écrasés à la fourchette, coriandre, piment jalapeño, jus de lime et sa garniture fraîche.",
        "category": "Apéro",
        "prep_time_min": 12,
        "cook_time_min": 0,
        "rest_time_min": 0,
        "base_servings": 4,
        "difficulty": "Facile",
        "cost": "Économique",
        "image_url": "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1000&q=80",
        "source_url": None,
        "notes": "Ne mixez jamais le guacamole au robot : la texture rustique avec morceaux est essentielle !",
        "is_favorite": False,
        "tags": ["Mexicain", "Apéro", "Végétarien", "Sans Cuisson", "Express"],
        "ingredients": [
            {"quantity": 3, "unit": "pièces", "name": "Avocats Hass bien mûrs", "notes": None, "position": 0},
            {"quantity": 1, "unit": "pièce", "name": "Tomate mûre et ferme", "notes": "épépinée et coupée en petits dés", "position": 1},
            {"quantity": 0.5, "unit": "pièce", "name": "Oignon rouge", "notes": "finement haché", "position": 2},
            {"quantity": 1, "unit": "pièce", "name": "Piment Jalapeño ou piment vert", "notes": "épépiné et émincé très finement", "position": 3},
            {"quantity": 1.5, "unit": "pièces", "name": "Limes (citrons verts)", "notes": "pressées en jus", "position": 4},
            {"quantity": 0.5, "unit": "bouquet", "name": "Coriandre fraîche", "notes": "finement ciselée", "position": 5},
            {"quantity": 0.5, "unit": "c. à café", "name": "Sel de mer fin", "notes": None, "position": 6}
        ],
        "steps": [
            {
                "step_number": 1,
                "instruction": "Dans un bol ou un molcajete (mortier), écrasez l'oignon haché, le piment et le sel avec une pincée de coriandre pour exprimer les huiles essentielles.",
                "timer_seconds": 0
            },
            {
                "step_number": 2,
                "instruction": "Coupez les avocats en deux, retirez les noyaux et prélevez la chair à l'aide d'une cuillère.",
                "timer_seconds": 0
            },
            {
                "step_number": 3,
                "instruction": "Ajoutez la chair d'avocat et le jus de lime dans le bol. Écrasez grossièrement à la fourchette en gardant des morceaux.",
                "timer_seconds": 0
            },
            {
                "step_number": 4,
                "instruction": "Incorporez délicatement les dés de tomate et le reste de coriandre fraîche.",
                "timer_seconds": 0
            },
            {
                "step_number": 5,
                "instruction": "Goûtez et ajustez en sel ou en jus de lime. Servez immédiatement avec des chips de maïs tortillas croustillantes.",
                "timer_seconds": 0
            }
        ]
    }
]


def populate_sample_data(db: Session):
    """Adds default recipes if database is empty"""
    count = db.query(models.Recipe).count()
    if count > 0:
        return

    for rec_data in SAMPLE_RECIPES:
        recipe_create = schemas.RecipeCreate(
            title=rec_data["title"],
            description=rec_data["description"],
            category=rec_data["category"],
            prep_time_min=rec_data["prep_time_min"],
            cook_time_min=rec_data["cook_time_min"],
            rest_time_min=rec_data["rest_time_min"],
            base_servings=rec_data["base_servings"],
            difficulty=rec_data["difficulty"],
            cost=rec_data["cost"],
            image_url=rec_data["image_url"],
            source_url=rec_data["source_url"],
            notes=rec_data["notes"],
            is_favorite=rec_data["is_favorite"],
            tags=rec_data["tags"],
            ingredients=[schemas.IngredientCreate(**i) for i in rec_data["ingredients"]],
            steps=[schemas.StepCreate(**s) for s in rec_data["steps"]]
        )
        crud.create_recipe(db, recipe_create)
