/**
 * Грамматический движок: правила согласования, артиклей, предлогов и литературного русского перевода
 */
export class GrammarEngine {
  constructor(closedClasses = {}) {
    this.closedClasses = closedClasses;
  }

  isVowelSound(word) {
    if (!word) return false;
    const clean = word.toLowerCase().trim();
    if (/^(hour|honest|honor|heir)/i.test(clean)) return true;
    if (/^(university|union|unit|unique|european|use|uniform)/i.test(clean)) return false;
    return /^[aeiou]/i.test(clean);
  }

  getIndefiniteArticle(word) {
    return this.isVowelSound(word) ? 'an' : 'a';
  }

  getObjectivePronoun(pronoun) {
    const map = {
      'i': 'me', 'you': 'you', 'he': 'him', 'she': 'her', 'it': 'it', 'we': 'us', 'they': 'them'
    };
    return map[pronoun.toLowerCase()] || pronoun;
  }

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
        explanation: `Личное местоимение "${formatted}" выступает подлежащим без артиклей.`
      };
    }

    const isPlural = ['children', 'people', 'men', 'women'].includes(lower) ||
      (lower.endsWith('s') && !lower.endsWith('ss') && !['boss'].includes(lower));

    const subPronoun = ['sister', 'mother', 'girl', 'woman', 'daughter'].includes(lower)
      ? 'she'
      : (isPlural ? 'they' : 'he');

    return {
      text: `My ${lemma}`,
      is3rdPerson: !isPlural,
      subPronoun: subPronoun,
      explanation: `Исчисляемое существительное "${lemma}" требует определителя (притяжательное "My").`
    };
  }

  resolveActionToken(actionWord, is3rdPerson, polarity = 'positive') {
    if (!actionWord) return { text: 'acts', explanation: '' };

    if (polarity === 'positive') {
      const verbForm = is3rdPerson ? this.makeThirdPersonPresent(actionWord) : actionWord.lemma;
      const expl = is3rdPerson
        ? `Подлежащее в 3-м лице ед. ч., поэтому к глаголу "${actionWord.lemma}" добавлено окончание -s/-es -> "${verbForm}".`
        : `Подлежащее не 3-го лица ед. ч., поэтому глагол остаётся в базовой форме V1 -> "${verbForm}".`;
      return { text: verbForm, formMastered: verbForm, explanation: expl };
    }

    if (polarity === 'negative') {
      const aux = is3rdPerson ? 'does not' : 'do not';
      return {
        text: `${aux} ${actionWord.lemma}`,
        formMastered: actionWord.lemma,
        explanation: `Отрицание в Present Simple: вспомогательный глагол ${aux} + инфинитив V1 "${actionWord.lemma}".`
      };
    }

    return { text: actionWord.lemma, formMastered: actionWord.lemma, explanation: '' };
  }

  resolveObjectToken(objectWord) {
    if (!objectWord) return { text: '', explanation: '' };

    if (objectWord.noun_meta && objectWord.noun_meta.needs_article === false) {
      return {
        text: objectWord.lemma,
        explanation: `Существительное "${objectWord.lemma}" неисчисляемое / приём пищи — артикль не требуется.`
      };
    }

    const article = this.getIndefiniteArticle(objectWord.lemma);
    return {
      text: `${article} ${objectWord.lemma}`,
      explanation: `Существительное "${objectWord.lemma}" исчисляемое в ед. числе. Требуется артикль "${article}".`
    };
  }

  resolvePlaceToken(placeWord) {
    if (!placeWord) return { text: '', explanation: '' };
    const lemma = placeWord.lemma.toLowerCase().trim();

    if (lemma === 'home') {
      return { text: 'at home', explanation: 'Устойчивое сочетание: "at home" употребляется без артикля.' };
    }
    if (lemma === 'work') {
      return { text: 'at work', explanation: 'Место работы: "at work" без артикля.' };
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
    return { text: timeWord.lemma, explanation: 'Обстоятельство времени замыкает структуру предложения.' };
  }

  compileSentence(template, slotWords, polarity = 'positive') {
    const tokens = [];
    const explanations = [];
    let is3rdPerson = true;
    let subjectPronoun = 'he';

    // 1. Пассив B2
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
        explanations.push(`Пассивный залог образуется: to be (${beVerb}) + 3-я форма глагола V3 ("${v3}").`);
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
        explanations.push(`Исполнитель действия вводится предлогом "by" (${agentText}).`);
      }
      return this.finalizeSentence(tokens, explanations, slotWords, template, polarity);
    }

    // 2. Уступка C1
    if (template.id === 'c1_c2_concession_despite') {
      const concessionLemma = slotWords.conjunction_adv?.lemma || 'Despite';
      tokens.push({
        role: 'conjunction_adv',
        text: concessionLemma,
        lemma: concessionLemma,
        word: slotWords.conjunction_adv || { lemma: concessionLemma, ru: 'Несмотря на' }
      });
      explanations.push(`Предлог "${concessionLemma}" требует после себя герундия (being).`);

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

    if (template.id === 'b1_verb_infinitive_object') {
      if (slotWords.action_modal) {
        const modalRes = this.resolveActionToken(slotWords.action_modal, is3rdPerson, polarity);
        tokens.push({ role: 'action_modal', text: modalRes.text, lemma: slotWords.action_modal.lemma, word: slotWords.action_modal });
        explanations.push(`${modalRes.explanation} Глагол связывается со следующим действием частицей to.`);
      }
      if (slotWords.action) {
        tokens.push({ role: 'action', text: `to ${slotWords.action.lemma}`, lemma: slotWords.action.lemma, word: slotWords.action });
      }
    } else if (slotWords.action && template.id !== 'a2_state_reason') {
      const aRes = this.resolveActionToken(slotWords.action, is3rdPerson, polarity);
      tokens.push({ role: 'action', text: aRes.text, lemma: slotWords.action.lemma, word: slotWords.action });
      explanations.push(aRes.explanation);
    }

    // A2: Состояние + Причина — теперь по отдельным токенам
    if (template.id === 'a2_state_reason' && slotWords.state_adj) {
      const beVerb = slotWords.person?.lemma?.toLowerCase() === 'i'
        ? 'am'
        : (is3rdPerson ? 'is' : 'are');

      tokens.push({
        role: 'state_adj',
        text: `${beVerb} ${slotWords.state_adj.lemma}`,
        lemma: slotWords.state_adj.lemma,
        word: slotWords.state_adj
      });

      tokens.push({
        role: 'conjunction',
        text: 'because',
        lemma: 'because',
        word: { lemma: 'because', ru: 'потому что' }
      });

      tokens.push({
        role: 'subject_clause',
        text: subjectPronoun,
        lemma: subjectPronoun,
        word: { lemma: subjectPronoun, ru: '' }
      });

      explanations.push(
        `Состояние: to be ("${beVerb}") + "${slotWords.state_adj.lemma}". ` +
        `Союз "because" вводит придаточное с подлежащим "${subjectPronoun}".`
      );

      if (slotWords.action) {
        const subIs3rd = ['he', 'she', 'it'].includes(subjectPronoun.toLowerCase());
        const subAction = this.resolveActionToken(slotWords.action, subIs3rd, polarity);
        tokens.push({
          role: 'action',
          text: subAction.text,
          lemma: slotWords.action.lemma,
          word: slotWords.action
        });
        explanations.push(subAction.explanation);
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
   * Интеллектуальный синтез естественного русского перевода
   */
  generateRussianTranslation(slotWords, template, polarity = 'positive') {
    const isNeg = polarity === 'negative';
    const person = slotWords.person;
    const pLemma = person?.lemma?.toLowerCase() || '';

    let pRu = 'Кто-то';
    let pGender = 'm';
    let pPersonNum = '3s';

    const pronounMap = {
      'i': { text: 'Я', num: '1s' },
      'you': { text: 'Ты', num: '2s' },
      'he': { text: 'Он', num: '3s', gender: 'm' },
      'she': { text: 'Она', num: '3s', gender: 'f' },
      'it': { text: 'Оно', num: '3s', gender: 'n' },
      'we': { text: 'Мы', num: '1pl' },
      'they': { text: 'Они', num: '3pl' }
    };

    if (pronounMap[pLemma]) {
      pRu = pronounMap[pLemma].text;
      pPersonNum = pronounMap[pLemma].num;
      if (pronounMap[pLemma].gender) pGender = pronounMap[pLemma].gender;
    } else if (person) {
      const femWords = ['sister', 'mother', 'daughter', 'woman', 'girl'];
      const isFem = femWords.includes(pLemma);
      pGender = isFem ? 'f' : 'm';
      const myPrefix = isFem ? 'Моя' : 'Мой';
      pRu = `${myPrefix} ${person.ru || person.lemma}`;
      pPersonNum = '3s';
    }

    const conjugateRuVerb = (actionWord) => {
      if (!actionWord) return 'делает';
      const lemma = actionWord.lemma?.toLowerCase();

      const verbTable = {
        'drink': { '1s': 'пью', '2s': 'пьёшь', '3s': 'пьёт', '3pl': 'пьют', '1pl': 'пьём' },
        'eat': { '1s': 'ем', '2s': 'ешь', '3s': 'ест', '3pl': 'едят', '1pl': 'едим' },
        'work': { '1s': 'работаю', '2s': 'работаешь', '3s': 'работает', '3pl': 'работают', '1pl': 'работаем' },
        'read': { '1s': 'читаю', '2s': 'читаешь', '3s': 'читает', '3pl': 'читают', '1pl': 'читаем' },
        'learn': { '1s': 'учу', '2s': 'учишь', '3s': 'учит', '3pl': 'учат', '1pl': 'учим' },
        'study': { '1s': 'изучаю', '2s': 'изучаешь', '3s': 'изучает', '3pl': 'изучают', '1pl': 'изучаем' },
        'need': { '1s': 'нуждаюсь в', '2s': 'нуждаешься в', '3s': 'нуждается в', '3pl': 'нуждаются в', '1pl': 'нуждаемся в' },
        'want': { '1s': 'хочу', '2s': 'хочешь', '3s': 'хочет', '3pl': 'хотят', '1pl': 'хотим' },
        'plan': { '1s': 'планирую', '2s': 'планируешь', '3s': 'планирует', '3pl': 'планируют', '1pl': 'планируем' },
        'like': { '1s': 'люблю', '2s': 'любишь', '3s': 'любит', '3pl': 'любят', '1pl': 'любим' },
        'live': { '1s': 'живу', '2s': 'живёшь', '3s': 'живёт', '3pl': 'живут', '1pl': 'живём' },
        'cook': { '1s': 'готовлю', '2s': 'готовишь', '3s': 'готовит', '3pl': 'готовят', '1pl': 'готовим' },
        'see': { '1s': 'вижу', '2s': 'видишь', '3s': 'видит', '3pl': 'видят', '1pl': 'видим' },
        'buy': { '1s': 'покупаю', '2s': 'покупаешь', '3s': 'покупает', '3pl': 'покупают', '1pl': 'покупаем' },
        'open': { '1s': 'открываю', '2s': 'открываешь', '3s': 'открывает', '3pl': 'открывают', '1pl': 'открываем' },
        'close': { '1s': 'закрываю', '2s': 'закрываешь', '3s': 'закрывает', '3pl': 'закрывают', '1pl': 'закрываем' },
        'teach': { '1s': 'преподаю', '2s': 'преподаёшь', '3s': 'преподаёт', '3pl': 'преподают', '1pl': 'преподаём' },
        'speak': { '1s': 'говорю', '2s': 'говоришь', '3s': 'говорит', '3pl': 'говорят', '1pl': 'говорим' },
        'listen': { '1s': 'слушаю', '2s': 'слушаешь', '3s': 'слушает', '3pl': 'слушают', '1pl': 'слушаем' },
        'watch': { '1s': 'смотрю', '2s': 'смотришь', '3s': 'смотрит', '3pl': 'смотрят', '1pl': 'смотрим' },
        'write': { '1s': 'пишу', '2s': 'пишешь', '3s': 'пишет', '3pl': 'пишут', '1pl': 'пишем' },
        'drive': { '1s': 'вожу', '2s': 'водишь', '3s': 'водит', '3pl': 'водят', '1pl': 'водим' },
        'pay': { '1s': 'плачу', '2s': 'платишь', '3s': 'платит', '3pl': 'платят', '1pl': 'платим' },
        'meet': { '1s': 'встречаю', '2s': 'встречаешь', '3s': 'встречает', '3pl': 'встречают', '1pl': 'встречаем' },
        'walk': { '1s': 'гуляю', '2s': 'гуляешь', '3s': 'гуляет', '3pl': 'гуляют', '1pl': 'гуляем' },
        'run': { '1s': 'бегаю', '2s': 'бегаешь', '3s': 'бегает', '3pl': 'бегают', '1pl': 'бегаем' },
        'sleep': { '1s': 'сплю', '2s': 'спишь', '3s': 'спит', '3pl': 'спят', '1pl': 'спим' },
        'help': { '1s': 'помогаю', '2s': 'помогаешь', '3s': 'помогает', '3pl': 'помогают', '1pl': 'помогаем' },
        'play': { '1s': 'играю', '2s': 'играешь', '3s': 'играет', '3pl': 'играют', '1pl': 'играем' },
        'finish': { '1s': 'заканчиваю', '2s': 'заканчиваешь', '3s': 'заканчивает', '3pl': 'заканчивают', '1pl': 'заканчиваем' },
        'start': { '1s': 'начинаю', '2s': 'начинаешь', '3s': 'начинает', '3pl': 'начинают', '1pl': 'начинаем' },
        'prefer': { '1s': 'предпочитаю', '2s': 'предпочитаешь', '3s': 'предпочитает', '3pl': 'предпочитают', '1pl': 'предпочитаем' },
        'try': { '1s': 'пытаюсь', '2s': 'пытаешься', '3s': 'пытается', '3pl': 'пытаются', '1pl': 'пытаемся' }
      };

      if (verbTable[lemma] && verbTable[lemma][pPersonNum]) {
        const form = verbTable[lemma][pPersonNum];
        return isNeg ? `не ${form}` : form;
      }

      let ruBase = actionWord.ru || actionWord.lemma;
      if (ruBase.includes('/')) ruBase = ruBase.split('/')[0].trim();
      if (ruBase.endsWith('ть')) {
        ruBase = ruBase.slice(0, -2) + (pPersonNum === '3s' ? 'ет' : 'ут');
      }
      return isNeg ? `не ${ruBase}` : ruBase;
    };

    const declinePlace = (placeWord) => {
      if (!placeWord) return '';
      const lemma = placeWord.lemma?.toLowerCase();
      const placeMap = {
        'home': 'дома',
        'work': 'на работе',
        'school': 'в школе',
        'office': 'в офисе',
        'park': 'в парке',
        'hospital': 'в больнице',
        'kitchen': 'на кухне',
        'gym': 'в зале',
        'library': 'в библиотеке',
        'cafe': 'в кафе',
        'restaurant': 'в ресторане',
        'room': 'в комнате',
        'flat': 'в квартире',
        'shop': 'в магазине',
        'university': 'в университете',
        'supermarket': 'в супермаркете',
        'hotel': 'в отеле',
        'bank': 'в банке',
        'airport': 'в аэропорту',
        'station': 'на станции',
        'city': 'в городе'
      };
      if (placeMap[lemma]) return placeMap[lemma];
      return `в (${placeWord.ru || placeWord.lemma})`;
    };

    const declineObject = (objectWord, isNeed = false) => {
      if (!objectWord) return '';
      const lemma = objectWord.lemma?.toLowerCase();
      const objMap = {
        'coffee': 'кофе',
        'tea': 'чай',
        'water': 'воду',
        'milk': 'молоко',
        'apple': 'яблоко',
        'breakfast': 'завтрак',
        'lunch': 'обед',
        'dinner': 'ужин',
        'book': 'книгу',
        'car': 'машину',
        'computer': 'компьютер',
        'shop': isNeed ? 'магазине' : 'магазин',
        'apartment': isNeed ? 'квартире' : 'квартиру',
        'help': isNeed ? 'помощи' : 'помощь',
        'bread': 'хлеб',
        'sandwich': 'сэндвич',
        'pizza': 'пиццу',
        'meat': 'мясо',
        'cheese': 'сыр',
        'fruit': 'фрукты',
        'letter': 'письмо',
        'newspaper': 'газету',
        'ticket': 'билет',
        'phone': 'телефон',
        'key': 'ключ',
        'bag': 'сумку',
        'money': 'деньги'
      };
      return objMap[lemma] || (objectWord.ru || objectWord.lemma);
    };

    const declineTime = (timeWord) => {
      if (!timeWord) return '';
      const lemma = timeWord.lemma?.toLowerCase();
      const timeMap = {
        'monday': 'в понедельник',
        'friday': 'в пятницу',
        'sunday': 'в воскресенье',
        'morning': 'утром',
        'afternoon': 'днём',
        'evening': 'вечером',
        'night': 'ночью',
        'today': 'сегодня',
        'now': 'сейчас',
        'yesterday': 'вчера',
        'tomorrow': 'завтра',
        'the weekend': 'на выходных',
        'always': 'всегда',
        'often': 'часто',
        'sometimes': 'иногда',
        'never': 'никогда',
        'every day': 'каждый день'
      };
      return timeMap[lemma] || (timeWord.ru || timeWord.lemma);
    };

    if (template.id === 'b2_passive_voice') {
      const o = declineObject(slotWords.object);
      const pl = declinePlace(slotWords.place);
      const agent = pLemma === 'i' ? 'мной' : (pLemma === 'he' ? 'им' : (pLemma === 'she' ? 'ей' : pRu.toLowerCase()));
      const v = isNeg ? 'не делается' : 'создаётся/делается';
      return `${o ? o.charAt(0).toUpperCase() + o.slice(1) : 'Объект'} ${v} ${pl} (${agent}).`;
    }

    if (template.id === 'c1_c2_concession_despite') {
      const adj = slotWords.state_adj?.ru || 'усталость';
      const a = conjugateRuVerb(slotWords.action);
      const pl = declinePlace(slotWords.place);
      return `Несмотря на состояние (${adj}), ${pRu.toLowerCase()} ${a} ${pl}.`;
    }

    if (template.id === 'a2_state_reason' && slotWords.state_adj) {
      const adj = (slotWords.state_adj.ru || 'рад').toLowerCase();
      const a = conjugateRuVerb(slotWords.action);
      const pl = declinePlace(slotWords.place);
      return `${pRu} — ${adj}, потому что ${a} ${pl}.`;
    }

    if (template.id === 'b1_verb_infinitive_object') {
      const modal = conjugateRuVerb(slotWords.action_modal);
      const actionRu = slotWords.action?.ru || '';
      const o = declineObject(slotWords.object);
      return `${pRu} ${modal} ${actionRu} ${o}.`;
    }

    const a = conjugateRuVerb(slotWords.action);
    const isNeedVerb = slotWords.action?.lemma?.toLowerCase() === 'need';
    const o = declineObject(slotWords.object, isNeedVerb);
    const pl = declinePlace(slotWords.place);
    const t = declineTime(slotWords.time);

    const parts = [pRu, a, o, pl, t].filter(Boolean);
    return parts.join(' ') + '.';
  }
}