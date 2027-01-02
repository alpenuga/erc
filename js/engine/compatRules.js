/**
 * Правила сочетаемости (валентность + семантика) для конструктора RuleCraft.
 * Централизует ограничения по шаблонам, глаголам, местам, объектам, состояниям и персонам.
 */

const lemmaOf = (w) => {
  if (!w) return '';
  if (typeof w === 'string') return w.toLowerCase().trim();
  return String(w.lemma || '').toLowerCase().trim();
};
const setOf = (arr) => new Set(arr);
const unionOfSets = (sets) => {
  const out = new Set();
  sets.forEach(s => s && s.forEach(v => out.add(v)));
  return out;
};

export const TIME_EXCLUDED = setOf([
  'here', 'there',
  'yesterday', 'tomorrow', 'last week', 'next week'
]);
export const CHAIN_MODALS = setOf(['want', 'need', 'like', 'love', 'prefer', 'plan', 'try', 'hope']);
export const FREQUENCY_ADVERBS = setOf([
  'always', 'usually', 'often', 'sometimes', 'seldom', 'rarely', 'never', 'regularly'
]);

export function isTimeCompatibleWithAction(action, time, template = null) {
  if (!action || !time) return true;
  const a = lemmaOf(action);
  const t = lemmaOf(time);

  if (TIME_EXCLUDED.has(t)) return false;

  if (a === 'live') {
    return FREQUENCY_ADVERBS.has(t) || t === 'now';
  }

  if (a === 'sleep') {
    const allowed = new Set([
      'night', 'morning', 'afternoon', 'evening',
      'every day', 'now',
      ...Array.from(FREQUENCY_ADVERBS)
    ]);
    return allowed.has(t);
  }

  if (a === 'have breakfast') {
    const allowed = new Set([
      'morning', 'every day', 'now',
      ...Array.from(FREQUENCY_ADVERBS),
      'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'the weekend'
    ]);
    return allowed.has(t);
  }
  if (a === 'have lunch') {
    const allowed = new Set([
      'afternoon', 'noon', 'every day', 'now',
      ...Array.from(FREQUENCY_ADVERBS),
      'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'the weekend'
    ]);
    return allowed.has(t);
  }
  if (a === 'have dinner') {
    const allowed = new Set([
      'evening', 'night', 'every day', 'now',
      ...Array.from(FREQUENCY_ADVERBS),
      'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'the weekend'
    ]);
    return allowed.has(t);
  }

  if (['get', 'see', 'open', 'close', 'buy'].includes(a) && t === 'night') return false;

  return true;
}

// ---------- Семантические классы мест ----------

const WORK_PLACES = setOf([
  'office', 'shop', 'supermarket', 'hospital', 'bank', 'airport', 'station',
  'school', 'university', 'library', 'cafe', 'restaurant', 'hotel', 'gym',
  'home'
]);
const STUDY_PLACES = setOf(['school', 'university', 'library', 'home', 'room', 'cafe']);
const LIVE_PLACES = setOf(['home', 'house', 'flat', 'city']);
const SLEEP_PLACES = setOf(['home', 'hotel', 'room', 'bedroom']);
const COOK_PLACES = setOf(['home', 'kitchen', 'restaurant', 'cafe', 'hotel']);
const EAT_PLACES = setOf(['home', 'kitchen', 'cafe', 'restaurant', 'hotel', 'school', 'office', 'park', 'beach']);
const DRINK_PLACES = setOf(['home', 'kitchen', 'cafe', 'restaurant', 'hotel', 'school', 'office', 'beach']);
const HAVE_MEAL_PLACES = setOf(['home', 'kitchen', 'cafe', 'restaurant', 'hotel', 'school', 'office', 'park', 'beach']);
const READ_PLACES = setOf(['home', 'room', 'library', 'school', 'university', 'office', 'cafe', 'hotel', 'park', 'beach']);
const WRITE_PLACES = setOf(['home', 'room', 'office', 'school', 'university', 'library', 'cafe', 'hotel', 'park']);
const SPEAK_PLACES = setOf(['home', 'school', 'university', 'office', 'cafe', 'restaurant', 'hotel', 'room', 'park']);
const LISTEN_PLACES = setOf(['home', 'room', 'school', 'university', 'cafe', 'restaurant', 'hotel', 'park']);
const PLAY_PLACES = setOf(['park', 'beach', 'school', 'gym', 'home', 'room', 'city']);
const WALK_STATIC_PLACES = setOf(['park', 'beach', 'city', 'home', 'school', 'university', 'office', 'shop', 'supermarket', 'station', 'airport', 'hotel', 'cafe', 'restaurant']);
const RUN_PLACES = setOf(['park', 'beach', 'city', 'gym']);
const SIT_PLACES = setOf(['home', 'room', 'kitchen', 'park', 'beach', 'cafe', 'restaurant', 'hotel', 'library', 'museum', 'cinema', 'gym', 'school', 'office']);
const STAND_PLACES = setOf(['station', 'cafe', 'restaurant', 'park', 'home', 'room', 'kitchen', 'hotel', 'airport', 'museum', 'cinema', 'gym', 'beach']);
const WAIT_PLACES = setOf(['station', 'airport', 'cafe', 'restaurant', 'shop', 'supermarket', 'office', 'school', 'park', 'home', 'hotel']);
const STAY_PLACES = setOf(['home', 'flat', 'hotel', 'room', 'bedroom', 'city', 'school']);
const HELP_PLACES = setOf(['home', 'school', 'kitchen', 'shop', 'supermarket', 'office', 'hospital', 'restaurant', 'cafe', 'hotel']);
const TEACH_PLACES = setOf(['school', 'university', 'library', 'home', 'office']);
const PAY_PLACES = setOf(['shop', 'supermarket', 'cafe', 'restaurant', 'hotel', 'station', 'airport']);
const MEET_PLACES = setOf(['cafe', 'restaurant', 'park', 'station', 'airport', 'school', 'office', 'home', 'hotel', 'beach', 'museum', 'cinema', 'city']);

const GO_DEST = setOf([
  'home', 'flat', 'school', 'university',
  'office', 'shop', 'supermarket', 'hospital', 'cafe', 'restaurant', 'hotel',
  'bank', 'airport', 'station', 'park', 'gym', 'library', 'city', 'market',
  'beach', 'museum', 'cinema', 'work'
]);
const DRIVE_DEST = setOf([
  'work', 'school', 'university', 'office', 'shop', 'supermarket', 'hospital',
  'cafe', 'restaurant', 'hotel', 'airport', 'station', 'city', 'home',
  'park', 'beach', 'museum', 'cinema', 'gym', 'library', 'market'
]);
const TRAVEL_DEST = setOf(['city', 'beach', 'hotel', 'museum', 'cinema']);
const MOVE_DEST = setOf(['city', 'house', 'flat', 'office']);
const COME_DEST = setOf([
  'home', 'flat', 'school', 'university',
  'office', 'shop', 'supermarket', 'cafe', 'restaurant', 'hotel',
  'airport', 'station', 'park', 'gym', 'library', 'work'
]);

const ACTION_PLACE_SETS = {
  work: WORK_PLACES,
  study: STUDY_PLACES,
  live: LIVE_PLACES,
  sleep: SLEEP_PLACES,
  cook: COOK_PLACES,
  eat: EAT_PLACES,
  drink: DRINK_PLACES,
  'have breakfast': HAVE_MEAL_PLACES,
  'have lunch': HAVE_MEAL_PLACES,
  'have dinner': HAVE_MEAL_PLACES,
  read: READ_PLACES,
  write: WRITE_PLACES,
  speak: SPEAK_PLACES,
  listen: LISTEN_PLACES,
  play: PLAY_PLACES,
  walk: WALK_STATIC_PLACES,
  run: RUN_PLACES,
  sit: SIT_PLACES,
  stand: STAND_PLACES,
  wait: WAIT_PLACES,
  stay: STAY_PLACES,
  help: HELP_PLACES,
  teach: TEACH_PLACES,
  pay: PAY_PLACES,
  meet: MEET_PLACES,
  go: GO_DEST,
  come: COME_DEST,
  move: MOVE_DEST,
  drive: DRIVE_DEST,
  travel: TRAVEL_DEST
};

const PLACE_ONLY_ACTION_KEYS = setOf([
  'work', 'study', 'live', 'sleep', 'cook',
  'have breakfast', 'have lunch', 'have dinner',
  'speak', 'play', 'walk', 'run', 'sit', 'stand', 'wait', 'stay',
  'help', 'teach', 'pay', 'meet', 'go', 'come', 'move', 'drive', 'travel',
  'read'
]);

const PLACE_ONLY_ACTION_SETS = {};
for (const key of PLACE_ONLY_ACTION_KEYS) {
  if (ACTION_PLACE_SETS[key]) PLACE_ONLY_ACTION_SETS[key] = ACTION_PLACE_SETS[key];
}
const ALL_PLACE_ONLY_PLACES = unionOfSets(Object.values(PLACE_ONLY_ACTION_SETS));

// ---------- SVO + место ----------
const WATCH_PLACES = setOf(['home', 'room', 'bedroom', 'house', 'hotel']);
const BUY_PLACES = setOf(['shop', 'supermarket', 'market', 'station', 'airport']);
const FOOD_BUY_PLACES = setOf(['shop', 'supermarket', 'market', 'cafe', 'restaurant', 'hotel']);
const MAKE_PLACES = setOf(['home', 'kitchen', 'restaurant', 'cafe', 'hotel']);
const OPEN_CLOSE_PLACES = setOf(['home', 'room', 'office', 'school', 'shop', 'supermarket', 'hotel', 'city']);
const WEAR_PLACES = setOf(['home', 'school', 'office', 'park', 'city', 'beach', 'station', 'airport', 'hotel', 'cafe', 'restaurant', 'university', 'library', 'gym', 'museum', 'cinema', 'market']);
const USE_PLACES = setOf(['home', 'office', 'school', 'university', 'library', 'cafe', 'hotel', 'station', 'airport', 'shop', 'supermarket', 'hospital', 'bank']);
const FIND_LOSE_PLACES = setOf(['home', 'room', 'bedroom', 'kitchen', 'office', 'school', 'university', 'library', 'cafe', 'restaurant', 'hotel', 'shop', 'supermarket', 'hospital', 'bank', 'airport', 'station', 'park', 'gym', 'city', 'market', 'beach', 'museum', 'cinema']);
const KEEP_PLACES = setOf(['home', 'room', 'bedroom', 'office', 'school', 'hotel']);
const CARRY_PLACES = setOf(['home', 'school', 'university', 'office', 'library', 'cafe', 'restaurant', 'hotel', 'shop', 'supermarket', 'hospital', 'bank', 'airport', 'station', 'park', 'city', 'market', 'beach', 'museum', 'cinema', 'gym']);
const TAKE_PLACES = setOf(['home', 'room', 'school', 'university', 'office', 'library', 'cafe', 'restaurant', 'hotel', 'shop', 'supermarket', 'hospital', 'bank', 'airport', 'station', 'park', 'city', 'market', 'beach', 'museum', 'cinema', 'gym']);

const SVO_PLACE_ACTIONS = setOf([
  'eat', 'drink', 'cook', 'read', 'write', 'watch', 'buy', 'make',
  'open', 'close', 'wear', 'use', 'carry', 'find', 'lose', 'keep', 'drive'
]);

const SVO_PLACE_SETS = {
  eat: EAT_PLACES,
  drink: DRINK_PLACES,
  cook: COOK_PLACES,
  read: READ_PLACES,
  write: WRITE_PLACES,
  watch: WATCH_PLACES,
  buy: BUY_PLACES,
  make: MAKE_PLACES,
  open: OPEN_CLOSE_PLACES,
  close: OPEN_CLOSE_PLACES,
  wear: WEAR_PLACES,
  use: USE_PLACES,
  carry: CARRY_PLACES,
  find: FIND_LOSE_PLACES,
  lose: FIND_LOSE_PLACES,
  keep: KEEP_PLACES,
  drive: DRIVE_DEST
};
const ALL_SVO_PLACES = unionOfSets(Object.values(SVO_PLACE_SETS));

// ---------- Семантические классы объектов ----------
const FOOD_MEAL = setOf(['breakfast', 'lunch', 'dinner', 'soup', 'salad', 'rice', 'chicken', 'fish', 'meat', 'egg', 'pizza', 'sandwich', 'bread', 'cheese', 'fruit', 'apple', 'banana', 'orange', 'ice cream']);
const DRINKS = setOf(['water', 'tea', 'coffee', 'milk', 'juice']);
const COOKABLE = setOf(['breakfast', 'lunch', 'dinner', 'soup', 'salad', 'rice', 'chicken', 'fish', 'meat', 'egg', 'pizza']);
const BUYABLE = setOf([
  ...FOOD_MEAL, ...DRINKS,
  'book', 'computer', 'phone', 'car', 'key', 'bag', 'ticket', 'newspaper',
  'table', 'chair', 'bed', 'sofa', 'lamp', 'clock', 'television', 'glass',
  'shirt', 'dress', 'shoes', 'coat', 'umbrella', 'bike'
]);
const MAKEABLE = setOf(['breakfast', 'lunch', 'dinner', 'tea', 'coffee', 'sandwich', 'pizza', 'salad', 'soup']);
const TAKEABLE = setOf(['bag', 'key', 'book', 'phone', 'ticket', 'umbrella', 'coat', 'money', 'glass', 'bus', 'car', 'apple', 'bread', 'sandwich', 'egg', 'banana', 'orange']);
const OPENABLE = setOf(['door', 'window', 'bag', 'book', 'shop']);
const WEARABLE = setOf(['shirt', 'dress', 'shoes', 'coat']);
const USABLE = setOf(['computer', 'phone', 'glass', 'key', 'ticket', 'umbrella']);
const CARRYABLE = setOf(['bag', 'key', 'book', 'phone', 'computer', 'ticket', 'umbrella', 'coat', 'apple', 'bread', 'sandwich', 'glass']);
const FINDABLE = setOf(['key', 'bag', 'phone', 'book', 'ticket', 'letter', 'newspaper', 'money', 'umbrella', 'glass']);
const LOSEABLE = setOf(['key', 'bag', 'phone', 'ticket', 'letter', 'newspaper', 'money', 'umbrella']);
const KEEPABLE = setOf(['key', 'bag', 'phone', 'book', 'ticket', 'letter', 'newspaper', 'money', 'umbrella', 'clock', 'television']);
const DRIVEABLE = setOf(['car']);
const SEEABLE = setOf(['car', 'book', 'phone', 'key', 'bag', 'ticket', 'letter', 'newspaper', 'clock']);
const GETTABLE = setOf(['letter', 'ticket', 'book', 'phone', 'key', 'bag', 'newspaper', 'money', 'water', 'apple', 'bread']);
const HOT_MEALS = setOf(['soup', 'meat', 'rice', 'chicken', 'fish', 'egg', 'pizza', 'salad']);
const HOT_MEAL_PLACES = setOf(['home', 'kitchen', 'cafe', 'restaurant', 'hotel']);

const ACTION_OBJECTS = {
  eat: FOOD_MEAL,
  drink: DRINKS,
  cook: COOKABLE,
  read: setOf(['book', 'letter', 'newspaper']),
  write: setOf(['letter', 'book']),
  watch: setOf(['television']),
  buy: BUYABLE,
  make: MAKEABLE,
  take: TAKEABLE,
  open: OPENABLE,
  close: OPENABLE,
  wear: WEARABLE,
  use: USABLE,
  carry: CARRYABLE,
  find: FINDABLE,
  lose: LOSEABLE,
  keep: KEEPABLE,
  drive: DRIVEABLE,
  see: SEEABLE,
  get: GETTABLE
};

const ALL_SVO_OBJECTS = unionOfSets(Array.from(SVO_PLACE_ACTIONS).map(a => ACTION_OBJECTS[a]));

const SVO_TIME_ACTIONS = setOf([
  'eat', 'drink', 'cook', 'read', 'write', 'watch', 'buy', 'make',
  'get', 'open', 'close', 'wear', 'use', 'find', 'lose', 'drive', 'see'
]);
const ALL_TIME_OBJECTS = unionOfSets(Array.from(SVO_TIME_ACTIONS).map(a => ACTION_OBJECTS[a]));

// ---------- Состояния и причинность ----------
const PERSON_STATE_ADJ = setOf(['happy', 'unhappy', 'sad', 'tired', 'hungry', 'thirsty', 'busy']);
const CONCESSION_ADJ = setOf(['tired', 'busy', 'hungry', 'sad', 'unhappy', 'weak', 'old', 'young', 'slow']);
const PERSON_QUALITY_ADJ = setOf([
  'happy', 'unhappy', 'sad', 'tired', 'hungry', 'thirsty', 'busy', 'ready',
  'friendly', 'healthy', 'unhealthy', 'careful', 'strong', 'weak', 'kind',
  'polite', 'full', 'young', 'old', 'good', 'bad', 'beautiful', 'quiet'
]);

const A2_CAUSAL_ACTIONS = {
  tired: setOf(['work', 'study', 'run', 'walk', 'play', 'teach', 'help', 'cook']),
  hungry: setOf(['work', 'study', 'run', 'walk', 'play']),
  thirsty: setOf(['run', 'walk', 'play']),
  busy: setOf(['work', 'study', 'cook', 'teach', 'help']),
  happy: setOf(['work', 'study', 'play', 'walk', 'run', 'cook', 'read', 'speak', 'live', 'help', 'teach', 'travel', 'go']),
  unhappy: setOf(['work', 'wait', 'sit', 'stay', 'read']),
  sad: setOf(['work', 'wait', 'sit', 'stay', 'read'])
};
const A2_ALL_CAUSAL_ACTIONS = unionOfSets(Object.values(A2_CAUSAL_ACTIONS));

const A2_PLACE_SETS = {};
for (const actSet of Object.values(A2_CAUSAL_ACTIONS)) {
  for (const a of actSet) {
    if (PLACE_ONLY_ACTION_KEYS.has(a) && ACTION_PLACE_SETS[a]) {
      A2_PLACE_SETS[a] = ACTION_PLACE_SETS[a];
    }
  }
}
const ALL_A2_PLACES = unionOfSets(Object.values(A2_PLACE_SETS));

const CONCESSION_ACTIONS = {
  tired: setOf(['work', 'study', 'run', 'walk', 'play', 'teach', 'help', 'cook', 'drive', 'go', 'come', 'travel', 'move']),
  busy: setOf(['work', 'study', 'cook', 'teach', 'help', 'drive', 'go', 'come', 'travel', 'move']),
  hungry: setOf(['work', 'study', 'run', 'walk', 'play', 'teach', 'help', 'cook', 'drive', 'go', 'come', 'travel']),
  sad: setOf(['work', 'study', 'help', 'play', 'walk', 'cook', 'teach']),
  unhappy: setOf(['work', 'study', 'help', 'play', 'walk', 'cook', 'teach']),
  weak: setOf(['work', 'study', 'walk', 'run', 'play', 'help', 'cook', 'teach']),
  old: setOf(['work', 'study', 'walk', 'run', 'play', 'teach', 'help', 'cook', 'drive', 'travel']),
  young: setOf(['work', 'teach', 'run', 'walk', 'play', 'help', 'cook', 'drive', 'travel']),
  slow: setOf(['work', 'study', 'walk', 'run', 'play', 'teach', 'help', 'cook', 'drive', 'go', 'come', 'travel'])
};
const CONCESSION_ALL_ACTIONS = unionOfSets(Object.values(CONCESSION_ACTIONS));

const CONCESSION_PLACE_SETS = {};
for (const actSet of Object.values(CONCESSION_ACTIONS)) {
  for (const a of actSet) {
    if (PLACE_ONLY_ACTION_KEYS.has(a) && ACTION_PLACE_SETS[a]) {
      CONCESSION_PLACE_SETS[a] = ACTION_PLACE_SETS[a];
    }
  }
}
const ALL_CONCESSION_PLACES = unionOfSets(Object.values(CONCESSION_PLACE_SETS));

// ---------- B1 инфинитив + объект ----------
const MODAL_ACTIONS = {
  want: setOf(['read', 'write', 'watch', 'buy', 'eat', 'drink', 'cook', 'make', 'take', 'get', 'open', 'close', 'wear', 'use', 'find', 'keep', 'carry', 'drive']),
  need: setOf(['read', 'write', 'buy', 'eat', 'drink', 'cook', 'make', 'take', 'get', 'open', 'close', 'wear', 'use', 'find', 'keep', 'carry', 'drive']),
  like: setOf(['read', 'write', 'watch', 'eat', 'drink', 'cook', 'make', 'wear', 'use', 'drive']),
  love: setOf(['read', 'write', 'watch', 'eat', 'drink', 'cook', 'make', 'wear', 'use', 'drive']),
  prefer: setOf(['read', 'write', 'watch', 'eat', 'drink', 'cook', 'drive', 'wear', 'use']),
  plan: setOf(['read', 'write', 'watch', 'buy', 'eat', 'drink', 'cook', 'make', 'take', 'get', 'wear', 'use', 'find', 'drive']),
  try: setOf(['read', 'write', 'cook', 'make', 'open', 'close', 'use', 'find', 'carry', 'drive', 'eat', 'drink', 'wear']),
  hope: setOf(['buy', 'get', 'take', 'find'])
};

for (const k of Object.keys(MODAL_ACTIONS)) {
  MODAL_ACTIONS[k].delete('lose');
  MODAL_ACTIONS[k].delete('see');
}

const B1_ALL_ACTIONS = unionOfSets(Object.values(MODAL_ACTIONS));
const ALL_B1_OBJECTS = unionOfSets(Array.from(B1_ALL_ACTIONS).map(a => ACTION_OBJECTS[a]));

// ---------- B2 пассив ----------
const PASSIVE_ACTION_OBJECTS = {
  read: setOf(['book', 'letter', 'newspaper']),
  write: setOf(['letter', 'book']),
  buy: BUYABLE,
  eat: FOOD_MEAL,
  drink: DRINKS,
  cook: COOKABLE,
  make: MAKEABLE,
  watch: setOf(['television']),
  open: OPENABLE,
  close: OPENABLE,
  wear: WEARABLE,
  use: USABLE,
  drive: DRIVEABLE
};
const PASSIVE_PLACE_SETS = {
  read: READ_PLACES,
  write: WRITE_PLACES,
  buy: BUY_PLACES,
  eat: EAT_PLACES,
  drink: DRINK_PLACES,
  cook: COOK_PLACES,
  make: MAKE_PLACES,
  watch: WATCH_PLACES,
  open: OPEN_CLOSE_PLACES,
  close: OPEN_CLOSE_PLACES,
  wear: WEAR_PLACES,
  use: USE_PLACES,
  drive: DRIVE_DEST
};
const ALL_PASSIVE_OBJECTS = unionOfSets(Object.values(PASSIVE_ACTION_OBJECTS));
const ALL_PASSIVE_PLACES = unionOfSets(Object.values(PASSIVE_PLACE_SETS));

// ---------- Персоны и профессии ----------
const BROAD_PERSONS = setOf([
  'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'mother', 'father', 'parent', 'sister', 'brother', 'friend', 'neighbor'
]);

const CHILD_ACTIONS = setOf(['study', 'read', 'write', 'listen', 'speak', 'play', 'run', 'walk', 'sit', 'stand', 'wait', 'eat', 'drink', 'sleep', 'live', 'go', 'come', 'help']);
const SON_DAUGHTER_ACTIONS = setOf([...CHILD_ACTIONS, 'cook', 'drive', 'travel', 'meet']);
const STUDENT_ACTIONS = setOf(['study', 'read', 'write', 'listen', 'speak', 'play', 'run', 'walk', 'sit', 'stand', 'wait', 'eat', 'drink', 'sleep', 'live', 'go', 'come', 'help', 'cook', 'drive', 'travel']);
const TEACHER_ACTIONS = setOf(['teach', 'work', 'study', 'read', 'write', 'speak', 'listen', 'help', 'walk', 'run', 'sit', 'stand', 'wait', 'eat', 'drink', 'cook', 'drive', 'sleep', 'live', 'go', 'come', 'travel', 'play']);
const DOCTOR_ACTIONS = setOf(['work', 'help', 'study', 'read', 'write', 'speak', 'listen', 'walk', 'run', 'sit', 'stand', 'wait', 'eat', 'drink', 'drive', 'sleep', 'live', 'go', 'come', 'cook', 'travel']);
const NURSE_ACTIONS = DOCTOR_ACTIONS;
const DRIVER_ACTIONS = setOf(['drive', 'work', 'wait', 'sit', 'stand', 'walk', 'eat', 'drink', 'sleep', 'live', 'go', 'come', 'travel', 'help', 'read', 'speak', 'listen', 'cook']);
const CHEF_ACTIONS = setOf(['cook', 'work', 'stand', 'wait', 'walk', 'sit', 'eat', 'drink', 'help', 'read', 'write', 'speak', 'listen', 'sleep', 'live', 'go', 'come', 'drive', 'travel']);
const WAITER_ACTIONS = setOf(['work', 'stand', 'wait', 'walk', 'run', 'sit', 'eat', 'drink', 'speak', 'listen', 'help', 'sleep', 'live', 'go', 'come', 'drive']);
const CASHIER_ACTIONS = setOf(['work', 'stand', 'wait', 'sit', 'walk', 'speak', 'listen', 'help', 'eat', 'drink', 'sleep', 'live', 'go', 'come', 'drive']);
const ENGINEER_ACTIONS = setOf(['work', 'study', 'read', 'write', 'speak', 'listen', 'sit', 'stand', 'walk', 'wait', 'eat', 'drink', 'help', 'drive', 'sleep', 'live', 'go', 'come', 'travel']);
const SCIENTIST_ACTIONS = setOf(['work', 'study', 'read', 'write', 'speak', 'listen', 'sit', 'stand', 'walk', 'run', 'wait', 'eat', 'drink', 'help', 'drive', 'sleep', 'live', 'go', 'come', 'travel']);
const ARTIST_ACTIONS = setOf(['work', 'read', 'write', 'speak', 'listen', 'sit', 'stand', 'walk', 'wait', 'eat', 'drink', 'drive', 'sleep', 'live', 'go', 'come', 'travel', 'play']);
const MUSICIAN_ACTIONS = setOf(['work', 'play', 'read', 'write', 'speak', 'listen', 'sit', 'stand', 'walk', 'wait', 'eat', 'drink', 'drive', 'sleep', 'live', 'go', 'come', 'travel']);
const MANAGER_ACTIONS = setOf(['work', 'study', 'read', 'write', 'speak', 'listen', 'sit', 'stand', 'walk', 'wait', 'eat', 'drink', 'help', 'drive', 'sleep', 'live', 'go', 'come', 'travel', 'cook']);
const WORKER_ACTIONS = setOf(['work', 'help', 'read', 'write', 'speak', 'listen', 'walk', 'sit', 'stand', 'wait', 'eat', 'drink', 'cook', 'drive', 'sleep', 'live', 'go', 'come', 'travel']);

const DAILY_OBJECT_ACTIONS = setOf(Object.keys(ACTION_OBJECTS));
const CHILD_DAILY_OBJECT_ACTIONS = setOf([
  'eat', 'drink', 'read', 'write', 'watch', 'take', 'get', 'open', 'close',
  'wear', 'use', 'carry', 'find', 'lose', 'keep', 'see'
]);

const WORK_PLACE_BY_PERSON = {
  teacher: setOf(['school', 'university', 'library', 'home', 'office']),
  doctor: setOf(['hospital', 'office', 'home']),
  nurse: setOf(['hospital', 'office', 'home']),
  chef: setOf(['restaurant', 'cafe', 'hotel', 'kitchen', 'school', 'hospital']),
  waiter: setOf(['cafe', 'restaurant', 'hotel']),
  cashier: setOf(['shop', 'supermarket']),
  driver: setOf(['station', 'airport', 'office', 'city', 'shop', 'supermarket', 'school', 'hospital', 'home']),
  engineer: setOf(['office', 'home', 'school', 'university', 'bank', 'airport', 'station', 'city', 'hospital', 'library']),
  scientist: setOf(['university', 'library', 'office', 'home', 'hospital', 'school', 'city']),
  artist: setOf(['home', 'office', 'school', 'university', 'library', 'cafe', 'city', 'museum', 'park']),
  musician: setOf(['home', 'cafe', 'restaurant', 'hotel', 'school', 'university', 'park', 'city', 'museum', 'cinema']),
  manager: setOf(['office', 'shop', 'supermarket', 'bank', 'airport', 'station', 'hotel', 'restaurant', 'cafe', 'hospital', 'school', 'university', 'home', 'city']),
  worker: WORK_PLACES,
  neighbor: WORK_PLACES,
  mother: WORK_PLACES,
  father: WORK_PLACES,
  parent: WORK_PLACES,
  sister: WORK_PLACES,
  brother: WORK_PLACES,
  friend: WORK_PLACES
};

const STUDY_PLACE_BY_PERSON = {
  child: setOf(['school', 'home', 'room', 'library']),
  son: setOf(['school', 'home', 'room', 'library']),
  daughter: setOf(['school', 'home', 'room', 'library']),
  student: setOf(['school', 'university', 'library', 'home', 'room', 'cafe']),
  teacher: setOf(['school', 'university', 'library', 'home', 'office', 'room', 'cafe']),
  doctor: setOf(['university', 'library', 'home', 'office', 'school', 'hospital']),
  nurse: setOf(['university', 'library', 'home', 'office', 'school', 'hospital']),
  engineer: setOf(['university', 'library', 'home', 'office', 'school']),
  scientist: setOf(['university', 'library', 'home', 'office', 'hospital']),
  manager: setOf(['university', 'library', 'home', 'office', 'school', 'cafe']),
  artist: setOf(['university', 'library', 'home', 'office', 'school', 'cafe']),
  musician: setOf(['university', 'library', 'home', 'office', 'school', 'cafe'])
};

const TEACH_PLACE_BY_PERSON = {
  teacher: TEACH_PLACES,
  scientist: setOf(['university', 'library', 'home', 'office']),
  mother: TEACH_PLACES,
  father: TEACH_PLACES,
  parent: TEACH_PLACES,
  sister: TEACH_PLACES,
  brother: TEACH_PLACES,
  friend: TEACH_PLACES,
  neighbor: TEACH_PLACES
};

const TEACH_ALLOWED_PERSONS = setOf([
  'teacher', 'scientist',
  'mother', 'father', 'parent', 'sister', 'brother', 'friend', 'neighbor',
  'i', 'you', 'he', 'she', 'it', 'we', 'they'
]);

const STUDY_EXCLUDED_PERSONS = setOf(['driver', 'chef', 'waiter', 'cashier', 'worker']);
const WORK_EXCLUDED_PERSONS = setOf(['child', 'son', 'daughter', 'student']);

// ---------- Динамическая совместимость для импортированных слов (Gemini / JSON) ----------
function wordSlots(w) {
  return Array.isArray(w?.slots) ? w.slots : [];
}
function hasSlot(w, slot) {
  return wordSlots(w).includes(slot);
}
function isDynamicAction(w) {
  return hasSlot(w, 'action') || hasSlot(w, 'action_chain');
}
function isDynamicObject(w) {
  return hasSlot(w, 'object') || hasSlot(w, 'meal') || hasSlot(w, 'abstract_object');
}
function isDynamicPlace(w) {
  return hasSlot(w, 'place');
}
function actionIsTransitive(w) {
  const t = w?.verb_meta?.transitivity;
  return t === 'transitive' || t === 'both' || t == null;
}
function actionCanTakePlace(w) {
  const meta = w?.verb_meta || {};
  if (Array.isArray(meta.prep_patterns) && meta.prep_patterns.some(p => (p.takes || []).includes('place'))) {
    return true;
  }
  return meta.transitivity === 'intransitive' || meta.transitivity === 'both' || meta.transitivity == null;
}
function hasV3(w) {
  return !!(w?.forms?.v3 || w?.forms?.v2);
}
function isModalLikeWord(w) {
  return hasSlot(w, 'action_chain') && w?.verb_meta?.takes_infinitive === true;
}

// Явная карта «глагол → допустимые объекты» для B1/B2 абстрактных действий
const DYNAMIC_ACTION_OBJECTS = {
  brainstorm: setOf(['project', 'plan', 'problem', 'solution', 'strategy', 'idea', 'decision', 'proposal', 'improvement']),
  achieve: setOf(['goal', 'success', 'result', 'progress', 'ambition']),
  solve: setOf(['problem', 'issue', 'crisis', 'conflict', 'solution', 'task']),
  develop: setOf(['project', 'plan', 'strategy', 'system', 'product', 'technology', 'idea']),
  improve: setOf(['quality', 'condition', 'situation', 'result', 'project', 'plan', 'skill', 'service', 'process']),
  analyze: setOf(['data', 'research', 'result', 'problem', 'situation', 'report', 'information']),
  predict: setOf(['result', 'trend', 'outcome', 'future', 'situation']),
  reduce: setOf(['risk', 'cost', 'waste', 'damage', 'harm', 'amount', 'problem']),
  provide: setOf(['support', 'information', 'service', 'help', 'resource', 'opportunity']),
  reveal: setOf(['truth', 'secret', 'fact', 'evidence', 'information', 'result']),
  threaten: setOf(['safety', 'security', 'health', 'environment', 'community']),
  transform: setOf(['system', 'economy', 'society', 'community', 'project']),
  unite: setOf(['community', 'people', 'group', 'nation', 'team']),
  weigh: setOf(['evidence', 'argument', 'option', 'proposal', 'factor']),
  advocate: setOf(['education', 'reform', 'policy', 'change', 'idea', 'solution']),
  undertake: setOf(['project', 'research', 'analysis', 'task', 'work']),
  refuse: setOf(['offer', 'request', 'proposal', 'plan', 'idea']),
  reject: setOf(['offer', 'request', 'proposal', 'plan', 'idea']),
help: setOf([
  'person', 'friend', 'parent', 'mother', 'father', 'sister', 'brother',
  'neighbor', 'child', 'student', 'teacher', 'manager', 'worker',
  'community', 'environment'
]),
decide: setOf([
  'plan', 'project', 'strategy', 'problem', 'solution', 'task', 'issue',
  'idea', 'proposal', 'goal', 'decision'
]),
manage: setOf([
  'project', 'team', 'task', 'problem', 'process', 'budget', 'company',
  'community', 'research', 'strategy', 'plan'
]),
support: setOf([
  'person', 'friend', 'project', 'idea', 'plan', 'team', 'community',
  'research', 'environment', 'education', 'reform', 'policy', 'company'
]),
organize: setOf([
  'event', 'campaign', 'project', 'team', 'meeting', 'conference',
  'community', 'research', 'plan', 'strategy'
]),
say: setOf(['word', 'phrase', 'sentence', 'hello', 'sorry', 'thanks', 'truth']),
forget: setOf(['name', 'password', 'number', 'key', 'promise', 'problem', 'worry']),
discuss: setOf([
  'problem', 'project', 'plan', 'idea', 'strategy', 'issue', 'proposal',
  'solution', 'research'
]),
explain: setOf([
  'problem', 'idea', 'rule', 'task', 'concept', 'strategy', 'solution',
  'plan', 'project', 'decision'
]),
share: setOf([
  'idea', 'plan', 'project', 'information', 'resource', 'experience',
  'data', 'research', 'strategy'
])
};

const FOOD_VERBS = setOf([
  'eat', 'drink', 'cook', 'make', 'buy', 'take', 'get',
  'want', 'need', 'like', 'love', 'prefer', 'try', 'hope',
  'have breakfast', 'have lunch', 'have dinner'
]);

const ABSTRACT_VERBS = setOf([
  'achieve', 'solve', 'develop', 'improve', 'analyze', 'predict', 'reduce',
  'provide', 'reveal', 'threaten', 'transform', 'unite', 'weigh', 'advocate',
  'undertake', 'refuse', 'reject', 'support', 'organize', 'brainstorm',
  'decide', 'manage', 'discuss', 'explain', 'share', 'help'
]);

const STRICT_TEMPLATES = setOf([
  'b1_verb_infinitive_object',
  'b2_passive_voice',
  'c1_c2_concession_despite'
]);

const B1_EXCLUDED_ACTIONS = setOf(['lose', 'see', 'say', 'forget']);

function isDynamicObjectForAction(action, object) {
  if (!object) return true;
  const al = lemmaOf(action);
  const ol = lemmaOf(object);

  // Явный whitelist — приоритет
  const explicit = DYNAMIC_ACTION_OBJECTS[al];
  if (explicit) return explicit.has(ol);

  const hasObj = hasSlot(object, 'object');
  const hasAbstract = hasSlot(object, 'abstract_object');
  const hasMeal = hasSlot(object, 'meal');

  // 1) Еда/напитки — только для FOOD_VERBS
  if (hasMeal && !FOOD_VERBS.has(al)) return false;

  // 2) Ни object, ни abstract — отказ
  if (!hasObj && !hasAbstract) return false;

  // 3) Если у объекта есть abstract_object — глагол должен быть абстрактным
  //    (даже если одновременно есть object, как у project/plan/idea)
  if (hasAbstract && !ABSTRACT_VERBS.has(al)) return false;

  // 4) Чистый object (без abstract) — разрешаем только «безопасным» глаголам
  //    или тем, у кого явный whitelist (уже проверен выше)
  if (hasObj && !hasAbstract) {
    const SAFE_OBJ_VERBS = setOf([
      'want', 'need', 'like', 'love', 'prefer', 'try', 'hope', 'plan',
      'buy', 'take', 'get', 'find', 'lose', 'keep', 'carry', 'see',
      'open', 'close', 'wear', 'use', 'drive', 'read', 'write', 'watch',
      'eat', 'drink', 'cook', 'make', 'help'
    ]);
    if (!SAFE_OBJ_VERBS.has(al)) return false;
  }

  return true;
}

export function isPersonActionCompatible(person, action) {
  const p = lemmaOf(person);
  const a = lemmaOf(action);
  if (!p || !a) return true;

  if (a.startsWith('have ')) return true;

  if (DAILY_OBJECT_ACTIONS.has(a)) {
    if (p === 'child') return CHILD_DAILY_OBJECT_ACTIONS.has(a);
    if (a === 'cook' && ['son', 'daughter'].includes(p)) return true;
    if (a === 'drive' && ['son', 'daughter'].includes(p)) return true;
    return true;
  }

  if (a === 'teach') return TEACH_ALLOWED_PERSONS.has(p);
  if (a === 'study') return !STUDY_EXCLUDED_PERSONS.has(p);
  if (a === 'work') return !WORK_EXCLUDED_PERSONS.has(p);

  if (BROAD_PERSONS.has(p)) return true;

  const map = {
    child: CHILD_ACTIONS,
    son: SON_DAUGHTER_ACTIONS,
    daughter: SON_DAUGHTER_ACTIONS,
    student: STUDENT_ACTIONS,
    teacher: TEACHER_ACTIONS,
    doctor: DOCTOR_ACTIONS,
    nurse: NURSE_ACTIONS,
    driver: DRIVER_ACTIONS,
    chef: CHEF_ACTIONS,
    waiter: WAITER_ACTIONS,
    cashier: CASHIER_ACTIONS,
    engineer: ENGINEER_ACTIONS,
    scientist: SCIENTIST_ACTIONS,
    artist: ARTIST_ACTIONS,
    musician: MUSICIAN_ACTIONS,
    manager: MANAGER_ACTIONS,
    worker: WORKER_ACTIONS
  };

  const allowed = map[p];
  if (!allowed) return true;
  return allowed.has(a);
}

export function isPersonActionPlaceCompatible(person, action, place) {
  const p = lemmaOf(person);
  const a = lemmaOf(action);
  const pl = lemmaOf(place);
  if (!p || !a || !pl) return true;

  if (a === 'work') {
    const allowed = WORK_PLACE_BY_PERSON[p] || WORK_PLACES;
    return allowed.has(pl);
  }
  if (a === 'study') {
    const allowed = STUDY_PLACE_BY_PERSON[p] || STUDY_PLACES;
    return allowed.has(pl);
  }
  if (a === 'teach') {
    const allowed = TEACH_PLACE_BY_PERSON[p] || TEACH_PLACES;
    return allowed.has(pl);
  }

  if (a === 'cook' && ['cafe', 'restaurant', 'hotel'].includes(pl)) {
    const disallowedCooks = [
      'teacher', 'doctor', 'nurse', 'driver', 'cashier', 'engineer',
      'scientist', 'artist', 'musician', 'student', 'child', 'son', 'daughter', 'waiter'
    ];
    if (disallowedCooks.includes(p)) return false;
  }
  if (a === 'play' && pl === 'school') {
    return ['child', 'son', 'daughter', 'student'].includes(p);
  }
  if (p === 'child' && a.startsWith('have ')) {
    return setOf(['home', 'kitchen', 'school', 'park', 'beach', 'cafe', 'restaurant', 'hotel']).has(pl);
  }
  return true;
}

export function isPersonStateCompatible(person, state) {
  const p = lemmaOf(person);
  const s = lemmaOf(state);
  if (s === 'old' && ['child', 'son', 'daughter', 'student'].includes(p)) return false;
  return true;
}

// ---------- Фильтрация слов для слота ----------
export function filterWordsForSlotCompat(template, role, words, currentSlots = {}) {
  const tid = template?.id;
  const list = Array.isArray(words) ? words : [];
  const cur = currentSlots || {};
  const curAction = cur.action;
  const curPlace = cur.place;
  const curObject = cur.object;
  const curState = cur.state_adj;
  const curModal = cur.action_modal;
  const curPerson = cur.person;

  if (role === 'time') {
    return list.filter(w => isTimeCompatibleWithAction(curAction, w, template));
  }

  if (role === 'person') {
    return list.filter(w => {
      if (curAction && !isPersonActionCompatible(w, curAction) && !isDynamicAction(curAction)) return false;
      if (curAction && curPlace && !isPersonActionPlaceCompatible(w, curAction, curPlace)) return false;
      if (curState && (tid === 'a1_sv_quality' || tid === 'a2_state_reason' || tid === 'c1_c2_concession_despite')) {
        if (!isPersonStateCompatible(w, curState)) return false;
      }
      return true;
    });
  }

  if (role === 'state_adj') {
    if (tid === 'a1_sv_quality') {
      return list.filter(w => PERSON_QUALITY_ADJ.has(lemmaOf(w)) &&
        (!curPerson || isPersonStateCompatible(curPerson, w)));
    }
    if (tid === 'a2_state_reason') {
      return list.filter(w => {
        const l = lemmaOf(w);
        if (!PERSON_STATE_ADJ.has(l)) return false;
        if (curPerson && !isPersonStateCompatible(curPerson, w)) return false;
        if (curAction && A2_CAUSAL_ACTIONS[l] && !A2_CAUSAL_ACTIONS[l].has(lemmaOf(curAction))) return false;
        return true;
      });
    }
    if (tid === 'c1_c2_concession_despite') {
      return list.filter(w => {
        const l = lemmaOf(w);
        const hardOk = CONCESSION_ADJ.has(l);
        const dynamicOk = hasSlot(w, 'state_adj');
        if (!hardOk && !dynamicOk) return false;
        if (curPerson && !isPersonStateCompatible(curPerson, w)) return false;
        if (curAction && hardOk && CONCESSION_ACTIONS[l] && !CONCESSION_ACTIONS[l].has(lemmaOf(curAction)) && !isDynamicAction(curAction)) return false;
        return true;
      });
    }
    return list;
  }

  if (role === 'action_modal') {
    return list.filter(w =>
      CHAIN_MODALS.has(lemmaOf(w)) ||
      (hasSlot(w, 'action_chain') && w?.verb_meta?.takes_infinitive === true)
    );
  }

  if (role === 'action') {
    return list.filter(w => {
      const l = lemmaOf(w);
      if (CHAIN_MODALS.has(l)) return false;

      if (tid === 'a1_svpt_basic') {
        if (!PLACE_ONLY_ACTION_KEYS.has(l)) return false;
        const set = PLACE_ONLY_ACTION_SETS[l];
        if (!set) return false;
        if (curPlace && !set.has(lemmaOf(curPlace))) return false;
        if (curPerson && !isPersonActionCompatible(curPerson, w)) return false;
        if (curPerson && curPlace && !isPersonActionPlaceCompatible(curPerson, w, curPlace)) return false;
        if (cur.time && !isTimeCompatibleWithAction(w, cur.time, template)) return false;
        return true;
      }
      if (tid === 'a1_svo_meal_place') {
        if (!SVO_PLACE_ACTIONS.has(l) || !ACTION_OBJECTS[l] || !SVO_PLACE_SETS[l]) return false;
        if (curObject && !ACTION_OBJECTS[l].has(lemmaOf(curObject))) return false;
        if (curPlace && !SVO_PLACE_SETS[l].has(lemmaOf(curPlace))) return false;
        if (curPerson && !isPersonActionCompatible(curPerson, w)) return false;
        if (curPerson && curPlace && !isPersonActionPlaceCompatible(curPerson, w, curPlace)) return false;
        return true;
      }
      if (tid === 'a1_svo_time') {
        if (!SVO_TIME_ACTIONS.has(l) || !ACTION_OBJECTS[l]) return false;
        if (curObject && !ACTION_OBJECTS[l].has(lemmaOf(curObject))) return false;
        if (curPerson && !isPersonActionCompatible(curPerson, w)) return false;
        if (cur.time && !isTimeCompatibleWithAction(w, cur.time, template)) return false;
        return true;
      }
      if (tid === 'a2_state_reason') {
        if (!PLACE_ONLY_ACTION_KEYS.has(l)) return false;
        if (!curState) {
          if (!A2_ALL_CAUSAL_ACTIONS.has(l)) return false;
        } else {
          const set = A2_CAUSAL_ACTIONS[lemmaOf(curState)];
          if (!set || !set.has(l)) return false;
        }
        const placeSet = ACTION_PLACE_SETS[l];
        if (!placeSet) return false;
        if (curPlace && !placeSet.has(lemmaOf(curPlace))) return false;
        if (curPerson && !isPersonActionCompatible(curPerson, w)) return false;
        if (curPerson && curPlace && !isPersonActionPlaceCompatible(curPerson, w, curPlace)) return false;
        return true;
      }
      if (tid === 'c1_c2_concession_despite') {
        const hardOk = PLACE_ONLY_ACTION_KEYS.has(l);
        const dynamicOk = isDynamicAction(w) && !actionIsTransitive(w) && actionCanTakePlace(w);
        if (!hardOk && !dynamicOk) return false;

        if (hardOk) {
          if (!curState) {
            if (!CONCESSION_ALL_ACTIONS.has(l)) return false;
          } else {
            const set = CONCESSION_ACTIONS[lemmaOf(curState)];
            if (set && !set.has(l) && !isDynamicAction(w)) return false;
          }
        }

        if (hardOk) {
          const placeSet = ACTION_PLACE_SETS[l];
          if (!placeSet) return false;
          if (curPlace && !placeSet.has(lemmaOf(curPlace))) return false;
        } else {
          if (curPlace && !isDynamicPlace(curPlace)) return false;
        }

        if (curPerson && hardOk && !isPersonActionCompatible(curPerson, w)) return false;
        if (curPerson && curPlace && hardOk && !isPersonActionPlaceCompatible(curPerson, w, curPlace)) return false;
        return true;
      }
      if (tid === 'b1_verb_infinitive_object') {
      if (B1_EXCLUDED_ACTIONS.has(l)) return false;
        const objSet = ACTION_OBJECTS[l];
        const isModalLike = isModalLikeWord(w);
        const dynamicOk = isDynamicAction(w) && !CHAIN_MODALS.has(l) && !isModalLike;
        if (!objSet && !dynamicOk) return false;

      if (curModal) {
  const ml = lemmaOf(curModal);
  const allowed = MODAL_ACTIONS[ml];
  const modalMetaOk = curModal?.verb_meta?.takes_infinitive === true;
  if (allowed) {
    if (!allowed.has(l)) return false;
  } else if (!modalMetaOk) {
    return false;
  } else {
    // decide/manage: явной карты MODAL_ACTIONS нет, но takes_infinitive=true
    if (!objSet && !DYNAMIC_ACTION_OBJECTS[l]) return false;
  }
} else if (!B1_ALL_ACTIONS.has(l) && !dynamicOk) {
  return false;
}
        if (curObject) {
          if (objSet && !objSet.has(lemmaOf(curObject))) return false;
          if (!objSet && !isDynamicObjectForAction(w, curObject)) return false;
          if (!actionIsTransitive(w)) return false;
        }
        if (curPerson && !isPersonActionCompatible(curPerson, w) && !dynamicOk) return false;
        return true;
      }
      if (tid === 'b2_passive_voice') {
  const baseOk = !!PASSIVE_ACTION_OBJECTS[l];
  const isModalLike = isModalLikeWord(w);
  const B2_EXCLUDED = setOf([
  'get', 'see', 'say', 'forget', 'help', 'want', 'need', 'like', 'love', 'prefer', 'try', 'hope', 'find', 'carry', 'keep', 'lose'
]);
  const dynamicOk = isDynamicAction(w) && actionIsTransitive(w) && hasV3(w) && !isModalLike && !B2_EXCLUDED.has(l);
  if (!baseOk && !dynamicOk) return false;

        if (curObject) {
          if (baseOk && !PASSIVE_ACTION_OBJECTS[l].has(lemmaOf(curObject))) return false;
          if (!baseOk && !isDynamicObjectForAction(w, curObject)) return false;
        }
        if (curPlace) {
          if (baseOk && !PASSIVE_PLACE_SETS[l]?.has(lemmaOf(curPlace))) return false;
          if (!baseOk && !isDynamicPlace(curPlace)) return false;
        }
        if (curPerson && !isPersonActionCompatible(curPerson, w) && !dynamicOk) return false;
        return true;
      }
      return true;
    });
  }

  if (role === 'place') {
    return list.filter(w => {
      const pl = lemmaOf(w);
      if (tid === 'a1_svpt_basic') {
        if (curAction) {
          const set = PLACE_ONLY_ACTION_SETS[lemmaOf(curAction)];
          if (!set || !set.has(pl)) return false;
        } else if (!ALL_PLACE_ONLY_PLACES.has(pl)) {
          return false;
        }
        if (curPerson && curAction && !isPersonActionPlaceCompatible(curPerson, curAction, w)) return false;
        return true;
      }
      if (tid === 'a1_svo_meal_place') {
        const objLemma = curObject?.lemma?.toLowerCase();
        if (curObject && HOT_MEALS.has(objLemma) && !HOT_MEAL_PLACES.has(pl)) {
          return false;
        }
        if (
          curAction &&
          lemmaOf(curAction) === 'buy' &&
          curObject &&
          (FOOD_MEAL.has(objLemma) || DRINKS.has(objLemma)) &&
          !FOOD_BUY_PLACES.has(pl)
        ) {
          return false;
        }
        if (curAction) {
          const set = SVO_PLACE_SETS[lemmaOf(curAction)];
          if (!set || !set.has(pl)) return false;
        } else if (!ALL_SVO_PLACES.has(pl)) {
          return false;
        }
        if (curPerson && curAction && !isPersonActionPlaceCompatible(curPerson, curAction, w)) return false;
        return true;
      }
      if (tid === 'a2_state_reason') {
        if (curAction) {
          const set = A2_PLACE_SETS[lemmaOf(curAction)] || ACTION_PLACE_SETS[lemmaOf(curAction)];
          if (!set || !set.has(pl)) return false;
        } else if (!ALL_A2_PLACES.has(pl)) {
          return false;
        }
        if (curPerson && curAction && !isPersonActionPlaceCompatible(curPerson, curAction, w)) return false;
        return true;
      }
      if (tid === 'b2_passive_voice') {
        const objLemma = curObject?.lemma?.toLowerCase();
        if (objLemma === 'car' && ['kitchen', 'room', 'bedroom', 'cafe', 'restaurant', 'library', 'gym'].includes(pl)) {
          return false;
        }
        if (curAction) {
          const set = PASSIVE_PLACE_SETS[lemmaOf(curAction)];
          if (set && !set.has(pl)) return false;
          if (!set && !isDynamicPlace(w)) return false;
        } else if (!ALL_PASSIVE_PLACES.has(pl) && !isDynamicPlace(w)) {
          return false;
        }
        if (curPerson && curAction && !isPersonActionPlaceCompatible(curPerson, curAction, w)) return false;
        return true;
      }
      if (tid === 'c1_c2_concession_despite') {
        if (curAction) {
          const set = CONCESSION_PLACE_SETS[lemmaOf(curAction)] || ACTION_PLACE_SETS[lemmaOf(curAction)];
          if (set && !set.has(pl) && !isDynamicAction(curAction)) return false;
          if (!set && !isDynamicPlace(w)) return false;
        } else if (!ALL_CONCESSION_PLACES.has(pl) && !isDynamicPlace(w)) {
          return false;
        }
        if (curPerson && curAction && !isPersonActionPlaceCompatible(curPerson, curAction, w)) return false;
        return true;
      }
      return true;
    });
  }

  if (role === 'object') {
    return list.filter(w => {
      const ol = lemmaOf(w);
      if (tid === 'a1_svo_meal_place') {
        if (curAction) {
          const set = ACTION_OBJECTS[lemmaOf(curAction)];
          if (!set || !set.has(ol)) return false;
        } else if (!ALL_SVO_OBJECTS.has(ol)) {
          return false;
        }
        return true;
      }
      if (tid === 'a1_svo_time') {
        if (curAction) {
          const set = ACTION_OBJECTS[lemmaOf(curAction)];
          if (!set || !set.has(ol)) return false;
        } else if (!ALL_TIME_OBJECTS.has(ol)) {
          return false;
        }
        return true;
      }
      if (tid === 'b1_verb_infinitive_object') {
        if (curAction) {
          const al = lemmaOf(curAction);
          const set = ACTION_OBJECTS[al];
          if (set) {
            if (!set.has(ol)) return false;
          } else {
            if (!isDynamicObjectForAction(curAction, w)) return false;
          }
          return true;
        }
        if (curModal) {
          const allowedActions = MODAL_ACTIONS[lemmaOf(curModal)] || new Set();
          const allowedObjs = unionOfSets(Array.from(allowedActions).map(a => ACTION_OBJECTS[a]));
          if (!allowedObjs.has(ol) && !isDynamicObject(w)) return false;
        } else if (!ALL_B1_OBJECTS.has(ol) && !isDynamicObject(w)) {
          return false;
        }
        return true;
      }
      if (tid === 'b2_passive_voice') {
        if (curAction) {
          const set = PASSIVE_ACTION_OBJECTS[lemmaOf(curAction)];
          if (set) {
            if (!set.has(ol)) return false;
          } else {
            if (!isDynamicObjectForAction(curAction, w)) return false;
          }
        } else if (!ALL_PASSIVE_OBJECTS.has(ol) && !isDynamicObject(w)) {
          return false;
        }
        return true;
      }
      return true;
    });
  }

  return list;
}

// ---------- Генерация валидного фрейма ----------
function pickRandom(arr, rnd = Math.random) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(rnd() * arr.length)];
}

export function buildRandomFrame(template, pools, rnd = Math.random) {
  const result = {};
  const tid = template?.id;
  const pool = pools || {};

  if (tid === 'a1_svpt_basic') {
    const combos = [];
    for (const action of pool.action || []) {
      const l = lemmaOf(action);
      if (!PLACE_ONLY_ACTION_KEYS.has(l)) continue;
      const set = PLACE_ONLY_ACTION_SETS[l];
      if (!set) continue;
      const places = (pool.place || []).filter(p => set.has(lemmaOf(p)));
      if (places.length) combos.push({ action, places });
    }
    const combo = pickRandom(combos, rnd);
    if (combo) {
      const place = pickRandom(combo.places, rnd);
      const persons = (pool.person || []).filter(p =>
        isPersonActionCompatible(p, combo.action) &&
        isPersonActionPlaceCompatible(p, combo.action, place)
      );
      result.person = pickRandom(persons.length ? persons : pool.person, rnd);
      result.action = combo.action;
      result.place = place;
    }
    const times = (pool.time || []).filter(t => isTimeCompatibleWithAction(result.action, t, template));
    if (times.length) {
      result.time = pickRandom(times, rnd);
    }
  }

  else if (tid === 'a1_svo_meal_place') {
    const combos = [];
    for (const action of pool.action || []) {
      const l = lemmaOf(action);
      if (!SVO_PLACE_ACTIONS.has(l)) continue;
      const objects = (pool.object || []).filter(o => ACTION_OBJECTS[l]?.has(lemmaOf(o)));
      const places = (pool.place || []).filter(p => SVO_PLACE_SETS[l]?.has(lemmaOf(p)));
      for (const object of objects) {
        const ol = lemmaOf(object);
        let filteredPlaces = places;

        if (HOT_MEALS.has(ol)) {
          filteredPlaces = filteredPlaces.filter(p => HOT_MEAL_PLACES.has(lemmaOf(p)));
        }

        if (
          lemmaOf(action) === 'buy' &&
          (FOOD_MEAL.has(ol) || DRINKS.has(ol))
        ) {
          filteredPlaces = filteredPlaces.filter(p => FOOD_BUY_PLACES.has(lemmaOf(p)));
        }

        if (filteredPlaces.length) {
          combos.push({ action, object, places: filteredPlaces });
        }
      }
    }
    const combo = pickRandom(combos, rnd);
    if (combo) {
      const object = combo.object;
      const place = pickRandom(combo.places, rnd);
      const persons = (pool.person || []).filter(p =>
        isPersonActionCompatible(p, combo.action) &&
        isPersonActionPlaceCompatible(p, combo.action, place)
      );
      result.person = pickRandom(persons.length ? persons : pool.person, rnd);
      result.action = combo.action;
      result.object = object;
      result.place = place;
    }
  }

  else if (tid === 'a1_svo_time') {
    const combos = [];
    for (const action of pool.action || []) {
      const l = lemmaOf(action);
      if (!SVO_TIME_ACTIONS.has(l)) continue;
      const objects = (pool.object || []).filter(o => ACTION_OBJECTS[l]?.has(lemmaOf(o)));
      if (objects.length) combos.push({ action, objects });
    }
    const combo = pickRandom(combos, rnd);
    if (combo) {
      const object = pickRandom(combo.objects, rnd);
      const persons = (pool.person || []).filter(p => isPersonActionCompatible(p, combo.action));
      result.person = pickRandom(persons.length ? persons : pool.person, rnd);
      result.action = combo.action;
      result.object = object;
    }
    const times = (pool.time || []).filter(t => isTimeCompatibleWithAction(result.action, t, template));
    if (times.length) result.time = pickRandom(times, rnd);
  }

  else if (tid === 'a1_sv_quality') {
    const combos = [];
    for (const state of pool.state_adj || []) {
      if (!PERSON_QUALITY_ADJ.has(lemmaOf(state))) continue;
      const persons = (pool.person || []).filter(p => isPersonStateCompatible(p, state));
      if (persons.length) combos.push({ state, persons });
    }
    const combo = pickRandom(combos, rnd);
    if (combo) {
      result.state_adj = combo.state;
      result.person = pickRandom(combo.persons, rnd);
    }
  }

  else if (tid === 'a2_state_reason') {
    const combos = [];
    for (const state of pool.state_adj || []) {
      const sl = lemmaOf(state);
      if (!PERSON_STATE_ADJ.has(sl)) continue;
      const actions = (pool.action || []).filter(a =>
        PLACE_ONLY_ACTION_KEYS.has(lemmaOf(a)) &&
        A2_CAUSAL_ACTIONS[sl]?.has(lemmaOf(a))
      );
      for (const action of actions) {
        const al = lemmaOf(action);
        const set = PLACE_ONLY_ACTION_SETS[al];
        if (!set) continue;
        const places = (pool.place || []).filter(p => set.has(lemmaOf(p)));
        for (const place of places) {
          const persons = (pool.person || []).filter(p =>
            isPersonActionCompatible(p, action) &&
            isPersonActionPlaceCompatible(p, action, place) &&
            isPersonStateCompatible(p, state)
          );
          if (persons.length) combos.push({ state, action, place, persons });
        }
      }
    }
    const combo = pickRandom(combos, rnd);
    if (combo) {
      result.state_adj = combo.state;
      result.action = combo.action;
      result.place = combo.place;
      result.person = pickRandom(combo.persons, rnd);
    }
  }

  else if (tid === 'c1_c2_concession_despite') {
    const combos = [];
    for (const state of pool.state_adj || []) {
      const sl = lemmaOf(state);
      const hardAdjOk = CONCESSION_ADJ.has(sl);
      const dynamicAdjOk = hasSlot(state, 'state_adj');
      if (!hardAdjOk && !dynamicAdjOk) continue;

      const actions = (pool.action || []).filter(a => {
        const al = lemmaOf(a);
        if (PLACE_ONLY_ACTION_KEYS.has(al)) {
          if (hardAdjOk) return CONCESSION_ACTIONS[sl]?.has(al) ?? false;
          return true;
        }
        if (isModalLikeWord(a)) return false;
        return isDynamicAction(a) && !actionIsTransitive(a) && actionCanTakePlace(a);
      });

      for (const action of actions) {
        const al = lemmaOf(action);
        const set = PLACE_ONLY_ACTION_SETS[al];
        const places = (pool.place || []).filter(p => {
          if (set) return set.has(lemmaOf(p));
          return isDynamicPlace(p);
        });

        for (const place of places) {
          const persons = (pool.person || []).filter(p =>
            isPersonActionCompatible(p, action) &&
            isPersonActionPlaceCompatible(p, action, place) &&
            isPersonStateCompatible(p, state)
          );
          if (persons.length) combos.push({ state, action, place, persons });
        }
      }
    }
    const combo = pickRandom(combos, rnd);
    if (combo) {
      result.state_adj = combo.state;
      result.action = combo.action;
      result.place = combo.place;
      result.person = pickRandom(combo.persons, rnd);
    }
    const conj = pool.conjunction_adv || [];
    if (conj.length) result.conjunction_adv = pickRandom(conj, rnd);
  }

  else if (tid === 'b1_verb_infinitive_object') {
    const combos = [];
    for (const modal of pool.action_modal || []) {
      const ml = lemmaOf(modal);
      const modalHardOk = !!MODAL_ACTIONS[ml];
      const modalDynamicOk = modal?.verb_meta?.takes_infinitive === true;
      if (!modalHardOk && !modalDynamicOk) continue;

      const actions = (pool.action || []).filter(a => {
  const al = lemmaOf(a);
  if (B1_EXCLUDED_ACTIONS.has(al)) return false;
  if (ACTION_OBJECTS[al]) {
    return modalHardOk && MODAL_ACTIONS[ml].has(al);
  }
  if (isModalLikeWord(a)) return false;
  return isDynamicAction(a) && actionIsTransitive(a);
});

      for (const action of actions) {
        const al = lemmaOf(action);
        const objSet = ACTION_OBJECTS[al];
        const objects = (pool.object || []).filter(o => {
          if (objSet) return objSet.has(lemmaOf(o));
          return isDynamicObjectForAction(action, o);
        });

        for (const object of objects) {
          let persons = (pool.person || []).filter(p => isPersonActionCompatible(p, action));
          if (!persons.length && !objSet) {
            persons = (pool.person || []).filter(p =>
              ['i', 'you', 'he', 'she', 'it', 'we', 'they', 'teacher', 'student', 'manager', 'engineer', 'scientist'].includes(lemmaOf(p))
            );
          }
          if (persons.length) combos.push({ modal, action, object, persons });
        }
      }
    }
    const combo = pickRandom(combos, rnd);
    if (combo) {
      result.action_modal = combo.modal;
      result.action = combo.action;
      result.object = combo.object;
      result.person = pickRandom(combo.persons, rnd);
    }
  }

  else if (tid === 'b2_passive_voice') {
    const combos = [];
    const B2_EXCLUDED = setOf([
  'get', 'see', 'say', 'forget', 'help', 'want', 'need', 'like', 'love', 'prefer', 'try', 'hope', 'find', 'carry', 'keep', 'lose'
]);
for (const action of pool.action || []) {
  const al = lemmaOf(action);
  const baseOk = !!PASSIVE_ACTION_OBJECTS[al];
  const isModalLike = isModalLikeWord(action);
  const dynamicOk = isDynamicAction(action) && actionIsTransitive(action) && hasV3(action) && !isModalLike && !B2_EXCLUDED.has(al);
  if (!baseOk && !dynamicOk) continue;

      const objects = (pool.object || []).filter(o => {
        if (baseOk) return PASSIVE_ACTION_OBJECTS[al].has(lemmaOf(o));
        return isDynamicObjectForAction(action, o);
      });

      const places = (pool.place || []).filter(p => {
        if (baseOk) return PASSIVE_PLACE_SETS[al]?.has(lemmaOf(p));
        return isDynamicPlace(p);
      });

      for (const object of objects) {
        for (const place of places) {
          const persons = (pool.person || []).filter(p =>
            isPersonActionCompatible(p, action) &&
            isPersonActionPlaceCompatible(p, action, place)
          );
          combos.push({ action, object, place, persons });
        }
      }
    }
    const combo = pickRandom(combos, rnd);
    if (combo) {
      result.object = combo.object;
      result.action = combo.action;
      result.place = combo.place;
      if (combo.persons.length) result.person = pickRandom(combo.persons, rnd);
    }
  }

    if (STRICT_TEMPLATES.has(tid)) {
    for (const slot of template?.slots || []) {
      if (result[slot.role]) continue;
      const options = filterWordsForSlotCompat(template, slot.role, pool[slot.role] || [], result);
      if (!options.length) {
        return { __invalid: true, __reason: `no_options_for_${slot.role}`, __template: tid };
      }
      result[slot.role] = pickRandom(options, rnd);
    }
    return result;
  }

  // A1/A2 — мягкий фоллбэк как раньше
  for (const slot of template?.slots || []) {
    if (result[slot.role]) continue;
    let options = filterWordsForSlotCompat(template, slot.role, pool[slot.role] || [], result);
    if (!options.length) {
      options = (pool[slot.role] || []).filter(w => slot.role !== 'time' || !TIME_EXCLUDED.has(lemmaOf(w)));
    }
    if (!options.length) options = pool[slot.role] || [];
    const chosen = pickRandom(options, rnd);
    if (chosen) result[slot.role] = chosen;
  }

  return result;
}