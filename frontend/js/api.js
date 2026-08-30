/**
 * Carnet Gourmand - API Client Module & Offline Resilience
 * Intègre le SyncManager pour un fonctionnement 100% hors-ligne (Costco Mode) et mise en cache IndexedDB.
 */

import { syncManager } from './sync-manager.js';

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

  // ==================== RECIPES API (WITH OFFLINE CACHE) ====================

  async getRecipes(params = {}) {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.category && params.category !== 'Toutes') query.append('category', params.category);
    if (params.tag) query.append('tag', params.tag);
    if (params.max_time) query.append('max_time', params.max_time);
    if (params.is_favorite !== undefined && params.is_favorite !== null) query.append('is_favorite', params.is_favorite);
    if (params.sort_by) query.append('sort_by', params.sort_by);

    try {
      const res = await fetch(`/api/recipes?${query.toString()}`);
      if (res.ok) {
        const recipes = await res.json();
        setTimeout(() => {
          syncManager.cacheServerRecipes(recipes).catch(() => {});
        }, 0);
        return recipes;
      }
    } catch (err) {
      console.warn('[API] Réseau inaccessible, lecture du cache local des recettes:', err);
    }

    try {
      let localRecipes = await syncManager.getLocalRecipes();
      if (params.category && params.category !== 'Toutes') {
        localRecipes = localRecipes.filter(r => r.category === params.category);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        localRecipes = localRecipes.filter(r => r.title.toLowerCase().includes(q) || (r.description && r.description.toLowerCase().includes(q)));
      }
      if (params.is_favorite) {
        localRecipes = localRecipes.filter(r => r.is_favorite);
      }
      return localRecipes;
    } catch {
      return [];
    }
  },

  async getRecipeById(id) {
    try {
      const res = await fetch(`/api/recipes/${id}`);
      if (res.ok) {
        const recipe = await res.json();
        setTimeout(() => {
          syncManager.cacheRecipeDetail(recipe).catch(() => {});
        }, 0);
        return recipe;
      }
    } catch (err) {
      console.warn(`[API] Réseau inaccessible, lecture de la recette #${id} depuis le cache local:`, err);
    }

    try {
      const localRecipe = await syncManager.getLocalRecipeById(id);
      if (localRecipe) return localRecipe;
    } catch {}

    throw new Error(`Recette #${id} introuvable en mode hors-ligne`);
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
    const created = await res.json();
    setTimeout(() => {
      syncManager.cacheRecipeDetail(created).catch(() => {});
    }, 0);
    return created;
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
    const updated = await res.json();
    setTimeout(() => {
      syncManager.cacheRecipeDetail(updated).catch(() => {});
    }, 0);
    return updated;
  },

  async deleteRecipe(id) {
    const res = await fetch(`/api/recipes/${id}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Erreur lors de la suppression de la recette');
    setTimeout(() => {
      syncManager.dbDelete('recipes', parseInt(id, 10)).catch(() => {});
    }, 0);
    return res.json();
  },

  async toggleFavorite(id) {
    const res = await fetch(`/api/recipes/${id}/toggle-favorite`, {
      method: 'POST'
    });
    if (!res.ok) throw new Error('Erreur lors du changement de favori');
    const result = await res.json();
    setTimeout(async () => {
      try {
        const cached = await syncManager.getLocalRecipeById(id);
        if (cached) {
          cached.is_favorite = result.is_favorite;
          syncManager.cacheRecipeDetail(cached).catch(() => {});
        }
      } catch {}
    }, 0);
    return result;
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
    try {
      const res = await fetch('/api/categories');
      if (res.ok) return res.json();
    } catch {}
    return [];
  },

  async getTags() {
    try {
      const res = await fetch('/api/tags');
      if (res.ok) return res.json();
    } catch {}
    return [];
  },

  // ==================== STORES API (WITH OFFLINE CACHE) ====================

  async getStores() {
    try {
      const res = await fetch('/api/stores');
      if (res.ok) {
        const stores = await res.json();
        setTimeout(() => {
          syncManager.cacheServerStores(stores).catch(() => {});
        }, 0);
        return stores;
      }
    } catch (err) {
      console.warn('[API] Réseau inaccessible pour les commerces, lecture du cache local:', err);
    }

    try {
      return await syncManager.getLocalStores();
    } catch {
      return [];
    }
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
    const created = await res.json();
    setTimeout(() => {
      syncManager.dbPut('stores', created).catch(() => {});
    }, 0);
    return created;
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
    const updated = await res.json();
    setTimeout(() => {
      syncManager.dbPut('stores', updated).catch(() => {});
    }, 0);
    return updated;
  },

  async deleteStore(id) {
    const res = await fetch(`/api/stores/${id}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Erreur lors de la suppression du commerce');
    setTimeout(() => {
      syncManager.dbDelete('stores', parseInt(id, 10)).catch(() => {});
    }, 0);
    return res.json();
  },

  // ==================== GROCERY API (OFFLINE-FIRST & SYNC) ====================

  async getGroceryItems(storeId = null, isChecked = null, category = null) {
    try {
      const query = new URLSearchParams();
      if (storeId !== null && storeId !== undefined) query.append('store_id', storeId);
      if (isChecked !== null && isChecked !== undefined) query.append('is_checked', isChecked);
      if (category) query.append('category', category);

      const res = await fetch(`/api/grocery?${query.toString()}`);
      if (res.ok) {
        const serverItems = await res.json();
        // Mise en cache locale en arrière-plan sans bloquer
        setTimeout(() => {
          syncManager.cacheServerGroceryItems(serverItems).catch(() => {});
        }, 0);

        return serverItems;
      }
    } catch (err) {
      console.warn('[API] Réseau inaccessible pour les articles d\'épicerie, utilisation d\'IndexedDB:', err);
    }

    // Fallback hors-ligne complet depuis IndexedDB
    try {
      return await syncManager.getLocalGroceryItems(storeId, isChecked, category);
    } catch {
      return [];
    }
  },

  async createGroceryItem(itemData) {
    if (navigator.onLine) {
      try {
        const res = await fetch('/api/grocery', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(itemData)
        });
        if (res.ok) {
          const created = await res.json();
          setTimeout(() => {
            syncManager.dbPut('grocery_items', created).catch(() => {});
          }, 0);
          return created;
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Erreur lors de l'ajout de l'article");
      } catch (err) {
        if (!navigator.onLine || err.message === 'Failed to fetch' || err.name === 'TypeError') {
          return syncManager.createGroceryItemOptimistic(itemData);
        }
        throw err;
      }
    }

    return syncManager.createGroceryItemOptimistic(itemData);
  },

  async bulkCreateGroceryItems(items, defaultStoreId = null) {
    if (navigator.onLine) {
      try {
        const res = await fetch('/api/grocery/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items, default_store_id: defaultStoreId })
        });
        if (res.ok) {
          const createdList = await res.json();
          setTimeout(() => {
            for (const item of createdList) {
              syncManager.dbPut('grocery_items', item).catch(() => {});
            }
          }, 0);
          return createdList;
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Erreur lors de l'ajout en lot");
      } catch (err) {
        if (!navigator.onLine || err.message === 'Failed to fetch' || err.name === 'TypeError') {
          const createdList = [];
          for (const it of items) {
            const fullItem = { ...it, store_id: it.store_id || defaultStoreId };
            const created = await syncManager.createGroceryItemOptimistic(fullItem);
            createdList.push(created);
          }
          return createdList;
        }
        throw err;
      }
    }

    const createdList = [];
    for (const it of items) {
      const fullItem = { ...it, store_id: it.store_id || defaultStoreId };
      const created = await syncManager.createGroceryItemOptimistic(fullItem);
      createdList.push(created);
    }
    return createdList;
  },

  async updateGroceryItem(id, itemData) {
    if (typeof id === 'string' && id.startsWith('temp_')) {
      return syncManager.updateGroceryItemOptimistic(id, itemData);
    }

    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/grocery/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(itemData)
        });
        if (res.ok) {
          const updated = await res.json();
          setTimeout(() => {
            syncManager.dbPut('grocery_items', updated).catch(() => {});
          }, 0);
          return updated;
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Erreur lors de la mise à jour");
      } catch (err) {
        if (!navigator.onLine || err.message === 'Failed to fetch' || err.name === 'TypeError') {
          return syncManager.updateGroceryItemOptimistic(id, itemData);
        }
        throw err;
      }
    }

    return syncManager.updateGroceryItemOptimistic(id, itemData);
  },

  async toggleGroceryItem(id) {
    if (typeof id === 'string' && id.startsWith('temp_')) {
      return syncManager.toggleGroceryItemOptimistic(id);
    }

    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/grocery/${id}/toggle`, {
          method: 'POST'
        });
        if (res.ok) {
          const updated = await res.json();
          setTimeout(() => {
            syncManager.dbPut('grocery_items', updated).catch(() => {});
          }, 0);
          return updated;
        }
      } catch (err) {
        if (!navigator.onLine || err.message === 'Failed to fetch' || err.name === 'TypeError') {
          return syncManager.toggleGroceryItemOptimistic(id);
        }
      }
    }

    return syncManager.toggleGroceryItemOptimistic(id);
  },

  async deleteGroceryItem(id) {
    if (typeof id === 'string' && id.startsWith('temp_')) {
      return syncManager.deleteGroceryItemOptimistic(id);
    }

    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/grocery/${id}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          setTimeout(() => {
            syncManager.dbDelete('grocery_items', id).catch(() => {});
          }, 0);
          return res.json();
        }
      } catch (err) {
        if (!navigator.onLine || err.message === 'Failed to fetch' || err.name === 'TypeError') {
          return syncManager.deleteGroceryItemOptimistic(id);
        }
      }
    }

    return syncManager.deleteGroceryItemOptimistic(id);
  },

  async clearCheckedGroceryItems(storeId = null) {
    if (navigator.onLine) {
      try {
        const query = new URLSearchParams();
        if (storeId !== null && storeId !== undefined) query.append('store_id', storeId);
        const res = await fetch(`/api/grocery-clear-checked?${query.toString()}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          setTimeout(() => {
            syncManager.clearCheckedGroceryItemsOptimistic(storeId).catch(() => {});
          }, 0);
          return res.json();
        }
      } catch (err) {
        if (!navigator.onLine || err.message === 'Failed to fetch' || err.name === 'TypeError') {
          return syncManager.clearCheckedGroceryItemsOptimistic(storeId);
        }
      }
    }

    return syncManager.clearCheckedGroceryItemsOptimistic(storeId);
  },

  async uncheckAllGroceryItems(storeId = null) {
    if (navigator.onLine) {
      try {
        const query = new URLSearchParams();
        if (storeId !== null && storeId !== undefined) query.append('store_id', storeId);
        const res = await fetch(`/api/grocery-uncheck-all?${query.toString()}`, {
          method: 'POST'
        });
        if (res.ok) {
          setTimeout(() => {
            syncManager.uncheckAllGroceryItemsOptimistic(storeId).catch(() => {});
          }, 0);
          return res.json();
        }
      } catch (err) {
        if (!navigator.onLine || err.message === 'Failed to fetch' || err.name === 'TypeError') {
          return syncManager.uncheckAllGroceryItemsOptimistic(storeId);
        }
      }
    }

    return syncManager.uncheckAllGroceryItemsOptimistic(storeId);
  },

  // ==================== BARCODE / QR SCANNER API ====================

  async lookupBarcode(code) {
    const res = await fetch(`/api/barcode/${encodeURIComponent(code)}`);
    if (!res.ok) throw new Error('Erreur lors de la recherche du code-barres');
    return res.json();
  }
};
