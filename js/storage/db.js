/**
 * IndexedDB Wrapper для English RuleCraft
 * + синхронизация встроенных словарей (A1–A2, B1–B2, C1–C2)
 * + дедупликация слов по lemma + pos
 */
import { DictionaryValidator } from '../engine/validator.js';

const DB_NAME = 'EnglishRuleCraftDB';
const DB_VERSION = 1;

const FALLBACK_DICT_FILES = [
  './data/starter_a1_a2.json',
  './data/starter_b1_b2.json',
  './data/starter_c1_c2.json'
];
const DICT_MANIFEST_URL = './data/dictionaries.json';

const lemmaPosKey = (lemma, pos) =>
  `${String(lemma || '').toLowerCase().trim()}|${String(pos || '').toLowerCase().trim()}`;

class StorageDB {
  constructor() {
    this.db = null;
  }

  async init() {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains('words')) {
          const wordStore = db.createObjectStore('words', { keyPath: 'id' });
          wordStore.createIndex('family_root', 'family_root', { unique: false });
          wordStore.createIndex('pos', 'pos', { unique: false });
          wordStore.createIndex('cefr', 'cefr', { unique: false });
          wordStore.createIndex('slots', 'slots', { multiEntry: true });
        }

        if (!db.objectStoreNames.contains('mastered_forms')) {
          db.createObjectStore('mastered_forms', { keyPath: 'form_key' });
        }

        if (!db.objectStoreNames.contains('history')) {
          const histStore = db.createObjectStore('history', { keyPath: 'id', autoIncrement: true });
          histStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };

      request.onsuccess = async (event) => {
        this.db = event.target.result;
        try {
          await this.initDictionaries();
        } catch (e) {
          console.warn('Ошибка инициализации словарей:', e);
        }
        resolve(this.db);
      };

      request.onerror = (event) => {
        reject('Ошибка при инициализации IndexedDB: ' + event.target.error);
      };
    });
  }

  // ======================= СЛОВАРИ =======================

  async initDictionaries() {
    const count = await this.getWordsCount();

    if (count === 0) {
      await this.syncBuiltInDictionaries({ force: true });
    } else {
      this.autoCheckUpdatesInBackground();
    }
  }

  async autoCheckUpdatesInBackground() {
    try {
      const check = await this.checkBuiltInUpdates();
      if (check.changed) {
        const res = await this.syncBuiltInDictionaries({ force: true });
        console.info('Словарь автоматически обновлён:', res);
        window.dispatchEvent(new CustomEvent('erc-dictionary-updated', { detail: res }));
      }
    } catch (e) {
      console.debug('Автопроверка словаря пропущена:', e.message);
    }
  }

  normalizeWordSafe(rawWord) {
    if (!rawWord || typeof rawWord !== 'object') return null;
    const check = DictionaryValidator.validateWord(rawWord);
    if (!check.valid) {
      console.warn('Пропущено слово:', check.error);
      return null;
    }
    return DictionaryValidator.normalizeWord(rawWord);
  }

  async getBuiltInDictionaryManifest() {
    try {
      const res = await fetch(`${DICT_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.files) && data.files.length > 0) {
          return {
            version: data.version || 'manifest',
            files: data.files
          };
        }
      }
    } catch (_) {}

    return {
      version: 'fallback',
      files: FALLBACK_DICT_FILES
    };
  }

  async getFileFingerprint(url) {
    try {
      const res = await fetch(`${url}?t=${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store'
      });
      if (!res.ok) return { exists: false, fingerprint: null };
      const fp = [
        res.headers.get('etag') || '',
        res.headers.get('last-modified') || '',
        res.headers.get('content-length') || ''
      ].join('|');
      return { exists: true, fingerprint: fp || null };
    } catch (_) {
      return { exists: false, fingerprint: null };
    }
  }

  async checkBuiltInUpdates() {
    const manifest = await this.getBuiltInDictionaryManifest();
    const savedVersion = await this.getSetting('dict_version');
    const savedFingerprints = (await this.getSetting('dict_fingerprints')) || {};

    if (savedVersion !== manifest.version) {
      return { changed: true, reason: 'version', manifest };
    }

    const newFingerprints = {};
    let changed = false;

    for (const url of manifest.files) {
      const fp = await this.getFileFingerprint(url);
      if (!fp.exists) continue;
      newFingerprints[url] = fp.fingerprint;
      if (savedFingerprints[url] !== fp.fingerprint) changed = true;
    }

    const savedKeys = Object.keys(savedFingerprints);
    const newKeys = Object.keys(newFingerprints);
    if (newKeys.length > savedKeys.length) changed = true;

    return {
      changed,
      reason: changed ? 'fingerprint' : null,
      manifest,
      fingerprints: newFingerprints
    };
  }

  async fetchDictionaryFile(url) {
    const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
    if (res.status === 404) {
      return { skipped: true, words: [], errors: [] };
    }
    if (!res.ok) {
      throw new Error(`Не удалось загрузить ${url} (${res.status})`);
    }
    const raw = await res.json();
    if (!Array.isArray(raw)) {
      throw new Error(`Файл ${url} должен содержать JSON-массив`);
    }

    const words = [];
    const errors = [];
    for (const item of raw) {
      const normalized = this.normalizeWordSafe(item);
      if (normalized) words.push(normalized);
      else errors.push(`Некорректное слово в ${url}: ${item?.lemma || 'без lemma'}`);
    }
    return { skipped: false, words, errors };
  }

  async syncBuiltInDictionaries({ force = false, onProgress = null } = {}) {
    const manifest = await this.getBuiltInDictionaryManifest();

    if (!force) {
      const check = await this.checkBuiltInUpdates();
      if (!check.changed) {
        return {
          upToDate: true,
          added: 0,
          updated: 0,
          skipped: 0,
          errors: [],
          files: manifest.files
        };
      }
    }

    const wordsMap = new Map();
    const errors = [];
    const loadedFiles = [];
    const fingerprints = {};

    for (let i = 0; i < manifest.files.length; i++) {
      const url = manifest.files[i];
      if (onProgress) onProgress({ stage: 'fetch', url, index: i, total: manifest.files.length });

      try {
        const fp = await this.getFileFingerprint(url);
        if (!fp.exists) {
          loadedFiles.push({ url, skipped: true });
          continue;
        }
        fingerprints[url] = fp.fingerprint;

        const { skipped, words, errors: fileErrors } = await this.fetchDictionaryFile(url);
        loadedFiles.push({ url, skipped });
        errors.push(...fileErrors);

        for (const w of words) {
          if (w && w.id) wordsMap.set(w.id, w);
        }
      } catch (e) {
        errors.push(`${url}: ${e.message}`);
      }
    }

    const words = Array.from(wordsMap.values());
    if (onProgress) onProgress({ stage: 'save', count: words.length });

    const { added, updated } = await this.upsertWordsBatch(words);

    await this.setSetting('dict_version', manifest.version);
    await this.setSetting('dict_fingerprints', fingerprints);
    await this.setSetting('dict_last_sync', Date.now());
    await this.setSetting('dict_loaded_files', loadedFiles);

    return {
      upToDate: false,
      added,
      updated,
      skipped: words.length - added - updated,
      total: words.length,
      errors,
      files: manifest.files
    };
  }

  async resetDictionaryToBuiltIn(onProgress = null) {
    await this.clearWords();
    await this.removeSetting('dict_version');
    await this.removeSetting('dict_fingerprints');
    return this.syncBuiltInDictionaries({ force: true, onProgress });
  }

  // ---------- Дедупликация по lemma + pos ----------

  /**
   * Поиск слова по паре lemma + pos (без учёта регистра и пробелов).
   * Возвращает первую найденную запись или null.
   */
  async findWordByLemmaPos(lemma, pos) {
    const all = await this.getAllWords();
    const key = lemmaPosKey(lemma, pos);
    return all.find(w => lemmaPosKey(w.lemma, w.pos) === key) || null;
  }

  /**
   * Upsert для встроенных словарей.
   * Если в базе уже есть слово с тем же lemma + pos (даже с другим id),
   * обновляем его, сохраняя существующий id и пользовательские поля.
   */
  async upsertWordsBatch(words) {
    if (!Array.isArray(words) || words.length === 0) {
      return { added: 0, updated: 0 };
    }

    const existingWords = await this.getAllWords();
    const byId = new Map(existingWords.map(w => [w.id, w]));
    const byLemmaPos = new Map();
    for (const w of existingWords) {
      const key = lemmaPosKey(w.lemma, w.pos);
      if (!byLemmaPos.has(key)) byLemmaPos.set(key, w);
    }

    let added = 0;
    let updated = 0;

    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['words'], 'readwrite');
      const store = tx.objectStore('words');

      for (const word of words) {
        if (!word || !word.id || !word.lemma || !word.pos) continue;

        const key = lemmaPosKey(word.lemma, word.pos);
        const byIdMatch = byId.get(word.id);
        const byLemmaMatch = byLemmaPos.get(key);
        const existing = byIdMatch || byLemmaMatch;

        if (existing) {
          const merged = { ...existing, ...word, id: existing.id };
          store.put(merged);
          byId.set(existing.id, merged);
          byLemmaPos.set(key, merged);
          updated++;
        } else {
          store.put(word);
          byId.set(word.id, word);
          byLemmaPos.set(key, word);
          added++;
        }
      }

      tx.oncomplete = () => resolve({ added, updated });
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Импорт из Gemini / JSON / ручного ввода.
   * Дедупликация по lemma + pos: если слово уже есть, обновляется
   * (id существующей записи сохраняется, пользовательские поля не теряются).
   */
  async saveWordsBatch(words) {
    try {
      if (!Array.isArray(words) || words.length === 0) return false;

      const existingWords = await this.getAllWords();
      const byId = new Map(existingWords.map(w => [w.id, w]));
      const byLemmaPos = new Map();
      for (const w of existingWords) {
        const key = lemmaPosKey(w.lemma, w.pos);
        if (!byLemmaPos.has(key)) byLemmaPos.set(key, w);
      }

      return await new Promise((resolve, reject) => {
        const tx = this.db.transaction(['words'], 'readwrite');
        const store = tx.objectStore('words');
        let saved = 0;

        for (const raw of words) {
          const word = this.normalizeWordSafe(raw);
          if (!word || !word.id || !word.lemma || !word.pos) continue;

          const key = lemmaPosKey(word.lemma, word.pos);
          const byIdMatch = byId.get(word.id);
          const byLemmaMatch = byLemmaPos.get(key);
          const existing = byIdMatch || byLemmaMatch;

          if (existing) {
            const merged = { ...existing, ...word, id: existing.id };
            store.put(merged);
            byId.set(existing.id, merged);
            byLemmaPos.set(key, merged);
          } else {
            store.put(word);
            byId.set(word.id, word);
            byLemmaPos.set(key, word);
          }
          saved++;
        }

        tx.oncomplete = () => resolve(saved > 0);
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.error('saveWordsBatch error:', err);
      throw err;
    }
  }

  async clearWords() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['words'], 'readwrite');
      tx.objectStore('words').clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async getWordsCount() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['words'], 'readonly');
      const req = tx.objectStore('words').count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => reject(req.error);
    });
  }

  async getDictionaryStats() {
    const [words, mastered] = await Promise.all([
      this.getAllWords(),
      this.getMasteredForms()
    ]);

    const byCefr = {};
    const byPos = {};
    for (const w of words) {
      const c = (w.cefr || 'A1').toUpperCase();
      byCefr[c] = (byCefr[c] || 0) + 1;
      const p = w.pos || 'other';
      byPos[p] = (byPos[p] || 0) + 1;
    }

    return {
      wordsCount: words.length,
      masteredCount: mastered.length,
      byCefr,
      byPos,
      lastSync: await this.getSetting('dict_last_sync'),
      version: await this.getSetting('dict_version'),
      loadedFiles: (await this.getSetting('dict_loaded_files')) || []
    };
  }

  // ======================= ОСТАЛЬНЫЕ МЕТОДЫ =======================

  async getAllWords() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['words'], 'readonly');
      const req = tx.objectStore('words').getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getWordsBySlot(slotName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['words'], 'readonly');
      const store = tx.objectStore('words');
      const index = store.index('slots');
      const req = index.getAll(slotName);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async recordMasteredForm(formKey, lemma, familyRoot, cefr) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['mastered_forms'], 'readwrite');
      tx.objectStore('mastered_forms').put({
        form_key: formKey.toLowerCase().trim(),
        lemma,
        family_root: familyRoot,
        cefr,
        mastered_at: Date.now()
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async getMasteredForms() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['mastered_forms'], 'readonly');
      const req = tx.objectStore('mastered_forms').getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getSetting(key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['settings'], 'readonly');
      const req = tx.objectStore('settings').get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  }

  async setSetting(key, value) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['settings'], 'readwrite');
      tx.objectStore('settings').put({ key, value });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async removeSetting(key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['settings'], 'readwrite');
      tx.objectStore('settings').delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const db = new StorageDB();
