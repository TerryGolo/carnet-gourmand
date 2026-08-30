/**
 * Carnet Gourmand - API Client Module
 */

export const API = {
  // Local storage key for Gemini / GCP token
  getStoredApiKey() {
    return localStorage.getItem('carnet_gemini_api_key') || '';
  },

  setStoredApiKey(key) {
    if (key && key.trim()) {
      localStorage.setItem('carnet_gemini_api_key', key.trim());
    } else {
      localStorage.removeItem('carnet_gemini_api_key');
    }
  },

  getAuthHeaders(customKey = null) {
    const headers = { 'Content-Type': 'application/json' };
    const key = customKey || this.getStoredApiKey();
    if (key) {
      headers['X-Gemini-Api-Key'] = key;
    }
    return headers;
  },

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

  // ==================== GEMINI AI ENDPOINTS ====================

  async getAIStatus(customKey = null) {
    try {
      const res = await fetch('/api/ai/status', {
        headers: this.getAuthHeaders(customKey)
      });
      if (!res.ok) return { configured: false, model: 'gemini-3.6-flash' };
      return res.json();
    } catch {
      return { configured: false, model: 'gemini-3.6-flash' };
    }
  },

  async refineRecipeWithAI(id, customKey = null, customInstructions = null) {
    const key = customKey || this.getStoredApiKey();
    const payload = {};
    if (key) payload.api_key = key;
    if (customInstructions) payload.custom_instructions = customInstructions;

    const res = await fetch(`/api/recipes/${id}/ai-refine`, {
      method: 'POST',
      headers: this.getAuthHeaders(key),
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Erreur lors de l'optimisation par l'IA");
    }
    return res.json();
  },

  async refineDraftWithAI(draftData, customKey = null, customInstructions = null) {
    const key = customKey || this.getStoredApiKey();
    const payload = {
      ...draftData,
      api_key: key || null,
      custom_instructions: customInstructions || null
    };

    const res = await fetch('/api/ai/refine-draft', {
      method: 'POST',
      headers: this.getAuthHeaders(key),
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Erreur lors de l'optimisation du brouillon par l'IA");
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
  },

  // ==================== STORES API ====================

  async getStores() {
    const res = await fetch('/api/stores');
    if (!res.ok) throw new Error('Erreur lors du chargement des commerces');
    return res.json();
  },

  async createStore(storeData) {
    const res = await fetch('/api/stores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(storeData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Erreur lors de la création du commerce');
    }
    return res.json();
  },

  async updateStore(id, storeData) {
    const res = await fetch(`/api/stores/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(storeData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Erreur lors de la mise à jour du commerce');
    }
    return res.json();
  },

  async deleteStore(id) {
    const res = await fetch(`/api/stores/${id}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Erreur lors de la suppression du commerce');
    return res.json();
  },

  // ==================== GROCERY API ====================

  async getGroceryItems(storeId = null, isChecked = null, category = null) {
    const query = new URLSearchParams();
    if (storeId !== null && storeId !== undefined) query.append('store_id', storeId);
    if (isChecked !== null && isChecked !== undefined) query.append('is_checked', isChecked);
    if (category) query.append('category', category);

    const res = await fetch(`/api/grocery?${query.toString()}`);
    if (!res.ok) throw new Error("Erreur lors du chargement de la liste d'épicerie");
    return res.json();
  },

  async createGroceryItem(itemData) {
    const res = await fetch('/api/grocery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(itemData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Erreur lors de l'ajout de l'article");
    }
    return res.json();
  },

  async bulkCreateGroceryItems(items, defaultStoreId = null) {
    const res = await fetch('/api/grocery/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, default_store_id: defaultStoreId })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Erreur lors de l'ajout en lot des articles");
    }
    return res.json();
  },

  async updateGroceryItem(id, itemData) {
    const res = await fetch(`/api/grocery/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(itemData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Erreur lors de la mise à jour de l'article");
    }
    return res.json();
  },

  async toggleGroceryItem(id) {
    const res = await fetch(`/api/grocery/${id}/toggle`, {
      method: 'POST'
    });
    if (!res.ok) throw new Error("Erreur lors du changement d'état");
    return res.json();
  },

  async deleteGroceryItem(id) {
    const res = await fetch(`/api/grocery/${id}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error("Erreur lors de la suppression de l'article");
    return res.json();
  },

  async clearCheckedGroceryItems(storeId = null) {
    const query = new URLSearchParams();
    if (storeId !== null && storeId !== undefined) query.append('store_id', storeId);
    const res = await fetch(`/api/grocery-clear-checked?${query.toString()}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Erreur lors du nettoyage des articles achetés');
    return res.json();
  },

  async uncheckAllGroceryItems(storeId = null) {
    const query = new URLSearchParams();
    if (storeId !== null && storeId !== undefined) query.append('store_id', storeId);
    const res = await fetch(`/api/grocery-uncheck-all?${query.toString()}`, {
      method: 'POST'
    });
    if (!res.ok) throw new Error('Erreur lors de la réinitialisation');
    return res.json();
  },

  // ==================== BARCODE / QR SCANNER API ====================

  async lookupBarcode(code) {
    const res = await fetch(`/api/barcode/${encodeURIComponent(code)}`);
    if (!res.ok) throw new Error('Erreur lors de la recherche du code-barres');
    return res.json();
  }
};

