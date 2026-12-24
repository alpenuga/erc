/**
 * Грамматический движок: правила согласования, артиклей, предлогов и порядка слов
 */
export class GrammarEngine {
  constructor(closedClasses) {
    this.closedClasses = closedClasses;
  }

  isVowelSound(word) {
    if (!word) return false;
    const clean = word.toLowerCase().trim();
    if (/^(hour|honest|honor|heir)/i.test(clean)) return true;
    if (/^(university|union|unit|unique|european|use)/i.test(clean)) return false;
    return /^[aeiou]/i.test(clean);
  }

  getIndefiniteArticle(word) {
    return this.isVowelSound(word) ? 'an' : 'a';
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
    if (!personWord) return { text: 'Someone', is3rdPerson: true, subPronoun: 'he', explanation: '' };
    
    const lemma = personWord.lemma.trim();
    const lower = lemma.toLowerCase();
    const isPronoun = ['i', 'you', 'he', 'she', 'it', 'we', 'they'].includes(lower);

    if (isPronoun) {
      const formatted = lower === 'i' ? 'I' : lower;
      return {
        text: formatted,
        is3rdPerson: ['he', 'she', 'it'].includes(lower),
        subPronoun: formatted,
        explanation: `Местоимение "${formatted}" используется в роли подлежащего без артиклей.`
      };
    }

    const isPlural = lower.endsWith('s') || ['children', 'people'].includes(lower);
    const subPronoun = ['sister', 'mother', 'girl', 'woman'].includes(lower) ? 'she' : (isPlural ? 'they' : 'he');

    return {
      text: `My ${lemma}`,
      is3rdPerson: !isPlural,
      subPronoun: subPronoun,
      explanation: `Существительное "${lemma}" — исчисляемое. Добавлено притяжательное местоимение "My".`
    };
  }

  resolveActionToken(actionWord, is3rdPerson, polarity = 'positive') {
    if (!actionWord) return { text: 'acts', explanation: '' };

    if (polarity === 'positive') {
      const verbForm = is3rdPerson ? this.makeThirdPersonPresent(actionWord) : actionWord.lemma;
      const expl = is3rdPerson
        ? `Подлежащее в 3-м лице ед. ч. (he/she/it), поэтому к глаголу "${actionWord.lemma}" добавлено окончание -s/-es -> "${verbForm}".`
        : `Подлежащее не 3-го лица ед. ч., поэтому глагол остаётся в базовой форме V1 -> "${verbForm}".`;
      return { text: verbForm, formMastered: verbForm, explanation: expl };
    }

    if (polarity === 'negative') {
      const aux = is3rdPerson ? 'does not' : 'do not';
      return {
        text: `${aux} ${actionWord.lemma}`,
        formMastered: actionWord.lemma,
        explanation: `Отрицание в Present Simple строится с помощью вспомогательного глагола ${aux} + базовая форма V1.`
      };
    }

    return { text: actionWord.lemma, formMastered: actionWord.lemma, explanation: '' };
  }

  resolveObjectToken(objectWord) {
    if (!objectWord) return { text: '', explanation: '' };

    if (objectWord.noun_meta && !objectWord.noun_meta.needs_article) {
      return {
        text: objectWord.lemma,
        explanation: `Существительное "${objectWord.lemma}" неисчисляемое или абстрактное — артикль не требуется.`
      };
    }

    const article = this.getIndefiniteArticle(objectWord.lemma);
    return {
      text: `${article} ${objectWord.lemma}`,
      explanation: `Существительное "${objectWord.lemma}" исчисляемое в ед. числе. Ставится неопределённый артикль "${article}".`
    };
  }

  resolvePlaceToken(placeWord) {
    if (!placeWord) return { text: '', explanation: '' };

    if (placeWord.lemma === 'home') {
      return { text: 'at home', explanation: 'Слово "home" — устойчивое исключение: используется "at home" строго без артикля.' };
    }
    if (placeWord.lemma === 'work') {
      return { text: 'at work', explanation: 'В значении места работы используется устойчивое "at work" без артикля.' };
    }
    if (placeWord.lemma === 'school') {
      return { text: 'at school', explanation: 'Учебное заведение как функция: "at school" без артикля.' };
    }

    let prep = 'at';
    if (placeWord.noun_meta?.place_preps?.static?.length > 0) {
      prep = placeWord.noun_meta.place_preps.static[0];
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
        : `Слова вроде "${timeWord.lemma}" (today, now, yesterday) употребляются БЕЗ предлога времени.`;
      return { text: fullText, explanation: expl };
    }

    return { text: timeWord.lemma, explanation: `Обстоятельство времени ставится в самом конце английского предложения.` };
  }

  compileSentence(template, slotWords, polarity = 'positive') {
    const tokens = [];
    const explanations = [];
    let is3rdPerson = true;
    let subjectPronoun = 'he';

    // 1. Пассивный залог B2
    if (template.id === 'b2_passive_voice') {
      if (slotWords.object) {
        const oRes = this.resolveObjectToken(slotWords.object);
        tokens.push({ role: 'object', text: oRes.text, lemma: slotWords.object.lemma, word: slotWords.object });
        explanations.push(`В пассивном залоге объект "${slotWords.object.lemma}" выносится на первое место.`);
      }

      if (slotWords.action) {
        const v3 = slotWords.action.forms?.v3 || (slotWords.action.lemma + 'ed');
        const be = 'is';
        tokens.push({ role: 'action', text: `${be} ${v3}`, lemma: slotWords.action.lemma, word: slotWords.action });
        explanations.push(`Пассивный залог Present Simple образуется: to be (${be}) + 3-я форма глагола V3 ("${v3}").`);
      }

      if (slotWords.place) {
        const plRes = this.resolvePlaceToken(slotWords.place);
        tokens.push({ role: 'place', text: plRes.text, lemma: slotWords.place.lemma, word: slotWords.place });
      }

      if (slotWords.person) {
        tokens.push({ role: 'person', text: `by my ${slotWords.person.lemma}`, lemma: slotWords.person.lemma, word: slotWords.person });
        explanations.push(`Исполнитель действия вводится предлогом "by" (by my ${slotWords.person.lemma}).`);
      }

      return this.finalizeSentence(tokens, explanations, slotWords, template);
    }

    // 2. Уступка C1 (Despite ...)
    if (template.id === 'c1_c2_concession_despite') {
      const concessionWord = slotWords.conjunction_adv?.en || 'Despite';
      
      if (slotWords.state_adj) {
        tokens.push({
          role: 'concession',
          text: `${concessionWord} being ${slotWords.state_adj.lemma},`,
          lemma: slotWords.state_adj.lemma,
          word: slotWords.state_adj
        });
        explanations.push(`Предлог "${concessionWord}" требует после себя герундия (being + ${slotWords.state_adj.lemma}).`);
      }

      if (slotWords.person) {
        const pRes = this.resolvePersonToken(slotWords.person);
        is3rdPerson = pRes.is3rdPerson;
        tokens.push({ role: 'person', text: pRes.text.toLowerCase(), lemma: slotWords.person.lemma, word: slotWords.person });
      }

      if (slotWords.action) {
        const aRes = this.resolveActionToken(slotWords.action, is3rdPerson, polarity);
        tokens.push({ role: 'action', text: aRes.text, lemma: slotWords.action.lemma, word: slotWords.action });
      }

      if (slotWords.place) {
        const plRes = this.resolvePlaceToken(slotWords.place);
        tokens.push({ role: 'place', text: plRes.text, lemma: slotWords.place.lemma, word: slotWords.place });
      }

      return this.finalizeSentence(tokens, explanations, slotWords, template);
    }

    // 3. Стандартные шаблоны (A1, A2, B1)
    if (slotWords.person) {
      const pRes = this.resolvePersonToken(slotWords.person);
      is3rdPerson = pRes.is3rdPerson;
      subjectPronoun = pRes.subPronoun || 'he';
      tokens.push({ role: 'person', text: pRes.text, lemma: slotWords.person.lemma, word: slotWords.person });
      explanations.push(pRes.explanation);
    }

    if (template.id === 'b1_verb_infinitive_object' && slotWords.action_modal && slotWords.action) {
      const modalRes = this.resolveActionToken(slotWords.action_modal, is3rdPerson, polarity);
      tokens.push({ role: 'action', text: `${modalRes.text} to ${slotWords.action.lemma}`, lemma: slotWords.action_modal.lemma, word: slotWords.action_modal });
      explanations.push(`${modalRes.explanation} Глагол связывается со следующим действием через частицу "to".`);
    } else if (slotWords.action && template.id !== 'a2_state_reason') {
      const aRes = this.resolveActionToken(slotWords.action, is3rdPerson, polarity);
      tokens.push({ role: 'action', text: aRes.text, lemma: slotWords.action.lemma, word: slotWords.action });
      explanations.push(aRes.explanation);
    }

    if (template.id === 'a2_state_reason' && slotWords.state_adj) {
      const beVerb = slotWords.person?.lemma?.toLowerCase() === 'i' ? 'am' : (is3rdPerson ? 'is' : 'are');
      tokens.push({
        role: 'state_adj',
        text: `${beVerb} ${slotWords.state_adj.lemma} because ${subjectPronoun}`,
        lemma: slotWords.state_adj.lemma,
        word: slotWords.state_adj
      });
      explanations.push(`Состояние: to be ("${beVerb}") + "${slotWords.state_adj.lemma}", затем союз причины "because ${subjectPronoun}".`);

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

    return this.finalizeSentence(tokens, explanations, slotWords, template);
  }

  finalizeSentence(tokens, explanations, slotWords, template) {
    let enText = tokens.map(t => t.text).join(' ');
    enText = enText.replace(/\s+,/g, ',');
    enText = enText.charAt(0).toUpperCase() + enText.slice(1) + '.';

    const ruText = this.generateRussianTranslation(slotWords, template);

    return {
      en: enText,
      ru: ruText,
      tokens,
      explanations: explanations.filter(Boolean)
    };
  }

  generateRussianTranslation(slotWords, template) {
    const p = slotWords.person ? `Мой ${slotWords.person.ru}` : 'Кто-то';
    const a = slotWords.action ? slotWords.action.ru : 'делает';
    const o = slotWords.object ? slotWords.object.ru : '';
    const pl = slotWords.place ? `в/на (${slotWords.place.ru})` : '';
    const t = slotWords.time ? slotWords.time.ru : '';

    if (template.id === 'a2_state_reason' && slotWords.state_adj) {
      return `${p} ${slotWords.state_adj.ru}, потому что ${a} ${pl}.`;
    }

    const parts = [p, a, o, pl, t].filter(Boolean);
    return parts.join(' ') + '.';
  }
}
