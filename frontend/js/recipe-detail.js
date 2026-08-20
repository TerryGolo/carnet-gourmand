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

    this.modalOverlay = document.getElementById('detail-modal-overlay');
    this.modalContent = document.getElementById('detail-modal-content');
    this.closeBtn = document.getElementById('btn-close-detail');

    this.closeBtn.addEventListener('click', () => this.close());
    this.modalOverlay.addEventListener('click', (e) => {
      if (e.target === this.modalOverlay) this.close();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.modalOverlay.classList.contains('hidden')) {
        this.close();
      }
    });
  },

  open(recipe, updateHistory = true) {
    this.currentRecipe = recipe;
    this.currentServings = recipe.base_servings || 4;
    this.render();
    this.modalOverlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    // Update browser URL and title
    const slug = this.slugify(recipe.title);
    const targetUrl = `/recettes/${recipe.id}-${slug}`;
    if (updateHistory && window.location.pathname !== targetUrl) {
      window.history.pushState({ recipeId: recipe.id }, '', targetUrl);
    }
    document.title = `${recipe.title} 🍳 - Carnet Gourmand`;
  },

  close(updateHistory = true) {
    this.modalOverlay.classList.add('hidden');
    document.body.style.overflow = '';
    this.currentRecipe = null;

    if (updateHistory && window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
    }
    document.title = 'Carnet Gourmand 🍳 - Vos Recettes Maison';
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
    if (!r) return;

    const fallbackImg = "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=1000&q=80";
    const imgUrl = r.image_url || fallbackImg;
    const prepTime = r.prep_time_min || 0;
    const cookTime = r.cook_time_min || 0;
    const restTime = r.rest_time_min || 0;

    const tagsHtml = (r.tags || []).map(t => `<span class="detail-hero-tag">#${t.name}</span>`).join('');

    this.modalContent.innerHTML = `
      <div class="detail-hero">
        <img src="${imgUrl}" alt="${r.title}" class="detail-hero-img" onerror="this.src='${fallbackImg}'">
        <div class="detail-hero-overlay">
          <h1 class="detail-hero-title">${r.title}</h1>
          <div class="detail-hero-tags">
            <span class="detail-hero-tag">${r.category}</span>
            ${tagsHtml}
          </div>
        </div>
      </div>

      <div class="detail-body">
        
        <!-- Action Bar: Cook Mode, AI Refine, Share, Edit, Print, Delete -->
        <div class="detail-action-bar">
          <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
            <button id="btn-start-cooking-mode" class="btn btn-cooking">
              <span>👨‍🍳</span>
              <span>Lancer le Mode Cuisine</span>
            </button>

            <button type="button" id="btn-ai-refine-action" class="btn btn-ai-sparkle ${this.isAIRefining ? 'loading' : ''}" title="Rediviser, traduire et optimiser les étapes avec l'IA Gemini">
              <span class="ai-sparkle-icon">✨</span>
              <span id="btn-ai-text">${this.isAIRefining ? 'Gemini restructure la recette...' : 'Optimiser avec l\'IA'}</span>
              ${this.isAIRefining ? '<span class="btn-spinner"></span>' : ''}
            </button>
          </div>

          <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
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
          <div class="meta-box">
            <div class="meta-box-label">Difficulté</div>
            <div class="meta-box-val">📊 ${r.difficulty}</div>
          </div>
          <div class="meta-box">
            <div class="meta-box-label">Budget</div>
            <div class="meta-box-val">💰 ${r.cost}</div>
          </div>
        </div>

        ${r.description ? `
          <p class="recipe-description-text" style="font-size: 1.05rem; color: var(--text-muted); font-style: italic; line-height: 1.6;">
            "${r.description}"
          </p>
        ` : ''}

        <!-- Dynamic Portions Scaler & Columns -->
        <div class="detail-content-columns">
          
          <!-- Ingredients Column -->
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
          </div>

          <!-- Instructions / Steps Column -->
          <div class="steps-panel">
            <div class="panel-title">
              <span>Préparation (${(r.steps || []).length} étapes)</span>
            </div>

            <div class="steps-list" id="steps-list">
              ${this.renderStepsList()}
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

    return r.ingredients.map((ing, idx) => {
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
    }).join('');
  },

  renderStepsList() {
    const r = this.currentRecipe;
    if (!r.steps || r.steps.length === 0) {
      return `<p style="color: var(--text-muted); font-style: italic;">Aucune étape spécifiée.</p>`;
    }

    return r.steps.map(step => {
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
    }).join('');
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
        this.close();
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
        this.close();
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
