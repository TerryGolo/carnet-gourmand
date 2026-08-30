# Carnet Gourmand 🍳

> **Recettes de cuisine maison, liste d'épicerie intelligente et mode cuisine immersif.**

Carnet Gourmand est une application web moderne, élégante et chaleureuse conçue pour stocker vos recettes favorites, importer de nouvelles idées culinaires depuis le web en un clic, recalculer dynamiquement les portions, cuisiner confortablement grâce à un **Mode Cuisine immersif** et gérer en toute sérénité votre **Liste d'Épicerie Intelligente** organisée par commerces et rayons avec scanner QR / codes-barres.

---

## ✨ Fonctionnalités Clés

### 📖 Gestion Complète des Recettes
- **Catalogue Gourmand** : Créez, organisez, modifiez et notez vos recettes préférées avec photos, catégories (*Entrées, Plats, Desserts, Apéros...*), temps (préparation, cuisson, repos), niveau de difficulté et astuces secrètes du chef.
- **Importateur Intelligent d'URL** : Collez l'URL de n'importe quel site de cuisine (Marmiton, 750g, CuisineAZ, blogs...) pour extraire instantanément le titre, l'image, les ingrédients dosés et les étapes numérotées.
- **Calculateur Dynamique de Portions** : Ajustez le nombre de convives en un clic (`+` / `-`) : les quantités d'ingrédients se recalculent automatiquement avec formatage élégant des unités.
- **Mode Cuisine Immersif** :
  - **Screen Wake Lock API** : Empêche l'extinction automatique de l'écran du smartphone ou de la tablette pendant que vous cuisinez.
  - **Vue pas à pas grand format** avec barre de progression et navigation clavier (flèches / espace).
  - **Minuteurs interactifs intégrés** avec détection automatique des temps de cuisson et carillon sonore (*Web Audio API*).
  - **Tiroir des ingrédients** accessible à tout moment sans quitter l'étape en cours.
- **Recherche Instantanée & Filtres** : Recherche plein texte (titre, ingrédients, tags), filtres par catégorie, tri, favoris (⭐) et mode Express (≤ 30 min).

### 🛒 Liste d'Épicerie Intelligente & Commerces (Module Indépendant)
- **Modèle Totalement Découplé** : Ajoutez librement n'importe quel article (*lait, éponges, piles, fruits*) sans dépendre d'une recette.
- **Gestion des Magasins / Emplacements** : Organisez vos achats par commerce (*Costco, Marché local, Supermarché, Boulangerie, Pharmacie...*) avec badges de couleur et emojis personnalisables.
- **Ajout Rapide ("Quick Add") avec Détection Intelligente** : Saisissez du texte libre (ex: `2 L lait`, `500g fraises`, `3 concombres`) : l'application extrait automatiquement la quantité, l'unité, le nom et classe le produit dans le bon rayon.
- **📷 Scanner QR & Codes-barres** : Scannez un QR code ou un code-barres alimentaire avec la caméra de votre téléphone pour identifier et ajouter instantanément le produit à votre liste (intégration Open Food Facts).
- **Mode Magasinage Immersif & Plein Écran ("Shopping Mode")** :
  - **Vue 100% épurée et immersive** : Affiche uniquement la liste des articles à cocher, une barre d'ajout rapide/scanner en bas et un bouton ✕ pour quitter (idéal sur téléphone d'une seule main).
  - **Maintien automatique de l'écran allumé (Screen Wake Lock)** : Garde votre écran de smartphone actif sans mise en veille pendant vos courses.
  - **Barre de progression en direct** : Visualisez l'état d'avancement de vos achats (ex: `6 / 10 achetés (60%)`).
  - **Classement par Rayons** : Fruits & Légumes, Produits Laitiers, Boucherie... pour un parcours linéaire sans allers-retours.
  - **Coches tactiles grand format** avec rangement instantané dans la section "Dans le panier".
  - Actions rapides : "Vider les articles achetés", "Tout décocher", "Copier la liste texte".
- **Passerelle Recette ➔ Épicerie** : Transférez les ingrédients de vos recettes vers votre liste d'épicerie en sélectionnant uniquement ce dont vous avez besoin.

### 🧊 Feuille de Route (Phase Suivante)
- **Contenu du Frigo & Garde-manger** : Suivi des stocks de la maison avec bouton "Racheter" en 1 clic vers l'épicerie.
- **Planning Hebdomadaire de Repas** : Planification des menus et consolidation automatique de la liste d'épicerie hebdomadaire.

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
│   │   ├── main.py              # Application FastAPI, endpoints Recettes, Épicerie & Commerces
│   │   ├── database.py          # Session SQLite, migrations & initialisation
│   │   ├── models.py            # Modèles SQLAlchemy (Recipes, Stores, GroceryItems, PantryItems)
│   │   ├── schemas.py           # Schémas de validation Pydantic v2
│   │   ├── crud.py              # Logique métier et requêtes BDD (Recettes, Épicerie, Commerces)
│   │   ├── scraper.py           # Moteur d'extraction d'URL (JSON-LD, regex, recipe-scrapers)
│   │   └── sample_data.py       # Recettes initiales gourmandes et commerces par défaut
│   ├── tests/
│   │   ├── test_recipes.py      # Tests API CRUD, filtres et favoris
│   │   ├── test_scraper.py      # Tests du scraper et des parseurs
│   │   └── test_grocery.py      # Tests du module Épicerie, Commerces et QR code
│   └── requirements.txt         # Dépendances Python
├── frontend/
│   ├── index.html               # Interface utilisateur HTML5 responsive (Recettes & Épicerie)
│   ├── css/
│   │   ├── style.css            # Design system, typographie, thèmes & styles Épicerie
│   │   └── cooking-mode.css     # Styles dédiés au Mode Cuisine plein écran
│   └── js/
│       ├── app.js               # Initialisation générale, routeur SPA & notifications toasts
│       ├── api.js               # Client API REST (Recettes, Épicerie, Commerces, Barcode)
│       ├── recipes.js           # Catalogue de recettes, recherche et filtres
│       ├── recipe-detail.js     # Détail de recette, portions et export vers épicerie
│       ├── recipe-form.js       # Formulaire d'ajout/édition et import d'URL
│       ├── grocery.js           # Module Liste d'Épicerie (Quick-Add, Rayons, Scanner QR)
│       ├── stores-modal.js      # Modale de gestion des commerces personnalisés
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
