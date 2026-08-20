#!/usr/bin/env bash
set -e

# ==============================================================================
# CARNET GOURMAND 🍳 - Script de lancement
# ==============================================================================

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

echo "=========================================="
echo "🍳 Démarrage de Carnet Gourmand"
echo "=========================================="

# 1. Load .env file if present
if [ -f "$PROJECT_DIR/.env" ]; then
    echo "📄 Chargement des variables depuis .env..."
    # Export non-comment lines
    set -a
    # shellcheck disable=SC1091
    source "$PROJECT_DIR/.env" 2>/dev/null || true
    set +a
fi

# 2. Parse arguments flexibly (e.g. ./run.sh docker GEMINI_API_KEY="xxx" or ./run.sh GEMINI_API_KEY="xxx")
MODE="docker"

for arg in "$@"; do
    case "$arg" in
        docker|local)
            MODE="$arg"
            ;;
        GEMINI_API_KEY=*)
            export GEMINI_API_KEY="${arg#GEMINI_API_KEY=}"
            ;;
        GOOGLE_API_KEY=*)
            export GOOGLE_API_KEY="${arg#GOOGLE_API_KEY=}"
            ;;
        GCP_API_KEY=*)
            export GCP_API_KEY="${arg#GCP_API_KEY=}"
            ;;
        AIza*|ya29.*)
            export GEMINI_API_KEY="$arg"
            ;;
    esac
done

if [ -n "$GEMINI_API_KEY" ]; then
    echo "✨ Clé Gemini détectée (${GEMINI_API_KEY:0:7}...${GEMINI_API_KEY: -4})"
fi

# 3. Execution modes
if [ "$MODE" = "docker" ]; then
    echo "🐳 Mode Docker sélectionné"
    mkdir -p "$PROJECT_DIR/data"
    
    echo "📦 Construction de l'image Docker..."
    docker build -t carnet-gourmand .
    
    echo "🚀 Lancement du conteneur..."
    docker rm -f carnet-gourmand 2>/dev/null || true

    # Prepare environment options for docker run
    ENV_ARGS=()
    if [ -n "$GEMINI_API_KEY" ]; then
        ENV_ARGS+=(-e "GEMINI_API_KEY=$GEMINI_API_KEY")
    fi
    if [ -n "$GOOGLE_API_KEY" ]; then
        ENV_ARGS+=(-e "GOOGLE_API_KEY=$GOOGLE_API_KEY")
    fi
    if [ -n "$GCP_API_KEY" ]; then
        ENV_ARGS+=(-e "GCP_API_KEY=$GCP_API_KEY")
    fi
    if [ -f "$PROJECT_DIR/.env" ]; then
        ENV_ARGS+=(-v "$PROJECT_DIR/.env:/app/.env:ro")
    fi

    docker run -d \
        --name carnet-gourmand \
        -p 8000:8000 \
        "${ENV_ARGS[@]}" \
        -v "$PROJECT_DIR/data:/app/data" \
        -v "$PROJECT_DIR/frontend:/app/frontend" \
        -v "$PROJECT_DIR/backend:/app/backend" \
        carnet-gourmand
        
    echo ""
    echo "✨ Carnet Gourmand est en ligne sur Docker !"
    echo "👉 Accédez à l'application : http://localhost:8000"
    echo "📋 Logs en direct : docker logs -f carnet-gourmand"
    echo "🛑 Arrêter le conteneur : docker stop carnet-gourmand"

elif [ "$MODE" = "local" ]; then
    echo "💻 Mode Local sélectionné"
    
    if ! command -v python3 &> /dev/null; then
        echo "❌ Python 3 n'est pas installé."
        exit 1
    fi

    # Check if venv already has an activate script
    if [ ! -f ".venv/bin/activate" ]; then
        rm -rf .venv
        echo "⚙️ Tentative de création de l'environnement virtuel Python..."
        if python3 -m venv .venv 2>/dev/null; then
            echo "✓ Environnement virtuel créé."
        else
            echo "ℹ️ python3-venv non disponible sur le système hôte, utilisation des packages utilisateur..."
        fi
    fi

    if [ -f ".venv/bin/activate" ]; then
        source .venv/bin/activate
        pip install -q --upgrade pip 2>/dev/null || true
        pip install -q -r backend/requirements.txt
    else
        # Fallback to user packages
        python3 -m pip install -q --user --break-system-packages -r backend/requirements.txt 2>/dev/null || true
        export PATH="$HOME/.local/bin:$PATH"
        export PYTHONPATH=".:$HOME/.local/lib/python3.12/site-packages:$PYTHONPATH"
    fi

    mkdir -p data

    echo ""
    echo "🚀 Lancement du serveur Carnet Gourmand..."
    echo "👉 Ouvrez votre navigateur sur : http://localhost:8000"
    echo ""
    
    python3 -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload

else
    echo "❌ Mode inconnu: $MODE"
    echo "Usage: ./run.sh [docker|local] [GEMINI_API_KEY=\"...\"]"
    exit 1
fi
