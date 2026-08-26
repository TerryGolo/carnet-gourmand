/**
 * Carnet Gourmand - Immersive Cooking Mode with Wake Lock & Step Timers
 */

import { KitchenTimer, soundPlayer } from './timer.js';

export const CookingModeComponent = {
  recipe: null,
  currentServings: 4,
  currentStepIndex: 0,
  completedSteps: new Set(),
  wakeLockSentinel: null,
  stepTimer: null,

  init({ showToast }) {
    this.showToast = showToast;

    this.overlay = document.getElementById('cooking-overlay');
    this.exitBtn = document.getElementById('btn-exit-cooking');
    this.prevBtn = document.getElementById('btn-cooking-prev');
    this.nextBtn = document.getElementById('btn-cooking-next');
    this.toggleDoneBtn = document.getElementById('btn-cooking-toggle-done');
    this.ingredientsBtn = document.getElementById('btn-toggle-cooking-ingredients');
    this.closeDrawerBtn = document.getElementById('btn-close-cooking-ingredients');
    this.drawer = document.getElementById('cooking-ingredients-drawer');

    // Timer controls in cooking mode
    this.timerWidget = document.getElementById('cooking-timer-widget');
    this.timerDisplay = document.getElementById('cooking-timer-display');
    this.timerStartBtn = document.getElementById('btn-cooking-timer-start');
    this.timerResetBtn = document.getElementById('btn-cooking-timer-reset');

    this.bindEvents();
  },

  bindEvents() {
    this.exitBtn.addEventListener('click', () => this.exit());
    this.prevBtn.addEventListener('click', () => this.goToPrevStep());
    this.nextBtn.addEventListener('click', () => this.goToNextStep());
    this.toggleDoneBtn.addEventListener('click', () => this.toggleCurrentStepDone());

    this.ingredientsBtn.addEventListener('click', () => {
      this.drawer.classList.toggle('hidden');
    });

    this.closeDrawerBtn.addEventListener('click', () => {
      this.drawer.classList.add('hidden');
    });

    // Keyboard Shortcuts in Cooking Mode
    document.addEventListener('keydown', (e) => {
      if (this.overlay.classList.contains('hidden')) return;

      if (e.key === 'Escape') {
        this.exit();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        this.goToNextStep();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        this.goToPrevStep();
      } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        this.toggleCurrentStepDone();
      }
    });

    // Timer buttons
    this.timerStartBtn.addEventListener('click', () => {
      if (!this.stepTimer) return;
      if (this.stepTimer.isRunning) {
        this.stepTimer.pause();
        this.timerStartBtn.textContent = 'Reprendre';
        this.timerStartBtn.classList.remove('btn-secondary');
        this.timerStartBtn.classList.add('btn-primary');
      } else {
        this.stepTimer.start();
        this.timerStartBtn.textContent = 'Pause';
        this.timerStartBtn.classList.remove('btn-primary');
        this.timerStartBtn.classList.add('btn-secondary');
      }
    });

    this.timerResetBtn.addEventListener('click', () => {
      if (!this.stepTimer) return;
      this.stepTimer.reset();
      this.timerStartBtn.textContent = 'Démarrer';
      this.timerStartBtn.classList.remove('btn-secondary');
      this.timerStartBtn.classList.add('btn-primary');
      this.timerDisplay.classList.remove('timer-done');
    });
  },

  async start(recipe, servings) {
    if (!recipe) {
      console.warn('CookingModeComponent: start called with null or undefined recipe');
      return;
    }
    this.recipe = recipe;
    this.currentServings = servings || recipe.base_servings || 4;
    this.currentStepIndex = 0;
    this.completedSteps.clear();

    document.getElementById('cooking-title').textContent = recipe.title || 'Recette';
    document.getElementById('cooking-servings-count').textContent = this.currentServings;
    
    this.renderDrawerIngredients();
    this.overlay.classList.remove('hidden');
    this.drawer.classList.add('hidden');
    document.body.style.overflow = 'hidden';

    // Request Screen Wake Lock so display stays on during cooking
    await this.requestWakeLock();

    this.renderStep();
  },

  async exit() {
    if (this.stepTimer) {
      this.stepTimer.stop();
    }
    await this.releaseWakeLock();
    this.overlay.classList.add('hidden');
    document.body.style.overflow = '';
  },

  async requestWakeLock() {
    const badge = document.getElementById('wakelock-badge');
    if ('wakeLock' in navigator) {
      try {
        this.wakeLockSentinel = await navigator.wakeLock.request('screen');
        badge.classList.remove('hidden');
        
        this.wakeLockSentinel.addEventListener('release', () => {
          badge.classList.add('hidden');
        });

        document.addEventListener('visibilitychange', async () => {
          if (document.visibilityState === 'visible' && !this.overlay.classList.contains('hidden')) {
            await this.requestWakeLock();
          }
        });
      } catch (err) {
        console.warn('Wake Lock request error:', err);
        badge.classList.add('hidden');
      }
    } else {
      badge.classList.add('hidden');
    }
  },

  async releaseWakeLock() {
    if (this.wakeLockSentinel) {
      try {
        await this.wakeLockSentinel.release();
      } catch (e) {
        // ignore
      }
      this.wakeLockSentinel = null;
    }
  },

  renderStep() {
    const steps = this.recipe.steps || [];
    const totalSteps = steps.length;
    if (totalSteps === 0) {
      document.getElementById('cooking-instruction-text').textContent = 'Aucune étape définie pour cette recette.';
      return;
    }

    const currentStep = steps[this.currentStepIndex];
    const isDone = this.completedSteps.has(this.currentStepIndex);

    // Update Progress Bar
    const progressPercent = ((this.completedSteps.size) / totalSteps) * 100;
    document.getElementById('cooking-progress-fill').style.width = `${progressPercent}%`;

    // Step Badge & Section Badge
    document.getElementById('cooking-step-badge').textContent = `Étape ${this.currentStepIndex + 1} / ${totalSteps}`;
    
    let sectionBadge = document.getElementById('cooking-step-section-badge');
    if (!sectionBadge) {
      // Create section badge element if not present in markup
      const metaContainer = document.querySelector('.cooking-step-meta');
      if (metaContainer) {
        sectionBadge = document.createElement('span');
        sectionBadge.id = 'cooking-step-section-badge';
        sectionBadge.className = 'cooking-section-badge';
        metaContainer.insertBefore(sectionBadge, document.getElementById('cooking-step-badge'));
      }
    }

    if (sectionBadge) {
      if (currentStep.section && currentStep.section.trim()) {
        sectionBadge.textContent = currentStep.section.trim();
        sectionBadge.classList.remove('hidden');
      } else {
        sectionBadge.classList.add('hidden');
      }
    }

    // Instruction Text
    document.getElementById('cooking-instruction-text').textContent = currentStep.instruction;

    // Timer Badge & Widget setup
    const timerBadge = document.getElementById('cooking-step-timer-badge');
    if (currentStep.timer_seconds && currentStep.timer_seconds > 0) {
      const mins = Math.ceil(currentStep.timer_seconds / 60);
      timerBadge.textContent = `⏱️ ${mins} min`;
      timerBadge.classList.remove('hidden');
      this.setupTimer(currentStep.timer_seconds);
    } else {
      timerBadge.classList.add('hidden');
      this.timerWidget.classList.add('hidden');
      if (this.stepTimer) this.stepTimer.stop();
    }

    // Toggle Done Button Style
    this.toggleDoneBtn.classList.toggle('is-done', isDone);
    document.getElementById('cooking-toggle-label').textContent = isDone ? 'Étape terminée ✓' : 'Marquer comme faite';

    // Nav buttons
    this.prevBtn.disabled = this.currentStepIndex === 0;
    
    if (this.currentStepIndex === totalSteps - 1) {
      this.nextBtn.textContent = 'Terminer la recette 🎉';
    } else {
      this.nextBtn.textContent = 'Étape suivante →';
    }
  },

  setupTimer(seconds) {
    this.timerWidget.classList.remove('hidden');
    this.timerDisplay.classList.remove('timer-done');
    this.timerStartBtn.textContent = 'Démarrer';
    this.timerStartBtn.classList.remove('btn-secondary');
    this.timerStartBtn.classList.add('btn-primary');

    if (this.stepTimer) {
      this.stepTimer.stop();
    }

    this.stepTimer = new KitchenTimer(
      seconds,
      (rem, fmt) => {
        this.timerDisplay.textContent = fmt;
      },
      () => {
        this.timerDisplay.textContent = '00:00 (Fini !)';
        this.timerDisplay.classList.add('timer-done');
        this.timerStartBtn.textContent = 'Démarrer';
        this.showToast('⏱️ Le temps de cuisson est écoulé !', 'success');
      }
    );

    this.timerDisplay.textContent = this.stepTimer.formatTime();
  },

  toggleCurrentStepDone() {
    if (this.completedSteps.has(this.currentStepIndex)) {
      this.completedSteps.delete(this.currentStepIndex);
    } else {
      this.completedSteps.add(this.currentStepIndex);
      soundPlayer.playKitchenChime();
    }
    this.renderStep();
  },

  goToNextStep() {
    const steps = this.recipe.steps || [];
    if (this.currentStepIndex < steps.length - 1) {
      this.currentStepIndex++;
      this.renderStep();
    } else {
      // Finished all steps
      this.showToast('🎉 Félicitations ! Votre plat est prêt à être dégusté.', 'success');
      soundPlayer.playKitchenChime();
      this.exit();
    }
  },

  goToPrevStep() {
    if (this.currentStepIndex > 0) {
      this.currentStepIndex--;
      this.renderStep();
    }
  },

  renderDrawerIngredients() {
    const container = document.getElementById('cooking-ingredients-content');
    const ingredients = this.recipe.ingredients || [];

    if (ingredients.length === 0) {
      container.innerHTML = '<p style="color: #A8A29E;">Aucun ingrédient.</p>';
      return;
    }

    const scaleFactor = this.currentServings / (this.recipe.base_servings || 4);
    const hasSections = ingredients.some(i => i.section && i.section.trim());

    if (!hasSections) {
      container.innerHTML = ingredients.map(ing => this.renderDrawerIngredientItem(ing, scaleFactor)).join('');
      return;
    }

    // Group ingredients by section
    const sectionsMap = new Map();
    ingredients.forEach(ing => {
      const secKey = (ing.section && ing.section.trim()) ? ing.section.trim() : '__default__';
      if (!sectionsMap.has(secKey)) {
        sectionsMap.set(secKey, []);
      }
      sectionsMap.get(secKey).push(ing);
    });

    let html = '';
    for (const [secName, items] of sectionsMap.entries()) {
      if (secName !== '__default__') {
        html += `<div class="cooking-drawer-section-heading">🥣 ${secName}</div>`;
      }
      html += items.map(ing => this.renderDrawerIngredientItem(ing, scaleFactor)).join('');
    }
    container.innerHTML = html;
  },

  renderDrawerIngredientItem(ing, scaleFactor) {
    let qtyStr = '';
    if (ing.quantity !== null && ing.quantity !== undefined) {
      const scaled = Math.round(ing.quantity * scaleFactor * 10) / 10;
      qtyStr = `${scaled} ${ing.unit || ''}`;
    }

    return `
      <div class="cooking-drawer-item">
        <span>${ing.name} ${ing.notes ? `<small style="color: #78716C">(${ing.notes})</small>` : ''}</span>
        <span class="cooking-drawer-qty">${qtyStr}</span>
      </div>
    `;
  }
};
