/**
 * Carnet Gourmand - Recipes Catalog & Filtering Component
 */

import { API } from './api.js';

export const RecipesComponent = {
  state: {
    recipes: [],
    categories: [],
    tags: [],
    currentCategory: 'Toutes',
    currentTag: null,
    searchQuery: '',
    sortBy: 'newest',
    onlyFavorites: false,
    onlyExpress: false,
  },

  init({ onSelectRecipe, onToggleFavorite }) {
    this.onSelectRecipe = onSelectRecipe;
    this.onToggleFavorite = onToggleFavorite;

    this.bindEvents();
    this.loadData();
  },

  bindEvents() {
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('btn-clear-search');
    const selectSort = document.getElementById('select-sort');
    const toggleFavoritesBtn = document.getElementById('toggle-favorites');
    const toggleExpressBtn = document.getElementById('toggle-express');
    const resetFiltersBtn = document.getElementById('btn-empty-reset');

    // Debounced search
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      const query = e.target.value.trim();
      clearSearchBtn.classList.toggle('hidden', !query);

      debounceTimer = setTimeout(() => {
        this.state.searchQuery = query;
        this.fetchRecipes();
      }, 250);
    });

    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearSearchBtn.classList.add('hidden');
      this.state.searchQuery = '';
      this.fetchRecipes();
    });

    selectSort.addEventListener('change', (e) => {
      this.state.sortBy = e.target.value;
      this.fetchRecipes();
    });

    toggleFavoritesBtn.addEventListener('click', () => {
      this.state.onlyFavorites = !this.state.onlyFavorites;
      toggleFavoritesBtn.classList.toggle('active', this.state.onlyFavorites);
      toggleFavoritesBtn.setAttribute('data-active', this.state.onlyFavorites);
      this.fetchRecipes();
    });

    toggleExpressBtn.addEventListener('click', () => {
      this.state.onlyExpress = !this.state.onlyExpress;
      toggleExpressBtn.classList.toggle('active', this.state.onlyExpress);
      toggleExpressBtn.setAttribute('data-active', this.state.onlyExpress);
      this.fetchRecipes();
    });

    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener('click', () => {
        this.resetFilters();
      });
    }
  },

  async loadData() {
    await Promise.all([
      this.fetchCategories(),
      this.fetchTags(),
      this.fetchRecipes()
    ]);
  },

  async fetchCategories() {
    try {
      this.state.categories = await API.getCategories();
      this.renderCategoriesBar();
    } catch (e) {
      console.error('Error loading categories:', e);
    }
  },

  async fetchTags() {
    try {
      this.state.tags = await API.getTags();
      this.renderTagsBar();
    } catch (e) {
      console.error('Error loading tags:', e);
    }
  },

  async fetchRecipes() {
    const grid = document.getElementById('recipes-grid');
    const emptyState = document.getElementById('empty-state');
    const loadingGrid = document.getElementById('loading-grid');

    loadingGrid.classList.remove('hidden');

    try {
      const params = {
        search: this.state.searchQuery,
        category: this.state.currentCategory,
        tag: this.state.currentTag,
        sort_by: this.state.sortBy,
      };

      if (this.state.onlyFavorites) params.is_favorite = true;
      if (this.state.onlyExpress) params.max_time = 30;

      const recipes = await API.getRecipes(params);
      this.state.recipes = recipes;
      this.renderRecipesGrid();

      // Update counter heading
      const heading = document.getElementById('recipes-count-heading');
      const count = recipes.length;
      if (this.state.currentCategory !== 'Toutes') {
        heading.textContent = `${this.state.currentCategory} (${count})`;
      } else if (this.state.searchQuery) {
        heading.textContent = `Résultats de recherche (${count})`;
      } else {
        heading.textContent = `Toutes les recettes (${count})`;
      }

      emptyState.classList.toggle('hidden', count > 0);
      grid.classList.toggle('hidden', count === 0);
    } catch (e) {
      console.error('Error fetching recipes:', e);
    } finally {
      loadingGrid.classList.add('hidden');
    }
  },

  renderCategoriesBar() {
    const container = document.getElementById('categories-bar');
    if (!container) return;

    const defaultCategories = ['Toutes', 'Plat', 'Entrée', 'Dessert', 'Apéro', 'Petit-déjeuner', 'Sauce', 'Boisson'];
    
    // Map category counts
    const countMap = {};
    let totalCount = 0;
    this.state.categories.forEach(c => {
      countMap[c.category] = c.count;
      totalCount += c.count;
    });

    const categoryIcons = {
      'Toutes': '✨',
      'Plat': '🥘',
      'Entrée': '🥗',
      'Dessert': '🍰',
      'Apéro': '🍸',
      'Petit-déjeuner': '🥐',
      'Sauce': '🥣',
      'Boisson': '🍹',
      'Autre': '🍽️'
    };

    container.innerHTML = defaultCategories.map(cat => {
      const isActive = this.state.currentCategory === cat;
      const count = cat === 'Toutes' ? totalCount : (countMap[cat] || 0);
      const icon = categoryIcons[cat] || '🍽️';

      return `
        <button class="category-chip ${isActive ? 'active' : ''}" data-category="${cat}">
          <span>${icon}</span>
          <span>${cat}</span>
          <span class="chip-count">(${count})</span>
        </button>
      `;
    }).join('');

    container.querySelectorAll('.category-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const selected = btn.getAttribute('data-category');
        this.state.currentCategory = selected;
        this.renderCategoriesBar();
        this.fetchRecipes();
      });
    });
  },

  renderTagsBar() {
    const container = document.getElementById('active-tags-container');
    if (!container) return;

    if (!this.state.tags || this.state.tags.length === 0) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = this.state.tags.slice(0, 8).map(t => {
      const isActive = this.state.currentTag === t.tag;
      return `
        <span class="tag-badge ${isActive ? 'active' : ''}" data-tag="${t.tag}">
          #${t.tag} (${t.count})
        </span>
      `;
    }).join('');

    container.querySelectorAll('.tag-badge').forEach(badge => {
      badge.addEventListener('click', () => {
        const tag = badge.getAttribute('data-tag');
        this.state.currentTag = this.state.currentTag === tag ? null : tag;
        this.renderTagsBar();
        this.fetchRecipes();
      });
    });
  },

  renderRecipesGrid() {
    const grid = document.getElementById('recipes-grid');
    if (!grid) return;

    const fallbackImg = "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80";

    grid.innerHTML = (this.state.recipes || []).map(recipe => {
      const imgUrl = recipe.image_url || fallbackImg;
      const prepTime = recipe.prep_time_min || 0;
      const cookTime = recipe.cook_time_min || 0;
      const totalTime = recipe.total_time_min || (prepTime + cookTime);
      const isFav = Boolean(recipe.is_favorite);

      const tagsHtml = (recipe.tags || []).slice(0, 3).map(t => {
        const tagName = (typeof t === 'object' && t !== null) ? t.name : t;
        return `<span class="tag-badge">#${tagName}</span>`;
      }).join('');

      return `
        <article class="recipe-card" data-id="${recipe.id}">
          <div class="recipe-card-media">
            <img src="${imgUrl}" alt="${recipe.title || ''}" class="recipe-card-img" loading="lazy" onerror="this.src='${fallbackImg}'">
            <span class="recipe-card-category">${recipe.category || 'Plat'}</span>
            <button class="recipe-card-favorite-btn" data-fav-id="${recipe.id}" title="${isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}">
              ${isFav ? '⭐' : '☆'}
            </button>
          </div>
          
          <div class="recipe-card-body">
            <h3 class="recipe-card-title">${recipe.title || ''}</h3>
            <p class="recipe-card-desc">${recipe.description || 'Une délicieuse recette maison à savourer.'}</p>
            
            ${tagsHtml ? `<div class="recipe-card-tags">${tagsHtml}</div>` : ''}

            <div class="recipe-card-meta">
              <div class="recipe-meta-item" title="Temps de préparation">
                <span>⏱️</span>
                <span>${prepTime} min</span>
              </div>
              ${cookTime > 0 ? `
                <div class="recipe-meta-item" title="Temps de cuisson">
                  <span>🔥</span>
                  <span>${cookTime} min</span>
                </div>
              ` : ''}
              <div class="recipe-meta-item" title="Portions">
                <span>👥</span>
                <span>${recipe.base_servings || 4} pers.</span>
              </div>
              <div class="recipe-meta-item" title="Difficulté">
                <span>📊</span>
                <span>${recipe.difficulty || 'Moyen'}</span>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join('');

    // Attach card click handlers
    grid.querySelectorAll('.recipe-card').forEach(card => {
      card.addEventListener('click', (e) => {
        // If clicking favorite star button, don't open details modal
        if (e.target.closest('.recipe-card-favorite-btn')) {
          const favBtn = e.target.closest('.recipe-card-favorite-btn');
          const id = parseInt(favBtn.getAttribute('data-fav-id'), 10);
          this.onToggleFavorite(id);
          return;
        }
        const recipeId = parseInt(card.getAttribute('data-id'), 10);
        this.onSelectRecipe(recipeId);
      });
    });
  },

  resetFilters() {
    this.state.searchQuery = '';
    this.state.currentCategory = 'Toutes';
    this.state.currentTag = null;
    this.state.onlyFavorites = false;
    this.state.onlyExpress = false;
    this.state.sortBy = 'newest';

    document.getElementById('search-input').value = '';
    document.getElementById('btn-clear-search').classList.add('hidden');
    document.getElementById('select-sort').value = 'newest';
    document.getElementById('toggle-favorites').classList.remove('active');
    document.getElementById('toggle-express').classList.remove('active');

    this.renderCategoriesBar();
    this.renderTagsBar();
    this.fetchRecipes();
  }
};
