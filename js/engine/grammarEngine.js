/**
 * Грамматический движок: правила согласования, артиклей, предлогов,
 * направления (to/from), частотных наречий и литературного русского перевода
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
    if (v.startsWith('have ')) return 'has ' + v.slice(5);
    if (v === 'be') return 'is';
    if (v.endsWith('y') && !/[aeiou]y$/.test(v)) {
      return v.slice(0, -1) + 'ies';
    }
    if (/(s|sh|ch|x|z|o)$/.test(v)) {
      return v + 'es';
    }
    return v + 's';
  }

  isFrequencyAdverb(word) {
  if (!word) return false;
  const l = (word.lemma || '').toLowerCase().trim();
  return ['always', 'usually', 'often', 'sometimes', 'seldom', 'rarely', 'never', 'regularly'].includes(l);
}

  getDirectionalPrep(actionWord) {
    if (!actionWord) return null;
    const patterns = actionWord.verb_meta?.prep_patterns || [];
    const match = patterns.find(p =>
      Array.isArray(p.takes) &&
      p.takes.includes('place') &&
      ['to', 'from'].includes((p.prep || '').toLowerCase())
    );
    return match ? match.prep.toLowerCase() : null;
  }

  cleanRu(text) {
    if (!text) return '';
    return String(text)
      .split('/')[0]
      .replace(/\([^)]*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  isProfession(lemma) {
    const l = (lemma || '').toLowerCase().trim();
    return [
      'teacher', 'doctor', 'nurse', 'driver', 'chef', 'waiter', 'cashier',
      'engineer', 'scientist', 'artist', 'musician', 'manager', 'worker', 'student'
    ].includes(l);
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

    const femNouns = ['sister', 'mother', 'girl', 'woman', 'daughter', 'nurse', 'grandmother', 'aunt', 'wife'];
    const subPronoun = femNouns.includes(lower)
      ? 'she'
      : (isPlural ? 'they' : 'he');

    if (this.isProfession(lower)) {
      return {
        text: `The ${lemma}`,
        is3rdPerson: !isPlural,
        subPronoun: subPronoun,
        explanation: `Профессия/роль "${lemma}" в общем значении употребляется с определителем "The" (или "a/an").`
      };
    }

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

  resolveObjectToken(objectWord, actionWord = null) {
    if (!objectWord) return { text: '', explanation: '' };

    const lemmaLower = objectWord.lemma.toLowerCase().trim();
    const actionLemma = (actionWord?.lemma || '').toLowerCase().trim();

    if (lemmaLower === 'television' && actionLemma === 'watch') {
      return {
        text: 'television',
        explanation: 'Устойчивое сочетание: "watch television" употребляется без артикля.'
      };
    }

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

  resolvePlaceToken(placeWord, actionWord = null) {
    if (!placeWord) return { text: '', explanation: '' };
    const lemma = placeWord.lemma.toLowerCase().trim();
    const dirPrep = this.getDirectionalPrep(actionWord);

    if (dirPrep === 'to') {
      if (lemma === 'home') {
        return { text: 'home', explanation: 'Устойчивое сочетание: "go home" без предлога "to".' };
      }
      if (['work', 'school', 'university', 'bed'].includes(lemma)) {
        return {
          text: `to ${lemma}`,
          explanation: `Направление к месту "${lemma}" употребляется без артикля: "to ${lemma}".`
        };
      }
      if (placeWord.noun_meta?.needs_article === false) {
        return {
          text: `to ${lemma}`,
          explanation: `Направление: "to ${lemma}" без артикля.`
        };
      }
      const article = this.getIndefiniteArticle(lemma);
      return {
        text: `to ${article} ${lemma}`,
        explanation: `Направление к локации "${lemma}": "to ${article} ${lemma}".`
      };
    }

    if (dirPrep === 'from') {
      if (lemma === 'home') {
        return { text: 'from home', explanation: 'Исходная точка: "from home".' };
      }
      if (['work', 'school', 'university'].includes(lemma)) {
        return {
          text: `from ${lemma}`,
          explanation: `Исходная точка: "from ${lemma}" без артикля.`
        };
      }
      if (placeWord.noun_meta?.needs_article === false) {
        return { text: `from ${lemma}`, explanation: `Исходная точка: "from ${lemma}".` };
      }
      const article = this.getIndefiniteArticle(lemma);
      return {
        text: `from ${article} ${lemma}`,
        explanation: `Исходная точка: "from ${article} ${lemma}".`
      };
    }

    if (lemma === 'home') {
      return { text: 'at home', explanation: 'Устойчивое сочетание: "at home" употребляется без артикля.' };
    }
    if (lemma === 'work') {
      return { text: 'at work', explanation: 'Место работы: "at work" без артикля.' };
    }
    if (lemma === 'school') {
      return { text: 'at school', explanation: 'Учебное заведение: "at school" без артикля.' };
    }
    if (lemma === 'kitchen') {
      return { text: 'in the kitchen', explanation: 'Устойчивое сочетание: "in the kitchen".' };
    }
    if (lemma === 'beach') {
      return { text: 'on a beach', explanation: 'С локацией "beach" используется предлог "on".' };
    }

    let prep = 'at';
    if (placeWord.noun_meta?.place_preps?.static?.length > 0) {
      prep = placeWord.noun_meta.place_preps.static[0];
    }

    if (placeWord.noun_meta?.needs_article === false) {
      return {
        text: `${prep} ${lemma}`,
        explanation: `Локация "${lemma}" употребляется с предлогом "${prep}" без артикля.`
      };
    }

    const article = this.getIndefiniteArticle(lemma);
    return {
      text: `${prep} ${article} ${lemma}`,
      explanation: `Для локации "${lemma}" используется предлог места "${prep}" и неопределённый артикль "${article}".`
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
        const oRes = this.resolveObjectToken(slotWords.object, slotWords.action);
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
        const plRes = this.resolvePlaceToken(slotWords.place, slotWords.action);
        tokens.push({ role: 'place', text: plRes.text, lemma: slotWords.place.lemma, word: slotWords.place });
      }
      if (slotWords.person) {
        const pLemma = slotWords.person.lemma.toLowerCase();
        const isPronoun = ['i', 'you', 'he', 'she', 'it', 'we', 'they'].includes(pLemma);
        let agentText;
        if (isPronoun) {
          agentText = `by ${this.getObjectivePronoun(pLemma)}`;
        } else if (this.isProfession(pLemma)) {
          agentText = `by the ${pLemma}`;
        } else {
          agentText = `by my ${pLemma}`;
        }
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
        const plRes = this.resolvePlaceToken(slotWords.place, slotWords.action);
        tokens.push({ role: 'place', text: plRes.text, lemma: slotWords.place.lemma, word: slotWords.place });
      }
      return this.finalizeSentence(tokens, explanations, slotWords, template, polarity);
    }

    // 3. Стандартные шаблоны
    if (slotWords.person) {
      const pRes = this.resolvePersonToken(slotWords.person);
      is3rdPerson = pRes.is3rdPerson;
      subjectPronoun = pRes.subPronoun || 'he';
      tokens.push({ role: 'person', text: pRes.text, lemma: slotWords.person.lemma, word: slotWords.person });
      explanations.push(pRes.explanation);
    }

    // A1: Человек + be + adjective
    if (template.id === 'a1_sv_quality' && slotWords.state_adj) {
      const beVerb = slotWords.person?.lemma?.toLowerCase() === 'i'
        ? 'am'
        : (is3rdPerson ? 'is' : 'are');
      const beNeg = polarity === 'negative' ? `${beVerb} not` : beVerb;

      tokens.push({
        role: 'state_adj',
        text: `${beNeg} ${slotWords.state_adj.lemma}`,
        lemma: slotWords.state_adj.lemma,
        word: slotWords.state_adj
      });

      explanations.push(`Глагол-связка to be ("${beNeg}") + прилагательное "${slotWords.state_adj.lemma}".`);
      return this.finalizeSentence(tokens, explanations, slotWords, template, polarity);
    }

    let timeHandled = false;
    const isFreqTime = this.isFrequencyAdverb(slotWords.time);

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
      if ((template.id === 'a1_svpt_basic' || template.id === 'a1_svo_time') && isFreqTime) {
        const freq = slotWords.time.lemma.toLowerCase();
        const verbForm = is3rdPerson ? this.makeThirdPersonPresent(slotWords.action) : slotWords.action.lemma;
        let text;
        if (freq === 'never') {
          text = `never ${verbForm}`;
          explanations.push(`Наречие "never" стоит перед смысловым глаголом и само выражает отрицание: "never ${verbForm}".`);
        } else if (polarity === 'negative') {
          const aux = is3rdPerson ? 'does not' : 'do not';
          text = `${aux} ${freq} ${slotWords.action.lemma}`;
          explanations.push(`Отрицание с частотным наречием: ${aux} + ${freq} + инфинитив "${slotWords.action.lemma}".`);
        } else {
          text = `${freq} ${verbForm}`;
          explanations.push(`Частотное наречие "${freq}" в Present Simple ставится перед смысловым глаголом: "${freq} ${verbForm}".`);
        }
        tokens.push({ role: 'action', text, lemma: slotWords.action.lemma, word: slotWords.action });
        timeHandled = true;
      } else {
        const aRes = this.resolveActionToken(slotWords.action, is3rdPerson, polarity);
        tokens.push({ role: 'action', text: aRes.text, lemma: slotWords.action.lemma, word: slotWords.action });
        explanations.push(aRes.explanation);
      }
    }

    // A2: Состояние + Причина
    if (template.id === 'a2_state_reason' && slotWords.state_adj) {
      const beVerb = slotWords.person?.lemma?.toLowerCase() === 'i'
        ? 'am'
        : (is3rdPerson ? 'is' : 'are');
      const beNeg = polarity === 'negative' ? `${beVerb} not` : beVerb;

      tokens.push({
        role: 'state_adj',
        text: `${beNeg} ${slotWords.state_adj.lemma}`,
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
        `Состояние: to be ("${beNeg}") + "${slotWords.state_adj.lemma}". ` +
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
      const oRes = this.resolveObjectToken(slotWords.object, slotWords.action);
      tokens.push({ role: 'object', text: oRes.text, lemma: slotWords.object.lemma, word: slotWords.object });
      explanations.push(oRes.explanation);
    }
    if (slotWords.place) {
      const plRes = this.resolvePlaceToken(slotWords.place, slotWords.action);
      tokens.push({ role: 'place', text: plRes.text, lemma: slotWords.place.lemma, word: slotWords.place });
      explanations.push(plRes.explanation);
    }
    if (slotWords.time && !timeHandled) {
      const tRes = this.resolveTimeToken(slotWords.time);
      tokens.push({ role: 'time', text: tRes.text, lemma: slotWords.time.lemma, word: slotWords.time });
      explanations.push(tRes.explanation);
    }

    return this.finalizeSentence(tokens, explanations, slotWords, template, polarity);
  }

  finalizeSentence(tokens, explanations, slotWords, template, polarity) {
    if (tokens.length > 0 && tokens[0].text) {
      const first = tokens[0].text;
      tokens[0].text = first.charAt(0).toUpperCase() + first.slice(1);
    }

    let enText = tokens.map(t => t.text).join(' ');
    enText = enText.replace(/\s+,/g, ',');
    if (enText) {
      enText = enText.charAt(0).toUpperCase() + enText.slice(1);
    }
    if (!enText.endsWith('.')) enText += '.';

    let ruText = this.generateRussianTranslation(slotWords, template, polarity);
    if (ruText) {
      ruText = ruText.charAt(0).toUpperCase() + ruText.slice(1);
    }

    return {
      en: enText,
      ru: ruText,
      tokens,
      explanations: explanations.filter(Boolean)
    };
  }

  generateRussianTranslation(slotWords, template, polarity = 'positive') {
    const isNeg = polarity === 'negative';
    const person = slotWords.person;
    const pLemma = person?.lemma?.toLowerCase() || '';

    let pRu = 'Кто-то';
    let pGender = 'm';
    let pPersonNum = '3s';

    const pronounMap = {
      'i': { text: 'Я', num: '1s', gender: 'm' },
      'you': { text: 'Ты', num: '2s', gender: 'm' },
      'he': { text: 'Он', num: '3s', gender: 'm' },
      'she': { text: 'Она', num: '3s', gender: 'f' },
      'it': { text: 'Оно', num: '3s', gender: 'n' },
      'we': { text: 'Мы', num: '1pl', gender: 'pl' },
      'they': { text: 'Они', num: '3pl', gender: 'pl' }
    };

    const pluralRuMap = {
      'children': 'Мои дети',
      'people': 'Люди',
      'men': 'Мужчины',
      'women': 'Женщины'
    };

    if (pronounMap[pLemma]) {
      pRu = pronounMap[pLemma].text;
      pPersonNum = pronounMap[pLemma].num;
      pGender = pronounMap[pLemma].gender || 'm';
    } else if (pluralRuMap[pLemma]) {
      pRu = pluralRuMap[pLemma];
      pPersonNum = '3pl';
      pGender = 'pl';
    } else if (person) {
      const femWords = ['sister', 'mother', 'daughter', 'woman', 'girl', 'grandmother', 'aunt', 'wife', 'nurse'];
      const isFem = femWords.includes(pLemma);
      pGender = isFem ? 'f' : 'm';
      if (this.isProfession(pLemma)) {
        pRu = this.cleanRu(person.ru || person.lemma);
      } else {
        const myPrefix = isFem ? 'Моя' : 'Мой';
        pRu = `${myPrefix} ${this.cleanRu(person.ru || person.lemma)}`;
      }
      pPersonNum = '3s';
    }

    const dativeMap = {
      'i': 'Мне', 'you': 'Тебе', 'he': 'Ему', 'she': 'Ей', 'it': 'Ему', 'we': 'Нам', 'they': 'Им',
      'mother': 'Моей матери', 'father': 'Моему отцу', 'parent': 'Моему родителю',
      'sister': 'Моей сестре', 'brother': 'Моему брату', 'son': 'Моему сыну',
      'daughter': 'Моей дочери', 'child': 'Моему ребёнку', 'friend': 'Моему другу',
      'neighbor': 'Моему соседу',
      'teacher': 'Учителю', 'doctor': 'Врачу', 'nurse': 'Медсестре', 'driver': 'Водителю',
      'chef': 'Повару', 'waiter': 'Официанту', 'cashier': 'Кассиру', 'engineer': 'Инженеру',
      'scientist': 'Учёному', 'artist': 'Художнику', 'musician': 'Музыканту',
      'manager': 'Менеджеру', 'worker': 'Работнику', 'student': 'Студенту'
    };
    const dativePerson = dativeMap[pLemma] || pRu;

    let subjectPronounRu = pRu;
    if (pronounMap[pLemma]) {
      subjectPronounRu = pronounMap[pLemma].text;
    } else if (pluralRuMap[pLemma]) {
      subjectPronounRu = pluralRuMap[pLemma];
    } else if (person) {
      subjectPronounRu = pPersonNum === '3pl' ? 'Они' : (pGender === 'f' ? 'Она' : 'Он');
    }

    const adjRuMap = {
      'hungry': { m: 'голоден', f: 'голодна', n: 'голодно', pl: 'голодны' },
      'tired': { m: 'устал', f: 'устала', n: 'устало', pl: 'устали' },
      'happy': { m: 'счастлив', f: 'счастлива', n: 'счастливо', pl: 'счастливы' },
      'unhappy': { m: 'несчастлив', f: 'несчастлива', n: 'несчастливо', pl: 'несчастливы' },
      'sad': { m: 'грустен', f: 'грустна', n: 'грустно', pl: 'грустны' },
      'busy': { m: 'занят', f: 'занята', n: 'занято', pl: 'заняты' },
      'ready': { m: 'готов', f: 'готова', n: 'готово', pl: 'готовы' },
      'thirsty': { '1s': 'хочу пить', '2s': 'хочешь пить', '1pl': 'хотим пить', m: 'хочет пить', f: 'хочет пить', n: 'хочет пить', pl: 'хотят пить' },
      'friendly': { m: 'дружелюбен', f: 'дружелюбна', n: 'дружелюбно', pl: 'дружелюбны' },
      'healthy': { m: 'здоров', f: 'здорова', n: 'здорово', pl: 'здоровы' },
      'unhealthy': { m: 'нездоров', f: 'нездорова', n: 'нездорово', pl: 'нездоровы' },
      'careful': { m: 'осторожен', f: 'осторожна', n: 'осторожно', pl: 'осторожны' },
      'big': { m: 'большой', f: 'большая', n: 'большое', pl: 'большие' },
      'small': { m: 'маленький', f: 'маленькая', n: 'маленькое', pl: 'маленькие' },
      'good': { m: 'хороший', f: 'хорошая', n: 'хорошее', pl: 'хорошие' },
      'bad': { m: 'плохой', f: 'плохая', n: 'плохое', pl: 'плохие' },
      'new': { m: 'новый', f: 'новая', n: 'новое', pl: 'новые' },
      'old': { m: 'старый', f: 'старая', n: 'старое', pl: 'старые' },
      'fast': { m: 'быстрый', f: 'быстрая', n: 'быстрое', pl: 'быстрые' },
      'slow': { m: 'медленный', f: 'медленная', n: 'медленное', pl: 'медленные' },
      'easy': { m: 'лёгок', f: 'легка', n: 'легко', pl: 'легки' },
      'difficult': { m: 'труден', f: 'трудна', n: 'трудно', pl: 'трудны' },
      'interesting': { m: 'интересен', f: 'интересна', n: 'интересно', pl: 'интересны' },
      'boring': { m: 'скучен', f: 'скучна', n: 'скучно', pl: 'скучны' },
      'expensive': { m: 'дорог', f: 'дорога', n: 'дорого', pl: 'дороги' },
      'cheap': { m: 'дёшев', f: 'дешева', n: 'дёшево', pl: 'дешевы' },
      'clean': { m: 'чист', f: 'чиста', n: 'чисто', pl: 'чисты' },
      'dirty': { m: 'грязен', f: 'грязна', n: 'грязно', pl: 'грязны' },
      'quiet': { m: 'тих', f: 'тиха', n: 'тихо', pl: 'тихи' },
      'safe': { m: 'безопасен', f: 'безопасна', n: 'безопасно', pl: 'безопасны' },
      'dangerous': { m: 'опасен', f: 'опасна', n: 'опасно', pl: 'опасны' },
      'strong': { m: 'силён', f: 'сильна', n: 'сильно', pl: 'сильны' },
      'weak': { m: 'слаб', f: 'слаба', n: 'слабо', pl: 'слабы' },
      'kind': { m: 'добр', f: 'добра', n: 'добро', pl: 'добры' },
      'polite': { m: 'вежлив', f: 'вежлива', n: 'вежливо', pl: 'вежливы' },
      'full': { m: 'сыт', f: 'сыта', n: 'сыто', pl: 'сыты' },
      'young': { m: 'молод', f: 'молода', n: 'молодо', pl: 'молоды' },
      'hot': { m: 'горяч', f: 'горяча', n: 'горячо', pl: 'горячи' },
      'cold': { m: 'холоден', f: 'холодна', n: 'холодно', pl: 'холодны' },
      'beautiful': { m: 'красив', f: 'красива', n: 'красиво', pl: 'красивы' }
    };

    const fullAdjLemmas = new Set(['big', 'small', 'good', 'bad', 'new', 'old', 'fast', 'slow', 'beautiful']);

    const getAdjRu = (word) => {
      if (!word) return { text: '', withDash: false };
      const lemma = word.lemma?.toLowerCase();
      const forms = adjRuMap[lemma];
      const key = forms && forms[pPersonNum] !== undefined
        ? pPersonNum
        : (pGender === 'f' ? 'f' : ((pPersonNum === '3pl' || pPersonNum === '1pl' || pGender === 'pl') ? 'pl' : 'm'));
      let adjRu = forms ? forms[key] : this.cleanRu(word.ru || '').toLowerCase();
      if (isNeg) adjRu = `не ${adjRu}`;
      return { text: adjRu, withDash: fullAdjLemmas.has(lemma) };
    };

    const conjugateRuVerb = (actionWord, forceNeg = isNeg, hasObject = false, placeLemma = '') => {
      if (!actionWord) return 'делает';
      let lemma = actionWord.lemma?.toLowerCase();

      if (lemma === 'drive' && !hasObject) {
        lemma = 'drive_move';
      }

      if (lemma === 'go' && placeLemma === 'city') {
        lemma = 'go_city';
      }
      if (lemma === 'come' && placeLemma === 'city') {
        lemma = 'come_city';
      }

      const verbTable = {
        'drink': { '1s': 'пью', '2s': 'пьёшь', '3s': 'пьёт', '3pl': 'пьют', '1pl': 'пьём' },
        'eat': { '1s': 'ем', '2s': 'ешь', '3s': 'ест', '3pl': 'едят', '1pl': 'едим' },
        'work': { '1s': 'работаю', '2s': 'работаешь', '3s': 'работает', '3pl': 'работают', '1pl': 'работаем' },
        'read': { '1s': 'читаю', '2s': 'читаешь', '3s': 'читает', '3pl': 'читают', '1pl': 'читаем' },
        'learn': { '1s': 'учу', '2s': 'учишь', '3s': 'учит', '3pl': 'учат', '1pl': 'учим' },
        'study': { '1s': 'учусь', '2s': 'учишься', '3s': 'учится', '3pl': 'учатся', '1pl': 'учимся' },
        'need': { '1s': 'нуждаюсь в', '2s': 'нуждаешься в', '3s': 'нуждается в', '3pl': 'нуждаются в', '1pl': 'нуждаемся в' },
        'want': { '1s': 'хочу', '2s': 'хочешь', '3s': 'хочет', '3pl': 'хотят', '1pl': 'хотим' },
        'plan': { '1s': 'планирую', '2s': 'планируешь', '3s': 'планирует', '3pl': 'планируют', '1pl': 'планируем' },
        'like': { '1s': 'люблю', '2s': 'любишь', '3s': 'любит', '3pl': 'любят', '1pl': 'любим' },
        'love': { '1s': 'люблю', '2s': 'любишь', '3s': 'любит', '3pl': 'любят', '1pl': 'любим' },
        'prefer': { '1s': 'предпочитаю', '2s': 'предпочитаешь', '3s': 'предпочитает', '3pl': 'предпочитают', '1pl': 'предпочитаем' },
        'try': { '1s': 'пытаюсь', '2s': 'пытаешься', '3s': 'пытается', '3pl': 'пытаются', '1pl': 'пытаемся' },
        'hate': { '1s': 'ненавижу', '2s': 'ненавидишь', '3s': 'ненавидит', '3pl': 'ненавидят', '1pl': 'ненавидим' },
        'hope': { '1s': 'надеюсь', '2s': 'надеешься', '3s': 'надеется', '3pl': 'надеются', '1pl': 'надеемся' },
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
        'drive_move': { '1s': 'еду', '2s': 'едешь', '3s': 'едет', '3pl': 'едут', '1pl': 'едем' },
        'pay': { '1s': 'плачу', '2s': 'платишь', '3s': 'платит', '3pl': 'платят', '1pl': 'платим' },
        'meet': { '1s': 'встречаюсь', '2s': 'встречаешься', '3s': 'встречается', '3pl': 'встречаются', '1pl': 'встречаемся' },
        'walk': { '1s': 'гуляю', '2s': 'гуляешь', '3s': 'гуляет', '3pl': 'гуляют', '1pl': 'гуляем' },
        'run': { '1s': 'бегаю', '2s': 'бегаешь', '3s': 'бегает', '3pl': 'бегают', '1pl': 'бегаем' },
        'sleep': { '1s': 'сплю', '2s': 'спишь', '3s': 'спит', '3pl': 'спят', '1pl': 'спим' },
        'help': { '1s': 'помогаю', '2s': 'помогаешь', '3s': 'помогает', '3pl': 'помогают', '1pl': 'помогаем' },
        'play': { '1s': 'играю', '2s': 'играешь', '3s': 'играет', '3pl': 'играют', '1pl': 'играем' },
        'finish': { '1s': 'заканчиваю', '2s': 'заканчиваешь', '3s': 'заканчивает', '3pl': 'заканчивают', '1pl': 'заканчиваем' },
        'start': { '1s': 'начинаю', '2s': 'начинаешь', '3s': 'начинает', '3pl': 'начинают', '1pl': 'начинаем' },
        'have breakfast': { '1s': 'завтракаю', '2s': 'завтракаешь', '3s': 'завтракает', '3pl': 'завтракают', '1pl': 'завтракаем' },
        'have lunch': { '1s': 'обедаю', '2s': 'обедаешь', '3s': 'обедает', '3pl': 'обедают', '1pl': 'обедаем' },
        'have dinner': { '1s': 'ужинаю', '2s': 'ужинаешь', '3s': 'ужинает', '3pl': 'ужинают', '1pl': 'ужинаем' },
        'go': { '1s': 'иду', '2s': 'идёшь', '3s': 'идёт', '3pl': 'идут', '1pl': 'идём' },
        'go_city': { '1s': 'еду', '2s': 'едешь', '3s': 'едет', '3pl': 'едут', '1pl': 'едем' },
        'come': { '1s': 'прихожу', '2s': 'приходишь', '3s': 'приходит', '3pl': 'приходят', '1pl': 'приходим' },
        'come_city': { '1s': 'приезжаю', '2s': 'приезжаешь', '3s': 'приезжает', '3pl': 'приезжают', '1pl': 'приезжаем' },
        'take': { '1s': 'беру', '2s': 'берёшь', '3s': 'берёт', '3pl': 'берут', '1pl': 'берём' },
        'get': { '1s': 'получаю', '2s': 'получаешь', '3s': 'получает', '3pl': 'получают', '1pl': 'получаем' },
        'make': { '1s': 'делаю', '2s': 'делаешь', '3s': 'делает', '3pl': 'делают', '1pl': 'делаем' },
        'give': { '1s': 'даю', '2s': 'даёшь', '3s': 'даёт', '3pl': 'дают', '1pl': 'даём' },
        'put': { '1s': 'кладу', '2s': 'кладёшь', '3s': 'кладёт', '3pl': 'кладут', '1pl': 'кладём' },
        'say': { '1s': 'говорю', '2s': 'говоришь', '3s': 'говорит', '3pl': 'говорят', '1pl': 'говорим' },
        'tell': { '1s': 'рассказываю', '2s': 'рассказываешь', '3s': 'рассказывает', '3pl': 'рассказывают', '1pl': 'рассказываем' },
        'ask': { '1s': 'спрашиваю', '2s': 'спрашиваешь', '3s': 'спрашивает', '3pl': 'спрашивают', '1pl': 'спрашиваем' },
        'answer': { '1s': 'отвечаю', '2s': 'отвечаешь', '3s': 'отвечает', '3pl': 'отвечают', '1pl': 'отвечаем' },
        'know': { '1s': 'знаю', '2s': 'знаешь', '3s': 'знает', '3pl': 'знают', '1pl': 'знаем' },
        'think': { '1s': 'думаю', '2s': 'думаешь', '3s': 'думает', '3pl': 'думают', '1pl': 'думаем' },
        'understand': { '1s': 'понимаю', '2s': 'понимаешь', '3s': 'понимает', '3pl': 'понимают', '1pl': 'понимаем' },
        'remember': { '1s': 'помню', '2s': 'помнишь', '3s': 'помнит', '3pl': 'помнят', '1pl': 'помним' },
        'forget': { '1s': 'забываю', '2s': 'забываешь', '3s': 'забывает', '3pl': 'забывают', '1pl': 'забываем' },
        'feel': { '1s': 'чувствую', '2s': 'чувствуешь', '3s': 'чувствует', '3pl': 'чувствуют', '1pl': 'чувствуем' },
        'travel': { '1s': 'путешествую', '2s': 'путешествуешь', '3s': 'путешествует', '3pl': 'путешествуют', '1pl': 'путешествуем' },
        'visit': { '1s': 'навещаю', '2s': 'навещаешь', '3s': 'навещает', '3pl': 'навещают', '1pl': 'навещаем' },
        'stay': { '1s': 'остаюсь', '2s': 'остаёшься', '3s': 'остаётся', '3pl': 'остаются', '1pl': 'остаёмся' },
        'wait': { '1s': 'жду', '2s': 'ждёшь', '3s': 'ждёт', '3pl': 'ждут', '1pl': 'ждём' },
        'carry': { '1s': 'несу', '2s': 'несёшь', '3s': 'несёт', '3pl': 'несут', '1pl': 'несём' },
        'sit': { '1s': 'сижу', '2s': 'сидишь', '3s': 'сидит', '3pl': 'сидят', '1pl': 'сидим' },
        'stand': { '1s': 'стою', '2s': 'стоишь', '3s': 'стоит', '3pl': 'стоят', '1pl': 'стоим' },
        'wear': { '1s': 'ношу', '2s': 'носишь', '3s': 'носит', '3pl': 'носят', '1pl': 'носим' },
        'use': { '1s': 'использую', '2s': 'используешь', '3s': 'использует', '3pl': 'используют', '1pl': 'используем' },
        'find': { '1s': 'нахожу', '2s': 'находишь', '3s': 'находит', '3pl': 'находят', '1pl': 'находим' },
        'lose': { '1s': 'теряю', '2s': 'теряешь', '3s': 'теряет', '3pl': 'теряют', '1pl': 'теряем' },
        'keep': { '1s': 'держу', '2s': 'держишь', '3s': 'держит', '3pl': 'держат', '1pl': 'держим' },
        'turn': { '1s': 'поворачиваю', '2s': 'поворачиваешь', '3s': 'поворачивает', '3pl': 'поворачивают', '1pl': 'поворачиваем' },
        'move': { '1s': 'переезжаю', '2s': 'переезжаешь', '3s': 'переезжает', '3pl': 'переезжают', '1pl': 'переезжаем' },
        'change': { '1s': 'меняю', '2s': 'меняешь', '3s': 'меняет', '3pl': 'меняют', '1pl': 'меняем' },
        'decide': { '1s': 'решаю', '2s': 'решаешь', '3s': 'решает', '3pl': 'решают', '1pl': 'решаем' },
'manage': { '1s': 'умудряюсь', '2s': 'умудряешься', '3s': 'умудряется', '3pl': 'умудряются', '1pl': 'умудряемся' }
      };

      if (lemma === 'make' && hasObject) {
        const objLemma = slotWords.object?.lemma?.toLowerCase() || '';
        const foodOrDrink = [
          'breakfast', 'lunch', 'dinner', 'tea', 'coffee', 'sandwich',
          'pizza', 'salad', 'soup', 'rice', 'chicken', 'fish', 'meat', 'egg', 'juice'
        ];
        if (foodOrDrink.includes(objLemma)) {
          lemma = 'cook';
        }
      }

      if (verbTable[lemma] && verbTable[lemma][pPersonNum]) {
        const form = verbTable[lemma][pPersonNum];
        return forceNeg ? `не ${form}` : form;
      }

      let ruBase = this.cleanRu(actionWord.ru || actionWord.lemma);
      if (ruBase.endsWith('ть')) {
        ruBase = ruBase.slice(0, -2) + (pPersonNum === '3s' ? 'ет' : 'ут');
      }
      return forceNeg ? `не ${ruBase}` : ruBase;
    };

    const declinePlace = (placeWord, actionWord = null) => {
      if (!placeWord) return '';
      const lemma = placeWord.lemma?.toLowerCase();
      const dirPrep = this.getDirectionalPrep(actionWord);

      if (dirPrep === 'to') {
        const dirMap = {
          'home': 'домой',
          'work': 'на работу',
          'school': 'в школу',
          'university': 'в университет',
          'office': 'в офис',
          'park': 'в парк',
          'hospital': 'в больницу',
          'kitchen': 'на кухню',
          'gym': 'в зал',
          'library': 'в библиотеку',
          'cafe': 'в кафе',
          'restaurant': 'в ресторан',
          'room': 'в комнату',
          'flat': 'в квартиру',
          'shop': 'в магазин',
          'supermarket': 'в супермаркет',
          'hotel': 'в отель',
          'bank': 'в банк',
          'airport': 'в аэропорт',
          'station': 'на станцию',
          'city': 'в город',
          'house': 'в дом',
          'bedroom': 'в спальню',
          'market': 'на рынок',
          'beach': 'на пляж',
          'museum': 'в музей',
          'cinema': 'в кинотеатр'
        };
        if (dirMap[lemma]) return dirMap[lemma];
        return `в (${this.cleanRu(placeWord.ru || placeWord.lemma)})`;
      }

      if (dirPrep === 'from') {
        const fromMap = {
          'home': 'из дома',
          'work': 'с работы',
          'school': 'из школы',
          'university': 'из университета',
          'office': 'из офиса',
          'park': 'из парка',
          'hospital': 'из больницы',
          'shop': 'из магазина',
          'supermarket': 'из супермаркета',
          'city': 'из города',
          'cafe': 'из кафе',
          'restaurant': 'из ресторана',
          'station': 'со станции',
          'airport': 'из аэропорта',
          'bank': 'из банка',
          'hotel': 'из отеля',
          'library': 'из библиотеки',
          'gym': 'из зала',
          'kitchen': 'с кухни',
          'room': 'из комнаты',
          'flat': 'из квартиры',
          'house': 'из дома',
          'bedroom': 'из спальни',
          'market': 'с рынка',
          'beach': 'с пляжа',
          'museum': 'из музея',
          'cinema': 'из кинотеатра'
        };
        if (fromMap[lemma]) return fromMap[lemma];
        return `из (${this.cleanRu(placeWord.ru || placeWord.lemma)})`;
      }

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
        'city': 'в городе',
        'house': 'в доме',
        'bedroom': 'в спальне',
        'market': 'на рынке',
        'beach': 'на пляже',
        'museum': 'в музее',
        'cinema': 'в кинотеатре'
      };
      if (placeMap[lemma]) return placeMap[lemma];
      return `в (${this.cleanRu(placeWord.ru || placeWord.lemma)})`;
    };

    const declineObject = (objectWord, isNeed = false, actionLemma = '') => {
  if (!objectWord) return '';
  const lemma = objectWord.lemma?.toLowerCase();

  // Дательный падеж для help
  if (actionLemma === 'help') {
    const dativeObjMap = {
      'friend': 'другу', 'parent': 'родителю', 'mother': 'матери',
      'father': 'отцу', 'sister': 'сестре', 'brother': 'брату',
      'neighbor': 'соседу', 'child': 'ребёнку', 'student': 'студенту',
      'teacher': 'учителю', 'manager': 'менеджеру', 'worker': 'работнику',
      'community': 'сообществу', 'environment': 'окружающей среде',
      'person': 'человеку'
    };
    return dativeObjMap[lemma] || this.cleanRu(objectWord.ru || objectWord.lemma);
  }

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
// help как глагол + объект-человек/абстракт — объект в винительном/дательном
// (обрабатывается в declineObject через objMap; для 'friend' и т.п. — см. ниже)
        'friend': 'другу',
        'parent': 'родителю',
        'mother': 'матери',
        'father': 'отцу',
        'sister': 'сестре',
        'brother': 'брату',
        'neighbor': 'соседу',
        'child': 'ребёнку',
        'student': 'студенту',
        'teacher': 'учителю',
        'manager': 'менеджеру',
        'worker': 'работнику',
        'team': 'команде',
        'community': 'сообществу',
        'environment': 'окружающей среде',
        'research': 'исследованию',
        'company': 'компании',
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
        'money': 'деньги',
        'door': 'дверь',
        'window': 'окно',
        'bed': 'кровать',
        'sofa': 'диван',
        'lamp': 'лампу',
        'clock': 'часы',
        'television': 'телевизор',
        'glass': 'стакан',
        'shirt': 'рубашку',
        'dress': 'платье',
        'shoes': 'обувь',
        'coat': 'пальто',
        'umbrella': 'зонт',
        'bike': 'велосипед',
        'bus': 'автобус',
        'soup': 'суп',
        'salad': 'салат',
        'rice': 'рис',
        'chicken': 'курицу',
        'fish': 'рыбу',
        'egg': 'яйцо',
        'juice': 'сок',
        'banana': 'банан',
        'orange': 'апельсин',
        'ice cream': 'мороженое',
        'table': 'стол',
        'chair': 'стул',
        'project': 'проект',
        'problem': 'проблему',
        'plan': 'план',
        'solution': 'решение',
        'strategy': 'стратегию',
        'idea': 'идею',
        'goal': 'цель',
        'success': 'успех',
        'result': 'результат',
        'progress': 'прогресс',
        'research': 'исследование',
        'data': 'данные',
        'environment': 'окружающую среду',
        'community': 'сообщество',
        'risk': 'риск',
        'proposal': 'предложение',
        'opportunity': 'возможность',
        'decision': 'решение',
        'improvement': 'улучшение',
        'development': 'развитие',
        'task': 'задачу',
        'report': 'отчёт',
        'information': 'информацию',
        'service': 'сервис',
        'support': 'поддержку',
        'quality': 'качество',
        'condition': 'условие',
        'situation': 'ситуацию',
        'skill': 'навык',
        'process': 'процесс',
        'trend': 'тенденцию',
        'outcome': 'результат',
        'cost': 'стоимость',
        'waste': 'отходы',
        'damage': 'ущерб',
        'harm': 'вред',
        'amount': 'количество',
        'truth': 'правду',
        'secret': 'секрет',
        'fact': 'факт',
        'evidence': 'доказательство',
        'safety': 'безопасность',
        'security': 'безопасность',
        'system': 'систему',
        'society': 'общество',
        'economy': 'экономику',
        'people': 'людей',
        'group': 'группу',
        'team': 'команду',
        'education': 'образование',
        'reform': 'реформу',
        'policy': 'политику',
        'change': 'изменения',
        'analysis': 'анализ',
        'offer': 'предложение',
        'request': 'запрос',
        'issue': 'проблему',
        'crisis': 'кризис',
        'conflict': 'конфликт',
        'ambition': 'амбицию',
        'health': 'здоровье',
        'happiness': 'счастье',
        'friendship': 'дружбу'
      };
      return objMap[lemma] || this.cleanRu(objectWord.ru || objectWord.lemma);
    };

    const declineTime = (timeWord) => {
      if (!timeWord) return '';
      const lemma = timeWord.lemma?.toLowerCase();
      const timeMap = {
        'monday': 'в понедельник',
        'tuesday': 'во вторник',
        'wednesday': 'в среду',
        'thursday': 'в четверг',
        'friday': 'в пятницу',
        'saturday': 'в субботу',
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
        'usually': 'обычно',
        'often': 'часто',
        'sometimes': 'иногда',
        'seldom': 'редко',
        'rarely': 'редко',
        'never': 'никогда',
        'every day': 'каждый день',
        'last week': 'на прошлой неделе',
        'next week': 'на следующей неделе',
        'noon': 'в полдень',
        'here': 'здесь',
        'there': 'там',
        'regularly': 'регулярно',
        'subsequently': 'впоследствии'
      };
      return timeMap[lemma] || this.cleanRu(timeWord.ru || timeWord.lemma);
    };

    // 1. Пассив B2
    if (template.id === 'b2_passive_voice') {
      const passiveSubject = slotWords.object
        ? this.cleanRu(slotWords.object.ru || slotWords.object.lemma)
        : 'Объект';
      const pl = declinePlace(slotWords.place, slotWords.action);

      const passiveRuMap = {
        read: 'читается',
        write: 'пишется',
        buy: 'покупается',
        eat: 'съедается',
        drink: 'пьётся',
        cook: 'готовится',
        make: 'делается',
        watch: 'смотрится',
        open: 'открывается',
        close: 'закрывается',
        wear: 'носится',
        use: 'используется',
        find: 'находится',
        lose: 'теряется',
        keep: 'хранится',
        drive: 'управляется',
        find: 'обнаруживается',
        carry: 'переносится',
        keep: 'хранится',
        lose: 'теряется',
        see: 'видится',
        achieve: 'достигается',
        solve: 'решается',
        develop: 'разрабатывается',
        improve: 'улучшается',
        analyze: 'анализируется',
        predict: 'предсказывается',
        reduce: 'сокращается',
        provide: 'предоставляется',
        reveal: 'раскрывается',
        threaten: 'подвергается угрозе',
        transform: 'преобразуется',
        unite: 'объединяется',
        weigh: 'взвешивается',
        advocate: 'отстаивается',
        undertake: 'предпринимается',
        brainstorm: 'обдумывается',
        support: 'поддерживается',
        organize: 'организуется'
      };
      const actionLemma = slotWords.action?.lemma?.toLowerCase();
      const vBase = passiveRuMap[actionLemma] || 'выполняется';
      const v = isNeg ? `не ${vBase}` : vBase;

      const pronounInstr = {
        'i': 'мной', 'you': 'тобой', 'he': 'им', 'she': 'ей', 'it': 'им',
        'we': 'нами', 'they': 'ими'
      };
      const familyInstr = {
        mother: 'моей мамой', father: 'моим отцом', parent: 'моим родителем',
        sister: 'моей сестрой', brother: 'моим братом', son: 'моим сыном',
        daughter: 'моей дочерью', child: 'моим ребёнком', friend: 'моим другом',
        neighbor: 'моим соседом'
      };
      const profInstr = {
        teacher: 'учителем', doctor: 'врачом', nurse: 'медсестрой', driver: 'водителем',
        chef: 'поваром', waiter: 'официантом', cashier: 'кассиром', engineer: 'инженером',
        scientist: 'учёным', artist: 'художником', musician: 'музыкантом',
        manager: 'менеджером', worker: 'работником', student: 'студентом'
      };

      let agent = '';
      if (pLemma) {
        agent = pronounInstr[pLemma] || familyInstr[pLemma] || profInstr[pLemma] || pRu.toLowerCase();
      }

      const objPart = passiveSubject.charAt(0).toUpperCase() + passiveSubject.slice(1);
      return `${objPart} ${v} ${pl}${agent ? ` ${agent}` : ''}.`;
    }

    // 2. Уступка C1
    if (template.id === 'c1_c2_concession_despite') {
      const adjInfo = getAdjRu(slotWords.state_adj);
      const placeLemma = slotWords.place?.lemma?.toLowerCase() || '';
      const a = conjugateRuVerb(slotWords.action, isNeg, false, placeLemma);
      const pl = declinePlace(slotWords.place, slotWords.action);
      const pLower = pRu.toLowerCase();
      const subjRu = subjectPronounRu.toLowerCase();
      return `Несмотря на то, что ${pLower} ${adjInfo.text}, ${subjRu} ${a} ${pl}.`;
    }

    // 3. A1: Качество/состояние
    if (template.id === 'a1_sv_quality' && slotWords.state_adj) {
      const adjInfo = getAdjRu(slotWords.state_adj);
      return adjInfo.withDash
        ? `${pRu} — ${adjInfo.text}.`
        : `${pRu} ${adjInfo.text}.`;
    }

    // 4. A2: Состояние + Причина
    if (template.id === 'a2_state_reason' && slotWords.state_adj) {
      const adjInfo = getAdjRu(slotWords.state_adj);
      const placeLemma = slotWords.place?.lemma?.toLowerCase() || '';
      const a = conjugateRuVerb(slotWords.action, isNeg, false, placeLemma);
      const pl = declinePlace(slotWords.place, slotWords.action);
      return adjInfo.withDash
        ? `${pRu} — ${adjInfo.text}, потому что ${a} ${pl}.`
        : `${pRu} ${adjInfo.text}, потому что ${a} ${pl}.`;
    }

    // 5. B1: Модальный + инфинитив + объект
    if (template.id === 'b1_verb_infinitive_object') {
      const modalLemma = slotWords.action_modal?.lemma?.toLowerCase();
let actionRu = this.cleanRu(slotWords.action?.ru || slotWords.action?.lemma || '');
const objLemma = slotWords.object?.lemma?.toLowerCase() || '';
const actionLemmaB1 = slotWords.action?.lemma?.toLowerCase();

const b1PerfectMap = {
  buy: 'купить', eat: 'съесть', drink: 'выпить', cook: 'приготовить',
  make: 'сделать', read: 'прочитать', write: 'написать', see: 'увидеть', forget: 'забыть',
say: 'сказать', take: 'взять', get: 'получить', find: 'найти', open: 'открыть',
  close: 'закрыть', wear: 'надеть', use: 'использовать', carry: 'донести',
  keep: 'сохранить', drive: 'повести', help: 'помочь', study: 'изучить',
  work: 'поработать'
};
const B1_MODALS_PERFECT = new Set(['hope', 'try', 'decide', 'manage', 'want', 'plan', 'need']);
if (B1_MODALS_PERFECT.has(modalLemma) && b1PerfectMap[actionLemmaB1]) {
  actionRu = b1PerfectMap[actionLemmaB1];
}

      if (actionLemmaB1 === 'make' && [
        'breakfast', 'lunch', 'dinner', 'tea', 'coffee', 'sandwich',
        'pizza', 'salad', 'soup', 'rice', 'chicken', 'fish', 'meat', 'egg', 'juice'
      ].includes(objLemma)) {
        actionRu = 'готовить';
      } else if (actionLemmaB1 === 'brainstorm') {
        actionRu = 'продумать';
      } else if (actionLemmaB1 === 'achieve') {
        actionRu = 'достичь';
      } else if (actionLemmaB1 === 'solve') {
        actionRu = 'решить';
      } else if (actionLemmaB1 === 'develop') {
        actionRu = 'разработать';
      } else if (actionLemmaB1 === 'improve') {
        actionRu = 'улучшить';
      } else if (actionLemmaB1 === 'analyze') {
        actionRu = 'проанализировать';
      } else if (actionLemmaB1 === 'predict') {
        actionRu = 'предсказать';
      } else if (actionLemmaB1 === 'reduce') {
        actionRu = 'сократить';
      } else if (actionLemmaB1 === 'provide') {
        actionRu = 'предоставить';
      } else if (actionLemmaB1 === 'reveal') {
        actionRu = 'раскрыть';
      } else if (actionLemmaB1 === 'threaten') {
        actionRu = 'угрожать';
      } else if (actionLemmaB1 === 'transform') {
        actionRu = 'преобразовать';
      } else if (actionLemmaB1 === 'unite') {
        actionRu = 'объединить';
      } else if (actionLemmaB1 === 'weigh') {
        actionRu = 'взвесить';
      } else if (actionLemmaB1 === 'advocate') {
        actionRu = 'отстаивать';
      } else if (actionLemmaB1 === 'undertake') {
        actionRu = 'предпринять';
      } else if (actionLemmaB1 === 'support') {
        actionRu = 'поддержать';
      } else if (actionLemmaB1 === 'organize') {
        actionRu = 'организовать';
      } else if (actionLemmaB1 === 'decide') {
        actionRu = 'решить';
      } else if (actionLemmaB1 === 'help') {
        actionRu = 'помочь';
      } else if (actionLemmaB1 === 'manage') {
        actionRu = 'суметь';
      } else if (actionLemmaB1 === 'refuse') {
        actionRu = 'отказаться';
      } else if (actionLemmaB1 === 'reject') {
        actionRu = 'отклонить';
      }

      const o = declineObject(slotWords.object, false, actionLemmaB1);

 if (modalLemma === 'need') {
  const neg = isNeg ? 'не ' : '';
  return `${dativePerson} ${neg}нужно ${actionRu} ${o}.`.replace(/\s+/g, ' ').trim();
}

if (modalLemma === 'manage') {
  const neg = isNeg ? 'не ' : '';
  return `${dativePerson} ${neg}удаётся ${actionRu} ${o}.`.replace(/\s+/g, ' ').trim();
}

const modal = conjugateRuVerb(slotWords.action_modal, isNeg, true);
return `${pRu} ${modal} ${actionRu} ${o}.`.replace(/\s+/g, ' ').trim();
    }

    // 6. Стандартные A1
    const freqWord = this.isFrequencyAdverb(slotWords.time) ? slotWords.time : null;
    const freqLemma = freqWord?.lemma?.toLowerCase();
    const effectiveNeg = freqLemma === 'never' ? true : isNeg;

    const hasObject = !!slotWords.object;
    const placeLemma = slotWords.place?.lemma?.toLowerCase() || '';
    const a = conjugateRuVerb(slotWords.action, effectiveNeg, hasObject, placeLemma);
    const isNeedVerb = slotWords.action?.lemma?.toLowerCase() === 'need';
    const o = declineObject(slotWords.object, isNeedVerb);
    const pl = declinePlace(slotWords.place, slotWords.action);
    const t = declineTime(slotWords.time);

    let parts;
    if (freqWord) {
      parts = [pRu, t, a, o, pl];
    } else {
      parts = [pRu, a, o, pl, t];
    }

    return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ') + '.';
  }
}