/**
 * Carnet Gourmand - Main Application Bootstrap & Controller
 */

import { API } from './api.js';
import { RecipesComponent } from './recipes.js';
import { RecipeDetailComponent } from './recipe-detail.js';
import { RecipeFormComponent } from './recipe-form.js';
import { CookingModeComponent } from './cooking-mode.js';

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

function initApp() {
  // 1. Initialize Components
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
        await API.toggleFavorite(id);
        RecipesComponent.fetchRecipes();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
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
    showToast
  });

  CookingModeComponent.init({
    showToast
  });

  RecipesComponent.init({
    onSelectRecipe: async (id) => {
      try {
        const recipe = await API.getRecipeById(id);
        RecipeDetailComponent.open(recipe);
      } catch (err) {
        showToast('Impossible de charger les détails de la recette', 'error');
      }
    },
    onToggleFavorite: async (id) => {
      try {
        await API.toggleFavorite(id);
        RecipesComponent.fetchRecipes();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  // 2. Global Header Event Listeners
  const btnCreate = document.getElementById('btn-open-create');
  if (btnCreate) {
    btnCreate.addEventListener('click', () => {
      RecipeFormComponent.openCreate();
    });
  }

  const btnImport = document.getElementById('btn-open-import');
  if (btnImport) {
    btnImport.addEventListener('click', () => {
      RecipeFormComponent.openCreate();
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
      RecipesComponent.resetFilters();
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
