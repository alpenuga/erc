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

  /**
   * Универсальное извлечение слов для слота с объединением и дедупликацией по id
   */
  async getWordsForSlot(slotDef) {
    if (!slotDef || !slotDef.types) return [];
    
    // Встроенный fallback для служебных слов C1 (уступка), если БД ещё не наполнена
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

  async fillRandomSlots() {
    this.currentSlots = {};
    for (const slot of this.currentTemplate.slots) {
      const words = await this.getWordsForSlot(slot);
      if (words && words.length > 0) {
        const rand = words[Math.floor(Math.random() * words.length)];
        this.currentSlots[slot.role] = rand;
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

    // Делегирование кликов по кнопкам и токенам внутри контейнера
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

    // Смена шаблона через select
    this.container.addEventListener('change', async (e) => {
      if (e.target.id === 'templateSelect') {
        const templateId = e.target.value;
        this.currentTemplate = this.templates.find(t => t.id === templateId) || this.templates[0];
        this.selectedCefr = this.currentTemplate.cefr;
        await this.fillRandomSlots();
        this.render();
      }
    });

    // Перманентная привязка модального окна без утечек слушателей
    const modal = document.getElementById('slotModal');
    const modalCloseBtn = document.getElementById('modalCloseBtn');
    const choicesGrid = document.getElementById('modalWordChoices');

    if (modal && choicesGrid) {
      // Клик по карточке слова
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

      // Закрытие по крестику
      if (modalCloseBtn) {
        modalCloseBtn.addEventListener('click', () => {
          modal.classList.add('hidden');
          this.activePickerRole = null;
        });
      }

      // Закрытие по клику на темный фон (backdrop)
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

    // Выбираем случайный слот из структуры шаблона
    const randomSlotDef = slots[Math.floor(Math.random() * slots.length)];
    const words = await this.getWordsForSlot(randomSlotDef);

    if (words && words.length > 0) {
      const currentWord = this.currentSlots[randomSlotDef.role];
      const otherWords = words.filter(w => !currentWord || w.id !== currentWord.id);
      const newWord = otherWords.length > 0
        ? otherWords[Math.floor(Math.random() * otherWords.length)]
        : words[0];

      this.currentSlots[randomSlotDef.role] = newWord;
      this.render();
    }
  }

  async openSlotPicker(role) {
    const slotDef = this.currentTemplate.slots.find(s => s.role === role);
    if (!slotDef) return;

    const words = await this.getWordsForSlot(slotDef);
    this.activePickerRole = role;
    this.activePickerWords = words;

    const modal = document.getElementById('slotModal');
    const modalTitle = document.getElementById('modalSlotTitle');
    const modalSubtitle = document.getElementById('modalSlotSubtitle');
    const choicesGrid = document.getElementById('modalWordChoices');

    modalTitle.textContent = `Замена слота: ${slotDef.label}`;
    modalSubtitle.textContent = words.length > 0 
      ? `Выберите подходящее слово роли [${slotDef.role}] из словаря:`
      : `В словаре пока нет слов для роли [${slotDef.role}]. Пополните словарь во вкладке «Словарь и Импорт».`;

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