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
            ${this.polarity === 'positive' ? 'Сделать отрицанием (do/does not)' : 'Сделать утверждением'}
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
        let role = slotToken.dataset.role;
        if (role === 'concession') role = 'conjunction_adv';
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
        alert('Все словоформы и семьи текущего предложения сохранены в статистику!');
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
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.add('hidden');
        }
      });
    }
  }

  async mutateRandomSingleSlot() {
    const roles = Object.keys(this.currentSlots);
    if (roles.length === 0) return;
    const randomRole = roles[Math.floor(Math.random() * roles.length)];
    const slotDef = this.currentTemplate.slots.find(s => s.role === randomRole);
    if (!slotDef) return;

    const words = await this.getWordsForSlot(slotDef);
    if (words && words.length > 1) {
      const otherWords = words.filter(w => w.lemma !== this.currentSlots[randomRole]?.lemma);
      const newWord = otherWords[Math.floor(Math.random() * otherWords.length)] || words[0];
      this.currentSlots[randomRole] = newWord;
      this.render();
    }
  }

  async openSlotPicker(role) {
    const slotDef = this.currentTemplate.slots.find(s => s.role === role);
    if (!slotDef) return;

    const words = await this.getWordsForSlot(slotDef);
    const modal = document.getElementById('slotModal');
    const modalTitle = document.getElementById('modalSlotTitle');
    const modalSubtitle = document.getElementById('modalSlotSubtitle');
    const choicesGrid = document.getElementById('modalWordChoices');

    modalTitle.textContent = `Замена слота: ${slotDef.label}`;
    modalSubtitle.textContent = words.length > 0 
      ? `Выберите подходящее слово роли [${slotDef.role}] из словаря:`
      : `В словаре пока нет слов для роли [${slotDef.role}]. Импортируйте их во вкладке «Словарь и Импорт».`;

    choicesGrid.innerHTML = words.map(w => `
      <div class="word-choice-item" data-word-id="${w.id}">
        <div>
          <strong>${w.lemma}</strong>
          <span style="font-size:0.8rem; color:var(--text-muted); margin-left:0.4rem;">${w.ipa || ''}</span>
          <div style="font-size:0.85rem; color:var(--text-muted);">${w.ru}</div>
        </div>
        <span class="badge badge-${w.cefr.toLowerCase()}">${w.cefr}</span>
      </div>
    `).join('');

    modal.classList.remove('hidden');

    const handleChoice = (e) => {
      const item = e.target.closest('.word-choice-item');
      if (item) {
        const wordId = item.dataset.wordId;
        const chosen = words.find(w => w.id === wordId);
        if (chosen) {
          this.currentSlots[role] = chosen;
          this.render();
          modal.classList.add('hidden');
          choicesGrid.removeEventListener('click', handleChoice);
        }
      }
    };

    choicesGrid.addEventListener('click', handleChoice);

    document.getElementById('modalCloseBtn').onclick = () => {
      modal.classList.add('hidden');
      choicesGrid.removeEventListener('click', handleChoice);
    };
  }

  async recordMastery() {
    for (const [role, word] of Object.entries(this.currentSlots)) {
      if (word) {
        await this.db.recordMasteredForm(word.lemma, word.lemma, word.family_root, word.cefr);
        if (word.forms?.plural) await this.db.recordMasteredForm(word.forms.plural, word.lemma, word.family_root, word.cefr);
        if (word.forms?.v3s) await this.db.recordMasteredForm(word.forms.v3s, word.lemma, word.family_root, word.cefr);
        if (word.forms?.v2) await this.db.recordMasteredForm(word.forms.v2, word.lemma, word.family_root, word.cefr);
      }
    }
  }
}
