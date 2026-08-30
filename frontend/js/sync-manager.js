/**
 * Carnet Gourmand - Offline Sync Manager & Local Database (IndexedDB)
 * Gère le stockage local instantané, la file d'attente des mutations et la resynchronisation automatique.
 */

const DB_NAME = 'carnet_gourmand_db_v2';
const DB_VERSION = 1;

class SyncManager {
  constructor() {
    this.db = null;
    this.isOnline = navigator.onLine;
    this.syncInProgress = false;
    this.listeners = new Set();
    this.initialized = false;
    this._initPromise = null;
  }

  /**
   * Initialise la base IndexedDB et les écouteurs de connectivité
   */
  async init() {
    if (this.initialized && this.db) return this.db;
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      try {
        this.db = await this.openDatabase();
        this.setupNetworkListeners();
        this.initialized = true;

        // Vérification initiale de connectivité réelle en arrière-plan
        setTimeout(() => {
          this.checkConnectivity().then((online) => {
            if (online) {
              this.syncPendingActions().catch(() => {});
            }
          }).catch(() => {});
        }, 100);
      } catch (err) {
        console.warn('[SyncManager] Erreur initialisation IndexedDB:', err);
      }
      return this.db;
    })();

    return this._initPromise;
  }

  /**
   * Ouvre ou crée la base de données locale IndexedDB
   */
  openDatabase() {
    return new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        console.warn('[SyncManager] IndexedDB non supporté par ce navigateur.');
        return resolve(null);
      }

      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          try {
            const db = event.target.result;

            if (!db.objectStoreNames.contains('grocery_items')) {
              db.createObjectStore('grocery_items', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('stores')) {
              db.createObjectStore('stores', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('recipes')) {
              db.createObjectStore('recipes', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('sync_queue')) {
              const queueStore = db.createObjectStore('sync_queue', { keyPath: 'queue_id', autoIncrement: true });
              queueStore.createIndex('timestamp', 'timestamp', { unique: false });
            }
          } catch (e) {
            console.warn('[SyncManager] Erreur lors de l\'upgrade schema:', e);
          }
        };

        request.onsuccess = () => resolve(request.target.result);
        request.onerror = (e) => {
          console.warn('[SyncManager] Erreur ouverture IndexedDB:', e);
          resolve(null);
        };
        request.onblocked = () => {
          console.warn('[SyncManager] IndexedDB bloqué');
        };
      } catch (err) {
        console.warn('[SyncManager] Exception openDatabase:', err);
        resolve(null);
      }
    });
  }

  /**
   * Configuration des écouteurs d'événements réseau et de visibilité
   */
  setupNetworkListeners() {
    window.addEventListener('online', async () => {
      const isReallyOnline = await this.checkConnectivity();
      if (isReallyOnline) {
        this.notifyStatus();
        this.syncPendingActions().catch(() => {});
      }
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.notifyStatus();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.checkConnectivity().then((online) => {
          if (online) this.syncPendingActions().catch(() => {});
        }).catch(() => {});
      }
    });

    // Vérification périodique si des actions sont en attente
    setInterval(async () => {
      try {
        const pendingCount = await this.getPendingCount();
        if (pendingCount > 0 && !this.syncInProgress) {
          const online = await this.checkConnectivity();
          if (online) this.syncPendingActions().catch(() => {});
        }
      } catch {}
    }, 45000);
  }

  /**
   * Vérifie la connectivité réelle vers le serveur backend
   */
  async checkConnectivity() {
    if (!navigator.onLine) {
      this.isOnline = false;
      this.notifyStatus();
      return false;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const res = await fetch('/api/health', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      this.isOnline = res.ok;
    } catch {
      this.isOnline = false;
    }

    this.notifyStatus();
    return this.isOnline;
  }

  /**
   * Abonnement aux changements d'état réseau et de synchronisation
   */
  subscribe(callback) {
    this.listeners.add(callback);
    this.notifyStatus(callback);
    return () => this.listeners.delete(callback);
  }

  async notifyStatus(targetCallback = null) {
    let pendingCount = 0;
    try {
      pendingCount = await this.getPendingCount();
    } catch {}

    const state = {
      isOnline: this.isOnline,
      syncInProgress: this.syncInProgress,
      pendingCount
    };

    if (targetCallback) {
      try {
        targetCallback(state);
      } catch (err) {
        console.error('[SyncManager] Erreur target callback:', err);
      }
    } else {
      for (const listener of this.listeners) {
        try {
          listener(state);
        } catch (err) {
          console.error('[SyncManager] Erreur listener:', err);
        }
      }
    }
  }

  // ==================== WRAPPERS INDEXEDDB GÉNÉRIQUES ====================

  async dbGetAll(storeName) {
    try {
      if (!this.db) await this.init();
      if (!this.db) return [];

      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(storeName, 'readonly');
          const store = tx.objectStore(storeName);
          const req = store.getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
    } catch {
      return [];
    }
  }

  async dbGet(storeName, key) {
    try {
      if (!this.db) await this.init();
      if (!this.db) return null;

      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(storeName, 'readonly');
          const store = tx.objectStore(storeName);
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    } catch {
      return null;
    }
  }

  async dbPut(storeName, value) {
    try {
      if (!this.db) await this.init();
      if (!this.db) return value;

      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const req = store.put(value);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(value);
        } catch {
          resolve(value);
        }
      });
    } catch {
      return value;
    }
  }

  async dbDelete(storeName, key) {
    try {
      if (!this.db) await this.init();
      if (!this.db) return;

      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const req = store.delete(key);
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    } catch {}
  }

  // ==================== GESTION DE LA FILE D'ATTENTE (OUTBOX) ====================

  async enqueueAction(action) {
    try {
      const entry = {
        ...action,
        timestamp: Date.now()
      };
      await this.dbPut('sync_queue', entry);
      this.notifyStatus();
    } catch {}
  }

  async getPendingCount() {
    try {
      const queue = await this.dbGetAll('sync_queue');
      return queue.length;
    } catch {
      return 0;
    }
  }

  // ==================== GESTION DES ARTICLES D'ÉPICERIE (OFFLINE & OPTIMISTE) ====================

  async getLocalGroceryItems(storeId = null, isChecked = null, category = null) {
    try {
      let items = await this.dbGetAll('grocery_items');

      if (storeId !== null && storeId !== undefined) {
        if (storeId === 0) {
          items = items.filter(i => i.store_id === null || i.store_id === 0);
        } else {
          items = items.filter(i => i.store_id === parseInt(storeId, 10));
        }
      }

      if (isChecked !== null && isChecked !== undefined) {
        items = items.filter(i => i.is_checked === Boolean(isChecked));
      }

      if (category) {
        items = items.filter(i => i.category === category);
      }

      return items.sort((a, b) => (a.position || 0) - (b.position || 0));
    } catch {
      return [];
    }
  }

  async cacheServerGroceryItems(serverItems) {
    try {
      if (!this.db) await this.init();
      if (!this.db || !serverItems) return;

      const [localItems, queue] = await Promise.all([
        this.dbGetAll('grocery_items').catch(() => []),
        this.dbGetAll('sync_queue').catch(() => [])
      ]);

      const pendingItemIds = new Set(queue.map(q => q.itemId || q.tempId).filter(Boolean));
      const pendingTempItems = (localItems || []).filter(i => typeof i.id === 'string' && i.id.startsWith('temp_'));

      const mergedServerItems = (serverItems || []).map(serverItem => {
        if (pendingItemIds.has(serverItem.id)) {
          const localVersion = (localItems || []).find(l => l.id === serverItem.id);
          return localVersion || serverItem;
        }
        return serverItem;
      });

      const allToSave = [...mergedServerItems, ...pendingTempItems];

      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction('grocery_items', 'readwrite');
          const store = tx.objectStore('grocery_items');
          store.clear();
          for (const item of allToSave) {
            store.put(item);
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    } catch (err) {
      console.warn('[SyncManager] Erreur cacheServerGroceryItems:', err);
    }
  }

  async createGroceryItemOptimistic(itemData) {
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const newItem = {
      id: tempId,
      name: itemData.name,
      quantity: itemData.quantity ?? null,
      unit: itemData.unit ?? null,
      category: itemData.category || 'Autre',
      notes: itemData.notes || null,
      barcode: itemData.barcode || null,
      store_id: itemData.store_id ?? null,
      is_checked: false,
      position: 0,
      created_at: now,
      updated_at: now
    };

    await this.dbPut('grocery_items', newItem);
    await this.enqueueAction({
      type: 'CREATE_GROCERY_ITEM',
      tempId,
      payload: itemData
    });

    return newItem;
  }

  async updateGroceryItemOptimistic(itemId, itemData) {
    const existing = await this.dbGet('grocery_items', itemId);
    if (!existing) return null;

    const updated = {
      ...existing,
      ...itemData,
      updated_at: new Date().toISOString()
    };

    await this.dbPut('grocery_items', updated);
    await this.enqueueAction({
      type: 'UPDATE_GROCERY_ITEM',
      itemId,
      payload: itemData
    });

    return updated;
  }

  async toggleGroceryItemOptimistic(itemId) {
    const existing = await this.dbGet('grocery_items', itemId);
    if (!existing) return null;

    const updated = {
      ...existing,
      is_checked: !existing.is_checked,
      updated_at: new Date().toISOString()
    };

    await this.dbPut('grocery_items', updated);
    await this.enqueueAction({
      type: 'TOGGLE_GROCERY_ITEM',
      itemId,
      targetState: updated.is_checked
    });

    return updated;
  }

  async deleteGroceryItemOptimistic(itemId) {
    await this.dbDelete('grocery_items', itemId);

    if (typeof itemId === 'string' && itemId.startsWith('temp_')) {
      const queue = await this.dbGetAll('sync_queue');
      for (const item of queue) {
        if (item.tempId === itemId || item.itemId === itemId) {
          await this.dbDelete('sync_queue', item.queue_id);
        }
      }
      this.notifyStatus();
      return;
    }

    await this.enqueueAction({
      type: 'DELETE_GROCERY_ITEM',
      itemId
    });
  }

  async clearCheckedGroceryItemsOptimistic(storeId = null) {
    const items = await this.dbGetAll('grocery_items');
    for (const item of items) {
      if (item.is_checked) {
        if (storeId === null || storeId === undefined || item.store_id === storeId) {
          await this.dbDelete('grocery_items', item.id);
        }
      }
    }

    await this.enqueueAction({
      type: 'CLEAR_CHECKED_GROCERY_ITEMS',
      storeId
    });
  }

  async uncheckAllGroceryItemsOptimistic(storeId = null) {
    const items = await this.dbGetAll('grocery_items');
    for (const item of items) {
      if (storeId === null || storeId === undefined || item.store_id === storeId) {
        item.is_checked = false;
        item.updated_at = new Date().toISOString();
        await this.dbPut('grocery_items', item);
      }
    }

    await this.enqueueAction({
      type: 'UNCHECK_ALL_GROCERY_ITEMS',
      storeId
    });
  }

  // ==================== GESTION DES MAGASINS (STORES CACHE) ====================

  async getLocalStores() {
    return this.dbGetAll('stores');
  }

  async cacheServerStores(stores) {
    if (!this.db) await this.init();
    if (!this.db || !stores) return;

    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction('stores', 'readwrite');
        const store = tx.objectStore('stores');
        store.clear();
        for (const s of stores) {
          store.put(s);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  // ==================== GESTION DES RECETTES (RECIPES CACHE) ====================

  async getLocalRecipes() {
    return this.dbGetAll('recipes');
  }

  async cacheServerRecipes(recipes) {
    if (!this.db) await this.init();
    if (!this.db || !recipes) return;

    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction('recipes', 'readwrite');
        const store = tx.objectStore('recipes');
        for (const r of recipes) {
          store.put(r);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async getLocalRecipeById(id) {
    return this.dbGet('recipes', parseInt(id, 10));
  }

  async cacheRecipeDetail(recipe) {
    if (recipe && recipe.id) {
      await this.dbPut('recipes', recipe);
    }
  }

  // ==================== MOTEUR DE RESYNCHRONISATION AUTOMATIQUE ====================

  async syncPendingActions() {
    if (this.syncInProgress) return;
    this.syncInProgress = true;
    this.notifyStatus();

    try {
      const queue = await this.dbGetAll('sync_queue');
      if (!queue || queue.length === 0) {
        this.syncInProgress = false;
        this.notifyStatus();
        return;
      }

      queue.sort((a, b) => a.timestamp - b.timestamp);
      const tempIdMap = new Map();

      for (const action of queue) {
        try {
          let targetItemId = action.itemId;
          if (typeof targetItemId === 'string' && tempIdMap.has(targetItemId)) {
            targetItemId = tempIdMap.get(targetItemId);
          }

          if (action.type === 'CREATE_GROCERY_ITEM') {
            const res = await fetch('/api/grocery', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(action.payload)
            });

            if (res.ok) {
              const serverItem = await res.json();
              tempIdMap.set(action.tempId, serverItem.id);

              await this.dbDelete('grocery_items', action.tempId);
              await this.dbPut('grocery_items', serverItem);
              await this.dbDelete('sync_queue', action.queue_id);
            }
          } else if (action.type === 'UPDATE_GROCERY_ITEM') {
            if (typeof targetItemId === 'string' && targetItemId.startsWith('temp_')) continue;

            const res = await fetch(`/api/grocery/${targetItemId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(action.payload)
            });

            if (res.ok || res.status === 404) {
              await this.dbDelete('sync_queue', action.queue_id);
            }
          } else if (action.type === 'TOGGLE_GROCERY_ITEM') {
            if (typeof targetItemId === 'string' && targetItemId.startsWith('temp_')) continue;

            const res = await fetch(`/api/grocery/${targetItemId}/toggle`, { method: 'POST' });
            if (res.ok || res.status === 404) {
              await this.dbDelete('sync_queue', action.queue_id);
            }
          } else if (action.type === 'DELETE_GROCERY_ITEM') {
            if (typeof targetItemId === 'string' && targetItemId.startsWith('temp_')) {
              await this.dbDelete('sync_queue', action.queue_id);
              continue;
            }

            const res = await fetch(`/api/grocery/${targetItemId}`, { method: 'DELETE' });
            if (res.ok || res.status === 404) {
              await this.dbDelete('sync_queue', action.queue_id);
            }
          } else if (action.type === 'CLEAR_CHECKED_GROCERY_ITEMS') {
            const query = new URLSearchParams();
            if (action.storeId !== null && action.storeId !== undefined) {
              query.append('store_id', action.storeId);
            }
            const res = await fetch(`/api/grocery-clear-checked?${query.toString()}`, { method: 'DELETE' });
            if (res.ok) {
              await this.dbDelete('sync_queue', action.queue_id);
            }
          } else if (action.type === 'UNCHECK_ALL_GROCERY_ITEMS') {
            const query = new URLSearchParams();
            if (action.storeId !== null && action.storeId !== undefined) {
              query.append('store_id', action.storeId);
            }
            const res = await fetch(`/api/grocery-uncheck-all?${query.toString()}`, { method: 'POST' });
            if (res.ok) {
              await this.dbDelete('sync_queue', action.queue_id);
            }
          }
        } catch (err) {
          console.warn('[SyncManager] Erreur dépilage action:', err);
          this.isOnline = false;
          break;
        }
      }

      if (this.isOnline) {
        await this.refreshServerData();
      }
    } catch (err) {
      console.error('[SyncManager] Erreur synchronisation:', err);
    } finally {
      this.syncInProgress = false;
      this.notifyStatus();
    }
  }

  async refreshServerData() {
    try {
      const [groceryRes, storesRes, recipesRes] = await Promise.allSettled([
        fetch('/api/grocery').then(r => r.ok ? r.json() : null),
        fetch('/api/stores').then(r => r.ok ? r.json() : null),
        fetch('/api/recipes').then(r => r.ok ? r.json() : null)
      ]);

      if (groceryRes.status === 'fulfilled' && groceryRes.value) {
        await this.cacheServerGroceryItems(groceryRes.value);
      }
      if (storesRes.status === 'fulfilled' && storesRes.value) {
        await this.cacheServerStores(storesRes.value);
      }
      if (recipesRes.status === 'fulfilled' && recipesRes.value) {
        await this.cacheServerRecipes(recipesRes.value);
      }

      window.dispatchEvent(new CustomEvent('carnet-data-synced'));
    } catch (err) {
      console.warn('[SyncManager] Impossible de rafraîchir données:', err);
    }
  }
}

export const syncManager = new SyncManager();
