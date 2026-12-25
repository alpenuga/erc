/**
 * Представление "Конструктор предложений по слотам"
 */
export class ConstructorView {
  constructor(container, db, grammarEngine) {
    this.container = container;
    this.db = db;
    this.engine = grammarEngine;
    this.templates = [];
    this.currentTemplate = null;
    this.currentSlots = {};
    this.polarity = 'positive';
    this.selectedCefr = 'A1';
    this.eventsBound = false;
    this.activePickerRole = null;
    this.activePickerWords = [];
  }

  async init() {
    if (!this.templates.length) {
      const tRes = await fetch('./data/templates.json');
      this.templates = await tRes.json();
      this.currentTemplate = this.templates[0];
      await this.fillRandomSlots();
    }
    this.render();
    this.bindEvents();
  }

  async getWordsForSlot(slotDef) {
    if (!slotDef || !slotDef.types) return [];

    if (slotDef.types.includes('conjunction_adv')) {
      const dbWords = await this.db.getWordsBySlot('conjunction_adv');
      if (dbWords && dbWords.length > 0) return dbWords;
      return [
        { id: 'cc_despite', lemma: 'Despite', ru: 'Несмотря на', cefr: 'C1', slots: ['conjunction_adv'] },
        { id: 'cc_in_spite_of', lemma: 'In spite of', ru: 'Несмотря на то, что', cefr: 'C1', slots: ['conjunction_adv'] },
        { id: 'cc_notwithstanding', lemma: 'Notwithstanding', ru: 'Вопреки / Невзирая на', cefr: 'C2', slots: ['conjunction_adv'] }
      ];
    }

    const results = await Promise.all(
      slotDef.types.map(t => this.db.getWordsBySlot(t))
    );

    const wordMap = new Map();
    results.flat().forEach(w => {
      if (w && w.id) wordMap.set(w.id, w);
    });

    return Array.from(wordMap.values());
  }

  // ---------- Фильтры совместимости ----------

  isCefrAllowed(word, template) {
    const order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    const w = order.indexOf((word.cefr || 'A1').toUpperCase());
    const t = order.indexOf((template.cefr || 'A1').toUpperCase());
    if (w === -1 || t === -1) return true;
    return w <= t;
  }

  actionTakesPlace(action) {
    if (!action) return true;
    const meta = action.verb_meta || {};
    if (Array.isArray(meta.prep_patterns) &&
        meta.prep_patterns.some(p => (p.takes || []).includes('place'))) {
      return true;
    }
    if (meta.transitivity === 'intransitive') return true;
    if (meta.takes_infinitive === true) return false;
    return true;
  }

  actionObjectCompatible(action, object) {
    if (!action || !object) return true;
    const lemma = action.lemma.toLowerCase();

    if (['eat', 'drink', 'cook'].includes(lemma)) {
      return Array.isArray(object.slots) && object.slots.includes('meal');
    }
    if (['read', 'write', 'watch', 'buy', 'open', 'close'].includes(lemma)) {
      if (Array.isArray(object.slots) && object.slots.includes('meal') && !object.slots.includes('object')) {
        return false;
      }
    }
    return true;
  }

  isChainOnlyAction(action) {
    if (!action) return false;
    const meta = action.verb_meta || {};
    const slots = action.slots || [];
    return meta.takes_infinitive === true && !slots.includes('action_chain');
  }

  isActionChainModal(word) {
    return word?.verb_meta?.takes_infinitive === true;
  }

  async getFilteredWordsForSlot(slotDef, template, currentSlots = {}) {
    let words = await this.getWordsForSlot(slotDef);
    words = words.filter(w => this.isCefrAllowed(w, template));

    if (slotDef.role === 'action') {
      // обычный action не должен быть chain-глаголом (want/need/like/plan/try/prefer)
      words = words.filter(w => !this.isChainOnlyAction(w));
      if (currentSlots.place) {
        words = words.filter(w => this.actionTakesPlace(w));
      }
      if (currentSlots.object) {
        words = words.filter(w => this.actionObjectCompatible(w, currentSlots.object));
      }
    }

    if (slotDef.role === 'action_modal') {
      words = words.filter(w => this.isActionChainModal(w));
    }

    if (slotDef.role === 'object' && currentSlots.action) {
      words = words.filter(w => this.actionObjectCompatible(currentSlots.action, w));
    }

    if (slotDef.role === 'place' && currentSlots.action && !this.actionTakesPlace(currentSlots.action)) {
      return [];
    }

    return words;
  }

  // ---------- Заполнение слотов ----------

  async fillRandomSlots() {
    this.currentSlots = {};
    const slots = this.currentTemplate.slots;

    const firstRoles = ['person', 'state_adj', 'action_modal', 'conjunction_adv'];
    const first = slots.filter(s => firstRoles.includes(s.role));
    const rest = slots.filter(s => !firstRoles.includes(s.role));

    for (const slot of first) {
      const words = await this.getFilteredWordsForSlot(slot, this.currentTemplate, this.currentSlots);
      if (words.length > 0) {
        this.currentSlots[slot.role] = words[Math.floor(Math.random() * words.length)];
      }
    }

    for (const slot of rest.filter(s => s.role === 'action')) {
      const words = await this.getFilteredWordsForSlot(slot, this.currentTemplate, this.currentSlots);
      if (words.length > 0) {
        this.currentSlots[slot.role] = words[Math.floor(Math.random() * words.length)];
      }
    }

    for (const slot of rest.filter(s => s.role !== 'action')) {
      let words = await this.getFilteredWordsForSlot(slot, this.currentTemplate, this.currentSlots);

      if (words.length === 0 && slot.role === 'place' &&
          this.currentSlots.action && !this.actionTakesPlace(this.currentSlots.action)) {
        const actionSlot = slots.find(s => s.role === 'action');
        if (actionSlot) {
          const actionWords = (await this.getFilteredWordsForSlot(actionSlot, this.currentTemplate, this.currentSlots))
            .filter(w => this.actionTakesPlace(w));
          if (actionWords.length > 0) {
            this.currentSlots.action = actionWords[Math.floor(Math.random() * actionWords.length)];
            words = await this.getFilteredWordsForSlot(slot, this.currentTemplate, this.currentSlots);
          }
        }
      }

      if (words.length > 0) {
        this.currentSlots[slot.role] = words[Math.floor(Math.random() * words.length)];
      }
    }
  }

  render() {
    const sentence = this.engine.compileSentence(this.currentTemplate, this.currentSlots, this.polarity);

    this.container.innerHTML = `
      <div class="card">
        <div style="margin-bottom:1rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
            <h2 class="card-title" style="margin:0;">Слот-конструктор</h2>
            <span class="badge badge-${this.currentTemplate.cefr.toLowerCase()}">${this.currentTemplate.cefr}</span>
          </div>
          <select id="templateSelect" class="form-select" style="width:100%; max-width:100%; box-sizing:border-box; text-overflow:ellipsis; white-space:nowrap; overflow:hidden;">
            ${this.templates.map(t => `
              <option value="${t.id}" ${t.id === this.currentTemplate.id ? 'selected' : ''}>
                [${t.cefr}] ${t.name}
              </option>
            `).join('')}
          </select>
        </div>

        <div id="cefrAlert" class="alert-banner ${['B1', 'B2', 'C1', 'C2'].includes(this.currentTemplate.cefr) ? '' : 'hidden'}">
          <span>⚠️</span>
          <span>Уровень ${this.currentTemplate.cefr}. Если слов этой категории не хватает, пополните базу в разделе <strong>«Словарь и Импорт»</strong>.</span>
        </div>

        <p style="font-size:0.9rem; color:var(--text-muted); margin-bottom:0.75rem;">
          <strong>Схема:</strong> ${this.currentTemplate.structure_ru}
        </p>

        <div class="sentence-box">
          <div class="sentence-en">
            ${sentence.tokens.map(token => `
              <span class="slot-token role-${token.role}" data-role="${token.role}" title="Нажмите, чтобы заменить это слово">
                ${token.text}
              </span>
            `).join(' ')}
          </div>
          <div class="sentence-ru">${sentence.ru}</div>
        </div>

        <div class="btn-group">
          <button id="changeOneSlotBtn" class="btn btn-primary">
            🎲 Случайная замена одного слота
          </button>
          <button id="togglePolarityBtn" class="btn btn-secondary">
            ${this.polarity === 'positive' ? 'Сделать отрицанием (not)' : 'Сделать утверждением'}
          </button>
          <button id="masterSentenceBtn" class="btn btn-accent">
            ✓ Освоить формы предложения
          </button>
        </div>

        <div class="explanation-box">
          <div class="explanation-title">💡 Почему предложение построено именно так?</div>
          <ul style="padding-left:1.25rem; margin-top:0.4rem;">
            ${sentence.explanations.map(exp => `<li style="margin-bottom:0.25rem;">${exp}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;
  }

  bindEvents() {
    if (this.eventsBound) return;
    this.eventsBound = true;

    this.container.addEventListener('click', async (e) => {
      const slotToken = e.target.closest('.slot-token');
      if (slotToken) {
        const role = slotToken.dataset.role;
        await this.openSlotPicker(role);
        return;
      }

      if (e.target.closest('#changeOneSlotBtn')) {
        await this.mutateRandomSingleSlot();
        return;
      }

      if (e.target.closest('#togglePolarityBtn')) {
        this.polarity = this.polarity === 'positive' ? 'negative' : 'positive';
        this.render();
        return;
      }

      if (e.target.closest('#masterSentenceBtn')) {
        await this.recordMastery();
        alert('Все словоформы текущего предложения зафиксированы в статистике освоения!');
        return;
      }
    });

    this.container.addEventListener('change', async (e) => {
      if (e.target.id === 'templateSelect') {
        const templateId = e.target.value;
        this.currentTemplate = this.templates.find(t => t.id === templateId) || this.templates[0];
        this.selectedCefr = this.currentTemplate.cefr;
        await this.fillRandomSlots();
        this.render();
      }
    });

    const modal = document.getElementById('slotModal');
    const modalCloseBtn = document.getElementById('modalCloseBtn');
    const choicesGrid = document.getElementById('modalWordChoices');

    if (modal && choicesGrid) {
      choicesGrid.addEventListener('click', (e) => {
        const item = e.target.closest('.word-choice-item');
        if (!item || !this.activePickerRole) return;

        const wordId = item.dataset.wordId;
        const chosen = this.activePickerWords.find(w => w.id === wordId);
        if (chosen) {
          this.currentSlots[this.activePickerRole] = chosen;
          modal.classList.add('hidden');
          this.activePickerRole = null;
          this.activePickerWords = [];
          this.render();
        }
      });

      if (modalCloseBtn) {
        modalCloseBtn.addEventListener('click', () => {
          modal.classList.add('hidden');
          this.activePickerRole = null;
        });
      }

      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.add('hidden');
          this.activePickerRole = null;
        }
      });
    }
  }

  async mutateRandomSingleSlot() {
    const slots = this.currentTemplate.slots;
    if (!slots || slots.length === 0) return;

    const randomSlotDef = slots[Math.floor(Math.random() * slots.length)];
    const words = await this.getFilteredWordsForSlot(randomSlotDef, this.currentTemplate, this.currentSlots);
    if (!words || words.length === 0) return;

    const currentWord = this.currentSlots[randomSlotDef.role];
    const otherWords = words.filter(w => !currentWord || w.id !== currentWord.id);
    const newWord = otherWords.length > 0
      ? otherWords[Math.floor(Math.random() * otherWords.length)]
      : words[0];

    this.currentSlots[randomSlotDef.role] = newWord;
    this.render();
  }

  async openSlotPicker(role) {
    const slotDef = this.currentTemplate.slots.find(s => s.role === role);
    if (!slotDef) return;

    const words = await this.getFilteredWordsForSlot(slotDef, this.currentTemplate, this.currentSlots);
    this.activePickerRole = role;
    this.activePickerWords = words;

    const modal = document.getElementById('slotModal');
    const modalTitle = document.getElementById('modalSlotTitle');
    const modalSubtitle = document.getElementById('modalSlotSubtitle');
    const choicesGrid = document.getElementById('modalWordChoices');

    modalTitle.textContent = `Замена слота: ${slotDef.label}`;
    modalSubtitle.textContent = words.length > 0
      ? `Выберите подходящее слово роли [${slotDef.role}] из словаря:`
      : `В словаре пока нет совместимых слов для роли [${slotDef.role}]. Пополните словарь во вкладке «Словарь и Импорт».`;

    choicesGrid.innerHTML = words.map(w => `
      <div class="word-choice-item" data-word-id="${w.id}">
        <div>
          <strong>${w.lemma}</strong>
          <span style="font-size:0.8rem; color:var(--text-muted); margin-left:0.4rem;">${w.ipa || ''}</span>
          <div style="font-size:0.85rem; color:var(--text-muted);">${w.ru || ''}</div>
        </div>
        <span class="badge badge-${(w.cefr || 'A1').toLowerCase()}">${w.cefr || 'A1'}</span>
      </div>
    `).join('');

    modal.classList.remove('hidden');
  }

  async recordMastery() {
    for (const [role, word] of Object.entries(this.currentSlots)) {
      if (word && word.lemma) {
        await this.db.recordMasteredForm(word.lemma, word.lemma, word.family_root || word.lemma, word.cefr || 'A1');
        if (word.forms?.plural) await this.db.recordMasteredForm(word.forms.plural, word.lemma, word.family_root || word.lemma, word.cefr || 'A1');
        if (word.forms?.v3s) await this.db.recordMasteredForm(word.forms.v3s, word.lemma, word.family_root || word.lemma, word.cefr || 'A1');
        if (word.forms?.v2) await this.db.recordMasteredForm(word.forms.v2, word.lemma, word.family_root || word.lemma, word.cefr || 'A1');
      }
    }
  }
}