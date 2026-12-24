/**
 * Грамматический движок: правила согласования, артиклей, падежей, предлогов и порядка слов
 */
export class GrammarEngine {
  constructor(closedClasses = {}) {
    this.closedClasses = closedClasses;
  }

  /**
   * Проверка на гласный звук для выбора неопределенного артикля a/an
   */
  isVowelSound(word) {
    if (!word) return false;
    const clean = word.toLowerCase().trim();
    // Исключения: немое h -> an
    if (/^(hour|honest|honor|heir)/i.test(clean)) return true;
    // Исключения: начальный согласный звук [j] -> a
    if (/^(university|union|unit|unique|european|use|uniform)/i.test(clean)) return false;
    return /^[aeiou]/i.test(clean);
  }

  getIndefiniteArticle(word) {
    return this.isVowelSound(word) ? 'an' : 'a';
  }

  /**
   * Преобразование местоимения в объектный падеж (Objective Case) для предлога by
   */
  getObjectivePronoun(pronoun) {
    const map = {
      'i': 'me',
      'you': 'you',
      'he': 'him',
      'she': 'her',
      'it': 'it',
      'we': 'us',
      'they': 'them'
    };
    return map[pronoun.toLowerCase()] || pronoun;
  }

  /**
   * Генерация формы 3-го лица ед. числа Present Simple (V3s)
   */
  makeThirdPersonPresent(verbWord) {
    if (verbWord.forms && verbWord.forms.v3s) {
      return verbWord.forms.v3s;
    }
    const v = verbWord.lemma.toLowerCase().trim();
    if (v === 'have') return 'has';
    if (v === 'be') return 'is';
    if (v.endsWith('y') && !/[aeiou]y$/.test(v)) {
      return v.slice(0, -1) + 'ies';
    }
    if (/(s|sh|ch|x|z|o)$/.test(v)) {
      return v + 'es';
    }
    return v + 's';
  }

  /**
   * Обработка подлежащего (Существительное / Личное местоимение)
   */
  resolvePersonToken(personWord) {
    if (!personWord) {
      return { text: 'Someone', is3rdPerson: true, subPronoun: 'he', explanation: '' };
    }
    
    const lemma = personWord.lemma.trim();
    const lower = lemma.toLowerCase();
    const isPronoun = ['i', 'you', 'he', 'she', 'it', 'we', 'they'].includes(lower);

    if (isPronoun) {
      const formatted = lower === 'i' ? 'I' : lower;
      return {
        text: formatted,
        is3rdPerson: ['he', 'she', 'it'].includes(lower),
        subPronoun: formatted,
        explanation: `Личное местоимение "${formatted}" выступает подлежащим без артиклей и определителей.`
      };
    }

    // Исключаем ложное срабатывание для существительных на -ss (boss, waitress, actress)
    const isPlural = ['children', 'people', 'men', 'women', 'police'].includes(lower) || 
      (lower.endsWith('s') && !lower.endsWith('ss') && !['boss', 'genius'].includes(lower));

    const subPronoun = ['sister', 'mother', 'girl', 'woman', 'daughter'].includes(lower)
      ? 'she'
      : (isPlural ? 'they' : 'he');

    return {
      text: `My ${lemma}`,
      is3rdPerson: !isPlural,
      subPronoun: subPronoun,
      explanation: `Исчисляемое существительное "${lemma}" требует определителя (притяжательное местоимение "My").`
    };
  }

  /**
   * Обработка глагола с учетом лица, числа и полярности (утверждение / отрицание)
   */
  resolveActionToken(actionWord, is3rdPerson, polarity = 'positive') {
    if (!actionWord) return { text: 'acts', explanation: '' };

    if (polarity === 'positive') {
      const verbForm = is3rdPerson ? this.makeThirdPersonPresent(actionWord) : actionWord.lemma;
      const expl = is3rdPerson
        ? `Подлежащее в 3-м лице ед. ч. (he/she/it), поэтому к глаголу "${actionWord.lemma}" добавлено окончание -s/-es -> "${verbForm}".`
        : `Подлежащее не 3-го лица ед. ч., поэтому глагол остаётся в базовой словарной форме V1 -> "${verbForm}".`;
      return { text: verbForm, formMastered: verbForm, explanation: expl };
    }

    if (polarity === 'negative') {
      const aux = is3rdPerson ? 'does not' : 'do not';
      return {
        text: `${aux} ${actionWord.lemma}`,
        formMastered: actionWord.lemma,
        explanation: `Отрицание в Present Simple строится через вспомогательный глагол ${aux} + инфинитив V1 "${actionWord.lemma}".`
      };
    }

    return { text: actionWord.lemma, formMastered: actionWord.lemma, explanation: '' };
  }

  /**
   * Обработка дополнения (исчисляемое / неисчисляемое / приемы пищи)
   */
  resolveObjectToken(objectWord) {
    if (!objectWord) return { text: '', explanation: '' };

    // Проверка явного флага отсутствия артикля (абстрактные существительные, еда, вещественные)
    if (objectWord.noun_meta && objectWord.noun_meta.needs_article === false) {
      return {
        text: objectWord.lemma,
        explanation: `Существительное "${objectWord.lemma}" неисчисляемое или обозначает приём пищи — артикль не требуется.`
      };
    }

    const article = this.getIndefiniteArticle(objectWord.lemma);
    return {
      text: `${article} ${objectWord.lemma}`,
      explanation: `Существительное "${objectWord.lemma}" исчисляемое в ед. числе. Требуется неопределённый артикль "${article}".`
    };
  }

  /**
   * Обработка обстоятельства места (устойчивые формы и предлоги)
   */
  resolvePlaceToken(placeWord) {
    if (!placeWord) return { text: '', explanation: '' };
    const lemma = placeWord.lemma.toLowerCase().trim();

    if (lemma === 'home') {
      return { text: 'at home', explanation: 'Устойчивое сочетание: "at home" употребляется без артикля.' };
    }
    if (lemma === 'work') {
      return { text: 'at work', explanation: 'Место работы как род деятельности: "at work" без артикля.' };
    }
    if (lemma === 'school') {
      return { text: 'at school', explanation: 'Учебное заведение: "at school" без артикля.' };
    }

    let prep = 'at';
    if (placeWord.noun_meta?.place_preps?.static?.length > 0) {
      prep = placeWord.noun_meta.place_preps.static[0];
    }

    if (placeWord.noun_meta?.needs_article === false) {
      return {
        text: `${prep} ${placeWord.lemma}`,
        explanation: `Локация "${placeWord.lemma}" употребляется с предлогом "${prep}" без артикля.`
      };
    }

    const article = this.getIndefiniteArticle(placeWord.lemma);
    return {
      text: `${prep} ${article} ${placeWord.lemma}`,
      explanation: `Для локации "${placeWord.lemma}" используется предлог места "${prep}" и неопределённый артикль "${article}".`
    };
  }

  /**
   * Обработка обстоятельства времени
   */
  resolveTimeToken(timeWord) {
    if (!timeWord) return { text: '', explanation: '' };
    if (timeWord.time_meta && timeWord.time_meta.prep !== undefined) {
      const prep = timeWord.time_meta.prep;
      const fullText = prep ? `${prep} ${timeWord.lemma}` : timeWord.lemma;
      const expl = prep
        ? `Временная конструкция требует предлога "${prep}" (${fullText}).`
        : `Слово "${timeWord.lemma}" употребляется без предлога времени.`;
      return { text: fullText, explanation: expl };
    }
    return { text: timeWord.lemma, explanation: 'Обстоятельство времени ставится в финальную позицию английского предложения.' };
  }

  /**
   * Главный компилятор предложений по шаблонам
   */
  compileSentence(template, slotWords, polarity = 'positive') {
    const tokens = [];
    const explanations = [];
    let is3rdPerson = true;
    let subjectPronoun = 'he';

    // 1. Пассивный залог B2 (Passive Voice)
    if (template.id === 'b2_passive_voice') {
      if (slotWords.object) {
        const oRes = this.resolveObjectToken(slotWords.object);
        tokens.push({ role: 'object', text: oRes.text, lemma: slotWords.object.lemma, word: slotWords.object });
        explanations.push(`В пассивном залоге объект "${slotWords.object.lemma}" выносится на позицию подлежащего.`);
      }
      if (slotWords.action) {
        const v3 = slotWords.action.forms?.v3 || (slotWords.action.lemma + 'ed');
        const beVerb = polarity === 'negative' ? 'is not' : 'is';
        tokens.push({ role: 'action', text: `${beVerb} ${v3}`, lemma: slotWords.action.lemma, word: slotWords.action });
        explanations.push(`Пассивный залог Present Simple образуется: to be (${beVerb}) + 3-я форма глагола V3 ("${v3}").`);
      }
      if (slotWords.place) {
        const plRes = this.resolvePlaceToken(slotWords.place);
        tokens.push({ role: 'place', text: plRes.text, lemma: slotWords.place.lemma, word: slotWords.place });
      }
      if (slotWords.person) {
        const isPronoun = ['i', 'you', 'he', 'she', 'it', 'we', 'they'].includes(slotWords.person.lemma.toLowerCase());
        const agentText = isPronoun 
          ? `by ${this.getObjectivePronoun(slotWords.person.lemma)}`
          : `by my ${slotWords.person.lemma}`;
        tokens.push({ role: 'person', text: agentText, lemma: slotWords.person.lemma, word: slotWords.person });
        explanations.push(`Исполнитель действия вводится предлогом "by" в объектной форме (${agentText}).`);
      }
      return this.finalizeSentence(tokens, explanations, slotWords, template, polarity);
    }

    // 2. Шаблон C1 (Уступка: Concession + Gerund)
    if (template.id === 'c1_c2_concession_despite') {
      const concessionLemma = slotWords.conjunction_adv?.lemma || 'Despite';
      tokens.push({
        role: 'conjunction_adv',
        text: concessionLemma,
        lemma: concessionLemma,
        word: slotWords.conjunction_adv || { lemma: concessionLemma, ru: 'Несмотря на' }
      });
      explanations.push(`Предлог "${concessionLemma}" начинает придаточное уступки и требует после себя герундия (being).`);

      if (slotWords.state_adj) {
        tokens.push({
          role: 'state_adj',
          text: `being ${slotWords.state_adj.lemma},`,
          lemma: slotWords.state_adj.lemma,
          word: slotWords.state_adj
        });
      }
      if (slotWords.person) {
        const pRes = this.resolvePersonToken(slotWords.person);
        is3rdPerson = pRes.is3rdPerson;
        // Сохраняем заглавную букву для местоимения 'I'
        const personText = pRes.text === 'I' ? 'I' : pRes.text.toLowerCase();
        tokens.push({ role: 'person', text: personText, lemma: slotWords.person.lemma, word: slotWords.person });
      }
      if (slotWords.action) {
        const aRes = this.resolveActionToken(slotWords.action, is3rdPerson, polarity);
        tokens.push({ role: 'action', text: aRes.text, lemma: slotWords.action.lemma, word: slotWords.action });
        explanations.push(aRes.explanation);
      }
      if (slotWords.place) {
        const plRes = this.resolvePlaceToken(slotWords.place);
        tokens.push({ role: 'place', text: plRes.text, lemma: slotWords.place.lemma, word: slotWords.place });
      }
      return this.finalizeSentence(tokens, explanations, slotWords, template, polarity);
    }

    // 3. Стандартные шаблоны (A1, A2, B1)
    if (slotWords.person) {
      const pRes = this.resolvePersonToken(slotWords.person);
      is3rdPerson = pRes.is3rdPerson;
      subjectPronoun = pRes.subPronoun || 'he';
      tokens.push({ role: 'person', text: pRes.text, lemma: slotWords.person.lemma, word: slotWords.person });
      explanations.push(pRes.explanation);
    }

    // B1: Инфинитивная связка двух глаголов (разбита на 2 независимых слота)
    if (template.id === 'b1_verb_infinitive_object') {
      if (slotWords.action_modal) {
        const modalRes = this.resolveActionToken(slotWords.action_modal, is3rdPerson, polarity);
        tokens.push({ role: 'action_modal', text: modalRes.text, lemma: slotWords.action_modal.lemma, word: slotWords.action_modal });
        explanations.push(`${modalRes.explanation} Глагол-связка соединяется со следующим действием инфинитивом.`);
      }
      if (slotWords.action) {
        tokens.push({ role: 'action', text: `to ${slotWords.action.lemma}`, lemma: slotWords.action.lemma, word: slotWords.action });
      }
    } else if (slotWords.action && template.id !== 'a2_state_reason') {
      const aRes = this.resolveActionToken(slotWords.action, is3rdPerson, polarity);
      tokens.push({ role: 'action', text: aRes.text, lemma: slotWords.action.lemma, word: slotWords.action });
      explanations.push(aRes.explanation);
    }

    // A2: Состояние и придаточное причины (State + Reason)
    if (template.id === 'a2_state_reason' && slotWords.state_adj) {
      const beVerb = slotWords.person?.lemma?.toLowerCase() === 'i' ? 'am' : (is3rdPerson ? 'is' : 'are');
      tokens.push({
        role: 'state_adj',
        text: `${beVerb} ${slotWords.state_adj.lemma} because ${subjectPronoun}`,
        lemma: slotWords.state_adj.lemma,
        word: slotWords.state_adj
      });
      explanations.push(`Конструкция состояния: to be ("${beVerb}") + "${slotWords.state_adj.lemma}", далее союз причины "because ${subjectPronoun}".`);

      if (slotWords.action) {
        const subIs3rd = ['he', 'she', 'it'].includes(subjectPronoun.toLowerCase());
        const subAction = this.resolveActionToken(slotWords.action, subIs3rd, polarity);
        tokens.push({ role: 'action', text: subAction.text, lemma: slotWords.action.lemma, word: slotWords.action });
      }
    }

    if (slotWords.object) {
      const oRes = this.resolveObjectToken(slotWords.object);
      tokens.push({ role: 'object', text: oRes.text, lemma: slotWords.object.lemma, word: slotWords.object });
      explanations.push(oRes.explanation);
    }
    if (slotWords.place) {
      const plRes = this.resolvePlaceToken(slotWords.place);
      tokens.push({ role: 'place', text: plRes.text, lemma: slotWords.place.lemma, word: slotWords.place });
      explanations.push(plRes.explanation);
    }
    if (slotWords.time) {
      const tRes = this.resolveTimeToken(slotWords.time);
      tokens.push({ role: 'time', text: tRes.text, lemma: slotWords.time.lemma, word: slotWords.time });
      explanations.push(tRes.explanation);
    }

    return this.finalizeSentence(tokens, explanations, slotWords, template, polarity);
  }

  finalizeSentence(tokens, explanations, slotWords, template, polarity) {
    let enText = tokens.map(t => t.text).join(' ');
    enText = enText.replace(/\s+,/g, ',');
    enText = enText.charAt(0).toUpperCase() + enText.slice(1);
    if (!enText.endsWith('.')) enText += '.';

    const ruText = this.generateRussianTranslation(slotWords, template, polarity);
    return {
      en: enText,
      ru: ruText,
      tokens,
      explanations: explanations.filter(Boolean)
    };
  }

  /**
   * Корректный русский перевод с учётом падежей местоимений и шаблонов
   */
  generateRussianTranslation(slotWords, template, polarity = 'positive') {
    const isNeg = polarity === 'negative';

    const getPersonRu = (personWord) => {
      if (!personWord) return 'Кто-то';
      const lower = personWord.lemma.toLowerCase();
      const pronouns = {
        'i': 'Я', 'you': 'Ты/Вы', 'he': 'Он', 'she': 'Она', 'it': 'Оно', 'we': 'Мы', 'they': 'Они'
      };
      if (pronouns[lower]) return pronouns[lower];
      return `Мой/моя ${personWord.ru || personWord.lemma}`;
    };

    const p = getPersonRu(slotWords.person);
    const a = slotWords.action ? (isNeg ? `не ${slotWords.action.ru}` : slotWords.action.ru) : 'делает';
    const o = slotWords.object ? slotWords.object.ru : '';
    const pl = slotWords.place ? `в/на (${slotWords.place.ru})` : '';
    const t = slotWords.time ? slotWords.time.ru : '';

    if (template.id === 'b2_passive_voice') {
      const verbRu = isNeg ? `не делается` : `делается/выполняется`;
      const agentRu = slotWords.person ? `кем: ${slotWords.person.ru || slotWords.person.lemma}` : 'кем-то';
      return `${o ? o.charAt(0).toUpperCase() + o.slice(1) : 'Объект'} ${verbRu} (${slotWords.action?.ru || ''}) ${pl} (${agentRu}).`;
    }

    if (template.id === 'c1_c2_concession_despite') {
      const conj = slotWords.conjunction_adv?.ru || 'Несмотря на';
      const adj = slotWords.state_adj?.ru || 'состояние';
      return `${conj} состояние (${adj}), ${p.toLowerCase()} ${a} ${pl}.`;
    }

    if (template.id === 'a2_state_reason' && slotWords.state_adj) {
      return `${p} ${slotWords.state_adj.ru}, потому что ${a} ${pl}.`;
    }

    if (template.id === 'b1_verb_infinitive_object') {
      const modalRu = slotWords.action_modal ? (isNeg ? `не ${slotWords.action_modal.ru}` : slotWords.action_modal.ru) : 'хочет';
      const actionRu = slotWords.action ? slotWords.action.ru : '';
      return `${p} ${modalRu} (${actionRu}) ${o}.`.replace(/\s+/g, ' ');
    }

    const parts = [p, a, o, pl, t].filter(Boolean);
    return parts.join(' ') + '.';
  }
}