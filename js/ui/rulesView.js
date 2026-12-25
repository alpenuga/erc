/**
 * Представление "Интерактивный справочник правил" (A1 - C2)
 */
export class RulesView {
  constructor(container, db, grammarEngine) {
    this.container = container;
    this.db = db;
    this.engine = grammarEngine;
    this.activeCefr = 'ALL';
    this.searchQuery = '';
    
    // Встроенная структурированная база правил с формулами слотов
    this.rules = [
      {
        id: 'rule_svpt',
        cefr: 'A1',
        title: 'Фиксированный порядок слов: схема SVPT',
        category: 'Порядок слов',
        summary: 'В английском языке порядок слов строгий: Подлежащее (Subject) -> Сказуемое (Verb) -> Место (Place) -> Время (Time).',
        formula: [
          { role: 'person', text: 'Subject (Кто?)' },
          { role: 'action', text: 'Verb (Действие)' },
          { role: 'place', text: 'Place (Где?)' },
          { role: 'time', text: 'Time (Когда?)' }
        ],
        exampleEn: 'My friend works at an office on Monday.',
        exampleRu: 'Мой друг работает в офисе в понедельник.',
        details: [
          'Обстоятельство времени (Time) ВСЕГДА замыкает базовую цепочку.',
          'Обстоятельство места (Place) обязательно предшествует времени.',
          'Нельзя ставить место или время между глаголом и прямым дополнением.'
        ]
      },
      {
        id: 'rule_present_simple_3rd',
        cefr: 'A1',
        title: 'Present Simple: Окончание -s/-es в 3-м лице',
        category: 'Глаголы',
        summary: 'Если действующее лицо he, she, it или существительное в ед. числе, к глаголу добавляется -s или -es.',
        formula: [
          { role: 'person', text: 'He / She / It / My friend' },
          { role: 'action', text: 'Verb + s / es' }
        ],
        exampleEn: 'She drinks coffee at home.',
        exampleRu: 'Она пьёт кофе дома.',
        details: [
          'К большинству глаголов добавляется просто -s: works, reads, needs.',
          'После шипящих (-s, -sh, -ch, -x, -z) и -o добавляется -es: watches, goes.',
          'Если глагол оканчивается на согласную + y, y меняется на -ies: study -> studies.'
        ]
      },
      {
        id: 'rule_negation_present',
        cefr: 'A1',
        title: 'Отрицание в Present Simple (do not / does not)',
        category: 'Отрицания',
        summary: 'Смысловой глагол в английском не принимает частицу "not" сам по себе — требуется вспомогательный глагол do/does.',
        formula: [
          { role: 'person', text: 'Subject' },
          { role: 'action', text: 'do not / does not + V1' }
        ],
        exampleEn: 'My brother does not eat breakfast at school.',
        exampleRu: 'Мой брат не завтракает в школе.',
        details: [
          'Для I, You, We, They используется вспомогательный глагол "do not" ("don\'t").',
          'Для He, She, It используется "does not" ("doesn\'t").',
          'ВАЖНО: Вспомогательный "does" забирает окончание -s себе, смысловой глагол возвращается в форму V1.'
        ]
      },
      {
        id: 'rule_articles',
        cefr: 'A2',
        title: 'Артикли A / An и нулевой артикль',
        category: 'Артикли',
        summary: 'Исчисляемые существительные в единственном числе не могут стоять "голыми".',
        formula: [
          { role: 'object', text: 'a / an + Noun (ед. ч.)' },
          { role: 'place', text: 'at / in + (a/an) + Place' }
        ],
        exampleEn: 'I see a park. He is at home.',
        exampleRu: 'Я вижу парк. Он дома.',
        details: [
          'Артикль "a" ставится перед согласными звуками (a car, a unit), "an" — перед гласными звуками (an apple, an hour).',
          'Устойчивые исключения без артикля: at home, at work, at school.',
          'Неисчисляемые существительные (water, tea, coffee) употребляются без артикля a/an.'
        ]
      },
      {
        id: 'rule_state_reason',
        cefr: 'A2',
        title: 'Сложноподчиненные предложения причины (because)',
        category: 'Придаточные',
        summary: 'Конструкция состояния с глаголом to be и придаточным предложением причины с союзом because.',
        formula: [
          { role: 'person', text: 'Subject' },
          { role: 'state_adj', text: 'am/is/are + Adjective' },
          { role: 'action', text: 'because + Subject + Verb' }
        ],
        exampleEn: 'My sister is happy because she reads at home.',
        exampleRu: 'Моя сестра счастлива, потому что она читает дома.',
        details: [
          'Прилагательное состояния соединяется с подлежащим через глагол to be (am/is/are).',
          'После союза "because" восстанавливается полный прямой порядок слов (Подлежащее + Сказуемое).'
        ]
      },
      {
        id: 'rule_verb_chains',
        cefr: 'B1',
        title: 'Цепочки глаголов: Инфинитив с частицей to',
        category: 'Глаголы',
        summary: 'Когда один глагол следует за другим (планы, желания, намерения), второй глагол ставится в форме то-инфинитива.',
        formula: [
          { role: 'person', text: 'Subject' },
          { role: 'action_modal', text: 'plans / wants / needs' },
          { role: 'action', text: 'to + Verb (V1)' },
          { role: 'object', text: 'Object' }
        ],
        exampleEn: 'My daughter plans to study English at school.',
        exampleRu: 'Моя дочь планирует учить английский в школе.',
        details: [
          'Глаголы wants, plans, decides, hopes, needs требуют после себя частицу "to".',
          'Окончание 3-го лица (-s) принимает только ПЕРВЫЙ глагол в цепочке.'
        ]
      },
      {
        id: 'rule_passive_voice',
        cefr: 'B2',
        title: 'Пассивный залог (Passive Voice)',
        category: 'Залог',
        summary: 'Фокус смещается с исполнителя на объект действия. Исполнитель вводится предлогом by.',
        formula: [
          { role: 'object', text: 'Object (Подлежащее)' },
          { role: 'action', text: 'is / was + V3 (Past Participle)' },
          { role: 'place', text: 'Place' },
          { role: 'person', text: 'by + Agent' }
        ],
        exampleEn: 'The project is created at work by my boss.',
        exampleRu: 'Проект создаётся на работе моим начальником.',
        details: [
          'Схема пассива: to be в нужном времени + 3-я форма смыслового глагола (V3).',
          'Если исполнитель — местоимение, используется объектный падеж: by me, by him, by them.'
        ]
      },
      {
        id: 'rule_concession_c1',
        cefr: 'C1',
        title: 'Придаточные уступки (Despite / In spite of + Gerund)',
        category: 'Сложные союзы',
        summary: 'Предлоги уступки despite и in spite of требуют после себя существительного или герундия (-ing).',
        formula: [
          { role: 'conjunction_adv', text: 'Despite / In spite of' },
          { role: 'state_adj', text: 'being + Adjective,' },
          { role: 'person', text: 'Subject' },
          { role: 'action', text: 'Verb' }
        ],
        exampleEn: 'Despite being tired, my friend works at an office.',
        exampleRu: 'Несмотря на усталость, мой друг работает в офисе.',
        details: [
          'После despite ЗАПРЕЩЕНО ставить придаточное предложение без "the fact that".',
          'Формула: Despite + being + Adjective, [Главное предложение с прямым порядком слов].'
        ]
      }
    ];
  }

  async init() {
    this.render();
    this.bindEvents();
  }

  render() {
    const filteredRules = this.rules.filter(r => {
      const matchesCefr = this.activeCefr === 'ALL' || r.cefr === this.activeCefr;
      const matchesSearch = !this.searchQuery || 
        r.title.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        r.summary.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        r.category.toLowerCase().includes(this.searchQuery.toLowerCase());
      return matchesCefr && matchesSearch;
    });

    const cefrLevels = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1'];

    this.container.innerHTML = `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.5rem;">
          <h2 class="card-title" style="margin:0;">Грамматические правила</h2>
          <span style="font-size:0.85rem; color:var(--text-muted);">Интерактивный справочник</span>
        </div>

        <!-- Поиск -->
        <div style="margin-bottom:1rem;">
          <input 
            type="text" 
            id="ruleSearchInput" 
            class="form-control" 
            placeholder="🔍 Поиск по правилам (например: порядок слов, артикли, пассив)..." 
            value="${this.searchQuery}"
            style="width:100%; box-sizing:border-box;"
          />
        </div>

        <!-- Фильтр по CEFR -->
        <div style="display:flex; gap:0.4rem; overflow-x:auto; padding-bottom:0.5rem; margin-bottom:1.25rem;">
          ${cefrLevels.map(lvl => `
            <button 
              class="btn cefr-filter-btn ${this.activeCefr === lvl ? 'btn-primary' : 'btn-secondary'}" 
              data-cefr="${lvl}"
              style="padding:0.4rem 0.8rem; font-size:0.85rem;"
            >
              ${lvl === 'ALL' ? 'Все уровни' : lvl}
            </button>
          `).join('')}
        </div>

        <!-- Список правил -->
        <div class="rules-list" style="display:flex; flex-direction:column; gap:1.25rem;">
          ${filteredRules.length === 0 ? `
            <div style="text-align:center; padding:2rem; color:var(--text-muted);">
              По вашему запросу правил не найдено.
            </div>
          ` : filteredRules.map(rule => `
            <div class="rule-card" style="background:rgba(255,255,255,0.03); border:1px solid var(--border-color); border-radius:12px; padding:1.25rem;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.6rem; gap:0.5rem;">
                <h3 style="margin:0; font-size:1.1rem; color:var(--text-main); font-weight:600;">${rule.title}</h3>
                <span class="badge badge-${rule.cefr.toLowerCase()}">${rule.cefr}</span>
              </div>
              
              <div style="font-size:0.8rem; color:var(--primary); font-weight:600; text-transform:uppercase; margin-bottom:0.5rem; letter-spacing:0.5px;">
                ${rule.category}
              </div>

              <p style="font-size:0.95rem; line-height:1.45; margin-bottom:0.9rem; color:var(--text-muted);">
                ${rule.summary}
              </p>

              <!-- Формула слотов -->
              <div style="background:rgba(0,0,0,0.25); border-radius:8px; padding:0.75rem; margin-bottom:0.9rem;">
                <div style="font-size:0.75rem; text-transform:uppercase; color:var(--text-muted); margin-bottom:0.4rem; font-weight:bold;">
                  Схема слотов:
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:0.4rem;">
                  ${rule.formula.map(f => `
                    <span class="slot-token role-${f.role}" style="font-size:0.8rem; padding:0.25rem 0.6rem;">
                      ${f.text}
                    </span>
                  `).join('')}
                </div>
              </div>

              <!-- Пример -->
              <div style="border-left:3px solid var(--primary); padding-left:0.75rem; margin-bottom:0.9rem;">
                <div style="font-family:'Courier New', monospace; font-size:1rem; font-weight:bold; color:#38bdf8;">
                  ${rule.exampleEn}
                </div>
                <div style="font-size:0.85rem; color:var(--text-muted); margin-top:0.2rem;">
                  ${rule.exampleRu}
                </div>
              </div>

              <!-- Детали -->
              <ul style="margin:0; padding-left:1.2rem; font-size:0.85rem; color:var(--text-muted); line-height:1.5;">
                ${rule.details.map(d => `<li style="margin-bottom:0.2rem;">${d}</li>`).join('')}
              </ul>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  bindEvents() {
    // Поиск
    const searchInput = this.container.querySelector('#ruleSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this.render();
        // Сохраняем фокус и позицию курсора
        const updatedInput = this.container.querySelector('#ruleSearchInput');
        if (updatedInput) {
          updatedInput.focus();
          updatedInput.selectionStart = updatedInput.selectionEnd = updatedInput.value.length;
        }
      });
    }

    // Фильтры по CEFR
    this.container.addEventListener('click', (e) => {
      const btn = e.target.closest('.cefr-filter-btn');
      if (btn) {
        this.activeCefr = btn.dataset.cefr;
        this.render();
      }
    });
  }
}