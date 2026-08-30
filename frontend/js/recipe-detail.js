/**
 * Carnet Gourmand - Recipe Detail & Dynamic Portions Scaler Component
 */

import { API } from './api.js';

export const RecipeDetailComponent = {
  currentRecipe: null,
  currentServings: 4,
  isAIRefining: false,

  init({ onStartCooking, onEditRecipe, onDeleteRecipe, onToggleFavorite, onRecipeUpdated, showToast, openAISettingsModal }) {
    this.onStartCooking = onStartCooking;
    this.onEditRecipe = onEditRecipe;
    this.onDeleteRecipe = onDeleteRecipe;
    this.onToggleFavorite = onToggleFavorite;
    this.onRecipeUpdated = onRecipeUpdated || (() => {});
    this.showToast = showToast || console.log;
    this.openAISettingsModal = openAISettingsModal || (() => {});

    this.catalogView = document.getElementById('catalog-view');
    this.detailView = document.getElementById('recipe-detail-view');

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.detailView && !this.detailView.classList.contains('hidden') && !this.isAIRefining) {
        // If no modal form is open, escape returns to catalog
        const formOverlay = document.getElementById('form-modal-overlay');
        const aiOverlay = document.getElementById('ai-settings-modal-overlay');
        if ((!formOverlay || formOverlay.classList.contains('hidden')) &&
            (!aiOverlay || aiOverlay.classList.contains('hidden'))) {
          this.close(true);
        }
      }
    });
  },

  open(recipe, updateHistory = true) {
    this.currentRecipe = recipe;
    this.currentServings = recipe.base_servings || 4;

    if (this.catalogView) this.catalogView.classList.add('hidden');
    if (this.detailView) this.detailView.classList.remove('hidden');

    this.render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.style.overflow = '';

    // Update browser URL and title
    const slug = this.slugify(recipe.title);
    const targetUrl = `/recettes/${recipe.id}-${slug}`;
    if (updateHistory && window.location.pathname !== targetUrl) {
      window.history.pushState({ recipeId: recipe.id }, '', targetUrl);
    }
    document.title = `${recipe.title} 🍳 - Carnet Gourmand`;
  },

  close(updateHistory = true) {
    if (this.detailView) this.detailView.classList.add('hidden');
    if (this.catalogView) this.catalogView.classList.remove('hidden');
    this.currentRecipe = null;
    document.body.style.overflow = '';

    if (updateHistory && window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
    }
    document.title = 'Carnet Gourmand 🍳 - Vos Recettes Maison';
  },

  updateFavoriteButton() {
    const favBtn = document.getElementById('btn-detail-favorite');
    if (favBtn && this.currentRecipe) {
      favBtn.classList.toggle('active', Boolean(this.currentRecipe.is_favorite));
      favBtn.innerHTML = this.currentRecipe.is_favorite ? '⭐ Dans vos favoris' : '☆ Ajouter aux favoris';
    }
  },

  slugify(text) {
    return (text || '')
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  },

  render() {
    const r = this.currentRecipe;
    if (!r || !this.detailView) return;

    const fallbackImg = "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=1400&q=80";
    const imgUrl = r.image_url || fallbackImg;
    const prepTime = r.prep_time_min || 0;
    const cookTime = r.cook_time_min || 0;
    const restTime = r.rest_time_min || 0;
    const totalTime = prepTime + cookTime + restTime;

    const tagsHtml = (r.tags || []).map(t => `<span class="detail-hero-tag">#${t.name || t}</span>`).join('');

    this.detailView.innerHTML = `
      <div class="recipe-detail-page">

        <!-- Top Breadcrumb Navigation & Return Bar -->
        <div class="detail-top-nav">
          <button type="button" id="btn-back-to-catalog" class="btn-back-catalog" title="Retourner à la liste de toutes les recettes (Échap)">
            <span class="back-arrow">←</span>
            <span>Toutes les recettes</span>
          </button>
          
          <div class="detail-breadcrumb">
            <span class="breadcrumb-item">Accueil</span>
            <span class="breadcrumb-separator">/</span>
            <span class="breadcrumb-item breadcrumb-category">${r.category || 'Recette'}</span>
            <span class="breadcrumb-separator">/</span>
            <span class="breadcrumb-item breadcrumb-active">${r.title}</span>
          </div>

          <div class="detail-top-actions">
            <button type="button" id="btn-detail-favorite" class="btn btn-sm btn-favorite-toggle ${r.is_favorite ? 'active' : ''}" title="Basculer favori">
              ${r.is_favorite ? '⭐ Dans vos favoris' : '☆ Ajouter aux favoris'}
            </button>
          </div>
        </div>

        <!-- Grand Hero Header Banner -->
        <div class="detail-hero">
          <img src="${imgUrl}" alt="${r.title}" class="detail-hero-img" onerror="this.src='${fallbackImg}'">
          <div class="detail-hero-overlay">
            <div class="detail-hero-badges">
              <span class="detail-hero-category-badge">${r.category || 'Plat'}</span>
              ${tagsHtml}
            </div>
            <h1 class="detail-hero-title">${r.title}</h1>
          </div>
        </div>

        <!-- Detail Main Body Container -->
        <div class="detail-body">
          
          <!-- Action Bar: Cook Mode, AI Refine, Share, Edit, Print, Delete -->
          <div class="detail-action-bar">
            <div class="action-bar-left">
              <button id="btn-start-cooking-mode" class="btn btn-cooking" title="Démarrer le mode cuisine grand écran pas-à-pas">
                <span>👨‍🍳</span>
                <span>Lancer le Mode Cuisine</span>
              </button>

              <button type="button" id="btn-ai-refine-action" class="btn btn-ai-sparkle ${this.isAIRefining ? 'loading' : ''}" title="Rediviser, traduire et optimiser les étapes avec l'IA Gemini">
                <span class="ai-sparkle-icon">✨</span>
                <span id="btn-ai-text">${this.isAIRefining ? 'Gemini restructure la recette...' : 'Optimiser avec l\'IA'}</span>
                ${this.isAIRefining ? '<span class="btn-spinner"></span>' : ''}
              </button>
            </div>

            <div class="action-bar-right">
              <button type="button" id="btn-share-recipe-action" class="btn btn-secondary" title="Partager le lien direct de la recette">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                <span>Partager</span>
              </button>

              <button type="button" id="btn-edit-recipe-action" class="btn btn-secondary" title="Modifier la recette">
                ✏️ Modifier
              </button>
              <button type="button" id="btn-print-recipe-action" class="btn btn-secondary" title="Imprimer la recette">
                🖨️ Imprimer
              </button>
              <button type="button" id="btn-delete-recipe-action" class="btn btn-danger" title="Supprimer la recette">
                🗑️ Supprimer
              </button>
            </div>
          </div>

          <!-- Metadata Grid -->
          <div class="detail-meta-grid">
            <div class="meta-box">
              <div class="meta-box-label">Préparation</div>
              <div class="meta-box-val">⏱️ ${prepTime} min</div>
            </div>
            ${cookTime > 0 ? `
              <div class="meta-box">
                <div class="meta-box-label">Cuisson</div>
                <div class="meta-box-val">🔥 ${cookTime} min</div>
              </div>
            ` : ''}
            ${restTime > 0 ? `
              <div class="meta-box">
                <div class="meta-box-label">Repos</div>
                <div class="meta-box-val">⏳ ${restTime} min</div>
              </div>
            ` : ''}
            ${totalTime > 0 ? `
              <div class="meta-box">
                <div class="meta-box-label">Temps Total</div>
                <div class="meta-box-val">🕒 ${totalTime} min</div>
              </div>
            ` : ''}
            <div class="meta-box">
              <div class="meta-box-label">Difficulté</div>
              <div class="meta-box-val">📊 ${r.difficulty || 'Moyen'}</div>
            </div>
            <div class="meta-box">
              <div class="meta-box-label">Budget</div>
              <div class="meta-box-val">💰 ${r.cost || 'Moyen'}</div>
            </div>
          </div>

          ${r.description ? `
            <div class="recipe-description-box">
              <p class="recipe-description-text">
                "${r.description}"
              </p>
            </div>
          ` : ''}

          <!-- Dynamic Portions Scaler & Columns -->
          <div class="detail-content-columns">
            
            <!-- Ingredients Column (Left) -->
            <div class="ingredients-panel">
              <div class="panel-title">
                <span>Ingrédients</span>
                
                <!-- Portions Adjuster -->
                <div class="servings-scaler-wrapper" title="Ajuster le nombre de personnes">
                  <button class="scaler-btn" id="btn-scale-down" aria-label="Moins de portions">-</button>
                  <span class="servings-count-display" id="detail-servings-display">
                    👥 ${this.currentServings} pers.
                  </span>
                  <button class="scaler-btn" id="btn-scale-up" aria-label="Plus de portions">+</button>
                </div>
              </div>

              <div class="ingredients-checklist" id="ingredients-checklist">
                ${this.renderIngredientsList()}
              </div>

              <!-- Button to transfer ingredients to standalone grocery list -->
              <div class="recipe-grocery-transfer-box" style="margin-top: 1rem;">
                <button type="button" class="btn btn-secondary btn-block" id="btn-add-recipe-to-grocery" style="display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 600;">
                  <span>🛒</span>
                  <span>Ajouter les ingrédients à l'épicerie</span>
                </button>
              </div>

              ${r.notes ? `
                <div class="chef-notes-box">
                  <div class="chef-notes-title">
                    <span>💡</span>
                    <span>Secret du Chef</span>
                  </div>
                  <p style="margin: 0; line-height: 1.5;">${r.notes}</p>
                </div>
              ` : ''}
            </div>

            <!-- Instructions / Steps Column (Right) -->
            <div class="steps-panel">
              <div class="panel-title">
                <span>Préparation (${(r.steps || []).length} étapes)</span>
              </div>

              <div class="steps-list" id="steps-list">
                ${this.renderStepsList()}
              </div>
            </div>

          </div>

        </div>
      </div>
    `;

    this.bindDetailEvents();
  },

  renderIngredientsList() {
    const r = this.currentRecipe;
    if (!r.ingredients || r.ingredients.length === 0) {
      return `<p style="color: var(--text-muted); font-style: italic;">Aucun ingrédient spécifié.</p>`;
    }

    const scaleFactor = this.currentServings / (r.base_servings || 4);
    const hasSections = r.ingredients.some(i => i.section && i.section.trim());

    if (!hasSections) {
      return r.ingredients.map((ing, idx) => this.renderIngredientItem(ing, idx, scaleFactor)).join('');
    }

    // Group ingredients by section while preserving order
    const sectionsMap = new Map();
    r.ingredients.forEach((ing, idx) => {
      const secKey = (ing.section && ing.section.trim()) ? ing.section.trim() : '__default__';
      if (!sectionsMap.has(secKey)) {
        sectionsMap.set(secKey, []);
      }
      sectionsMap.get(secKey).push({ ing, idx });
    });

    let html = '';
    for (const [secName, items] of sectionsMap.entries()) {
      if (secName !== '__default__') {
        html += `
          <div class="recipe-section-heading">
            <span class="section-badge-icon">🥣</span>
            <span class="section-heading-title">${secName}</span>
          </div>
        `;
      }
      html += items.map(({ ing, idx }) => this.renderIngredientItem(ing, idx, scaleFactor)).join('');
    }

    return html;
  },

  renderIngredientItem(ing, idx, scaleFactor) {
    let formattedQty = '';
    if (ing.quantity !== null && ing.quantity !== undefined) {
      const scaled = ing.quantity * scaleFactor;
      formattedQty = this.formatQuantity(scaled);
    }

    return `
      <div class="ingredient-item" data-idx="${idx}">
        <input type="checkbox" id="ing-check-${idx}" style="cursor: pointer; accent-color: var(--primary);">
        <label for="ing-check-${idx}" style="cursor: pointer; flex: 1; display: flex; align-items: baseline; gap: 8px;">
          ${formattedQty ? `<span class="ingredient-qty">${formattedQty} ${ing.unit || ''}</span>` : ''}
          <span class="ingredient-name">${ing.name}</span>
          ${ing.notes ? `<span class="ingredient-notes">(${ing.notes})</span>` : ''}
        </label>
      </div>
    `;
  },

  renderStepsList() {
    const r = this.currentRecipe;
    if (!r.steps || r.steps.length === 0) {
      return `<p style="color: var(--text-muted); font-style: italic;">Aucune étape spécifiée.</p>`;
    }

    const hasSections = r.steps.some(s => s.section && s.section.trim());

    if (!hasSections) {
      return r.steps.map(step => this.renderStepItem(step)).join('');
    }

    // Group steps by section while preserving order
    const sectionsMap = new Map();
    r.steps.forEach(step => {
      const secKey = (step.section && step.section.trim()) ? step.section.trim() : '__default__';
      if (!sectionsMap.has(secKey)) {
        sectionsMap.set(secKey, []);
      }
      sectionsMap.get(secKey).push(step);
    });

    let html = '';
    for (const [secName, stepsList] of sectionsMap.entries()) {
      if (secName !== '__default__') {
        html += `
          <div class="recipe-section-heading step-section-heading">
            <span class="section-badge-icon">👨‍🍳</span>
            <span class="section-heading-title">${secName}</span>
          </div>
        `;
      }
      html += stepsList.map(step => this.renderStepItem(step)).join('');
    }

    return html;
  },

  renderStepItem(step) {
    const timerMins = step.timer_seconds ? Math.ceil(step.timer_seconds / 60) : 0;
    return `
      <div class="step-item">
        <div class="step-num">${step.step_number}</div>
        <div class="step-content">
          <div>${step.instruction}</div>
          ${step.timer_seconds > 0 ? `
            <div class="step-timer-inline" data-seconds="${step.timer_seconds}">
              <span>⏱️</span>
              <span>Minuteur : ${timerMins} min (${step.timer_seconds >= 3600 ? `${Math.floor(step.timer_seconds/3600)}h${Math.floor((step.timer_seconds%3600)/60).toString().padStart(2, '0')}` : `${timerMins} min`})</span>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  },

  formatQuantity(val) {
    if (val === 0) return '';
    if (Math.abs(val - 0.25) < 0.02) return '¼';
    if (Math.abs(val - 0.33) < 0.03) return '⅓';
    if (Math.abs(val - 0.5) < 0.02) return '½';
    if (Math.abs(val - 0.75) < 0.02) return '¾';
    if (Math.abs(val - 1.5) < 0.02) return '1 ½';
    if (Math.abs(val - 2.5) < 0.02) return '2 ½';

    if (val < 10) {
      return (Math.round(val * 10) / 10).toString().replace('.', ',');
    }
    return Math.round(val).toString();
  },

  bindDetailEvents() {
    // Back to Catalog Button
    const btnBack = document.getElementById('btn-back-to-catalog');
    if (btnBack) {
      btnBack.addEventListener('click', () => {
        this.close(true);
      });
    }

    // Favorite Toggle Button
    const btnFav = document.getElementById('btn-detail-favorite');
    if (btnFav) {
      btnFav.addEventListener('click', () => {
        if (this.currentRecipe && this.onToggleFavorite) {
          this.onToggleFavorite(this.currentRecipe.id);
        }
      });
    }

    // Servings Scaler Buttons
    const btnDown = document.getElementById('btn-scale-down');
    const btnUp = document.getElementById('btn-scale-up');
    const servingsDisplay = document.getElementById('detail-servings-display');
    const checklistContainer = document.getElementById('ingredients-checklist');

    if (btnDown && btnUp) {
      btnDown.addEventListener('click', () => {
        if (this.currentServings > 1) {
          this.currentServings--;
          servingsDisplay.textContent = `👥 ${this.currentServings} pers.`;
          checklistContainer.innerHTML = this.renderIngredientsList();
          this.bindCheckboxes();
        }
      });

      btnUp.addEventListener('click', () => {
        if (this.currentServings < 40) {
          this.currentServings++;
          servingsDisplay.textContent = `👥 ${this.currentServings} pers.`;
          checklistContainer.innerHTML = this.renderIngredientsList();
          this.bindCheckboxes();
        }
      });
    }

    this.bindCheckboxes();

    // Start Cooking Mode
    const btnCook = document.getElementById('btn-start-cooking-mode');
    if (btnCook) {
      btnCook.addEventListener('click', () => {
        const recipeToCook = this.currentRecipe;
        const servingsToCook = this.currentServings;
        this.onStartCooking(recipeToCook, servingsToCook);
      });
    }

    // AI Refine Action
    const btnAIRefine = document.getElementById('btn-ai-refine-action');
    if (btnAIRefine) {
      btnAIRefine.addEventListener('click', () => {
        this.handleAIRefine();
      });
    }

    // Share Action
    const btnShare = document.getElementById('btn-share-recipe-action');
    if (btnShare) {
      btnShare.addEventListener('click', () => {
        this.handleShare();
      });
    }

    // Edit
    const btnEdit = document.getElementById('btn-edit-recipe-action');
    if (btnEdit) {
      btnEdit.addEventListener('click', () => {
        const recipeToEdit = this.currentRecipe;
        this.onEditRecipe(recipeToEdit);
      });
    }

    // Delete
    const btnDelete = document.getElementById('btn-delete-recipe-action');
    if (btnDelete) {
      btnDelete.addEventListener('click', () => {
        if (confirm(`Êtes-vous sûr de vouloir supprimer définitivement la recette "${this.currentRecipe.title}" ?`)) {
          const idToDelete = this.currentRecipe.id;
          this.close();
          this.onDeleteRecipe(idToDelete);
        }
      });
    }

    // Print
    const btnPrint = document.getElementById('btn-print-recipe-action');
    if (btnPrint) {
      btnPrint.addEventListener('click', () => {
        window.print();
      });
    }

    // Transfer Ingredients to Grocery List
    const btnToGrocery = document.getElementById('btn-add-recipe-to-grocery');
    if (btnToGrocery) {
      btnToGrocery.addEventListener('click', () => {
        this.openRecipeToGroceryModal();
      });
    }
  },

  async openRecipeToGroceryModal() {
    const modal = document.getElementById('recipe-to-grocery-modal-overlay');
    if (!modal || !this.currentRecipe) return;

    const r = this.currentRecipe;
    const recipeNameElem = document.getElementById('transfer-recipe-name');
    const storeSelect = document.getElementById('transfer-store-select');
    const ingredientsList = document.getElementById('transfer-ingredients-list');
    const countBadge = document.getElementById('transfer-selected-count');
    const toggleAllBtn = document.getElementById('btn-transfer-toggle-all');
    const cancelBtn = document.getElementById('btn-cancel-transfer');
    const closeBtn = document.getElementById('btn-close-recipe-to-grocery');
    const confirmBtn = document.getElementById('btn-confirm-transfer');

    if (recipeNameElem) {
      recipeNameElem.textContent = `Recette : "${r.title}" (${this.currentServings} portions)`;
    }

    // Populate stores in select
    try {
      const stores = await API.getStores();
      if (storeSelect) {
        let optionsHtml = `<option value="">Sans magasin spécifique</option>`;
        for (const s of stores) {
          optionsHtml += `<option value="${s.id}">${s.icon || '🛒'} ${s.name}</option>`;
        }
        storeSelect.innerHTML = optionsHtml;
      }
    } catch {
      // Stores loading fallback
    }

    // Calculate scaled ingredients
    const ratio = this.currentServings / (r.base_servings || 4);
    const scaledIngredients = (r.ingredients || []).map((ing, idx) => {
      let scaledQty = null;
      if (ing.quantity !== null && ing.quantity !== undefined) {
        scaledQty = Math.round(ing.quantity * ratio * 100) / 100;
      }
      return {
        id: idx,
        name: ing.name,
        quantity: scaledQty,
        unit: ing.unit,
        notes: ing.notes
      };
    });

    if (ingredientsList) {
      if (scaledIngredients.length === 0) {
        ingredientsList.innerHTML = `<p style="padding:1rem; color:var(--text-muted);">Aucun ingrédient dans cette recette.</p>`;
      } else {
        ingredientsList.innerHTML = scaledIngredients.map(ing => {
          const qtyText = (ing.quantity !== null && ing.quantity !== undefined)
            ? `<strong>${this.formatQuantity(ing.quantity)}${ing.unit ? ' ' + ing.unit : ''}</strong> - `
            : '';
          return `
            <label class="transfer-ingredient-item">
              <input type="checkbox" class="transfer-checkbox" data-idx="${ing.id}" checked>
              <span class="transfer-item-text">${qtyText}${ing.name}${ing.notes ? ` <em>(${ing.notes})</em>` : ''}</span>
            </label>
          `;
        }).join('');
      }
    }

    const updateSelectedCount = () => {
      const checkedBoxes = modal.querySelectorAll('.transfer-checkbox:checked');
      if (countBadge) countBadge.textContent = checkedBoxes.length;
    };

    updateSelectedCount();

    modal.querySelectorAll('.transfer-checkbox').forEach(cb => {
      cb.onchange = updateSelectedCount;
    });

    if (toggleAllBtn) {
      toggleAllBtn.onclick = () => {
        const cbs = modal.querySelectorAll('.transfer-checkbox');
        const anyUnchecked = Array.from(cbs).some(c => !c.checked);
        cbs.forEach(c => { c.checked = anyUnchecked; });
        updateSelectedCount();
      };
    }

    const closeModal = () => {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    };

    if (cancelBtn) cancelBtn.onclick = closeModal;
    if (closeBtn) closeBtn.onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    if (confirmBtn) {
      confirmBtn.onclick = async () => {
        const checkedBoxes = modal.querySelectorAll('.transfer-checkbox:checked');
        if (checkedBoxes.length === 0) {
          this.showToast('Veuillez sélectionner au moins un ingrédient', 'warning');
          return;
        }

        const storeVal = storeSelect ? storeSelect.value : '';
        const storeId = storeVal ? parseInt(storeVal, 10) : null;

        const itemsToCreate = Array.from(checkedBoxes).map(cb => {
          const idx = parseInt(cb.getAttribute('data-idx'), 10);
          const ing = scaledIngredients[idx];
          return {
            name: ing.name,
            quantity: ing.quantity,
            unit: ing.unit,
            category: this.guessDepartment(ing.name),
            notes: `Recette : ${r.title}`,
            store_id: storeId
          };
        });

        try {
          await API.bulkCreateGroceryItems(itemsToCreate, storeId);
          closeModal();
          this.showToast(`✓ ${itemsToCreate.length} ingrédient(s) ajouté(s) à votre liste d'épicerie !`, 'success');

          // Update global grocery badge
          const allGrocery = await API.getGroceryItems();
          const uncheckedCount = allGrocery.filter(i => !i.is_checked).length;
          const badge = document.getElementById('grocery-count-badge');
          if (badge) {
            badge.textContent = uncheckedCount;
            badge.style.display = uncheckedCount > 0 ? 'inline-flex' : 'none';
          }
        } catch (err) {
          this.showToast(err.message || "Erreur lors de l'ajout à l'épicerie", 'error');
        }
      };
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  },

  guessDepartment(name) {
    const lower = (name || '').toLowerCase();
    const map = {
      'Fruits & Légumes': ['pomme', 'poire', 'banane', 'avocat', 'tomate', 'salade', 'concombre', 'carotte', 'oignon', 'ail', 'patate', 'citron', 'orange', 'fraise', 'persil', 'coriandre', 'champignon', 'poivron', 'courgette', 'épinard'],
      'Produits Laitiers': ['lait', 'beurre', 'fromage', 'yaourt', 'crème', 'parmesan', 'cheddar', 'mozzarella', 'gruyère', 'oeuf', 'œuf', 'ricotta', 'mascarpone'],
      'Boucherie & Poissonnerie': ['poulet', 'boeuf', 'bœuf', 'porc', 'saumon', 'poisson', 'viande', 'steak', 'haché', 'jambon', 'bacon', 'dinde', 'thon', 'crevette'],
      'Boulangerie': ['pain', 'baguette', 'croissant', 'brioche', 'pita', 'tortilla'],
      'Épicerie & Condiments': ['riz', 'pâte', 'farine', 'sucre', 'sel', 'poivre', 'huile', 'vinaigre', 'sauce', 'moutarde', 'épice', 'chocolat', 'café', 'bouillon', 'vanille', 'levure']
    };
    for (const [dept, kws] of Object.entries(map)) {
      if (kws.some(k => lower.includes(k))) return dept;
    }
    return 'Autre';
  },


  async handleAIRefine() {
    console.log('🤖 [Carnet Gourmand] Lancement de l\'optimisation IA pour la recette:', this.currentRecipe);
    if (this.isAIRefining || !this.currentRecipe) return;

    const key = API.getStoredApiKey();
    const status = await API.getAIStatus(key);
    console.log('🤖 [Carnet Gourmand] Statut IA serveur/clé:', status);

    if (!status.configured && !key) {
      this.showToast('Veuillez renseigner votre clé API Gemini pour activer l\'IA.', 'info');
      this.openAISettingsModal({
        onSaved: () => {
          this.handleAIRefine();
        }
      });
      return;
    }

    this.isAIRefining = true;
    this.render();

    try {
      console.log('🤖 [Carnet Gourmand] Appel API /api/recipes/' + this.currentRecipe.id + '/ai-refine ...');
      const updated = await API.refineRecipeWithAI(this.currentRecipe.id, key);
      console.log('🤖 [Carnet Gourmand] Réponse IA reçue:', updated);
      this.currentRecipe = updated;
      this.showToast('✨ Recette restructurée et traduite avec succès par Gemini !', 'success');
      this.onRecipeUpdated(updated);
    } catch (err) {
      console.error('❌ [Carnet Gourmand] Erreur optimisation IA:', err);
      this.showToast(err.message || 'Échec de l\'optimisation IA', 'error');
      if (err.message && (err.message.includes('clé API') || err.message.includes('401') || err.message.includes('403'))) {
        this.openAISettingsModal({
          onSaved: () => {
            this.handleAIRefine();
          }
        });
      }
    } finally {
      this.isAIRefining = false;
      this.render();
    }
  },

  async handleShare() {
    if (!this.currentRecipe) return;

    const slug = this.slugify(this.currentRecipe.title);
    const shareUrl = `${window.location.origin}/recettes/${this.currentRecipe.id}-${slug}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${this.currentRecipe.title} - Carnet Gourmand`,
          text: `Découvrez la recette "${this.currentRecipe.title}" sur Carnet Gourmand :`,
          url: shareUrl,
        });
        this.showToast('Recette partagée avec succès !', 'success');
        return;
      } catch (err) {
        if (err.name !== 'AbortError') {
          // Fallback to clipboard
        } else {
          return;
        }
      }
    }

    // Fallback: Copy to clipboard
    try {
      await navigator.clipboard.writeText(shareUrl);
      this.showToast('🔗 Lien de la recette copié dans le presse-papier !', 'success');
    } catch {
      // Fallback prompt
      window.prompt('Copiez le lien direct vers cette recette :', shareUrl);
    }
  },

  bindCheckboxes() {
    const checklist = document.getElementById('ingredients-checklist');
    if (!checklist) return;

    checklist.querySelectorAll('.ingredient-item input[type="checkbox"]').forEach(chk => {
      chk.addEventListener('change', (e) => {
        const item = e.target.closest('.ingredient-item');
        item.classList.toggle('checked', e.target.checked);
      });
    });
  }
};
