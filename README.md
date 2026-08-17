# Carnet Gourmand 🍳

> **Recettes de cuisine maison, secrets gourmands et mode cuisine optimisé.**

Carnet Gourmand est une application web moderne, élégante et chaleureuse conçue pour stocker vos recettes favorites, importer de nouvelles idées culinaires depuis le web en un clic, recalculer dynamiquement les portions et cuisiner confortablement grâce à un **Mode Cuisine immersif** (maintien de l'écran allumé, gros caractères, minuteurs interactifs).

---

## ✨ Fonctionnalités Clés

- 📖 **Gestion Complète des Recettes** : Créez, organisez, modifiez et notez vos recettes préférées avec photos, catégories (*Entrées, Plats, Desserts, Apéros...*), temps (préparation, cuisson, repos), niveau de difficulté et astuces secrètes du chef.
- 🔗 **Importateur Intelligent d'URL** : Collez l'URL de n'importe quel site de cuisine (Marmiton, 750g, CuisineAZ, blogs...) pour extraire instantanément le titre, l'image, les ingrédients dosés et les étapes numérotées.
- ⚖️ **Calculateur Dynamique de Portions** : Ajustez le nombre de convives en un clic (`+` / `-`) : les quantités d'ingrédients se recalculent automatiquement avec formatage élégant des unités.
- 👨‍🍳 **Mode Cuisine Immersif** :
  - **Screen Wake Lock API** : Empêche l'extinction automatique de l'écran du smartphone ou de la tablette pendant que vous cuisinez.
  - **Vue pas à pas grand format** avec barre de progression et navigation clavier (flèches / espace).
  - **Minuteurs interactifs intégrés** avec détection automatique des temps de cuisson et carillon sonore (*Web Audio API*).
  - **Tiroir des ingrédients** accessible à tout moment sans quitter l'étape en cours.
- 🔍 **Recherche Instantanée & Filtres** : Recherche plein texte (titre, ingrédients, tags), filtres par catégorie, tri, favoris (⭐) et mode Express (≤ 30 min).
- 📦 **Prêt pour la Phase 2** : Schéma de données conçu pour accueillir la liste d'épicerie interactive et le planificateur hebdomadaire de repas.

---

## 🐳 Démarrage Rapide avec Docker (Recommandé)

### Option 1 : Lancement avec le script `run.sh`
```bash
./run.sh docker
```

### Option 2 : Commandes Docker classiques
```bash
# 1. Construire l'image Docker
docker build -t carnet-gourmand .

# 2. Lancer le conteneur avec persistance des données
docker run -d \
  --name carnet-gourmand \
  -p 8000:8000 \
  -v "$(pwd)/data:/app/data" \
  carnet-gourmand
```

### Option 3 : Docker Compose
```bash
docker compose up -d
```

👉 Ouvrez ensuite votre navigateur sur : **[http://localhost:8000](http://localhost:8000)**

---

## 💻 Démarrage en Local (Python sans Docker)

Si vous préférez exécuter l'application directement dans un environnement Python :

```bash
# Lancement direct via le script (gère automatiquement le venv et les dépendances)
./run.sh local
```

Ou manuellement :
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
python3 -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```

---

## 🧪 Lancer la Suite de Tests

Pour exécuter les tests automatisés (endpoints API REST, recalcul des portions, extraction JSON-LD / scraper) :

```bash
source .venv/bin/activate
pytest backend/tests -v
```

---

## 📁 Architecture du Projet

```
carnet-gourmand/
├── backend/
│   ├── app/
│   │   ├── main.py              # Application FastAPI & montage statique
│   │   ├── database.py          # Session SQLite & configuration du chemin
│   │   ├── models.py            # Modèles SQLAlchemy (Recipes, Ingredients, Steps, Tags)
│   │   ├── schemas.py           # Schémas de validation Pydantic v2
│   │   ├── crud.py              # Logique métier et requêtes BDD
│   │   ├── scraper.py           # Moteur d'extraction d'URL (JSON-LD, regex, recipe-scrapers)
│   │   └── sample_data.py       # Recettes initiales gourmandes
│   ├── tests/
│   │   ├── test_recipes.py      # Tests API CRUD, filtres et favoris
│   │   └── test_scraper.py      # Tests du scraper et des parseurs
│   └── requirements.txt         # Dépendances Python
├── frontend/
│   ├── index.html               # Interface utilisateur HTML5 responsive
│   ├── css/
│   │   ├── style.css            # Design system, typographie & thèmes
│   │   └── cooking-mode.css     # Styles dédiés au Mode Cuisine plein écran
│   └── js/
│       ├── app.js               # Initialisation générale & notifications toasts
│       ├── api.js               # Client API REST
│       ├── recipes.js           # Catalogue, recherche et filtres
│       ├── recipe-detail.js     # Détail de recette et calculateur de portions
│       ├── recipe-form.js       # Formulaire d'ajout/édition et import d'URL
│       ├── cooking-mode.js      # Mode cuisine, Wake Lock & tiroir d'ingrédients
│       └── timer.js             # Minuteur audio & synthétiseur Web Audio
├── data/                        # Répertoire persistant de la base de données SQLite
├── Dockerfile                   # Image Docker de production
├── docker-compose.yml           # Configuration Docker Compose
├── .dockerignore                # Exclusions Docker
├── run.sh                       # Script de lancement rapide
├── plan.md                      # Plan d'architecture du projet
└── README.md                    # Documentation
```
