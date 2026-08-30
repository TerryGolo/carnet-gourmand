/**
 * Carnet Gourmand - Grocery List & Immersive Shopping Mode Component
 */

import { API } from './api.js';
import { StoresModalComponent } from './stores-modal.js';

export const GroceryComponent = {
  container: null,
  stores: [],
  items: [],
  activeStoreId: null, // null = All stores, 0 = Without store, number = store ID
  isImmersive: false,
  wakeLockSentinel: null,
  isScanning: false,
  scannerStream: null,
  scanInterval: null,

  // Department / Rayon keyword classification dictionary
  DEPARTMENT_KEYWORDS: {
    'Fruits & Légumes': [
      'pomme', 'poire', 'banane', 'avocat', 'tomate', 'salade', 'concombre', 'carotte',
      'oignon', 'ail', 'patate', 'pomme de terre', 'épinard', 'citron', 'orange', 'fraise',
      'framboise', 'bleuet', 'myrtille', 'raisin', 'légume', 'fruit', 'persil', 'coriandre',
      'champignon', 'poivron', 'courgette', 'brocoli', 'chou', 'haricot', 'céleri', 'herbe'
    ],
    'Produits Laitiers': [
      'lait', 'beurre', 'fromage', 'yaourt', 'yogourt', 'crème', 'parmesan', 'cheddar',
      'mozzarella', 'gruyère', 'crème fraîche', 'oeuf', 'œuf', 'ricotta', 'mascarpone',
      'feta', 'lait d\'amande', 'lait d\'avoine', 'lait de soya', 'tofu'
    ],
    'Boucherie & Poissonnerie': [
      'poulet', 'boeuf', 'bœuf', 'porc', 'saumon', 'poisson', 'viande', 'steak', 'haché',
      'jambon', 'bacon', 'dinde', 'thon', 'crevette', 'saucisse', 'veau', 'agneau', 'canard'
    ],
    'Boulangerie': [
      'pain', 'baguette', 'croissant', 'brioche', 'pita', 'tortilla', 'mie', 'muffin',
      'boulangerie', 'chignon', 'bagel'
    ],
    'Épicerie & Condiments': [
      'riz', 'pâte', 'farine', 'sucre', 'sel', 'poivre', 'huile', 'vinaigre', 'sauce',
      'moutarde', 'mayonnaise', 'épice', 'conserve', 'boîte', 'chocolat', 'café', 'thé',
      'confiture', 'céréale', 'avoine', 'miel', 'noisette', 'amande', 'noix', 'bouillon',
      'levure', 'vanille', 'sirop', 'ketchup', 'soja', 'curry', 'paprika', 'cumin'
    ],
    'Surgelés': [
      'surgelé', 'glace', 'sorbet', 'frites', 'pizza surgelée', 'légumes surgelés', 'glacons'
    ],
    'Boissons': [
      'eau', 'jus', 'soda', 'bière', 'vin', 'boisson', 'tisane', 'cola', 'limonade', 'cidre'
    ],
    'Entretien & Maison': [
      'essuie-tout', 'papier toilette', 'savon', 'liquide vaisselle', 'éponge', 'lessive',
      'sac poubelle', 'pile', 'shampoing', 'dentifrice', 'nettoyant', 'sac'
    ]
  },

  init() {
    this.container = document.getElementById('grocery-view');
    if (!this.container) return;

    this.bindEvents();
    StoresModalComponent.init({
      onStoresChanged: () => {
        this.loadStores();
        this.loadItems();
      }
    });

    // Recharger la liste quand la synchronisation automatique en arrière-plan termine
    window.addEventListener('carnet-data-synced', () => {
      this.loadData();
    });
  },

  bindEvents() {
    // Quick Add Form (Standard View)
    const quickAddForm = document.getElementById('grocery-quick-add-form');
    const quickAddInput = document.getElementById('grocery-quick-add-input');
    const quickAddStore = document.getElementById('grocery-quick-store');

    if (quickAddForm) {
      quickAddForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rawText = quickAddInput ? quickAddInput.value.trim() : '';
        if (!rawText) return;

        const parsed = this.parseQuickAddText(rawText);
        const storeVal = quickAddStore ? quickAddStore.value : '';
        const storeId = storeVal ? parseInt(storeVal, 10) : (this.activeStoreId || null);

        try {
          await API.createGroceryItem({
            name: parsed.name,
            quantity: parsed.quantity,
            unit: parsed.unit,
            category: parsed.category,
            notes: parsed.notes,
            store_id: storeId
          });
          quickAddInput.value = '';
          await this.loadItems();
          await this.loadStores();
          this.showToast(`Ajouté : ${parsed.name}`);
        } catch (err) {
          this.showToast(err.message || "Erreur lors de l'ajout", 'error');
        }
      });
    }

    // Immersive Mode Triggers
    const startImmersiveBtn = document.getElementById('btn-start-immersive-grocery');
    const exitImmersiveBtn = document.getElementById('btn-exit-grocery-immersive');

    if (startImmersiveBtn) {
      startImmersiveBtn.addEventListener('click', () => this.startImmersiveMode());
    }
    if (exitImmersiveBtn) {
      exitImmersiveBtn.addEventListener('click', () => this.exitImmersiveMode());
    }

    // Escape Key Listener for Immersive Mode
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isImmersive) {
        const scannerOverlay = document.getElementById('scanner-modal-overlay');
        if (scannerOverlay && !scannerOverlay.classList.contains('hidden')) {
          this.closeScanner();
        } else {
          this.exitImmersiveMode();
        }
      }
    });

    // Immersive Store Dropdown change
    const immersiveStoreSelect = document.getElementById('immersive-store-select');
    if (immersiveStoreSelect) {
      immersiveStoreSelect.addEventListener('change', () => {
        const val = immersiveStoreSelect.value;
        if (val === 'all') this.activeStoreId = null;
        else if (val === '0') this.activeStoreId = 0;
        else this.activeStoreId = parseInt(val, 10);

        this.renderStoresNav();
        this.renderImmersiveList();
      });
    }

    // Immersive Quick Add Form
    const immersiveQuickForm = document.getElementById('immersive-quick-add-form');
    const immersiveQuickInput = document.getElementById('immersive-quick-add-input');
    if (immersiveQuickForm && immersiveQuickInput) {
      immersiveQuickForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rawText = immersiveQuickInput.value.trim();
        if (!rawText) return;

        const parsed = this.parseQuickAddText(rawText);
        const storeId = (this.activeStoreId && this.activeStoreId !== 0) ? this.activeStoreId : null;

        try {
          await API.createGroceryItem({
            name: parsed.name,
            quantity: parsed.quantity,
            unit: parsed.unit,
            category: parsed.category,
            notes: parsed.notes,
            store_id: storeId
          });
          immersiveQuickInput.value = '';
          immersiveQuickInput.focus();
          await this.loadItems();
          this.renderImmersiveList();
          this.showToast(`Ajouté : ${parsed.name}`);
        } catch (err) {
          this.showToast(err.message || "Erreur lors de l'ajout", 'error');
        }
      });
    }

    // Immersive Scanner button
    const immersiveScannerBtn = document.getElementById('btn-immersive-open-scanner');
    if (immersiveScannerBtn) {
      immersiveScannerBtn.addEventListener('click', () => this.openScanner());
    }

    // Immersive Clear Checked
    const immersiveClearCheckedBtn = document.getElementById('btn-immersive-clear-checked');
    if (immersiveClearCheckedBtn) {
      immersiveClearCheckedBtn.addEventListener('click', async () => {
        const count = this.items.filter(i => i.is_checked && (this.activeStoreId === null || i.store_id === this.activeStoreId)).length;
        if (count === 0) return;
        if (confirm(`Supprimer les ${count} articles achetés ?`)) {
          try {
            await API.clearCheckedGroceryItems(this.activeStoreId);
            await this.loadItems();
            this.renderImmersiveList();
            this.showToast('Articles achetés supprimés !');
          } catch (err) {
            this.showToast(err.message, 'error');
          }
        }
      });
    }

    // WakeLock toggle for Shopping Mode
    const wakeLockBtn = document.getElementById('btn-grocery-wakelock');
    if (wakeLockBtn) {
      wakeLockBtn.addEventListener('click', () => this.toggleWakeLock());
    }

    // Copy List text
    const copyBtn = document.getElementById('btn-copy-grocery');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => this.copyListToClipboard());
    }

    // Clear checked items
    const clearCheckedBtn = document.getElementById('btn-clear-checked-items');
    if (clearCheckedBtn) {
      clearCheckedBtn.addEventListener('click', async () => {
        const count = this.items.filter(i => i.is_checked && (this.activeStoreId === null || i.store_id === this.activeStoreId)).length;
        if (count === 0) return;
        if (confirm(`Voulez-vous supprimer les ${count} articles déjà achetés ?`)) {
          try {
            await API.clearCheckedGroceryItems(this.activeStoreId);
            await this.loadItems();
            await this.loadStores();
            this.showToast('Articles achetés supprimés !');
          } catch (err) {
            this.showToast(err.message, 'error');
          }
        }
      });
    }

    // Uncheck all items
    const uncheckAllBtn = document.getElementById('btn-uncheck-all-items');
    if (uncheckAllBtn) {
      uncheckAllBtn.addEventListener('click', async () => {
        try {
          await API.uncheckAllGroceryItems(this.activeStoreId);
          await this.loadItems();
          await this.loadStores();
          this.showToast('Tous les articles ont été décochés');
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      });
    }

    // Manage Stores Button
    const manageStoresBtn = document.getElementById('btn-manage-stores');
    if (manageStoresBtn) {
      manageStoresBtn.addEventListener('click', () => {
        StoresModalComponent.open();
      });
    }

    // Barcode / QR Scanner Buttons
    const openScannerBtn = document.getElementById('btn-open-scanner');
    const closeScannerBtn = document.getElementById('btn-close-scanner');
    const scannerOverlay = document.getElementById('scanner-modal-overlay');

    if (openScannerBtn) {
      openScannerBtn.addEventListener('click', () => this.openScanner());
    }
    if (closeScannerBtn) {
      closeScannerBtn.addEventListener('click', () => this.closeScanner());
    }
    if (scannerOverlay) {
      scannerOverlay.addEventListener('click', (e) => {
        if (e.target === scannerOverlay) this.closeScanner();
      });
    }

    // Manual code input in scanner modal
    const manualBarcodeForm = document.getElementById('scanner-manual-form');
    if (manualBarcodeForm) {
      manualBarcodeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('scanner-manual-input');
        if (input && input.value.trim()) {
          await this.handleDetectedBarcode(input.value.trim());
          input.value = '';
        }
      });
    }
  },

  async loadData() {
    await Promise.all([this.loadStores(), this.loadItems()]);
  },

  async loadStores() {
    try {
      this.stores = await API.getStores();
      this.renderStoresNav();
      this.updateQuickAddStoreSelect();
      this.updateImmersiveStoreSelect();
    } catch (err) {
      console.error('Erreur chargement magasins:', err);
    }
  },

  async loadItems() {
    try {
      this.items = await API.getGroceryItems();
      this.renderStoresNav();
      this.renderGroceryList();
      if (this.isImmersive) {
        this.renderImmersiveList();
      }
      this.updateGlobalBadge();
    } catch (err) {
      console.error('Erreur chargement articles:', err);
    }
  },

  renderStoresNav() {
    const nav = document.getElementById('grocery-stores-bar');
    if (!nav) return;

    const totalUnchecked = this.items.filter(i => !i.is_checked).length;

    let html = `
      <button class="store-chip ${this.activeStoreId === null ? 'active' : ''}" data-store-id="all">
        <span class="store-chip-icon">🏬</span>
        <span class="store-chip-name">Tous les magasins</span>
        <span class="store-chip-count">${totalUnchecked}</span>
      </button>
    `;

    for (const s of this.stores) {
      const isAct = this.activeStoreId === s.id;
      const count = this.items.filter(i => !i.is_checked && i.store_id === s.id).length;
      html += `
        <button class="store-chip ${isAct ? 'active' : ''}" data-store-id="${s.id}" style="--chip-color: ${s.color || '#C85A32'}">
          <span class="store-chip-icon">${s.icon || '🛒'}</span>
          <span class="store-chip-name">${this.escapeHtml(s.name)}</span>
          <span class="store-chip-count">${count}</span>
        </button>
      `;
    }

    // Filter without store
    const noStoreCount = this.items.filter(i => !i.is_checked && !i.store_id).length;
    if (noStoreCount > 0) {
      html += `
        <button class="store-chip ${this.activeStoreId === 0 ? 'active' : ''}" data-store-id="0">
          <span class="store-chip-icon">🏷️</span>
          <span class="store-chip-name">Non assigné</span>
          <span class="store-chip-count">${noStoreCount}</span>
        </button>
      `;
    }

    nav.innerHTML = html;

    // Attach click listeners to store chips
    nav.querySelectorAll('.store-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const rawId = btn.getAttribute('data-store-id');
        if (rawId === 'all') this.activeStoreId = null;
        else if (rawId === '0') this.activeStoreId = 0;
        else this.activeStoreId = parseInt(rawId, 10);

        this.renderStoresNav();
        this.renderGroceryList();
      });
    });
  },

  updateQuickAddStoreSelect() {
    const select = document.getElementById('grocery-quick-store');
    if (!select) return;

    let html = `<option value="">Magasin par défaut</option>`;
    for (const s of this.stores) {
      html += `<option value="${s.id}">${s.icon || '🛒'} ${this.escapeHtml(s.name)}</option>`;
    }
    select.innerHTML = html;
  },

  updateImmersiveStoreSelect() {
    const select = document.getElementById('immersive-store-select');
    if (!select) return;

    let html = `<option value="all" ${this.activeStoreId === null ? 'selected' : ''}>🏬 Tous les commerces</option>`;
    for (const s of this.stores) {
      html += `<option value="${s.id}" ${this.activeStoreId === s.id ? 'selected' : ''}>${s.icon || '🛒'} ${this.escapeHtml(s.name)}</option>`;
    }
    html += `<option value="0" ${this.activeStoreId === 0 ? 'selected' : ''}>🏷️ Non assigné</option>`;
    select.innerHTML = html;
  },

  renderGroceryList() {
    const listContainer = document.getElementById('grocery-items-container');
    const checkedContainer = document.getElementById('grocery-checked-container');
    const checkedSection = document.getElementById('grocery-checked-section');
    const emptyState = document.getElementById('grocery-empty-state');

    if (!listContainer) return;

    // Filter items according to active store
    const filtered = this.items.filter(item => {
      if (this.activeStoreId === null) return true;
      if (this.activeStoreId === 0) return item.store_id === null;
      return item.store_id === this.activeStoreId;
    });

    const uncheckedItems = filtered.filter(i => !i.is_checked);
    const checkedItems = filtered.filter(i => i.is_checked);

    // Empty state handling
    if (filtered.length === 0) {
      listContainer.innerHTML = '';
      if (checkedSection) checkedSection.classList.add('hidden');
      if (emptyState) {
        emptyState.classList.remove('hidden');
        emptyState.innerHTML = `
          <div class="empty-state-card">
            <span class="empty-state-icon">🕊️</span>
            <h3>Votre liste est vide !</h3>
            <p>Partez en paix l'esprit tranquille. Ajoutez rapidement des articles ci-dessus ou scannez un code-barres.</p>
          </div>
        `;
      }
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    // Group unchecked items by Category / Rayon
    const grouped = {};
    for (const item of uncheckedItems) {
      const cat = item.category || 'Autre';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(item);
    }

    // Rayon display order
    const orderedCategories = [
      'Fruits & Légumes',
      'Produits Laitiers',
      'Boucherie & Poissonnerie',
      'Boulangerie',
      'Épicerie & Condiments',
      'Surgelés',
      'Boissons',
      'Entretien & Maison',
      'Autre'
    ];

    Object.keys(grouped).forEach(cat => {
      if (!orderedCategories.includes(cat)) orderedCategories.push(cat);
    });

    let uncheckedHtml = '';

    for (const cat of orderedCategories) {
      const catItems = grouped[cat];
      if (!catItems || catItems.length === 0) continue;

      uncheckedHtml += `
        <div class="department-group">
          <div class="department-header">
            <span class="department-icon">${this.getDepartmentIcon(cat)}</span>
            <h3 class="department-title">${this.escapeHtml(cat)}</h3>
            <span class="department-badge">${catItems.length}</span>
          </div>
          <div class="department-items">
            ${catItems.map(item => this.renderItemRow(item)).join('')}
          </div>
        </div>
      `;
    }

    if (uncheckedItems.length === 0 && checkedItems.length > 0) {
      uncheckedHtml = `
        <div class="all-bought-banner">
          <span>🎉</span>
          <div>
            <strong>Tout est dans votre panier !</strong>
            <p>Tous les articles de ce commerce ont été cochés.</p>
          </div>
        </div>
      `;
    }

    listContainer.innerHTML = uncheckedHtml;

    // Checked Items Section
    if (checkedSection && checkedContainer) {
      if (checkedItems.length > 0) {
        checkedSection.classList.remove('hidden');
        document.getElementById('checked-items-count').textContent = checkedItems.length;
        checkedContainer.innerHTML = checkedItems.map(item => this.renderItemRow(item)).join('');
      } else {
        checkedSection.classList.add('hidden');
        checkedContainer.innerHTML = '';
      }
    }

    this.bindItemRowEvents();
  },

  renderItemRow(item, isImmersive = false) {
    const storeObj = this.stores.find(s => s.id === item.store_id);
    const storeBadge = storeObj ? `
      <span class="item-store-tag" style="--store-color: ${storeObj.color || '#C85A32'}">
        ${storeObj.icon || '🛒'} ${this.escapeHtml(storeObj.name)}
      </span>
    ` : '';

    const qtyDisplay = (item.quantity !== null && item.quantity !== undefined)
      ? `<span class="item-qty">${item.quantity}${item.unit ? ' ' + this.escapeHtml(item.unit) : ''}</span>`
      : '';

    const notesDisplay = item.notes
      ? `<span class="item-notes" title="${this.escapeHtml(item.notes)}">💬 ${this.escapeHtml(item.notes)}</span>`
      : '';

    return `
      <div class="grocery-item-row ${item.is_checked ? 'checked' : ''} ${isImmersive ? 'immersive-row' : ''}" data-item-id="${item.id}">
        <button class="btn-check-item" title="${item.is_checked ? 'Décocher' : 'Cocher / Acheté'}">
          <svg class="check-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </button>

        <div class="item-details">
          <div class="item-main-line">
            <span class="item-name">${this.escapeHtml(item.name)}</span>
            ${qtyDisplay}
          </div>
          <div class="item-sub-line">
            ${storeBadge}
            ${notesDisplay}
          </div>
        </div>

        <div class="item-actions">
          ${!isImmersive ? `
            <button class="btn-icon btn-edit-item" title="Modifier l'article">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            </button>
          ` : ''}
          <button class="btn-icon btn-delete-item" title="Supprimer">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </div>
    `;
  },

  bindItemRowEvents() {
    const rows = document.querySelectorAll('.grocery-item-row');
    rows.forEach(row => {
      const rawId = row.getAttribute('data-item-id');
      const itemId = (rawId && rawId.startsWith('temp_')) ? rawId : parseInt(rawId, 10);
      const checkBtn = row.querySelector('.btn-check-item');
      const deleteBtn = row.querySelector('.btn-delete-item');
      const editBtn = row.querySelector('.btn-edit-item');

      if (checkBtn) {
        checkBtn.onclick = async (e) => {
          e.stopPropagation();
          try {
            await API.toggleGroceryItem(itemId);
            const target = this.items.find(i => i.id === itemId);
            if (target) target.is_checked = !target.is_checked;

            this.renderStoresNav();
            this.renderGroceryList();
            if (this.isImmersive) {
              this.renderImmersiveList();
            }
            this.updateGlobalBadge();
          } catch (err) {
            this.showToast(err.message, 'error');
          }
        };
      }

      if (deleteBtn) {
        deleteBtn.onclick = async (e) => {
          e.stopPropagation();
          try {
            await API.deleteGroceryItem(itemId);
            this.items = this.items.filter(i => i.id !== itemId);
            this.renderStoresNav();
            this.renderGroceryList();
            if (this.isImmersive) {
              this.renderImmersiveList();
            }
            this.updateGlobalBadge();
            this.showToast('Article supprimé');
          } catch (err) {
            this.showToast(err.message, 'error');
          }
        };
      }

      if (editBtn) {
        editBtn.onclick = (e) => {
          e.stopPropagation();
          const item = this.items.find(i => i.id === itemId);
          if (item) this.openEditItemModal(item);
        };
      }
    });
  },

  // ==================== IMMERSIVE MODE (EN MAGASIN / PLEIN ÉCRAN) ====================

  async startImmersiveMode() {
    this.isImmersive = true;
    const overlay = document.getElementById('grocery-immersive-overlay');
    if (!overlay) return;

    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    // Update store select in immersive top bar
    this.updateImmersiveStoreSelect();

    // Auto-request WakeLock so phone stays awake
    await this.toggleWakeLock(true);

    this.renderImmersiveList();

    const quickInput = document.getElementById('immersive-quick-add-input');
    if (quickInput) {
      setTimeout(() => quickInput.focus(), 200);
    }
  },

  exitImmersiveMode() {
    this.isImmersive = false;
    const overlay = document.getElementById('grocery-immersive-overlay');
    if (overlay) {
      overlay.classList.add('hidden');
    }
    document.body.style.overflow = '';
    this.renderStoresNav();
    this.renderGroceryList();
  },

  renderImmersiveList() {
    const listContainer = document.getElementById('immersive-items-list');
    const checkedContainer = document.getElementById('immersive-checked-list');
    const checkedSection = document.getElementById('immersive-checked-section');
    const progressText = document.getElementById('immersive-progress-text');
    const progressFill = document.getElementById('immersive-progress-fill');

    if (!listContainer) return;

    // Filter items
    const filtered = this.items.filter(item => {
      if (this.activeStoreId === null) return true;
      if (this.activeStoreId === 0) return item.store_id === null;
      return item.store_id === this.activeStoreId;
    });

    const unchecked = filtered.filter(i => !i.is_checked);
    const checked = filtered.filter(i => i.is_checked);
    const total = filtered.length;
    const bought = checked.length;
    const pct = total > 0 ? Math.round((bought / total) * 100) : 0;

    // Update progress
    if (progressText) {
      progressText.textContent = `${bought} / ${total} achetés (${pct}%)`;
    }
    if (progressFill) {
      progressFill.style.width = `${pct}%`;
    }

    if (filtered.length === 0) {
      listContainer.innerHTML = `
        <div class="immersive-empty-state">
          <span class="empty-emoji">🕊️</span>
          <h3>Votre liste est vide !</h3>
          <p>Ajoutez un article en bas pour commencer.</p>
        </div>
      `;
      if (checkedSection) checkedSection.classList.add('hidden');
      return;
    }

    // Group unchecked by department
    const grouped = {};
    for (const item of unchecked) {
      const cat = item.category || 'Autre';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(item);
    }

    const orderedCategories = [
      'Fruits & Légumes',
      'Produits Laitiers',
      'Boucherie & Poissonnerie',
      'Boulangerie',
      'Épicerie & Condiments',
      'Surgelés',
      'Boissons',
      'Entretien & Maison',
      'Autre'
    ];

    Object.keys(grouped).forEach(cat => {
      if (!orderedCategories.includes(cat)) orderedCategories.push(cat);
    });

    let html = '';

    for (const cat of orderedCategories) {
      const catItems = grouped[cat];
      if (!catItems || catItems.length === 0) continue;

      html += `
        <div class="department-group immersive-department">
          <div class="department-header">
            <span class="department-icon">${this.getDepartmentIcon(cat)}</span>
            <h3 class="department-title">${this.escapeHtml(cat)}</h3>
            <span class="department-badge">${catItems.length}</span>
          </div>
          <div class="department-items">
            ${catItems.map(item => this.renderItemRow(item, true)).join('')}
          </div>
        </div>
      `;
    }

    if (unchecked.length === 0 && checked.length > 0) {
      html = `
        <div class="all-bought-banner" style="margin-bottom: 20px;">
          <span>🎉</span>
          <div>
            <strong>Tout est dans votre panier !</strong>
            <p>Tous les articles sélectionnés ont été cochés. Vous pouvez quitter le mode plein écran ou vider les achetés.</p>
          </div>
        </div>
      `;
    }

    listContainer.innerHTML = html;

    // Checked list
    if (checkedSection && checkedContainer) {
      if (checked.length > 0) {
        checkedSection.classList.remove('hidden');
        document.getElementById('immersive-checked-count').textContent = checked.length;
        checkedContainer.innerHTML = checked.map(item => this.renderItemRow(item, true)).join('');
      } else {
        checkedSection.classList.add('hidden');
        checkedContainer.innerHTML = '';
      }
    }

    this.bindItemRowEvents();
  },

  // ==================== SMART NATURAL TEXT PARSER ====================

  parseQuickAddText(rawText) {
    let text = rawText.trim();
    let quantity = null;
    let unit = null;
    let notes = null;

    const notesMatch = text.match(/\((.*?)\)/);
    if (notesMatch) {
      notes = notesMatch[1].trim();
      text = text.replace(notesMatch[0], '').trim();
    }

    const qtyRegex = /^(\d+(?:[.,]\d+)?)\s*([a-zA-Zà-ÿÀ-ß%]+)?\s+(.+)$/i;
    const match = text.match(qtyRegex);

    let name = text;

    if (match) {
      const numStr = match[1].replace(',', '.');
      const parsedNum = parseFloat(numStr);
      const possibleUnit = match[2] ? match[2].toLowerCase() : null;
      const restName = match[3].trim();

      const standardUnits = ['g', 'kg', 'ml', 'cl', 'l', 'c.', 'cuillère', 'boite', 'boîte', 'paquet', 'bouteille', 'sachet', 'tranche', 'pot', 'botte', 'tasse', 'oz', 'lb'];

      if (possibleUnit && standardUnits.some(u => possibleUnit.startsWith(u))) {
        quantity = parsedNum;
        unit = possibleUnit;
        name = restName;
      } else if (!possibleUnit) {
        quantity = parsedNum;
        unit = 'unités';
        name = restName;
      }
    }

    name = name.charAt(0).toUpperCase() + name.slice(1);
    const category = this.guessCategory(name);

    return { name, quantity, unit, category, notes };
  },

  guessCategory(name) {
    const lower = name.toLowerCase();
    for (const [department, keywords] of Object.entries(this.DEPARTMENT_KEYWORDS)) {
      for (const kw of keywords) {
        if (lower.includes(kw)) {
          return department;
        }
      }
    }
    return 'Autre';
  },

  getDepartmentIcon(department) {
    const icons = {
      'Fruits & Légumes': '🥬',
      'Produits Laitiers': '🥛',
      'Boucherie & Poissonnerie': '🥩',
      'Boulangerie': '🥖',
      'Épicerie & Condiments': '🥫',
      'Surgelés': '❄️',
      'Boissons': '🧃',
      'Entretien & Maison': '🧼',
      'Autre': '🛒'
    };
    return icons[department] || '🛒';
  },

  // ==================== EDIT ITEM MODAL ====================

  openEditItemModal(item) {
    const modal = document.getElementById('grocery-edit-modal-overlay');
    if (!modal) return;

    document.getElementById('edit-item-id').value = item.id;
    document.getElementById('edit-item-name').value = item.name;
    document.getElementById('edit-item-quantity').value = item.quantity || '';
    document.getElementById('edit-item-unit').value = item.unit || '';
    document.getElementById('edit-item-category').value = item.category || 'Autre';
    document.getElementById('edit-item-notes').value = item.notes || '';

    const storeSelect = document.getElementById('edit-item-store');
    if (storeSelect) {
      let html = `<option value="">Non assigné</option>`;
      for (const s of this.stores) {
        html += `<option value="${s.id}" ${item.store_id === s.id ? 'selected' : ''}>${s.icon || '🛒'} ${this.escapeHtml(s.name)}</option>`;
      }
      storeSelect.innerHTML = html;
    }

    modal.classList.remove('hidden');

    const form = document.getElementById('grocery-edit-form');
    const closeBtn = document.getElementById('btn-close-edit-grocery');

    const closeModal = () => {
      modal.classList.add('hidden');
    };

    closeBtn.onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    form.onsubmit = async (e) => {
      e.preventDefault();
      const updatedData = {
        name: document.getElementById('edit-item-name').value.trim(),
        quantity: document.getElementById('edit-item-quantity').value ? parseFloat(document.getElementById('edit-item-quantity').value) : null,
        unit: document.getElementById('edit-item-unit').value.trim() || null,
        category: document.getElementById('edit-item-category').value || 'Autre',
        notes: document.getElementById('edit-item-notes').value.trim() || null,
        store_id: document.getElementById('edit-item-store').value ? parseInt(document.getElementById('edit-item-store').value, 10) : 0
      };

      try {
        await API.updateGroceryItem(item.id, updatedData);
        closeModal();
        await this.loadItems();
        await this.loadStores();
        this.showToast('Article mis à jour');
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    };
  },

  // ==================== WAKELOCK FOR SHOPPING MODE ====================

  async toggleWakeLock(forceEnable = false) {
    const btn = document.getElementById('btn-grocery-wakelock');
    const badge = document.getElementById('immersive-wakelock-badge');

    if ('wakeLock' in navigator) {
      try {
        if (!this.wakeLockSentinel || forceEnable) {
          if (!this.wakeLockSentinel) {
            this.wakeLockSentinel = await navigator.wakeLock.request('screen');
          }
          if (btn) {
            btn.classList.add('active');
            btn.innerHTML = `<span class="icon">💡</span><span>Écran allumé (Actif)</span>`;
          }
          if (badge) {
            badge.style.display = 'inline-flex';
          }
          if (!forceEnable) {
            this.showToast("Maintien de l'écran activé pour vos courses 💡");
          }
          this.wakeLockSentinel.addEventListener('release', () => {
            this.wakeLockSentinel = null;
            if (btn) {
              btn.classList.remove('active');
              btn.innerHTML = `<span class="icon">💡</span><span>Écran allumé</span>`;
            }
            if (badge) {
              badge.style.display = 'none';
            }
          });
        } else {
          await this.wakeLockSentinel.release();
          this.wakeLockSentinel = null;
          if (btn) {
            btn.classList.remove('active');
            btn.innerHTML = `<span class="icon">💡</span><span>Écran allumé</span>`;
          }
          if (badge) {
            badge.style.display = 'none';
          }
          this.showToast("Maintien de l'écran désactivé");
        }
      } catch (err) {
        if (!forceEnable) {
          this.showToast("Le maintien de l'écran n'est pas disponible sur cet appareil", 'warning');
        }
      }
    }
  },

  // ==================== COPY LIST TO CLIPBOARD ====================

  async copyListToClipboard() {
    const filtered = this.items.filter(item => {
      if (this.activeStoreId === null) return true;
      if (this.activeStoreId === 0) return item.store_id === null;
      return item.store_id === this.activeStoreId;
    });

    const unchecked = filtered.filter(i => !i.is_checked);
    if (unchecked.length === 0) {
      this.showToast('Aucun article à acheter à copier !', 'warning');
      return;
    }

    let text = `🛒 LISTE D'ÉPICERIE - Carnet Gourmand 🍳\n`;
    if (this.activeStoreId) {
      const s = this.stores.find(st => st.id === this.activeStoreId);
      if (s) text += `Magasin : ${s.icon || '🛒'} ${s.name}\n`;
    }
    text += `----------------------------------------\n\n`;

    const grouped = {};
    for (const item of unchecked) {
      const cat = item.category || 'Autre';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(item);
    }

    for (const [cat, catItems] of Object.entries(grouped)) {
      text += `[ ${this.getDepartmentIcon(cat)} ${cat.toUpperCase()} ]\n`;
      for (const item of catItems) {
        const qty = item.quantity ? ` (${item.quantity}${item.unit ? ' ' + item.unit : ''})` : '';
        const note = item.notes ? ` - ${item.notes}` : '';
        text += ` ☐ ${item.name}${qty}${note}\n`;
      }
      text += `\n`;
    }

    try {
      await navigator.clipboard.writeText(text);
      this.showToast('📋 Liste copiée dans le presse-papier ! Prête à envoyer par SMS/WhatsApp.');
    } catch {
      this.showToast('Impossible de copier automatiquement la liste', 'error');
    }
  },

  // ==================== BARCODE / QR SCANNER ====================

  async openScanner() {
    const modal = document.getElementById('scanner-modal-overlay');
    const video = document.getElementById('scanner-video');
    const resultBox = document.getElementById('scanner-result-card');

    if (!modal) return;
    modal.classList.remove('hidden');
    if (resultBox) resultBox.classList.add('hidden');

    this.isScanning = true;

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        this.scannerStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
        });
        if (video) {
          video.srcObject = this.scannerStream;
          video.play();
          this.startBarcodeDetection(video);
        }
      } else {
        this.showToast("La caméra n'est pas accessible sur ce navigateur. Utilisez la saisie manuelle ci-dessous.", 'warning');
      }
    } catch (err) {
      console.warn("Erreur d'accès à la caméra:", err);
      this.showToast("Accès à la caméra refusé ou non disponible. Vous pouvez saisir le code manuellement.", 'warning');
    }
  },

  closeScanner() {
    const modal = document.getElementById('scanner-modal-overlay');
    if (modal) modal.classList.add('hidden');

    this.isScanning = false;
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }

    if (this.scannerStream) {
      this.scannerStream.getTracks().forEach(track => track.stop());
      this.scannerStream = null;
    }
  },

  startBarcodeDetection(video) {
    if ('BarcodeDetector' in window) {
      const barcodeDetector = new BarcodeDetector({
        formats: ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'data_matrix']
      });

      this.scanInterval = setInterval(async () => {
        if (!this.isScanning || video.readyState !== video.HAVE_ENOUGH_DATA) return;
        try {
          const barcodes = await barcodeDetector.detect(video);
          if (barcodes.length > 0) {
            const rawVal = barcodes[0].rawValue;
            if (rawVal) {
              clearInterval(this.scanInterval);
              this.scanInterval = null;
              await this.handleDetectedBarcode(rawVal);
            }
          }
        } catch (e) {
          // Detection frame error ignored
        }
      }, 250);
    } else {
      const hint = document.getElementById('scanner-hint-text');
      if (hint) {
        hint.innerHTML = `<span style="font-size:0.85rem; color:#D97706;">💡 Entrez le numéro de code-barres ou QR code ci-dessous si la détection automatique n'est pas active.</span>`;
      }
    }
  },

  async handleDetectedBarcode(code) {
    const resultBox = document.getElementById('scanner-result-card');
    if (!resultBox) return;

    resultBox.classList.remove('hidden');
    resultBox.innerHTML = `
      <div class="scanner-loading">
        <span class="spinner"></span>
        <span>Recherche du produit #${this.escapeHtml(code)}...</span>
      </div>
    `;

    try {
      const product = await API.lookupBarcode(code);
      const defaultStore = this.activeStoreId || (this.stores.length > 0 ? this.stores[0].id : null);

      resultBox.innerHTML = `
        <div class="scanned-product-preview">
          ${product.image_url ? `<img src="${product.image_url}" class="scanned-img" alt="Produit">` : `<div class="scanned-placeholder">🛒</div>`}
          <div class="scanned-info">
            <h4 class="scanned-title">${this.escapeHtml(product.name || 'Produit scanné')}</h4>
            ${product.brand ? `<span class="scanned-brand">${this.escapeHtml(product.brand)}</span>` : ''}
            <span class="scanned-category-tag">${this.escapeHtml(product.category || 'Autre')}</span>
          </div>
        </div>
        <div class="scanned-actions">
          <button class="btn btn-primary btn-add-scanned" id="btn-confirm-scanned">
            ✓ Ajouter à l'épicerie
          </button>
        </div>
      `;

      const confirmBtn = document.getElementById('btn-confirm-scanned');
      if (confirmBtn) {
        confirmBtn.onclick = async () => {
          try {
            await API.createGroceryItem({
              name: product.name || `Article #${code}`,
              category: product.category || 'Autre',
              barcode: code,
              store_id: defaultStore
            });
            this.closeScanner();
            await this.loadItems();
            await this.loadStores();
            if (this.isImmersive) {
              this.renderImmersiveList();
            }
            this.showToast(`Ajouté : ${product.name || code} !`);
          } catch (err) {
            this.showToast(err.message, 'error');
          }
        };
      }
    } catch (err) {
      resultBox.innerHTML = `
        <div class="scanned-error">
          <p>⚠️ Impossible d'identifier le produit #${this.escapeHtml(code)}</p>
          <button class="btn btn-secondary" onclick="GroceryComponent.closeScanner()">Fermer</button>
        </div>
      `;
    }
  },

  updateGlobalBadge() {
    const badge = document.getElementById('grocery-count-badge');
    const unchecked = this.items.filter(i => !i.is_checked).length;
    if (badge) {
      badge.textContent = unchecked;
      badge.style.display = unchecked > 0 ? 'inline-flex' : 'none';
    }
  },

  showToast(msg, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${type === 'success' ? '✓' : '⚠️'}</span><span>${this.escapeHtml(msg)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  },

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
};
