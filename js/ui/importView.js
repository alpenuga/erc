/**
 * Представление "Словарь и ИИ-Импорт"
 */
import { DictionaryValidator } from '../engine/validator.js';

export class ImportView {
  constructor(container, db, geminiImporter) {
    this.container = container;
    this.db = db;
    this.ai = geminiImporter;
    this.eventsBound = false;
  }

  async init() {
    await this.render();
    this.bindEvents();
  }

  async render() {
    const apiKey = (await this.ai.getApiKey()) || '';
    const selectedModel = (await this.db.getSetting('gemini_selected_model')) || 'Автоподбор (Flash)';

    this.container.innerHTML = `
      <div class="card">
        <h2 class="card-title" style="margin-top:0;">Обновление встроенных словарей</h2>
        <p style="font-size:0.9rem; color:var(--text-muted); margin-bottom:0.75rem;">
          Подтягивает новые и изменённые слова из <code>data/*.json</code> в локальную базу IndexedDB.
          Освоенные словоформы в разделе «Семьи и Словоформы» сохраняются.
        </p>

        <div id="dictStatsBox" style="font-size:0.85rem; color:var(--text-muted); margin-bottom:0.75rem; line-height:1.55;">
          Загрузка статистики…
        </div>

        <div class="btn-group">
          <button id="dictSyncBtn" class="btn btn-primary">🔄 Обновить встроенные словари</button>
          <button id="dictResetBtn" class="btn btn-secondary">🧹 Пересобрать словарь из встроенных</button>
          <button id="dictClearCacheBtn" class="btn btn-secondary">♻️ Сбросить кэш SW и перезагрузить</button>
        </div>

        <div id="dictSyncStatus" style="margin-top:0.75rem; font-size:0.85rem; color:var(--text-muted);"></div>
      </div>

      <div class="card">
        <h2 class="card-title">Google Gemini API: Настройка</h2>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:1rem;">
          Ключ хранится <strong>исключительно в вашем браузере</strong> (IndexedDB). Запросы отправляются напрямую в Google API.
        </p>

        <div class="form-group">
          <label class="form-label">API-ключ Google Gemini:</label>
          <div style="display:flex; gap:0.5rem;">
            <input type="password" id="apiKeyInput" class="form-input" placeholder="AIzaSy..." value="${apiKey}">
            <button id="toggleKeyVisibility" class="btn btn-secondary" title="Показать/Скрыть ключ">👁️</button>
            <button id="saveKeyBtn" class="btn btn-primary">Сохранить</button>
            ${apiKey ? `<button id="deleteKeyBtn" class="btn btn-secondary" style="color:#ef4444;" title="Удалить ключ">🗑️</button>` : ''}
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; font-size:0.85rem;">
          <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener" style="color:var(--accent); text-decoration:underline;">
            Получить бесплатный API-ключ в Google AI Studio ↗
          </a>
          <button id="discoverModelsBtn" class="btn btn-secondary" style="font-size:0.8rem; padding:0.4rem 0.8rem;">
            🔍 Проверить ключ и подобрать модель
          </button>
        </div>

        <div id="modelStatusBox" class="explanation-box" style="margin-top:0.75rem; display:${apiKey ? 'block' : 'none'};">
          Активная модель: <strong id="activeModelLabel">${selectedModel}</strong>
          <div id="modelsDropdownContainer" style="margin-top:0.5rem;" class="hidden">
            <label class="form-label">Сменить модель вручную:</label>
            <select id="modelSelect" class="form-select"></select>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title">Импорт пар слов (ИИ-разметка слотов)</h3>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:0.75rem;">
          Вставьте список вида <code>слово - перевод</code> (по одной паре на строку). ИИ автоматически сформирует слоты, словоформы, CEFR и словарные семьи.
        </p>

        <div class="form-group">
          <textarea id="plainWordsInput" class="form-textarea" rows="5" placeholder="shop - магазин&#10;ice-cream - мороженое&#10;worker - работник"></textarea>
        </div>

        <div class="btn-group">
          <button id="startAiConvertBtn" class="btn btn-primary">
            🚀 Конвертировать через Gemini API
          </button>
          <button id="copyPromptBtn" class="btn btn-secondary">
            📋 Скопировать промпт (для ChatGPT / Claude)
          </button>
        </div>

        <div id="importProgressBox" class="hidden" style="margin-top:1rem;">
          <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:0.25rem;">
            <span id="progressStatusText">Обработка пакетов...</span>
            <span id="progressPercent">0%</span>
          </div>
          <div style="background-color:var(--bg-card); border-radius:9999px; height:8px; overflow:hidden;">
            <div id="progressBarFill" style="background-color:var(--primary); height:100%; width:0%; transition:width 0.3s ease;"></div>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title">Прямой импорт JSON</h3>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:0.75rem;">
          Вставка готового JSON-массива по контракту схемы или загрузка .json файла:
        </p>
        <div class="form-group">
          <input type="file" id="jsonFileInput" accept=".json" class="form-input" style="margin-bottom:0.5rem;">
          <textarea id="jsonTextInput" class="form-textarea" rows="4" placeholder='[ { "id": "word_pos", "lemma": "...", ... } ]'></textarea>
        </div>
        <button id="importJsonBtn" class="btn btn-secondary">Импортировать JSON</button>
      </div>

      <div class="card">
  <h3 class="card-title">Экспорт словарей по уровням</h3>
  <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:0.75rem;">
    Выгружает текущую базу (включая импортированные слова) в JSON-файл по группам CEFR.
    Файл можно вставить в <code>data/starter_*.json</code> на GitHub.
  </p>
  <div class="btn-group">
    <button id="exportA" class="btn btn-secondary">📤 Экспорт A1–A2</button>
    <button id="exportB" class="btn btn-secondary">📤 Экспорт B1–B2</button>
    <button id="exportC" class="btn btn-secondary">📤 Экспорт C1–C2</button>
  </div>
  <div id="exportStatus" style="margin-top:0.75rem; font-size:0.85rem; color:var(--text-muted);"></div>
</div>
    `;

    await this.renderDictionaryStats();
  }

  async renderDictionaryStats() {
    const box = this.container.querySelector('#dictStatsBox');
    if (!box) return;

    try {
      const stats = await this.db.getDictionaryStats();

      const cefrStr = Object.entries(stats.byCefr || {})
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}: ${v}`)
        .join(' · ') || '—';

      const lastSync = stats.lastSync
        ? new Date(stats.lastSync).toLocaleString()
        : 'ещё не синхронизировалось';

      const filesStr = (stats.loadedFiles || [])
        .map(f => {
          const name = f.url.split('/').pop();
          return f.skipped ? `${name} (нет файла)` : name;
        })
        .join(', ') || '—';

      box.innerHTML = `
        <div><strong>Всего слов:</strong> ${stats.wordsCount} (${cefrStr})</div>
        <div><strong>Освоено словоформ:</strong> ${stats.masteredCount}</div>
        <div><strong>Версия словаря:</strong> ${stats.version || '—'} · <strong>Обновлено:</strong> ${lastSync}</div>
        <div><strong>Файлы:</strong> ${filesStr}</div>
      `;
    } catch (e) {
      box.textContent = 'Не удалось получить статистику: ' + e.message;
    }
  }

  bindEvents() {
    if (this.eventsBound) return;
    this.eventsBound = true;

    this.container.addEventListener('click', async (e) => {
    if (e.target.closest('#exportA')) { await this.exportDictionaryByGroup('A'); return; }
if (e.target.closest('#exportB')) { await this.exportDictionaryByGroup('B'); return; }
if (e.target.closest('#exportC')) { await this.exportDictionaryByGroup('C'); return; }
      // ===== Синхронизация словарей =====
      if (e.target.closest('#dictSyncBtn')) {
        const btn = e.target.closest('#dictSyncBtn');
        const status = this.container.querySelector('#dictSyncStatus');
        btn.disabled = true;
        status.textContent = 'Синхронизация…';
        try {
          const res = await this.db.syncBuiltInDictionaries({
            force: true,
            onProgress: ({ stage, url, index, total, count }) => {
              if (stage === 'fetch') {
                status.textContent = `Загрузка ${index + 1}/${total}: ${url}`;
              } else if (stage === 'save') {
                status.textContent = `Сохранение ${count ?? ''} слов…`;
              }
            }
          });
          status.textContent = res.upToDate
            ? 'Словарь уже актуален.'
            : `Готово: добавлено ${res.added}, обновлено ${res.updated}` +
              (res.errors?.length ? `, предупреждений: ${res.errors.length}` : '');
          if (res.errors?.length) console.warn(res.errors);
          await this.renderDictionaryStats();
          window.dispatchEvent(new CustomEvent('erc-dictionary-updated', { detail: res }));
        } catch (err) {
          status.textContent = 'Ошибка: ' + err.message;
        } finally {
          btn.disabled = false;
        }
        return;
      }

      if (e.target.closest('#dictResetBtn')) {
        if (!confirm('Удалить текущий список слов и залить встроенные словари заново? Пользовательские импортированные слова будут удалены. Освоенные словоформы сохранятся.')) {
          return;
        }
        const btn = e.target.closest('#dictResetBtn');
        const status = this.container.querySelector('#dictSyncStatus');
        btn.disabled = true;
        status.textContent = 'Пересборка словаря…';
        try {
          const res = await this.db.resetDictionaryToBuiltIn();
          status.textContent = `Пересобрано: добавлено ${res.added}, обновлено ${res.updated}`;
          await this.renderDictionaryStats();
          window.dispatchEvent(new CustomEvent('erc-dictionary-updated', { detail: res }));
        } catch (err) {
          status.textContent = 'Ошибка: ' + err.message;
        } finally {
          btn.disabled = false;
        }
        return;
      }

      if (e.target.closest('#dictClearCacheBtn')) {
        const btn = e.target.closest('#dictClearCacheBtn');
        const status = this.container.querySelector('#dictSyncStatus');
        btn.disabled = true;
        status.textContent = 'Очистка кэша и обновление Service Worker…';
        try {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
          }
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.update().catch(() => {})));
          }
        } catch (err) {
          console.warn(err);
        }
        window.location.reload();
        return;
      }

      // ===== Gemini API =====
      if (e.target.id === 'saveKeyBtn') {
        const key = this.container.querySelector('#apiKeyInput').value;
        if (!key) return alert('Введите API-ключ.');
        await this.ai.setApiKey(key);
        alert('API-ключ надёжно сохранён в локальной базе данных.');
        await this.render();
        return;
      }

      if (e.target.id === 'deleteKeyBtn') {
        if (confirm('Удалить сохранённый API-ключ из браузера?')) {
          await this.ai.removeApiKey();
          await this.render();
        }
        return;
      }

      if (e.target.id === 'toggleKeyVisibility') {
        const inp = this.container.querySelector('#apiKeyInput');
        inp.type = inp.type === 'password' ? 'text' : 'password';
        return;
      }

      if (e.target.id === 'discoverModelsBtn') {
        const key = this.container.querySelector('#apiKeyInput').value;
        if (!key) return alert('Сначала укажите API-ключ.');
        try {
          const models = await this.ai.discoverOptimalModels(key);
          const dropdown = this.container.querySelector('#modelSelect');
          dropdown.innerHTML = models.map(m => `<option value="${m}">${m}</option>`).join('');
          this.container.querySelector('#modelsDropdownContainer').classList.remove('hidden');
          this.container.querySelector('#activeModelLabel').textContent = models[0];
          await this.db.setSetting('gemini_selected_model', models[0]);
          alert(`Успешно! Найдено ${models.length} подходящих моделей. Оптимальная: ${models[0]}`);
        } catch (err) {
          alert('Ошибка при проверке ключа: ' + err.message);
        }
        return;
      }

      if (e.target.id === 'startAiConvertBtn') {
        const text = this.container.querySelector('#plainWordsInput').value.trim();
        if (!text) return alert('Введите список слов.');

        const pairs = this.parsePairs(text);
        if (pairs.length === 0) return alert('Не удалось распознать пары "слово - перевод".');

        const progressBox = this.container.querySelector('#importProgressBox');
        const fill = this.container.querySelector('#progressBarFill');
        const pText = this.container.querySelector('#progressPercent');
        const statusText = this.container.querySelector('#progressStatusText');

        progressBox.classList.remove('hidden');

        try {
          await this.ai.convertWordPairs(pairs, (prog) => {
            fill.style.width = `${prog.percent}%`;
            pText.textContent = `${prog.percent}%`;
            statusText.textContent = `Обработано ${prog.current} из ${prog.total} слов...`;
          });
          alert('Все слова успешно размечены, объединены в словарные семьи и добавлены в словарь!');
          this.container.querySelector('#plainWordsInput').value = '';
          progressBox.classList.add('hidden');
          await this.renderDictionaryStats();
        } catch (err) {
          alert('Ошибка конвертации: ' + err.message);
          progressBox.classList.add('hidden');
        }
        return;
      }

      if (e.target.id === 'copyPromptBtn') {
        const text = this.container.querySelector('#plainWordsInput').value.trim();
        if (!text) return alert('Сначала введите список слов в поле выше.');
        const prompt = this.ai.generateManualPrompt(text);
        await navigator.clipboard.writeText(prompt);
        alert('Промпт со схемой скопирован! Вставьте его в любой ИИ-чат, а ответ скопируйте в поле прямого импорта JSON.');
        return;
      }

      if (e.target.id === 'importJsonBtn') {
        const text = this.container.querySelector('#jsonTextInput').value.trim();
        if (!text) return alert('Вставьте JSON текст.');
        try {
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed) ? parsed : [parsed];
          const normalized = [];

          for (const item of list) {
            const val = DictionaryValidator.validateWord(item);
            if (!val.valid) throw new Error(val.error);
            normalized.push(DictionaryValidator.normalizeWord(item));
          }

          await this.db.saveWordsBatch(normalized);
          alert(`Успешно импортировано ${normalized.length} слов!`);
          this.container.querySelector('#jsonTextInput').value = '';
          await this.renderDictionaryStats();
          window.dispatchEvent(new CustomEvent('erc-dictionary-updated', { detail: { added: normalized.length } }));
        } catch (err) {
          alert('Ошибка валидации JSON: ' + err.message);
        }
        return;
      }
    });

    this.container.addEventListener('change', async (e) => {
      if (e.target.id === 'modelSelect') {
        const selected = e.target.value;
        await this.db.setSetting('gemini_selected_model', selected);
        this.container.querySelector('#activeModelLabel').textContent = selected;
      }

      if (e.target.id === 'jsonFileInput') {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (evt) => {
            this.container.querySelector('#jsonTextInput').value = evt.target.result;
          };
          reader.readAsText(file);
        }
      }
    });
  }

  parsePairs(rawText) {
    const lines = rawText.split('\n');
    const result = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const match = trimmed.match(/^(.+?)\s*(?:\s+[-—]\s+|[;\t])\s*(.+)$/);
      if (match) {
        result.push({
          word: match[1].trim(),
          translation: match[2].trim()
        });
      } else {
        const parts = trimmed.split(/[-—;\t]/);
        if (parts.length >= 2) {
          result.push({
            word: parts[0].trim(),
            translation: parts.slice(1).join(' ').trim()
          });
        }
      }
    }
    return result;
  }

async exportDictionaryByGroup(group) {
  const status = this.container.querySelector('#exportStatus');
  const cefrMap = { A: ['A1', 'A2'], B: ['B1', 'B2'], C: ['C1', 'C2'] };
  const allowed = cefrMap[group] || [];
  try {
    const all = await this.db.getAllWords();
    const filtered = all
      .filter(w => allowed.includes((w.cefr || '').toUpperCase()))
      .sort((a, b) => (a.lemma || '').localeCompare(b.lemma || ''));

    const json = JSON.stringify(filtered, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `starter_${group.toLowerCase()}_export.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (status) status.textContent = `Экспортировано ${filtered.length} слов (${group}). Файл скачан.`;
  } catch (err) {
    if (status) status.textContent = 'Ошибка экспорта: ' + err.message;
   }
  }
}