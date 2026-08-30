# Plan d'Implémentation - Carnet Gourmand 🍳

Carnet Gourmand est une application web moderne et élégante de gestion de recettes de cuisine personnelles, optimisée pour une utilisation fluide sur mobile, tablette et ordinateur en cuisine.

Elle repose sur un backend **Python (FastAPI + SQLite)** et une interface web moderne, réactive et gastronomique, avec une architecture modulaire prête à accueillir la liste d'épicerie et le planning de repas en Phase 2.

---

## 1. Architecture & Choix Techniques

```mermaid
graph TD
    Client["Interface Web & Mobile (PWA/Responsive)"]
    API["Backend FastAPI (Python 3.12)"]
    DB[(Base SQLite : carnet_gourmand.db)]
    ScraperEngine["Scraper Engine (recipe-scrapers + Fallback JSON-LD/BS4)"]
    ExternalSites["Sites de Recettes (Marmiton, 750g, etc.)"]

    Client <-->|REST API JSON| API
    API <--> DB
    API -->|Extraction URL| ScraperEngine
    ScraperEngine --> ExternalSites
```

- **Backend** : FastAPI (Python 3.12) avec Uvicorn, SQLite avec SQLAlchemy / Pydantic v2.
- **Importateur Web** : Moteur d'extraction intelligent supportant les formats standards schema.org / JSON-LD et les parseurs dédiés (`recipe-scrapers`, BeautifulSoup).
- **Frontend** : Application web moderne, modulaire, sans dépendance externe lourde inutile, intégrant un design system gastronomique haut de gamme (thème terracotta / crème / sauge, typographies soignées, micro-animations).
- **Mode Cuisine & Utilitaires** :
  - **Screen Wake Lock API** (maintient l'écran de la tablette/téléphone allumé sans extinction pendant la préparation).
  - **Calculateur dynamique de portions** avec adaptation instantanée des quantités.
  - **Minuteurs intégrés** détectés dans les étapes ou configurables manuellement avec alertes sonores.

---

## 2. Fonctionnalités de la Phase 1

### A. Gestion des Recettes (CRUD & Organisation)
- Création, modification, consultation et suppression de recettes.
- Informations riches : titre, description, temps de préparation, temps de cuisson, temps de repos, difficulté, coût, portions de base, catégories (Entrée, Plat, Dessert, etc.), tags (Végétarien, Rapide, Sans Gluten, etc.), image (upload ou URL), notes du chef.
- Liste structurée d'ingrédients (quantité, unité, ingrédient, notes optionnelles).
- Étapes de préparation ordonnées avec détection de durée pour les minuteurs.

### B. Importateur Intelligent de Recettes par URL
- Champ de saisie d'URL pour importer n'importe quelle recette en 1 clic.
- Extraction automatique du titre, de l'image, des portions, des temps, des ingrédients et des étapes.
- Prévisualisation et ajustement dans le formulaire avant enregistrement.

### C. Recherche & Filtres Rapides
- Recherche plein texte instantanée sur le titre, les ingrédients et les tags.
- Filtres rapides par catégorie, temps maximal de préparation et difficulté.
- Tri par date d'ajout, temps total ou ordre alphabétique.

### D. Mode Cuisine Immersif ("Kitchen Mode")
- Vue plein écran sans distraction, gros caractères lisibles à distance.
- Maintien automatique de l'écran allumé (*Wake Lock API*).
- Étapes interactives cochables au fur et à mesure.
- Minuteur pas à pas intégré avec alertes sonores.

### E. Calculateur Dynamique de Portions
- Ajustement en temps réel du nombre de convives (+ / -).
- Recalcul arithmétique précis et formatage élégant des unités (ex: fractions, arrondis intelligents).

---

## 3. Structure des Fichiers & Composants

```
carnet-gourmand/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # Point d'entrée FastAPI & configuration CORS/Static
│   │   ├── database.py          # Session SQLite & initialisation
│   │   ├── models.py            # Modèles SQLAlchemy (Recipes, Ingredients, Steps, Tags...)
│   │   ├── schemas.py           # Schémas Pydantic (validation & sérialisation)
│   │   ├── crud.py              # Opérations base de données
│   │   ├── scraper.py           # Module d'extraction de recettes depuis URL
│   │   └── sample_data.py       # Jeu de recettes initiales gourmandes et variées
│   ├── tests/
│   │   ├── __init__.py
│   │   ├── test_recipes.py      # Tests automatisés des endpoints CRUD & calculs
│   │   └── test_scraper.py      # Tests du parseur d'URL
│   └── requirements.txt         # Dépendances backend (fastapi, uvicorn, sqlalchemy, etc.)
├── frontend/
│   ├── index.html               # Page principale de l'application
│   ├── css/
│   │   ├── style.css            # Design system, tokens de couleur, typography & layout
│   │   └── cooking-mode.css     # Styles dédiés au mode cuisine plein écran
│   ├── js/
│   │   ├── app.js               # Initialisation, routage d'état & événements globaux
│   │   ├── api.js               # Client API REST pour interagir avec le backend
│   │   ├── recipes.js           # Rendu des cartes de recettes, filtres, recherche
│   │   ├── recipe-detail.js     # Vue détaillée et calculateur de portions
│   │   ├── recipe-form.js       # Formulaire de création / édition / import URL
│   │   ├── cooking-mode.js      # Gestionnaire du mode cuisine (WakeLock, minuteurs, étapes)
│   │   └── timer.js             # Minuteur audio et visuel
│   └── assets/                  # Icônes, audio de bip minuteur, favicons
├── Dockerfile                   # Image Docker multi-stage optimisée (Python 3.12-slim)
├── docker-compose.yml           # Configuration Docker Compose avec persistance des données
├── .dockerignore                # Fichiers exclus du build Docker
├── run.sh                       # Script de lancement simple en 1 commande (local ou Docker)
├── plan.md                      # Plan d'implémentation du projet
└── README.md                    # Documentation complète du projet
```

---

## 4. Modèle de Données (Évolutif & Découplé)

```mermaid
erDiagram
    RECIPE ||--o{ RECIPE_INGREDIENT : contains
    RECIPE ||--o{ RECIPE_STEP : contains
    RECIPE ||--o{ RECIPE_TAG : categorized_by
    TAG ||--o{ RECIPE_TAG : tags

    STORE ||--o{ GROCERY_ITEM : "contient (optionnel)"

    RECIPE {
        int id PK
        string title
        string description
        string category
        int prep_time_min
        int cook_time_min
        int rest_time_min
        int base_servings
        string difficulty
        string image_url
        string source_url
        text notes
        datetime created_at
    }

    STORE {
        int id PK
        string name
        string icon
        string color
        int position
        datetime created_at
    }

    GROCERY_ITEM {
        int id PK
        int store_id FK "nullable, ondelete=SET NULL"
        string name
        float quantity
        string unit
        string category
        string notes
        boolean is_checked
        int position
        datetime created_at
        datetime updated_at
    }

    PANTRY_ITEM {
        int id PK
        string name
        float quantity
        string unit
        string location
        date expiration_date
        string status
        datetime created_at
    }
```

---

## 5. Plan de Vérification & Tests

### Tests Automatisés
- **Tests unitaires et d'intégration backend (`pytest`)** :
  - Création, lecture, mise à jour, suppression de recettes (`/api/recipes`).
  - Validation du redimensionnement des portions et cohérence des ingrédients.
  - Test de l'endpoint d'import URL (`/api/import`).
  - Filtrage par mot-clé, catégorie et temps de cuisson.

### Vérification Manuelle & Interface Utilisateur
- **Test responsive** : Affichage fluide sur écran mobile, tablette (orientation portrait et paysage) et grand écran de bureau.
- **Test du Mode Cuisine** :
  - Vérification de l'activation du Screen Wake Lock sur navigateur compatible.
  - Déclenchement d'un minuteur et vérification du signal sonore/visuel à l'expiration.
  - Ajustement dynamique des portions (ex: passage de 4 à 6 personnes) et validation des quantités affichées.
- **Test d'importation de recettes** : Import d'exemples de recettes réelles (ou fixtures mockées).
