/**
 * Carnet Gourmand - Recipe Detail & Dynamic Portions Scaler Component
 */

import { soundPlayer } from './timer.js';

export const RecipeDetailComponent = {
  currentRecipe: null,
  currentServings: 4,

  init({ onStartCooking, onEditRecipe, onDeleteRecipe, onToggleFavorite }) {
    this.onStartCooking = onStartCooking;
    this.onEditRecipe = onEditRecipe;
    this.onDeleteRecipe = onDeleteRecipe;
    this.onToggleFavorite = onToggleFavorite;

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

  open(recipe) {
    this.currentRecipe = recipe;
    this.currentServings = recipe.base_servings || 4;
    this.render();
    this.modalOverlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  },

  close() {
    this.modalOverlay.classList.add('hidden');
    document.body.style.overflow = '';
  },

  render() {
    const r = this.currentRecipe;
    if (!r) return;

    const fallbackImg = "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=1000&q=80";
    const imgUrl = r.image_url || fallbackImg;
    const prepTime = r.prep_time_min || 0;
    const cookTime = r.cook_time_min || 0;
    const restTime = r.rest_time_min || 0;
    const totalTime = prepTime + cookTime + restTime;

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
        
        <!-- Action Bar: Cook Mode, Edit, Delete, Print -->
        <div class="detail-action-bar">
          <button id="btn-start-cooking-mode" class="btn btn-cooking">
            <span>👨‍🍳</span>
            <span>Lancer le Mode Cuisine</span>
          </button>

          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button id="btn-edit-recipe-action" class="btn btn-secondary" title="Modifier la recette">
              ✏️ Modifier
            </button>
            <button id="btn-print-recipe-action" class="btn btn-secondary" title="Imprimer la recette">
              🖨️ Imprimer
            </button>
            <button id="btn-delete-recipe-action" class="btn btn-danger" title="Supprimer la recette">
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
                <span>Minuteur : ${timerMins} min</span>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  },

  formatQuantity(val) {
    if (val === 0) return '';
    // Format smart fractions or round
    if (Math.abs(val - 0.25) < 0.02) return '¼';
    if (Math.abs(val - 0.33) < 0.03) return '⅓';
    if (Math.abs(val - 0.5) < 0.02) return '½';
    if (Math.abs(val - 0.75) < 0.02) return '¾';
    if (Math.abs(val - 1.5) < 0.02) return '1 ½';
    if (Math.abs(val - 2.5) < 0.02) return '2 ½';

    if (val < 10) {
      return (Math.round(val * 10) / 10).toString().replace('.', ',');
    }
    // Round to whole integer for large values (like grams)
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
        this.close();
        this.onStartCooking(this.currentRecipe, this.currentServings);
      });
    }

    // Edit
    const btnEdit = document.getElementById('btn-edit-recipe-action');
    if (btnEdit) {
      btnEdit.addEventListener('click', () => {
        this.close();
        this.onEditRecipe(this.currentRecipe);
      });
    }

    // Delete
    const btnDelete = document.getElementById('btn-delete-recipe-action');
    if (btnDelete) {
      btnDelete.addEventListener('click', () => {
        if (confirm(`Êtes-vous sûr de vouloir supprimer définitivement la recette "${this.currentRecipe.title}" ?`)) {
          this.close();
          this.onDeleteRecipe(this.currentRecipe.id);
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
