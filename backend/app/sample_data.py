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
    },
    {
        "title": "Tacos de Carnitas Zéro Gaspillage & Salsa Verde",
        "description": "De succulentes carnitas de porc croustillantes et fondantes, cuites lentement et confites aux aromates. Le jus de cuisson réduit sert de base riche pour une Salsa Verde maison acidulée et zéro gaspillage.",
        "category": "Plat",
        "prep_time_min": 25,
        "cook_time_min": 230,
        "rest_time_min": 10,
        "base_servings": 6,
        "difficulty": "Moyen",
        "cost": "Moyen",
        "image_url": "https://www.seriouseats.com/thmb/aGULhJSUgBhRRWtLVUOCqke-Qv4=/1500x0/filters:no_upscale():max_bytes(150000):strip_icc()/20220209-no-waste-tacos-de-carnitas-with-salsa-verde-Step5-d07968efc240474a88f0873339177893.jpg",
        "source_url": None,
        "notes": "Le secret réside dans la réutilisation totale du jus de cuisson du porc pour pocher les tomatillos et mixer la salsa verde : explosion de saveurs garantie sans aucun gaspillage !",
        "is_favorite": True,
        "tags": ["Mexicain", "Tacos", "Porc", "Zéro Gaspillage", "Mijoté", "Convivial"],
        "ingredients": [
            {"section": "Carnitas de porc", "quantity": 1.35, "unit": "kg", "name": "Épaule de porc sans os", "notes": "coupée en gros cubes de 5 cm", "position": 0},
            {"section": "Carnitas de porc", "quantity": 1, "unit": "pièce", "name": "Oignon moyen", "notes": "coupé en quartiers", "position": 1},
            {"section": "Carnitas de porc", "quantity": 4, "unit": "gousses", "name": "Ail frais", "notes": "pelées et coupées en deux", "position": 2},
            {"section": "Carnitas de porc", "quantity": 1, "unit": "pièce", "name": "Orange non traitée", "notes": "coupée en 4 et pressée", "position": 3},
            {"section": "Carnitas de porc", "quantity": 2, "unit": "pièces", "name": "Feuilles de laurier", "notes": "séchées", "position": 4},
            {"section": "Carnitas de porc", "quantity": 1, "unit": "pièce", "name": "Bâton de cannelle", "notes": "cassé en morceaux", "position": 5},
            {"section": "Carnitas de porc", "quantity": 60, "unit": "ml", "name": "Huile végétale neutre", "notes": None, "position": 6},
            {"section": "Carnitas de porc", "quantity": 1, "unit": "c. à soupe", "name": "Gros sel de mer", "notes": "plus pour l'assaisonnement", "position": 7},
            {"section": "Salsa Verde", "quantity": 700, "unit": "g", "name": "Tomatillos frais", "notes": "pelés et coupés en deux (environ 6 pièces)", "position": 8},
            {"section": "Salsa Verde", "quantity": 1, "unit": "pièce", "name": "Oignon moyen", "notes": "en quartiers pour la cuisson", "position": 9},
            {"section": "Salsa Verde", "quantity": 2, "unit": "gousses", "name": "Ail frais", "notes": "pelées et coupées en deux", "position": 10},
            {"section": "Salsa Verde", "quantity": 2, "unit": "pièces", "name": "Piments Jalapeños", "notes": "équeutés et coupés en deux", "position": 11},
            {"section": "Garniture & Service", "quantity": 1, "unit": "pièce", "name": "Oignon moyen", "notes": "finement émincé", "position": 12},
            {"section": "Garniture & Service", "quantity": 0.5, "unit": "bouquet", "name": "Coriandre fraîche", "notes": "finement ciselée", "position": 13},
            {"section": "Garniture & Service", "quantity": 24, "unit": "pièces", "name": "Petites tortillas de maïs", "notes": "fraîches", "position": 14},
            {"section": "Garniture & Service", "quantity": 150, "unit": "g", "name": "Queso fresco ou Feta", "notes": "émietté", "position": 15},
            {"section": "Garniture & Service", "quantity": 3, "unit": "pièces", "name": "Limes (citrons verts)", "notes": "coupées en quartiers", "position": 16}
        ],
        "steps": [
            {
                "section": "Garniture & Service",
                "step_number": 1,
                "instruction": "Préchauffez le four à 135°C (275°F) avec la grille au milieu. Coupez un oignon en petits dés fins et mélangez-le dans un bol avec la coriandre fraîche ciselée. Réservez au frais pour le dressage final.",
                "timer_seconds": 0
            },
            {
                "section": "Carnitas de porc",
                "step_number": 2,
                "instruction": "Assaisonnez les cubes de porc avec 1 cuillère à soupe de sel. Disposez-les serrés dans un plat allant au four (23x33 cm). Pressez les 4 quartiers d'orange sur la viande puis glissez les écorces entre les morceaux. Ajoutez les quartiers d'oignon, l'ail, les feuilles de laurier et le bâton de cannelle.",
                "timer_seconds": 0
            },
            {
                "section": "Carnitas de porc",
                "step_number": 3,
                "instruction": "Arrosez la surface de porc avec l'huile végétale. Couvrez très hermétiquement le plat d'une double feuille de papier d'aluminium. Enfournez et laissez confire doucement jusqu'à ce que la viande soit ultra tendre et se défasse à la fourchette, environ 3h30.",
                "timer_seconds": 12600
            },
            {
                "section": "Carnitas de porc",
                "step_number": 4,
                "instruction": "Placez une passoire fine sur un grand récipient. Retirez et jetez les écorces d'orange, le laurier et la cannelle. Transférez le porc et son jus dans la passoire et laissez égoutter 10 minutes. Remettez le porc dans son plat et versez le jus de cuisson dans une casserole moyenne.",
                "timer_seconds": 600
            },
            {
                "section": "Salsa Verde",
                "step_number": 5,
                "instruction": "Dans la casserole contenant le jus de porc dégraissé, ajoutez les tomatillos coupés en deux, les quartiers d'oignon restant, l'ail et les jalapeños. Complétez avec de l'eau pour couvrir à mi-hauteur. Portez à ébullition puis laissez mijoter 10 minutes jusqu'à tendreté des légumes.",
                "timer_seconds": 600
            },
            {
                "section": "Salsa Verde",
                "step_number": 6,
                "instruction": "Mixez la salsa au mixeur plongeant jusqu'à consistance lisse et nappante. Salez au goût et réservez au frais. Effilochez le porc en gros morceaux à l'aide de deux fourchettes en incorporant une cuillère de son gras réservé pour préserver tout le moelleux.",
                "timer_seconds": 0
            },
            {
                "section": "Carnitas de porc",
                "step_number": 7,
                "instruction": "Allumez le gril du four (broiler) à puissance maximale. Enfournez le porc effiloché pendant 6 minutes jusqu'à ce que les pointes soient bien dorées et croustillantes. Mélangez pour exposer de nouveaux morceaux et repassez sous le gril 6 minutes supplémentaires.",
                "timer_seconds": 720
            },
            {
                "section": "Garniture & Service",
                "step_number": 8,
                "instruction": "Faites chauffer une poêle en fonte à feu vif. Trempez rapidement chaque tortilla de maïs dans un bol d'eau, puis déposez-la dans la poêle chaude 30 secondes par face jusqu'à ce qu'elle soit souple et légèrement tachetée. Réservez au chaud dans un torchon propre.",
                "timer_seconds": 30
            },
            {
                "section": "Garniture & Service",
                "step_number": 9,
                "instruction": "Pour servir, superposez deux tortillas de maïs chaudes. Déposez une généreuse portion de carnitas croustillantes au centre, nappez de salsa verde maison, parsemez du mélange oignon-coriandre et de fromage émietté. Dégustez aussitôt avec un quartier de lime !",
                "timer_seconds": 0
            }
        ]
    },
    {
        "title": "Poulet Tikka au Yogourt & Sauce aux Épinards",
        "description": "Le classique indien revisité : hauts de cuisses marinés au yogourt 11% et épices garam masala, grillés au four puis mijotés dans une sauce riche aux tomates et bébés épinards.",
        "category": "Plat",
        "prep_time_min": 25,
        "cook_time_min": 35,
        "rest_time_min": 240,
        "base_servings": 4,
        "difficulty": "Moyen",
        "cost": "Moyen",
        "image_url": "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=1000&q=80",
        "source_url": None,
        "notes": "Une partie du mélange d'épices est réservée pour parfumer la sauce chaude avec les oignons dorés au beurre.",
        "is_favorite": True,
        "tags": ["Indien", "Épicé", "Poulet", "Mijoté", "Réconfortant"],
        "ingredients": [
            {"section": "Poulet mariné", "quantity": 30, "unit": "ml", "name": "Gingembre frais", "notes": "râpé finement (2 c. à soupe)", "position": 0},
            {"section": "Poulet mariné", "quantity": 4, "unit": "gousses", "name": "Ail", "notes": "râpées finement", "position": 1},
            {"section": "Poulet mariné", "quantity": 15, "unit": "ml", "name": "Garam masala", "notes": "1 c. à soupe", "position": 2},
            {"section": "Poulet mariné", "quantity": 15, "unit": "ml", "name": "Paprika doux", "notes": "1 c. à soupe", "position": 3},
            {"section": "Poulet mariné", "quantity": 5, "unit": "ml", "name": "Cumin moulu", "notes": "1 c. à thé", "position": 4},
            {"section": "Poulet mariné", "quantity": 2.5, "unit": "ml", "name": "Curcuma", "notes": "1/2 c. à thé", "position": 5},
            {"section": "Poulet mariné", "quantity": 1, "unit": "ml", "name": "Piment de cayenne", "notes": "1/4 c. à thé", "position": 6},
            {"section": "Poulet mariné", "quantity": 7.5, "unit": "ml", "name": "Sel", "notes": "1 1/2 c. à thé", "position": 7},
            {"section": "Poulet mariné", "quantity": 5, "unit": "ml", "name": "Huile végétale", "notes": "1 c. à thé", "position": 8},
            {"section": "Poulet mariné", "quantity": 180, "unit": "ml", "name": "Yogourt nature 11%", "notes": "3/4 tasse", "position": 9},
            {"section": "Poulet mariné", "quantity": 900, "unit": "g", "name": "Hauts de cuisses de poulet désossés", "notes": "sans peau, coupés en 3 morceaux chacun", "position": 10},
            {"section": "Sauce", "quantity": 2, "unit": "pièces", "name": "Oignons moyens", "notes": "émincés", "position": 11},
            {"section": "Sauce", "quantity": 40, "unit": "g", "name": "Beurre doux", "notes": "3 c. à soupe", "position": 12},
            {"section": "Sauce", "quantity": 1, "unit": "boîte", "name": "Tomates en dés (398 ml)", "notes": "14 oz", "position": 13},
            {"section": "Sauce", "quantity": 250, "unit": "ml", "name": "Eau", "notes": "1 tasse", "position": 14},
            {"section": "Sauce", "quantity": 250, "unit": "ml", "name": "Yogourt nature 11%", "notes": "1 tasse", "position": 15},
            {"section": "Sauce", "quantity": 140, "unit": "g", "name": "Bébés épinards", "notes": "environ 6 tasses tassées", "position": 16},
            {"section": "Garniture & Service", "quantity": 1, "unit": "poignée", "name": "Feuilles de coriandre fraîche", "notes": "pour le service", "position": 17},
            {"section": "Garniture & Service", "quantity": 300, "unit": "g", "name": "Riz basmati cuit", "notes": "en accompagnement", "position": 18}
        ],
        "steps": [
            {
                "section": "Poulet mariné",
                "step_number": 1,
                "instruction": "Dans un petit bol, mélanger le gingembre râpé, l'ail, les épices (garam masala, paprika, cumin, curcuma, cayenne), le sel et l'huile. Poivrer généreusement.",
                "timer_seconds": 180
            },
            {
                "section": "Poulet mariné",
                "step_number": 2,
                "instruction": "Dans un autre bol, mélanger le yogourt avec la moitié du mélange d'épices. Ajouter les morceaux de poulet et bien les enrober. Couvrir et laisser mariner au réfrigérateur de 4 à 8 heures. Réserver le reste du mélange d'épices pour la sauce.",
                "timer_seconds": 14400
            },
            {
                "section": "Sauce",
                "step_number": 3,
                "instruction": "Dans une grande sauteuse à fond épais à feu moyen, faire suer les oignons émincés dans le beurre pendant 7 minutes jusqu'à belle coloration dorée.",
                "timer_seconds": 420
            },
            {
                "section": "Sauce",
                "step_number": 4,
                "instruction": "Ajouter le reste du mélange d'épices réservé et poursuivre la cuisson 1 minute en remuant constamment. Verser les tomates en dés et l'eau. Porter à ébullition, puis réduire le feu et laisser mijoter doucement 15 minutes.",
                "timer_seconds": 900
            },
            {
                "section": "Poulet mariné",
                "step_number": 5,
                "instruction": "Entre-temps, préchauffer le gril du four (broil) à haute température et tapisser une plaque de cuisson d'aluminium. Disposer les morceaux de poulet mariné et les faire griller 6 à 10 minutes par face jusqu'à ce qu'ils soient bien dorés et saisis.",
                "timer_seconds": 600
            },
            {
                "section": "Assemblage & Finition",
                "step_number": 6,
                "instruction": "Dans la sauteuse contenant la sauce chaude à feu doux, incorporer le yogourt puis ajouter le poulet grillé. Poursuivre la cuisson 5 minutes sans faire bouillir à gros bouillons.",
                "timer_seconds": 300
            },
            {
                "section": "Assemblage & Finition",
                "step_number": 7,
                "instruction": "Ajouter les bébés épinards et remuer 2 minutes jusqu'à ce qu'ils soient tombés. Rectifier l'assaisonnement.",
                "timer_seconds": 120
            },
            {
                "section": "Garniture & Service",
                "step_number": 8,
                "instruction": "Dresser dans de belles assiettes creuses avec le riz basmati chaud. Napper généreusement de sauce et parsemer de feuilles de coriandre fraîche.",
                "timer_seconds": 0
            }
        ]
    }
]


DEFAULT_STORES = [
    {"name": "Supermarché / IGA", "icon": "🛒", "color": "#C85A32", "position": 0},
    {"name": "Costco", "icon": "📦", "color": "#2563EB", "position": 1},
    {"name": "Marché Local & Primeur", "icon": "🥬", "color": "#16A34A", "position": 2},
    {"name": "Boulangerie & Pâtisserie", "icon": "🥖", "color": "#D97706", "position": 3},
    {"name": "Pharmacie", "icon": "💊", "color": "#059669", "position": 4}
]

SAMPLE_GROCERY_ITEMS = [
    {"name": "Lait 2%", "quantity": 2, "unit": "L", "category": "Produits Laitiers", "notes": "Frais", "store_index": 0},
    {"name": "Pommes Honeycrisp", "quantity": 6, "unit": "unités", "category": "Fruits & Légumes", "notes": "Bien croquantes", "store_index": 0},
    {"name": "Café en grains", "quantity": 1, "unit": "kg", "category": "Épicerie & Condiments", "notes": "Torréfaction brune", "store_index": 1},
    {"name": "Papier essuie-tout", "quantity": 1, "unit": "paquet", "category": "Entretien & Maison", "notes": "Format géant", "store_index": 1},
    {"name": "Avocats Hass mûrs", "quantity": 4, "unit": "unités", "category": "Fruits & Légumes", "notes": "Pour guacamole", "store_index": 2},
    {"name": "Baguette tradition", "quantity": 2, "unit": "unités", "category": "Boulangerie", "notes": "Bien cuite", "store_index": 3}
]


def populate_sample_data(db: Session):
    """Adds default recipes, stores and sample grocery items if database is empty"""
    # 1. Populate recipes
    recipe_count = db.query(models.Recipe).count()
    if recipe_count == 0:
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

    # 2. Populate default stores
    store_count = db.query(models.Store).count()
    created_stores = []
    if store_count == 0:
        for s in DEFAULT_STORES:
            store_obj = crud.create_store(db, schemas.StoreCreate(**s))
            created_stores.append(store_obj)
    else:
        created_stores = db.query(models.Store).order_by(models.Store.position.asc()).all()

    # 3. Populate sample grocery items if empty
    grocery_count = db.query(models.GroceryItem).count()
    if grocery_count == 0 and created_stores:
        for item in SAMPLE_GROCERY_ITEMS:
            store_idx = item.get("store_index", 0)
            store_id = created_stores[store_idx].id if store_idx < len(created_stores) else None
            item_in = schemas.GroceryItemCreate(
                name=item["name"],
                quantity=item.get("quantity"),
                unit=item.get("unit"),
                category=item.get("category", "Autre"),
                notes=item.get("notes"),
                store_id=store_id
            )
            crud.create_grocery_item(db, item_in)
