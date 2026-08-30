/**
 * Carnet Gourmand - Main Application Bootstrap, Router & AI Controller
 */

import { API } from './api.js';
import { RecipesComponent } from './recipes.js';
import { RecipeDetailComponent } from './recipe-detail.js';
import { RecipeFormComponent } from './recipe-form.js';
import { CookingModeComponent } from './cooking-mode.js';
import { GroceryComponent } from './grocery.js';

// Toast Notification Manager
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${type === 'success' ? '✓' : '⚠️'}</span>
    <span>${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// AI Settings Modal Manager
const AISettingsModal = {
  overlay: null,
  input: null,
  saveBtn: null,
  statusBadge: null,
  closeBtn: null,
  onSavedCallback: null,

  init() {
    this.overlay = document.getElementById('ai-settings-modal-overlay');
    this.input = document.getElementById('ai-key-input');
    this.saveBtn = document.getElementById('btn-save-ai-key');
    this.statusBadge = document.getElementById('ai-status-badge');
    this.closeBtn = document.getElementById('btn-close-ai-settings');
    const headerBtn = document.getElementById('btn-header-ai-settings');

    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', () => this.close());
    }

    if (this.overlay) {
      this.overlay.addEventListener('click', (e) => {
        if (e.target === this.overlay) this.close();
      });
    }

    if (this.saveBtn) {
      this.saveBtn.addEventListener('click', () => this.saveKey());
    }

    if (headerBtn) {
      headerBtn.addEventListener('click', () => this.open());
    }

    this.updateStatusBadge();
  },

  async updateStatusBadge() {
    const key = API.getStoredApiKey();
    const status = await API.getAIStatus(key);
    const headerIndicator = document.getElementById('header-ai-indicator');
    const serverKeyInfo = document.getElementById('ai-server-key-info');

    if (this.statusBadge) {
      if (status.configured || key) {
        this.statusBadge.innerHTML = `<span class="status-dot active"></span><span>Actif (${status.model})</span>`;
        this.statusBadge.className = 'ai-status-tag status-active';
      } else {
        this.statusBadge.innerHTML = `<span class="status-dot inactive"></span><span>Non configuré</span>`;
        this.statusBadge.className = 'ai-status-tag status-inactive';
      }
    }

    if (serverKeyInfo) {
      if (status.configured && !key) {
        serverKeyInfo.innerHTML = `<span style="display:inline-flex; align-items:center; gap:6px; color:#15803D; background:#DCFCE7; padding:6px 12px; border-radius:6px; font-size:0.8125rem; font-weight:600;">✅ Clé active détectée depuis le fichier .env du serveur. Tout est prêt !</span>`;
      } else if (key) {
        serverKeyInfo.innerHTML = `<span style="display:inline-flex; align-items:center; gap:6px; color:#15803D; background:#DCFCE7; padding:6px 12px; border-radius:6px; font-size:0.8125rem; font-weight:600;">✅ Clé personnalisée enregistrée dans ce navigateur.</span>`;
      } else {
        serverKeyInfo.innerHTML = ``;
      }
    }

    if (headerIndicator) {
      headerIndicator.classList.toggle('active', Boolean(status.configured || key));
    }
  },

  open(options = {}) {
    if (!this.overlay) this.init();
    this.onSavedCallback = options.onSaved || null;
    if (this.input) {
      this.input.value = API.getStoredApiKey();
      setTimeout(() => {
        if (this.input) this.input.focus();
      }, 100);
    }
    if (this.overlay) {
      this.overlay.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }
    this.updateStatusBadge();
  },

  close() {
    if (this.overlay) {
      this.overlay.classList.add('hidden');
      const formOverlay = document.getElementById('form-modal-overlay');
      if (!formOverlay || formOverlay.classList.contains('hidden')) {
        document.body.style.overflow = '';
      }
    }
  },

  async saveKey() {
    const val = this.input ? this.input.value.trim() : '';
    API.setStoredApiKey(val);
    await this.updateStatusBadge();
    showToast(val ? 'Clé Gemini enregistrée avec succès !' : 'Clé Gemini réinitialisée', 'success');
    this.close();

    if (this.onSavedCallback) {
      this.onSavedCallback(val);
      this.onSavedCallback = null;
    }
  }
};

// Application View Switcher Helper
function switchMainTab(tabName, pushUrl = true) {
  const catalogView = document.getElementById('catalog-view');
  const groceryView = document.getElementById('grocery-view');
  const navRecipes = document.getElementById('nav-tab-recipes');
  const navGrocery = document.getElementById('nav-tab-grocery');

  if (tabName === 'grocery') {
    if (catalogView) catalogView.classList.add('hidden');
    if (groceryView) groceryView.classList.remove('hidden');
    if (navRecipes) navRecipes.classList.remove('active');
    if (navGrocery) navGrocery.classList.add('active');

    // Close any opened recipe modal/view
    if (RecipeDetailComponent.currentRecipe) {
      RecipeDetailComponent.close(false);
    }
    if (RecipeFormComponent.modalOverlay && !RecipeFormComponent.modalOverlay.classList.contains('hidden')) {
      RecipeFormComponent.close(false);
    }

    if (pushUrl && window.location.pathname !== '/epicerie') {
      window.history.pushState({ tab: 'grocery' }, '', '/epicerie');
    }
    document.title = "Carnet Gourmand 🛒 - Liste d'Épicerie";
    GroceryComponent.loadData();
  } else {
    if (groceryView) groceryView.classList.add('hidden');
    if (catalogView) catalogView.classList.remove('hidden');
    if (navGrocery) navGrocery.classList.remove('active');
    if (navRecipes) navRecipes.classList.add('active');

    if (pushUrl && window.location.pathname === '/epicerie') {
      window.history.pushState({ tab: 'recipes' }, '', '/');
    }
    document.title = 'Carnet Gourmand 🍳 - Vos Recettes Maison';
  }
}

// Application Router & Deep Linking
const Router = {
  async handleRoute(path = window.location.pathname) {
    // 0. Check Grocery Route: /epicerie or /grocery
    if (path === '/epicerie' || path === '/grocery') {
      switchMainTab('grocery', false);
      return;
    }

    // Otherwise ensure recipes tab is active
    switchMainTab('recipes', false);

    // 1. Check Recipe Detail Route: /recettes/:id or /recettes/:id-:slug or /recipe/:id
    const recipeMatch = path.match(/^\/(?:recettes|recipes)\/(\d+)(?:-[\w-]+)?$/);
    if (recipeMatch) {
      const recipeId = parseInt(recipeMatch[1], 10);
      if (!RecipeDetailComponent.currentRecipe || RecipeDetailComponent.currentRecipe.id !== recipeId) {
        try {
          const recipe = await API.getRecipeById(recipeId);
          RecipeDetailComponent.open(recipe, false);
        } catch {
          showToast('Recette introuvable ou supprimée', 'error');
          RecipeDetailComponent.close(true);
        }
      }
      return;
    }

    // 2. Check Recipe Edit Route: /recettes/:id/modifier
    const editMatch = path.match(/^\/(?:recettes|recipes)\/(\d+)\/modifier$/);
    if (editMatch) {
      const recipeId = parseInt(editMatch[1], 10);
      try {
        const recipe = await API.getRecipeById(recipeId);
        RecipeFormComponent.openEdit(recipe, false);
      } catch {
        showToast('Recette introuvable', 'error');
        RecipeFormComponent.close(true);
      }
      return;
    }

    // 3. Check Create Route: /nouveau
    if (path === '/nouveau' || path === '/new') {
      RecipeFormComponent.openCreate(false);
      return;
    }

    // 4. Default Home Route: /
    if (path === '/' || path === '') {
      RecipeDetailComponent.close(false);
      if (RecipeFormComponent.modalOverlay && !RecipeFormComponent.modalOverlay.classList.contains('hidden')) {
        RecipeFormComponent.close(false);
      }
      document.title = 'Carnet Gourmand 🍳 - Vos Recettes Maison';
    }
  },

  init() {
    // Listen to browser Back / Forward events
    window.addEventListener('popstate', (e) => {
      this.handleRoute(window.location.pathname);
    });

    // Initial routing on page load
    this.handleRoute(window.location.pathname);
  }
};

function initApp() {
  // 1. Initialize Components
  GroceryComponent.init();
  GroceryComponent.loadData();

  RecipeDetailComponent.init({
    onStartCooking: (recipe, servings) => {
      CookingModeComponent.start(recipe, servings);
    },
    onEditRecipe: (recipe) => {
      RecipeFormComponent.openEdit(recipe);
    },
    onDeleteRecipe: async (id) => {
      try {
        await API.deleteRecipe(id);
        showToast('Recette supprimée avec succès', 'success');
        RecipesComponent.loadData();
      } catch (err) {
        showToast(err.message || 'Erreur lors de la suppression', 'error');
      }
    },
    onToggleFavorite: async (id) => {
      try {
        const res = await API.toggleFavorite(id);
        if (RecipeDetailComponent.currentRecipe && RecipeDetailComponent.currentRecipe.id === id) {
          RecipeDetailComponent.currentRecipe.is_favorite = res.is_favorite;
          RecipeDetailComponent.updateFavoriteButton();
        }
        RecipesComponent.fetchRecipes();
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    onRecipeUpdated: (updatedRecipe) => {
      RecipesComponent.loadData();
    },
    showToast,
    openAISettingsModal: (opts) => AISettingsModal.open(opts)
  });

  RecipeFormComponent.init({
    onSaveSuccess: (savedRecipe) => {
      RecipesComponent.loadData();
      if (savedRecipe && savedRecipe.id) {
        API.getRecipeById(savedRecipe.id).then(r => {
          RecipeDetailComponent.open(r);
        });
      }
    },
    showToast,
    openAISettingsModal: (opts) => AISettingsModal.open(opts)
  });

  CookingModeComponent.init({
    showToast
  });

  RecipesComponent.init({
    onSelectRecipe: async (id) => {
      try {
        const recipe = await API.getRecipeById(id);
        RecipeDetailComponent.open(recipe, true);
      } catch (err) {
        showToast('Impossible de charger les détails de la recette', 'error');
      }
    },
    onToggleFavorite: async (id) => {
      try {
        const res = await API.toggleFavorite(id);
        if (RecipeDetailComponent.currentRecipe && RecipeDetailComponent.currentRecipe.id === id) {
          RecipeDetailComponent.currentRecipe.is_favorite = res.is_favorite;
          RecipeDetailComponent.updateFavoriteButton();
        }
        RecipesComponent.fetchRecipes();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  AISettingsModal.init();

  // 2. Global Header Event Listeners & Tab Switching
  const navTabRecipes = document.getElementById('nav-tab-recipes');
  const navTabGrocery = document.getElementById('nav-tab-grocery');

  if (navTabRecipes) {
    navTabRecipes.addEventListener('click', () => {
      switchMainTab('recipes', true);
    });
  }

  if (navTabGrocery) {
    navTabGrocery.addEventListener('click', () => {
      switchMainTab('grocery', true);
    });
  }

  const btnCreate = document.getElementById('btn-open-create');
  if (btnCreate) {
    btnCreate.addEventListener('click', () => {
      switchMainTab('recipes', false);
      RecipeFormComponent.openCreate(true);
    });
  }

  const btnImport = document.getElementById('btn-open-import');
  if (btnImport) {
    btnImport.addEventListener('click', () => {
      switchMainTab('recipes', false);
      RecipeFormComponent.openCreate(true);
      setTimeout(() => {
        const input = document.getElementById('import-url-input');
        if (input) input.focus();
      }, 100);
    });
  }

  const logo = document.getElementById('brand-logo');
  if (logo) {
    logo.addEventListener('click', (e) => {
      e.preventDefault();
      switchMainTab('recipes', true);
      RecipesComponent.resetFilters();
      if (RecipeDetailComponent.currentRecipe) {
        RecipeDetailComponent.close(true);
      } else if (window.location.pathname !== '/') {
        window.history.pushState(null, '', '/');
        Router.handleRoute('/');
      }
    });
  }

  // 3. Initialize Router
  Router.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
