/**
 * IndexedDB Wrapper для English RuleCraft
 */
const DB_NAME = 'EnglishRuleCraftDB';
const DB_VERSION = 1;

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

        // Хранилище слов
        if (!db.objectStoreNames.contains('words')) {
          const wordStore = db.createObjectStore('words', { keyPath: 'id' });
          wordStore.createIndex('family_root', 'family_root', { unique: false });
          wordStore.createIndex('pos', 'pos', { unique: false });
          wordStore.createIndex('cefr', 'cefr', { unique: false });
          wordStore.createIndex('slots', 'slots', { multiEntry: true });
        }

        // Освоенные словоформы
        if (!db.objectStoreNames.contains('mastered_forms')) {
          db.createObjectStore('mastered_forms', { keyPath: 'form_key' });
        }

        // История построенных предложений
        if (!db.objectStoreNames.contains('history')) {
          const histStore = db.createObjectStore('history', { keyPath: 'id', autoIncrement: true });
          histStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // Настройки (API-ключ Gemini, выбранная модель)
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };

      request.onsuccess = async (event) => {
        this.db = event.target.result;
        await this.seedStarterWordsIfEmpty();
        resolve(this.db);
      };

      request.onerror = (event) => {
        reject('Ошибка при инициализации IndexedDB: ' + event.target.error);
      };
    });
  }

  async seedStarterWordsIfEmpty() {
    const count = await this.getWordsCount();
    if (count === 0) {
      try {
        const res = await fetch('./data/starter_a1_a2.json');
        const starterWords = await res.json();
        await this.saveWordsBatch(starterWords);
      } catch (e) {
        console.error('Не удалось загрузить начальный словарь:', e);
      }
    }
  }

  async saveWordsBatch(words) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['words'], 'readwrite');
      const store = tx.objectStore('words');
      for (const word of words) {
        store.put(word);
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async getAllWords() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['words'], 'readonly');
      const store = tx.objectStore('words');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getWordsCount() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['words'], 'readonly');
      const store = tx.objectStore('words');
      const req = store.count();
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
      const store = tx.objectStore('mastered_forms');
      store.put({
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
      const store = tx.objectStore('mastered_forms');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getSetting(key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['settings'], 'readonly');
      const store = tx.objectStore('settings');
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  }

  async setSetting(key, value) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['settings'], 'readwrite');
      const store = tx.objectStore('settings');
      store.put({ key, value });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async removeSetting(key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['settings'], 'readwrite');
      const store = tx.objectStore('settings');
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const db = new StorageDB();
