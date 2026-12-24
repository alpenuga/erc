/**
 * Представление "Словарные семьи и Словоформы"
 */
export class FamiliesView {
  constructor(container, db) {
    this.container = container;
    this.db = db;
    this.filterCefr = 'ALL';
    this.eventsBound = false;
  }

  async init() {
    await this.render();
    this.bindEvents();
  }

  async render() {
    const allWords = await this.db.getAllWords();
    const masteredForms = await this.db.getMasteredForms();

    const familiesMap = {};
    for (const w of allWords) {
      const root = w.family_root || w.lemma;
      if (!familiesMap[root]) familiesMap[root] = [];
      familiesMap[root].push(w);
    }

    const familyKeys = Object.keys(familiesMap);
    const totalFamiliesCount = familyKeys.length;
    const totalWordsCount = allWords.length;
    const totalMasteredFormsCount = masteredForms.length;

    const filteredRoots = familyKeys.filter(root => {
      if (this.filterCefr === 'ALL') return true;
      return familiesMap[root].some(w => w.cefr === this.filterCefr);
    });

    this.container.innerHTML = `
      <div class="card">
        <h2 class="card-title">Метрики словарного запаса</h2>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:1.25rem;">
          В лингвистике знание языка измеряется <strong>Словарными Семьями (Word Families)</strong>, а не отдельными зазубренными словами.
          Зная корень <code>happy</code>, вы автоматически понимаете <code>unhappy</code>, <code>happiness</code> и <code>happily</code>.
        </p>

        <div class="stat-grid">
          <div class="stat-card">
            <div class="stat-val">${totalFamiliesCount}</div>
            <div class="stat-lbl">Словарных семей в базе</div>
          </div>
          <div class="stat-card">
            <div class="stat-val">${totalWordsCount}</div>
            <div class="stat-lbl">Лемм (базовых слов)</div>
          </div>
          <div class="stat-card">
            <div class="stat-val">${totalMasteredFormsCount}</div>
            <div class="stat-lbl">Освоенных словоформ</div>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.5rem;">
          <h3 style="font-size:1.1rem; font-weight:700;">Семьи в словаре</h3>
          <select id="familyCefrFilter" class="form-select" style="width:auto; padding:0.35rem 0.65rem;">
            <option value="ALL" ${this.filterCefr === 'ALL' ? 'selected' : ''}>Все уровни CEFR</option>
            <option value="A1" ${this.filterCefr === 'A1' ? 'selected' : ''}>A1</option>
            <option value="A2" ${this.filterCefr === 'A2' ? 'selected' : ''}>A2</option>
            <option value="B1" ${this.filterCefr === 'B1' ? 'selected' : ''}>B1</option>
            <option value="B2" ${this.filterCefr === 'B2' ? 'selected' : ''}>B2</option>
            <option value="C1" ${this.filterCefr === 'C1' ? 'selected' : ''}>C1</option>
            <option value="C2" ${this.filterCefr === 'C2' ? 'selected' : ''}>C2</option>
          </select>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:1rem;">
          ${filteredRoots.map(root => {
            const members = familiesMap[root];
            return `
              <div style="background-color:var(--bg-card); border:1px solid var(--border-color); border-radius:var(--radius-md); padding:1rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
                  <span style="font-weight:800; font-size:1.1rem; color:var(--accent);">
                    Семья: ${root}
                  </span>
                  <span style="font-size:0.75rem; color:var(--text-muted);">${members.length} слов(а)</span>
                </div>
                <div style="display:flex; flex-direction:column; gap:0.4rem;">
                  ${members.map(m => `
                    <div style="display:flex; justify-content:space-between; font-size:0.85rem; border-bottom:1px solid rgba(255,255,255,0.05); padding-bottom:0.25rem;">
                      <div>
                        <strong>${m.lemma}</strong> (${m.pos}) — <span>${m.ru}</span>
                      </div>
                      <span class="badge badge-${m.cefr.toLowerCase()}">${m.cefr}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  bindEvents() {
    if (this.eventsBound) return;
    this.eventsBound = true;

    this.container.addEventListener('change', async (e) => {
      if (e.target.id === 'familyCefrFilter') {
        this.filterCefr = e.target.value;
        await this.render();
      }
    });
  }
}
