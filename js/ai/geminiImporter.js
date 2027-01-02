/**
 * Клиент Google Gemini API с автовыбором модели и каскадным фоллбэком
 */
import { DictionaryValidator } from '../engine/validator.js';

export class GeminiImporter {
  constructor(dbInstance) {
    this.db = dbInstance;
  }

  async getApiKey() {
    return await this.db.getSetting('gemini_api_key');
  }

  async setApiKey(key) {
    await this.db.setSetting('gemini_api_key', key.trim());
  }

  async removeApiKey() {
    await this.db.removeSetting('gemini_api_key');
    await this.db.removeSetting('gemini_selected_model');
  }

  async discoverOptimalModels(apiKey) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    const res = await fetch(url);
    
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `Ошибка HTTP ${res.status}`);
    }

    const data = await res.json();
    const models = (data.models || []).filter(m => {
      const methods = m.supportedGenerationMethods || [];
      const name = m.name.toLowerCase();
      const isExcluded = /embedding|imagen|veo|tts|audio|aqa|robotics/.test(name);
      return methods.includes('generateContent') && !isExcluded;
    });

    if (models.length === 0) {
      throw new Error('У данного API-ключа нет моделей с поддержкой generateContent.');
    }

    const ranked = models.sort((a, b) => {
      const score = (m) => {
        let s = 0;
        const n = m.name.toLowerCase();
        if (n.includes('flash') && !n.includes('lite')) s += 1000;
        else if (n.includes('flash-lite')) s += 800;
        else if (n.includes('pro')) s += 600;

        if (!n.includes('exp') && !n.includes('preview')) s += 200;
        if (n.includes('2.0') || n.includes('2.5')) s += 100;
        if (n.includes('1.5')) s += 80;
        return s;
      };
      return score(b) - score(a);
    });

    return ranked.map(m => m.name.replace('models/', ''));
  }

  getContractSchema() {
    return {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          lemma: { type: "string" },
          ru: { type: "string" },
          pos: { type: "string", enum: ["noun", "verb", "adj", "adv", "prep", "conj", "pron", "phrase"] },
          cefr: { type: "string", enum: ["A1", "A2", "B1", "B2", "C1", "C2"] },
          family_root: { type: "string" },
          ipa: { type: "string" },
          forms: {
            type: "object",
            nullable: true,
            properties: {
              plural: { type: "string", nullable: true },
              v1: { type: "string", nullable: true },
              v3s: { type: "string", nullable: true },
              v2: { type: "string", nullable: true },
              v3: { type: "string", nullable: true },
              ing: { type: "string", nullable: true },
              comp: { type: "string", nullable: true },
              sup: { type: "string", nullable: true }
            }
          },
          slots: {
           type: "array",
            items: {
            type: "string",
            enum: [
            "person", "action", "action_chain",
           "object", "abstract_object", "meal",
          "place", "state_adj", "time", "manner",
          "conjunction_adv"
         ]
       }
     },
          noun_meta: {
            type: "object",
            nullable: true,
            properties: {
              countable: { type: "boolean" },
              needs_article: { type: "boolean" },
              place_preps: {
                type: "object",
                nullable: true,
                properties: {
                  static: { type: "array", items: { type: "string" } },
                  direction: { type: "array", items: { type: "string" } }
                }
              }
            }
          },
          verb_meta: {
            type: "object",
            nullable: true,
            properties: {
              transitivity: { type: "string", enum: ["transitive", "intransitive", "both"] },
              prep_patterns: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    prep: { type: "string" },
                    takes: { type: "array", items: { type: "string" } }
                  }
                }
              },
              takes_infinitive: { type: "boolean" },
              takes_gerund: { type: "boolean" }
            }
          },
          time_meta: {
            type: "object",
            nullable: true,
            properties: {
              prep: { type: "string" }
            }
          },
          example: {
            type: "object",
            nullable: true,
            properties: {
              en: { type: "string" },
              ru: { type: "string" }
            }
          }
        },
        required: ["id", "lemma", "ru", "pos", "cefr", "family_root", "slots"]
      }
    };
  }

  async convertWordPairs(wordPairs, onProgress) {
    const apiKey = await this.getApiKey();
    if (!apiKey) throw new Error('API-ключ Google Gemini не задан.');

    let models = [];
    try {
      models = await this.discoverOptimalModels(apiKey);
    } catch (e) {
      models = ['gemini-1.5-flash', 'gemini-1.5-pro'];
    }

    const savedModel = await this.db.getSetting('gemini_selected_model');
    if (savedModel && models.includes(savedModel)) {
      models = [savedModel, ...models.filter(m => m !== savedModel)];
    }

    const chunkSize = 15;
    const chunks = [];
    for (let i = 0; i < wordPairs.length; i += chunkSize) {
      chunks.push(wordPairs.slice(i, i + chunkSize));
    }

    let completedWords = 0;
    const totalWords = wordPairs.length;

    for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
      const chunk = chunks[cIdx];
      const chunkText = chunk.map(p => `${p.word} - ${p.translation}`).join('\n');
      
      let convertedChunk = null;
      let lastError = null;

      for (const model of models) {
        try {
          convertedChunk = await this.executeGeminiRequest(apiKey, model, chunkText);
          if (convertedChunk && Array.isArray(convertedChunk)) {
            break;
          }
        } catch (err) {
          lastError = err;
          console.warn(`Модель ${model} вернула ошибку: ${err.message}. Пробуем следующую...`);
        }
      }

      if (!convertedChunk) {
        throw new Error(`Не удалось обработать пакет [${cIdx + 1}/${chunks.length}]: ${lastError?.message}`);
      }

  // Валидируем и нормализуем ответ ИИ перед записью в IndexedDB
const normalizedChunk = [];
for (const w of convertedChunk) {
  const check = DictionaryValidator.validateWord(w);
  if (check.valid) {
    normalizedChunk.push(DictionaryValidator.normalizeWord(w));
  } else {
    console.warn('ИИ вернул невалидное слово, пропущено:', check.error, w);
  }
}
if (normalizedChunk.length > 0) {
  await this.db.saveWordsBatch(normalizedChunk);
}
      completedWords += chunk.length;

      if (onProgress) {
        onProgress({
          current: completedWords,
          total: totalWords,
          percent: Math.round((completedWords / totalWords) * 100)
        });
      }

      if (cIdx < chunks.length - 1) {
        await new Promise(r => setTimeout(r, 2000));
      }
    }

    return true;
  }

  async executeGeminiRequest(apiKey, modelName, wordsListText) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
    
   const prompt = `Ты профессиональный методист-лингвист. Преобразуй список английских слов/выражений с переводом в строгий JSON-массив по схеме.
Поле "id" формируй в формате {lemma}_{pos} (например: solve_verb, project_noun).
Определи CEFR (A1-C2), family_root, словоформы и слоты.

Правила слотов:
- люди/местоимения/профессии: ["person"]
- обычные глаголы: ["action"]
- want/need/plan/try/hope/like/love/prefer/refuse: ["action", "action_chain"]
- предметы и абстракции (project, problem, data, research, goal): ["object", "abstract_object"]
- еда/напитки: ["meal", "object"]
- места/локации: ["place"] + noun_meta.place_preps
- прилагательные состояния/качества: ["state_adj"]
- наречия: ["manner", "time"] или ["conjunction_adv"] для however/moreover/therefore/unless/whereas
- фразовые глаголы (deal with, look after, carry out): pos="verb", lemma = вся фраза, slots=["action"], в verb_meta.prep_patterns укажи предлог и takes=["object"] или ["place"]

Дополнительно:
- family_root = корень без изменений (compute → compute, tire → tire, care → care).
- takes_infinitive: true только для want/need/plan/try/hope/like/love/prefer/decide/manage/refuse/hate.
- prep_patterns: [] для переходных глаголов без устойчивого предлога (tire, compute, solve, achieve).

Входные слова:
${wordsListText}`;

    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: this.getContractSchema()
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `HTTP ${res.status}`);
    }

    const data = await res.json();
    const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) throw new Error('Пустой ответ от Gemini API');

    return JSON.parse(rawJson);
  }

    generateManualPrompt(wordsListText) {
    const schemaExample = JSON.stringify(this.getContractSchema(), null, 2);
    return `Действуй как профессиональный методист-лингвист английского языка.
Преобразуй следующий список слов в валидный массив JSON без лишнего текста и комментариев.
Каждый объект должен строго соответствовать структуре JSON-схемы.
Поле "id" делай в формате: {lemma}_{pos}.

КРИТИЧЕСКИ ВАЖНО — используй ТОЛЬКО эти значения для поля "slots" (whitelist):
- "person" — люди, местоимения, профессии (I, mother, teacher, doctor)
- "action" — обычные глаголы (work, read, compute, tire, care)
- "action_chain" — глаголы с инфинитивом (want, need, plan, try, hope, like, love, prefer, decide, manage, refuse, hate)
- "object" — физические предметы (book, key, car, table, apple)
- "abstract_object" — абстрактные существительные (hunger, happiness, health, research, data, success, project, problem, solution, strategy, idea, goal)
- "meal" — еда и напитки (apple, bread, water, tea, coffee, sandwich)
- "place" — места и локации (home, school, office, port, airport, city, park)
- "state_adj" — прилагательные состояния/качества (happy, tired, hungry, big, small, friendly)
- "time" — наречия и существительные времени (today, now, morning, Monday, week, always, often)
- "manner" — наречия образа действия (quickly, slowly, carefully, happily)
- "conjunction_adv" — союзы/связки (however, moreover, therefore, despite, in spite of, notwithstanding)

НЕ используй другие значения (np_head, vp_head, prep_obj, time_expr и т.п.) — они не поддерживаются приложением.

Дополнительные правила:
- Для pos="verb" обязательно заполняй verb_meta: transitivity ("transitive"|"intransitive"|"both"), prep_patterns (только для устойчивых предлогов: listen to, wait for, depend on, care about), takes_infinitive, takes_gerund.
- Для pos="noun" обязательно заполняй noun_meta: countable, needs_article, place_preps (для мест: static ["at","in"], direction ["to"]).
- Для слов времени (week, today, morning, Monday) — slots: ["time"] + time_meta.prep ("in"/"on"/"at"/"").
- family_root = корень семьи БЕЗ изменений: compute → compute (не "comput"), tire → tire (не "tir"), care → care, port → port, hunger → hunger, week → week. Для производных (tired, hungry, airport, computer) — тот же корень.
- takes_infinitive: true только для want/need/plan/try/hope/like/love/prefer/decide/manage/refuse/hate. Для help, care, tire — false.
- prep_patterns: [] для переходных глаголов без устойчивого предлога (tire, compute, solve, achieve).

JSON-СХЕМА:
${schemaExample}

СПИСОК СЛОВ ДЛЯ ОБРАБОТКИ:
${wordsListText}

ВЕРНИ ТОЛЬКО ЧИСТЫЙ JSON МАССИВ.`;
  }
}
