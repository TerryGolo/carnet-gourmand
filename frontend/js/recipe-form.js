/**
 * Carnet Gourmand - Recipe Form & URL Importer Component
 */

import { API } from './api.js';

export const RecipeFormComponent = {
  isEditMode: false,
  editingId: null,
  isAIRefining: false,

  init({ onSaveSuccess, showToast, openAISettingsModal }) {
    this.onSaveSuccess = onSaveSuccess;
    this.showToast = showToast || console.log;
    this.openAISettingsModal = openAISettingsModal || (() => {});

    this.modalOverlay = document.getElementById('form-modal-overlay');
    this.form = document.getElementById('recipe-form');
    this.closeBtn = document.getElementById('btn-close-form');
    this.cancelBtn = document.getElementById('btn-cancel-form');
    this.addIngBtn = document.getElementById('btn-add-ingredient');
    this.addStepBtn = document.getElementById('btn-add-step');
    this.doImportBtn = document.getElementById('btn-do-import');
    this.urlInput = document.getElementById('import-url-input');
    this.aiRefineFormBtn = document.getElementById('btn-ai-refine-form');

    this.bindEvents();
  },

  bindEvents() {
    this.closeBtn.addEventListener('click', () => this.close());
    this.cancelBtn.addEventListener('click', () => this.close());
    
    this.modalOverlay.addEventListener('click', (e) => {
      if (e.target === this.modalOverlay) this.close();
    });

    this.addIngBtn.addEventListener('click', () => {
      this.appendIngredientRow();
    });

    this.addStepBtn.addEventListener('click', () => {
      this.appendStepRow();
    });

    this.doImportBtn.addEventListener('click', () => {
      this.handleUrlImport();
    });

    if (this.aiRefineFormBtn) {
      this.aiRefineFormBtn.addEventListener('click', () => {
        this.handleAIRefineDraft();
      });
    }

    this.urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.handleUrlImport();
      }
    });

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleSubmit();
    });
  },

  openCreate(updateHistory = true) {
    this.isEditMode = false;
    this.editingId = null;

    document.getElementById('form-modal-title').textContent = 'Nouvelle Recette';
    document.getElementById('import-banner').classList.remove('hidden');
    this.form.reset();

    // Reset items lists with defaults
    const ingList = document.getElementById('form-ingredients-list');
    const stepList = document.getElementById('form-steps-list');
    ingList.innerHTML = '';
    stepList.innerHTML = '';

    // Add initial blank rows
    this.appendIngredientRow({ quantity: '', unit: 'g', name: '', notes: '' });
    this.appendIngredientRow({ quantity: '', unit: '', name: '', notes: '' });
    this.appendStepRow({ instruction: '', timerMinutes: '' });

    this.modalOverlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    if (updateHistory && window.location.pathname !== '/nouveau') {
      window.history.pushState({ modal: 'create' }, '', '/nouveau');
    }
    document.title = 'Nouvelle Recette 🍳 - Carnet Gourmand';
  },

  openEdit(recipe, updateHistory = true) {
    this.isEditMode = true;
    this.editingId = recipe.id;

    document.getElementById('form-modal-title').textContent = 'Modifier la Recette';
    document.getElementById('import-banner').classList.add('hidden'); // Hide import banner when editing existing
    
    document.getElementById('form-recipe-id').value = recipe.id;
    document.getElementById('form-title').value = recipe.title || '';
    document.getElementById('form-category').value = recipe.category || 'Plat';
    document.getElementById('form-description').value = recipe.description || '';
    document.getElementById('form-prep-time').value = recipe.prep_time_min || 0;
    document.getElementById('form-cook-time').value = recipe.cook_time_min || 0;
    document.getElementById('form-rest-time').value = recipe.rest_time_min || 0;
    document.getElementById('form-servings').value = recipe.base_servings || 4;
    document.getElementById('form-difficulty').value = recipe.difficulty || 'Moyen';
    document.getElementById('form-cost').value = recipe.cost || 'Moyen';
    document.getElementById('form-image-url').value = recipe.image_url || '';
    document.getElementById('form-notes').value = recipe.notes || '';
    document.getElementById('form-tags').value = (recipe.tags || []).map(t => t.name || t).join(', ');

    // Ingredients
    const ingList = document.getElementById('form-ingredients-list');
    ingList.innerHTML = '';
    if (recipe.ingredients && recipe.ingredients.length > 0) {
      recipe.ingredients.forEach(ing => this.appendIngredientRow(ing));
    } else {
      this.appendIngredientRow();
    }

    // Steps
    const stepList = document.getElementById('form-steps-list');
    stepList.innerHTML = '';
    if (recipe.steps && recipe.steps.length > 0) {
      recipe.steps.forEach(stp => this.appendStepRow({
        instruction: stp.instruction,
        timerMinutes: stp.timer_seconds ? Math.round(stp.timer_seconds / 60) : ''
      }));
    } else {
      this.appendStepRow();
    }

    this.modalOverlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    if (updateHistory) {
      window.history.pushState({ modal: 'edit', recipeId: recipe.id }, '', `/recettes/${recipe.id}/modifier`);
    }
    document.title = `Modifier : ${recipe.title} 🍳 - Carnet Gourmand`;
  },

  close(updateHistory = true) {
    this.modalOverlay.classList.add('hidden');
    document.body.style.overflow = '';

    if (updateHistory && (window.location.pathname === '/nouveau' || window.location.pathname.includes('/modifier'))) {
      window.history.pushState(null, '', '/');
    }
    document.title = 'Carnet Gourmand 🍳 - Vos Recettes Maison';
  },

  appendIngredientRow(data = {}) {
    const list = document.getElementById('form-ingredients-list');
    const row = document.createElement('div');
    row.className = 'form-item-row ingredient-form-row';

    row.innerHTML = `
      <input type="number" step="any" class="form-control ing-qty" style="width: 80px;" placeholder="Qté" value="${data.quantity !== undefined && data.quantity !== null ? data.quantity : ''}">
      <input type="text" class="form-control ing-unit" style="width: 100px;" placeholder="Unité (g, ml...)" value="${data.unit || ''}">
      <input type="text" class="form-control ing-name flex-2" placeholder="Nom de l'ingrédient *" value="${data.name || ''}" required>
      <input type="text" class="form-control ing-notes flex-1" placeholder="Notes (ex: râpé)" value="${data.notes || ''}">
      <button type="button" class="btn-remove-item" title="Supprimer cet ingrédient">✕</button>
    `;

    row.querySelector('.btn-remove-item').addEventListener('click', () => {
      row.remove();
    });

    list.appendChild(row);
  },

  appendStepRow(data = {}) {
    const list = document.getElementById('form-steps-list');
    const stepCount = list.querySelectorAll('.step-form-row').length + 1;
    const row = document.createElement('div');
    row.className = 'form-item-row step-form-row';

    row.innerHTML = `
      <div style="font-weight: 700; color: var(--primary); min-width: 24px;">${stepCount}.</div>
      <textarea class="form-control step-instruction flex-2" rows="2" placeholder="Instruction de l'étape *" required>${data.instruction || ''}</textarea>
      <input type="number" class="form-control step-timer" style="width: 110px;" min="0" placeholder="Minuteur (min)" value="${data.timerMinutes || ''}">
      <button type="button" class="btn-remove-item" title="Supprimer cette étape">✕</button>
    `;

    row.querySelector('.btn-remove-item').addEventListener('click', () => {
      row.remove();
      this.reindexSteps();
    });

    list.appendChild(row);
  },

  reindexSteps() {
    const rows = document.querySelectorAll('.step-form-row');
    rows.forEach((row, idx) => {
      const numDiv = row.querySelector('div');
      if (numDiv) numDiv.textContent = `${idx + 1}.`;
    });
  },

  getFormDataPayload() {
    const title = document.getElementById('form-title').value.trim();

    // Collect Ingredients
    const ingRows = document.querySelectorAll('.ingredient-form-row');
    const ingredients = [];
    ingRows.forEach((row, idx) => {
      const name = row.querySelector('.ing-name').value.trim();
      const rawQty = row.querySelector('.ing-qty').value;
      const unit = row.querySelector('.ing-unit').value.trim();
      const notes = row.querySelector('.ing-notes').value.trim();

      if (name) {
        ingredients.push({
          name,
          quantity: rawQty ? parseFloat(rawQty) : null,
          unit: unit || null,
          notes: notes || null,
          position: idx
        });
      }
    });

    // Collect Steps
    const stepRows = document.querySelectorAll('.step-form-row');
    const steps = [];
    stepRows.forEach((row, idx) => {
      const instruction = row.querySelector('.step-instruction').value.trim();
      const rawTimer = row.querySelector('.step-timer').value;

      if (instruction) {
        steps.push({
          step_number: idx + 1,
          instruction,
          timer_seconds: rawTimer ? parseInt(rawTimer, 10) * 60 : 0
        });
      }
    });

    // Tags
    const rawTags = document.getElementById('form-tags').value;
    const tags = rawTags.split(',').map(t => t.trim()).filter(t => t.length > 0);

    return {
      title: title || 'Brouillon de recette',
      category: document.getElementById('form-category').value,
      description: document.getElementById('form-description').value.trim(),
      prep_time_min: parseInt(document.getElementById('form-prep-time').value, 10) || 0,
      cook_time_min: parseInt(document.getElementById('form-cook-time').value, 10) || 0,
      rest_time_min: parseInt(document.getElementById('form-rest-time').value, 10) || 0,
      base_servings: parseInt(document.getElementById('form-servings').value, 10) || 4,
      difficulty: document.getElementById('form-difficulty').value,
      cost: document.getElementById('form-cost').value,
      image_url: document.getElementById('form-image-url').value.trim() || null,
      notes: document.getElementById('form-notes').value.trim() || null,
      tags,
      ingredients,
      steps
    };
  },

  async handleAIRefineDraft() {
    if (this.isAIRefining) return;

    const key = API.getStoredApiKey();
    const status = await API.getAIStatus(key);

    if (!status.configured && !key) {
      this.openAISettingsModal({
        onSaved: () => {
          this.handleAIRefineDraft();
        }
      });
      return;
    }

    const payload = this.getFormDataPayload();
    if (!payload.title && payload.steps.length === 0 && payload.ingredients.length === 0) {
      this.showToast('Veuillez au moins saisir un titre, des ingrédients ou une étape pour que l\'IA puisse travailler.', 'error');
      return;
    }

    const btn = this.aiRefineFormBtn;
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span>✨</span><span>Gemini analyse et découpe...</span><span class="btn-spinner"></span>`;
    this.isAIRefining = true;

    try {
      const refined = await API.refineDraftWithAI(payload, key);
      
      // Update form fields
      document.getElementById('form-title').value = refined.title || payload.title;
      document.getElementById('form-category').value = refined.category || 'Plat';
      document.getElementById('form-description').value = refined.description || '';
      document.getElementById('form-prep-time').value = refined.prep_time_min || 15;
      document.getElementById('form-cook-time').value = refined.cook_time_min || 0;
      document.getElementById('form-rest-time').value = refined.rest_time_min || 0;
      document.getElementById('form-servings').value = refined.base_servings || 4;
      document.getElementById('form-difficulty').value = refined.difficulty || 'Moyen';
      document.getElementById('form-cost').value = refined.cost || 'Moyen';
      document.getElementById('form-notes').value = refined.notes || '';
      if (refined.tags && refined.tags.length > 0) {
        document.getElementById('form-tags').value = refined.tags.join(', ');
      }

      // Populate ingredients
      const ingList = document.getElementById('form-ingredients-list');
      ingList.innerHTML = '';
      if (refined.ingredients && refined.ingredients.length > 0) {
        refined.ingredients.forEach(i => this.appendIngredientRow(i));
      } else {
        this.appendIngredientRow();
      }

      // Populate steps
      const stepList = document.getElementById('form-steps-list');
      stepList.innerHTML = '';
      if (refined.steps && refined.steps.length > 0) {
        refined.steps.forEach(s => this.appendStepRow({
          instruction: s.instruction,
          timerMinutes: s.timer_seconds ? Math.round(s.timer_seconds / 60) : ''
        }));
      } else {
        this.appendStepRow();
      }

      this.showToast('✨ Recette restructurée et traduite avec succès par Gemini !', 'success');
    } catch (e) {
      this.showToast(e.message || "Échec de l'optimisation IA", 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = originalText;
      this.isAIRefining = false;
    }
  },

  async handleUrlImport() {
    const url = this.urlInput.value.trim();
    if (!url) {
      this.showToast('Veuillez saisir une URL de recette valide', 'error');
      return;
    }

    const btnText = this.doImportBtn.querySelector('.btn-text');
    const spinner = this.doImportBtn.querySelector('.btn-spinner');

    btnText.textContent = 'Importation...';
    spinner.classList.remove('hidden');
    this.doImportBtn.disabled = true;

    try {
      const data = await API.importRecipeFromUrl(url);
      
      // Populate fields with extracted data
      document.getElementById('form-title').value = data.title || '';
      document.getElementById('form-category').value = data.category || 'Plat';
      document.getElementById('form-description').value = data.description || '';
      document.getElementById('form-prep-time').value = data.prep_time_min || 15;
      document.getElementById('form-cook-time').value = data.cook_time_min || 0;
      document.getElementById('form-servings').value = data.base_servings || 4;
      document.getElementById('form-image-url').value = data.image_url || '';
      if (data.tags && data.tags.length > 0) {
        document.getElementById('form-tags').value = data.tags.join(', ');
      }

      // Populate ingredients
      const ingList = document.getElementById('form-ingredients-list');
      ingList.innerHTML = '';
      if (data.ingredients && data.ingredients.length > 0) {
        data.ingredients.forEach(i => this.appendIngredientRow(i));
      } else {
        this.appendIngredientRow();
      }

      // Populate steps
      const stepList = document.getElementById('form-steps-list');
      stepList.innerHTML = '';
      if (data.steps && data.steps.length > 0) {
        data.steps.forEach(s => this.appendStepRow({
          instruction: s.instruction,
          timerMinutes: s.timer_seconds ? Math.round(s.timer_seconds / 60) : ''
        }));
      } else {
        this.appendStepRow();
      }

      this.showToast('Recette importée ! Vous pouvez cliquer sur "✨ Optimiser avec l\'IA" pour la découper ou la traduire.', 'success');
      this.urlInput.value = '';
    } catch (e) {
      this.showToast(e.message || "Échec de l'importation de l'URL", 'error');
    } finally {
      btnText.textContent = 'Importer';
      spinner.classList.add('hidden');
      this.doImportBtn.disabled = false;
    }
  },

  async handleSubmit() {
    const payload = this.getFormDataPayload();
    if (!payload.title || payload.title === 'Brouillon de recette') {
      this.showToast('Le titre de la recette est obligatoire', 'error');
      return;
    }

    const saveBtn = document.getElementById('btn-save-recipe');
    saveBtn.disabled = true;

    try {
      let saved;
      if (this.isEditMode) {
        saved = await API.updateRecipe(this.editingId, payload);
        this.showToast('Recette mise à jour avec succès !', 'success');
      } else {
        saved = await API.createRecipe(payload);
        this.showToast('Nouvelle recette créée avec succès !', 'success');
      }

      this.close();
      this.onSaveSuccess(saved);
    } catch (e) {
      this.showToast(e.message || "Erreur lors de l'enregistrement", 'error');
    } finally {
      saveBtn.disabled = false;
    }
  }
};
