/**
 * Главная точка входа PWA
 */
import { db } from './storage/db.js';
import { GrammarEngine } from './engine/grammarEngine.js';
import { GeminiImporter } from './ai/geminiImporter.js';

import { ConstructorView } from './ui/constructorView.js';
import { RulesView } from './ui/rulesView.js';
import { FamiliesView } from './ui/familiesView.js';
import { ImportView } from './ui/importView.js';

class App {
  constructor() {
    this.grammarEngine = null;
    this.geminiImporter = null;
    this.currentTab = 'constructor';
    this.views = {};
  }

  async init() {
    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('./sw.js', { scope: './' });
      } catch (err) {
        console.warn('Ошибка регистрации Service Worker:', err);
      }
    }

    await db.init();

    const closedClassesRes = await fetch('./data/closed_classes.json');
    const closedClasses = await closedClassesRes.json();
    this.grammarEngine = new GrammarEngine(closedClasses);
    this.geminiImporter = new GeminiImporter(db);

    this.views.constructor = new ConstructorView(document.getElementById('view-constructor'), db, this.grammarEngine);
    this.views.rules = new RulesView(document.getElementById('view-rules'));
    this.views.families = new FamiliesView(document.getElementById('view-families'), db);
    this.views.import = new ImportView(document.getElementById('view-import'), db, this.geminiImporter);

    this.bindNavigation();
    this.bindThemeToggle();

    window.addEventListener('erc-dictionary-updated', async () => {
      if (this.currentTab === 'constructor' && this.views.constructor?.fillRandomSlots) {
        await this.views.constructor.fillRandomSlots();
        this.views.constructor.render();
      }
      if (this.currentTab === 'families' && this.views.families?.init) {
        await this.views.families.init();
      }
    });

    await this.views.constructor.init();
  }

  bindNavigation() {
    const navButtons = document.querySelectorAll('.nav-item');
    navButtons.forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tab = btn.dataset.tab;
        if (tab === this.currentTab) return;

        navButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        document.querySelectorAll('.tab-view').forEach((view) => view.classList.add('hidden'));
        const targetView = document.getElementById(`view-${tab}`);
        targetView.classList.remove('hidden');

        this.currentTab = tab;

        if (this.views[tab] && this.views[tab].init) {
          await this.views[tab].init();
        }
      });
    });
  }

  bindThemeToggle() {
    const btn = document.getElementById('themeToggleBtn');
    const html = document.documentElement;

    const savedTheme = localStorage.getItem('erc_theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    html.setAttribute('data-theme', savedTheme);

    if (btn) {
      btn.addEventListener('click', () => {
        const current = html.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        html.setAttribute('data-theme', next);
        localStorage.setItem('erc_theme', next);
      });
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});