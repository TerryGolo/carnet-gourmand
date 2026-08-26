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
    this.addIngSecBtn = document.getElementById('btn-add-ingredient-section');
    this.addStepBtn = document.getElementById('btn-add-step');
    this.addStepSecBtn = document.getElementById('btn-add-step-section');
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

    if (this.addIngSecBtn) {
      this.addIngSecBtn.addEventListener('click', () => {
        this.appendIngredientSectionHeader();
      });
    }

    this.addStepBtn.addEventListener('click', () => {
      this.appendStepRow();
    });

    if (this.addStepSecBtn) {
      this.addStepSecBtn.addEventListener('click', () => {
        this.appendStepSectionHeader();
      });
    }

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

    // Populate ingredients & steps
    this.populateIngredientsList(recipe.ingredients);
    this.populateStepsList(recipe.steps);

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

    if (updateHistory) {
      if (this.isEditMode && this.editingId) {
        const detailView = document.getElementById('recipe-detail-view');
        if (detailView && !detailView.classList.contains('hidden')) {
          window.history.pushState({ recipeId: this.editingId }, '', `/recettes/${this.editingId}`);
          return;
        }
      }
      if (window.location.pathname === '/nouveau' || window.location.pathname.includes('/modifier')) {
        window.history.pushState(null, '', '/');
        document.title = 'Carnet Gourmand 🍳 - Vos Recettes Maison';
      }
    }
  },

  populateIngredientsList(ingredients = []) {
    const ingList = document.getElementById('form-ingredients-list');
    ingList.innerHTML = '';

    if (!ingredients || ingredients.length === 0) {
      this.appendIngredientRow();
      return;
    }

    let lastSection = null;
    ingredients.forEach(ing => {
      const sec = (ing.section && ing.section.trim()) ? ing.section.trim() : null;
      if (sec && sec !== lastSection) {
        this.appendIngredientSectionHeader(sec);
        lastSection = sec;
      }
      this.appendIngredientRow(ing);
    });
  },

  populateStepsList(steps = []) {
    const stepList = document.getElementById('form-steps-list');
    stepList.innerHTML = '';

    if (!steps || steps.length === 0) {
      this.appendStepRow();
      return;
    }

    let lastSection = null;
    steps.forEach(stp => {
      const sec = (stp.section && stp.section.trim()) ? stp.section.trim() : null;
      if (sec && sec !== lastSection) {
        this.appendStepSectionHeader(sec);
        lastSection = sec;
      }
      this.appendStepRow({
        instruction: stp.instruction,
        timerMinutes: stp.timer_seconds ? Math.round(stp.timer_seconds / 60) : ''
      });
    });
  },

  appendIngredientSectionHeader(sectionName = '') {
    const list = document.getElementById('form-ingredients-list');
    const row = document.createElement('div');
    row.className = 'form-section-divider-row ing-section-divider';

    row.innerHTML = `
      <div class="section-divider-icon-box">
        <span>🥣</span>
        <span class="section-divider-tag">Section Ingrédients :</span>
      </div>
      <input type="text" class="form-control section-divider-input ing-section-name" placeholder="ex: Sauce, Marinade, Pâte..." value="${sectionName || ''}">
      <button type="button" class="btn-remove-item" title="Supprimer cette section">✕</button>
    `;

    row.querySelector('.btn-remove-item').addEventListener('click', () => {
      row.remove();
    });

    list.appendChild(row);
    const input = row.querySelector('input');
    if (!sectionName && input) input.focus();
  },

  appendStepSectionHeader(sectionName = '') {
    const list = document.getElementById('form-steps-list');
    const row = document.createElement('div');
    row.className = 'form-section-divider-row step-section-divider';

    row.innerHTML = `
      <div class="section-divider-icon-box">
        <span>👨‍🍳</span>
        <span class="section-divider-tag">Section Préparation :</span>
      </div>
      <input type="text" class="form-control section-divider-input step-section-name" placeholder="ex: Cuisson, Marinade, Dressage..." value="${sectionName || ''}">
      <button type="button" class="btn-remove-item" title="Supprimer cette section">✕</button>
    `;

    row.querySelector('.btn-remove-item').addEventListener('click', () => {
      row.remove();
    });

    list.appendChild(row);
    const input = row.querySelector('input');
    if (!sectionName && input) input.focus();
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
    const row = document.createElement('div');
    row.className = 'form-item-row step-form-row';

    row.innerHTML = `
      <div class="step-num-display" style="font-weight: 700; color: var(--primary); min-width: 24px;">1.</div>
      <textarea class="form-control step-instruction flex-2" rows="2" placeholder="Instruction de l'étape *" required>${data.instruction || ''}</textarea>
      <input type="number" class="form-control step-timer" style="width: 110px;" min="0" placeholder="Minuteur (min)" value="${data.timerMinutes || ''}">
      <button type="button" class="btn-remove-item" title="Supprimer cette étape">✕</button>
    `;

    row.querySelector('.btn-remove-item').addEventListener('click', () => {
      row.remove();
      this.reindexSteps();
    });

    list.appendChild(row);
    this.reindexSteps();
  },

  reindexSteps() {
    const rows = document.querySelectorAll('.step-form-row');
    rows.forEach((row, idx) => {
      const numDiv = row.querySelector('.step-num-display');
      if (numDiv) numDiv.textContent = `${idx + 1}.`;
    });
  },

  getFormDataPayload() {
    const title = document.getElementById('form-title').value.trim();

    // Collect Ingredients with section headers
    const ingList = document.getElementById('form-ingredients-list');
    const ingredients = [];
    let currentIngSection = null;

    Array.from(ingList.children).forEach((child) => {
      if (child.classList.contains('ing-section-divider')) {
        const secInput = child.querySelector('.ing-section-name');
        currentIngSection = secInput ? secInput.value.trim() || null : null;
      } else if (child.classList.contains('ingredient-form-row')) {
        const name = child.querySelector('.ing-name').value.trim();
        const rawQty = child.querySelector('.ing-qty').value;
        const unit = child.querySelector('.ing-unit').value.trim();
        const notes = child.querySelector('.ing-notes').value.trim();

        if (name) {
          ingredients.push({
            section: currentIngSection,
            name,
            quantity: rawQty ? parseFloat(rawQty) : null,
            unit: unit || null,
            notes: notes || null,
            position: ingredients.length
          });
        }
      }
    });

    // Collect Steps with section headers
    const stepList = document.getElementById('form-steps-list');
    const steps = [];
    let currentStepSection = null;

    Array.from(stepList.children).forEach((child) => {
      if (child.classList.contains('step-section-divider')) {
        const secInput = child.querySelector('.step-section-name');
        currentStepSection = secInput ? secInput.value.trim() || null : null;
      } else if (child.classList.contains('step-form-row')) {
        const instruction = child.querySelector('.step-instruction').value.trim();
        const rawTimer = child.querySelector('.step-timer').value;

        if (instruction) {
          steps.push({
            section: currentStepSection,
            step_number: steps.length + 1,
            instruction,
            timer_seconds: rawTimer ? parseInt(rawTimer, 10) * 60 : 0
          });
        }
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

      // Populate ingredients & steps
      this.populateIngredientsList(refined.ingredients);
      this.populateStepsList(refined.steps);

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

      // Populate ingredients & steps
      this.populateIngredientsList(data.ingredients);
      this.populateStepsList(data.steps);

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
