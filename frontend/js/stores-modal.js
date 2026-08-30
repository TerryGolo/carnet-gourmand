/**
 * Carnet Gourmand - Store Management Modal Component
 */

import { API } from './api.js';

export const StoresModalComponent = {
  overlay: null,
  stores: [],
  onStoresChanged: null,

  // Preset emojis for stores
  EMOJI_PRESETS: ['🛒', '🏬', '📦', '🥬', '🥩', '🥖', '💊', '🐟', '☕', '🍷', '🌿', '🏪'],

  // Preset colors for store badges
  COLOR_PRESETS: [
    '#C85A32', // Terracotta
    '#2563EB', // Blue
    '#16A34A', // Green
    '#D97706', // Amber
    '#059669', // Emerald
    '#7C3AED', // Purple
    '#DB2777', // Pink
    '#475569'  // Slate
  ],

  init(options = {}) {
    this.overlay = document.getElementById('stores-modal-overlay');
    this.onStoresChanged = options.onStoresChanged || null;
    if (!this.overlay) return;

    const closeBtn = document.getElementById('btn-close-stores-modal');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.close());
    }

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    // Add store form
    const form = document.getElementById('add-store-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('new-store-name');
        const iconInput = document.getElementById('new-store-icon');
        const colorInput = document.getElementById('new-store-color');

        const name = nameInput ? nameInput.value.trim() : '';
        const icon = iconInput ? iconInput.value : '🛒';
        const color = colorInput ? colorInput.value : '#C85A32';

        if (!name) return;

        try {
          await API.createStore({ name, icon, color, position: this.stores.length });
          nameInput.value = '';
          await this.loadAndRenderStores();
          if (this.onStoresChanged) this.onStoresChanged();
        } catch (err) {
          alert(err.message || "Erreur lors de la création du commerce");
        }
      });
    }

    this.renderEmojiAndColorPickers();
  },

  renderEmojiAndColorPickers() {
    const emojiContainer = document.getElementById('new-store-emoji-picker');
    const colorContainer = document.getElementById('new-store-color-picker');
    const iconInput = document.getElementById('new-store-icon');
    const colorInput = document.getElementById('new-store-color');

    if (emojiContainer && iconInput) {
      emojiContainer.innerHTML = this.EMOJI_PRESETS.map(em => `
        <button type="button" class="picker-chip emoji-chip ${iconInput.value === em ? 'active' : ''}" data-val="${em}">
          ${em}
        </button>
      `).join('');

      emojiContainer.querySelectorAll('.emoji-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          emojiContainer.querySelectorAll('.emoji-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          iconInput.value = chip.getAttribute('data-val');
        });
      });
    }

    if (colorContainer && colorInput) {
      colorContainer.innerHTML = this.COLOR_PRESETS.map(col => `
        <button type="button" class="picker-chip color-chip ${colorInput.value === col ? 'active' : ''}" data-val="${col}" style="background-color: ${col};">
        </button>
      `).join('');

      colorContainer.querySelectorAll('.color-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          colorContainer.querySelectorAll('.color-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          colorInput.value = chip.getAttribute('data-val');
        });
      });
    }
  },

  async open() {
    if (!this.overlay) return;
    this.overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    await this.loadAndRenderStores();
  },

  close() {
    if (this.overlay) {
      this.overlay.classList.add('hidden');
      document.body.style.overflow = '';
    }
  },

  async loadAndRenderStores() {
    try {
      this.stores = await API.getStores();
      const list = document.getElementById('stores-manage-list');
      if (!list) return;

      if (this.stores.length === 0) {
        list.innerHTML = `<div class="empty-stores-hint">Aucun commerce personnalisé enregistré. Ajoutez votre premier magasin ci-dessous !</div>`;
        return;
      }

      list.innerHTML = this.stores.map(s => `
        <div class="store-manage-row" data-store-id="${s.id}">
          <div class="store-badge-preview" style="--store-color: ${s.color || '#C85A32'}">
            <span>${s.icon || '🛒'}</span>
            <strong>${this.escapeHtml(s.name)}</strong>
          </div>
          <div class="store-row-meta">
            <span class="store-items-count">${s.items_count || 0} article(s)</span>
            <button class="btn-icon btn-delete-store" title="Supprimer ce commerce">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          </div>
        </div>
      `).join('');

      list.querySelectorAll('.btn-delete-store').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const row = btn.closest('.store-manage-row');
          const storeId = parseInt(row.getAttribute('data-store-id'), 10);
          const store = this.stores.find(s => s.id === storeId);
          if (!store) return;

          if (confirm(`Supprimer le commerce "${store.name}" ? Les articles associés resteront dans votre liste sans magasin assigné.`)) {
            try {
              await API.deleteStore(storeId);
              await this.loadAndRenderStores();
              if (this.onStoresChanged) this.onStoresChanged();
            } catch (err) {
              alert(err.message);
            }
          }
        });
      });
    } catch (err) {
      console.error('Erreur chargement magasins modal:', err);
    }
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
