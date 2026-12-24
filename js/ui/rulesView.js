/**
 * Представление "Правила и Схемы"
 */
export class RulesView {
  constructor(container) {
    this.container = container;
    this.closedClasses = null;
  }

  async init() {
    const res = await fetch('./data/closed_classes.json');
    this.closedClasses = await res.json();
    this.render();
  }

  render() {
    const p = this.closedClasses.pronouns;
    const prep = this.closedClasses.prepositions;

    this.container.innerHTML = `
      <div class="card">
        <h2 class="card-title">Фундаментальные правила английского порядка слов</h2>
        <p style="margin-bottom:1rem; font-size:0.95rem; color:var(--text-muted);">
          В русском языке окончания позволяют ставить слова в почти любом порядке («Яблоко ест друг» или «Друг ест яблоко»). 
          В английском языке <strong>порядок слов фиксирован</strong>: именно позиция в предложении определяет роль слова.
        </p>

        <div class="sentence-box" style="border-left-color: var(--slot-action);">
          <div style="font-weight:700; margin-bottom:0.5rem; color:var(--accent);">Золотая формула английского предложения (SVPT):</div>
          <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
            <span class="slot-token role-person">1. Кто? (Subject)</span>
            <span style="align-self:center;">+</span>
            <span class="slot-token role-action">2. Что делает? (Verb)</span>
            <span style="align-self:center;">+</span>
            <span class="slot-token role-object">3. Кого / Что? (Object)</span>
            <span style="align-self:center;">+</span>
            <span class="slot-token role-place">4. Где? (Place)</span>
            <span style="align-self:center;">+</span>
            <span class="slot-token role-time">5. Когда? (Time)</span>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title">Закрытые классы слов: Местоимения</h3>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:1rem;">
          Закрытые классы слов не пополняются веками. Выучив их один раз, вы закрываете 50% каркаса всей грамматики.
        </p>
        
        <div style="overflow-x:auto;">
          <table style="width:100%; border-collapse:collapse; font-size:0.85rem; text-align:left;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-color); color:var(--accent);">
                <th style="padding:0.5rem;">Кто? (Subject)</th>
                <th style="padding:0.5rem;">Кого/Кому? (Object)</th>
                <th style="padding:0.5rem;">Чей? (Possessive)</th>
                <th style="padding:0.5rem;">Сам себя (Reflexive)</th>
              </tr>
            </thead>
            <tbody>
              ${p.personal_subject.map((subj, idx) => `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                  <td style="padding:0.5rem;"><strong>${subj.en}</strong> (${subj.ru})</td>
                  <td style="padding:0.5rem;">${p.personal_object[idx]?.en || ''}</td>
                  <td style="padding:0.5rem;">${p.possessive_adjectives[idx]?.en || ''}</td>
                  <td style="padding:0.5rem;">${p.reflexive[idx]?.en || ''}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title">Предлоги места и времени (at / on / in)</h3>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:1rem; margin-top:0.75rem;">
          <div style="background-color:var(--bg-card); padding:1rem; border-radius:var(--radius-md);">
            <div style="font-weight:700; color:var(--slot-place); margin-bottom:0.25rem;">Место (Location)</div>
            <ul style="font-size:0.85rem; padding-left:1.2rem;">
              ${prep.place.map(item => `<li><strong>${item.en}</strong>: ${item.ru} <br><span style="color:var(--text-muted);">${item.usage}</span></li>`).join('')}
            </ul>
          </div>
          <div style="background-color:var(--bg-card); padding:1rem; border-radius:var(--radius-md);">
            <div style="font-weight:700; color:var(--slot-time); margin-bottom:0.25rem;">Время (Time)</div>
            <ul style="font-size:0.85rem; padding-left:1.2rem;">
              ${prep.time.map(item => `<li><strong>${item.en}</strong>: ${item.ru} <br><span style="color:var(--text-muted);">${item.usage}</span></li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    `;
  }
}
