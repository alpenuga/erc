/**
 * Валидатор и нормализатор словарных единиц
 */
export class DictionaryValidator {
  static validateWord(word) {
    if (!word || typeof word !== 'object') {
      return { valid: false, error: 'Слово должно быть JSON-объектом' };
    }

    const requiredFields = ['lemma', 'ru', 'pos', 'cefr', 'family_root', 'slots'];
    for (const f of requiredFields) {
      if (!word[f]) {
        return { valid: false, error: `Отсутствует обязательное поле: "${f}" в слове "${word.lemma || 'неизвестно'}"` };
      }
    }

    const pos = String(word.pos).toLowerCase().trim();
    const allowedPos = ['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'phrase'];
    if (!allowedPos.includes(pos)) {
      return { valid: false, error: `Недопустимая часть речи "${word.pos}" для слова ${word.lemma}` };
    }

    const cefr = String(word.cefr).toUpperCase().trim();
    const allowedCefr = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    if (!allowedCefr.includes(cefr)) {
      return { valid: false, error: `Недопустимый уровень CEFR "${word.cefr}" для слова ${word.lemma}` };
    }

    if (!Array.isArray(word.slots) || word.slots.length === 0) {
  return { valid: false, error: `Массив slots не может быть пустым для слова ${word.lemma}` };
}

const allowedSlots = [
  'person', 'action', 'action_chain',
  'object', 'abstract_object', 'meal',
  'place', 'state_adj', 'time', 'manner',
  'conjunction_adv'
];
const badSlots = word.slots.filter(s => !allowedSlots.includes(s));
if (badSlots.length > 0) {
  return { valid: false, error: `Недопустимые slots [${badSlots.join(', ')}] для слова ${word.lemma}` };
}

return { valid: true };
  }

  static normalizeWord(rawWord) {
    const pos = String(rawWord.pos).toLowerCase().trim();
    const lemma = String(rawWord.lemma).trim();
    const slug = lemma.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

    return {
      id: rawWord.id || `${slug}_${pos}`,
      lemma: lemma,
      ru: String(rawWord.ru).trim(),
      pos: pos,
      cefr: String(rawWord.cefr).toUpperCase().trim(),
      family_root: (rawWord.family_root || slug.split('_')[0] || lemma).toLowerCase().trim(),
      ipa: rawWord.ipa || '',
      forms: {
        plural: rawWord.forms?.plural || null,
        v1: rawWord.forms?.v1 || (pos === 'verb' ? lemma : null),
        v3s: rawWord.forms?.v3s || null,
        v2: rawWord.forms?.v2 || null,
        v3: rawWord.forms?.v3 || null,
        ing: rawWord.forms?.ing || null,
        comp: rawWord.forms?.comp || null,
        sup: rawWord.forms?.sup || null
      },
      slots: Array.isArray(rawWord.slots)
        ? rawWord.slots
        : (rawWord.slots ? [rawWord.slots] : []),
      noun_meta: rawWord.noun_meta || null,
      verb_meta: rawWord.verb_meta || null,
      time_meta: rawWord.time_meta || null,
      example: rawWord.example || { en: '', ru: '' }
    };
  }
}