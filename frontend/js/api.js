/**
 * Carnet Gourmand - API Client Module
 */

const API_BASE = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
  ? '' // Same-origin relative path
  : '';

export const API = {
  async getRecipes(params = {}) {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.category && params.category !== 'Toutes') query.append('category', params.category);
    if (params.tag) query.append('tag', params.tag);
    if (params.max_time) query.append('max_time', params.max_time);
    if (params.is_favorite !== undefined && params.is_favorite !== null) query.append('is_favorite', params.is_favorite);
    if (params.sort_by) query.append('sort_by', params.sort_by);

    const res = await fetch(`/api/recipes?${query.toString()}`);
    if (!res.ok) throw new Error('Erreur lors du chargement des recettes');
    return res.json();
  },

  async getRecipeById(id) {
    const res = await fetch(`/api/recipes/${id}`);
    if (!res.ok) throw new Error(`Recette #${id} introuvable`);
    return res.json();
  },

  async createRecipe(recipeData) {
    const res = await fetch('/api/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recipeData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Erreur lors de la création de la recette');
    }
    return res.json();
  },

  async updateRecipe(id, recipeData) {
    const res = await fetch(`/api/recipes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recipeData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Erreur lors de la mise à jour');
    }
    return res.json();
  },

  async deleteRecipe(id) {
    const res = await fetch(`/api/recipes/${id}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Erreur lors de la suppression de la recette');
    return res.json();
  },

  async toggleFavorite(id) {
    const res = await fetch(`/api/recipes/${id}/toggle-favorite`, {
      method: 'POST'
    });
    if (!res.ok) throw new Error('Erreur lors du changement de favori');
    return res.json();
  },

  async importRecipeFromUrl(url) {
    const res = await fetch('/api/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Impossible d'importer cette recette");
    }
    return res.json();
  },

  async getCategories() {
    const res = await fetch('/api/categories');
    if (!res.ok) return [];
    return res.json();
  },

  async getTags() {
    const res = await fetch('/api/tags');
    if (!res.ok) return [];
    return res.json();
  }
};
