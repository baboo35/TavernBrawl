/**
 * i18n — модуль локализации (BE / RU / EN)
 * Переводы загружаются из assets/lang/*.json
 */

const LANG_ORDER = ['by', 'ru', 'en'];
const LANG_STORAGE_KEY = 'tavern_brawl_lang';
const LANG_MAP = { by: 'bel', ru: 'rus', en: 'eng' };
const LANG_LABELS = { by: 'БЕЛ', ru: 'РУС', en: 'ENG' };

let translations = {};
let currentLang = detectLang();

/**
 * Загружает переводы из JSON-файлов
 * @param {string} base - базовый путь (например, './assets/lang/')
 * @returns {Promise<void>}
 */
async function loadTranslations(base = './assets/lang/') {
  const promises = LANG_ORDER.map(async (lang) => {
    try {
      const resp = await fetch(`${base}${LANG_MAP[lang]}.json`);
      if (resp.ok) {
        translations[lang] = await resp.json();
      } else {
        console.warn(`i18n: Failed to load ${LANG_MAP[lang]}.json (HTTP ${resp.status})`);
        translations[lang] = {};
      }
    } catch (e) {
      console.warn(`i18n: Error loading ${LANG_MAP[lang]}.json:`, e.message);
      translations[lang] = {};
    }
  });
  await Promise.all(promises);
  console.log('i18n: Translations loaded for:', Object.keys(translations));
}

/**
 * Получить перевод по ключу
 * @param {string} key
 * @param {Object} vars - подстановочные переменные {n: 5}
 * @returns {string}
 */
function t(key, vars = {}) {
  const dict = translations[currentLang] || {};
  let str = dict[key];

  // Фоллбэк: если ключа нет в текущем языке, пробуем русский, потом английский
  if (str === undefined) {
    str = translations.ru?.[key];
  }
  if (str === undefined) {
    str = translations.en?.[key];
  }
  if (str === undefined) {
    str = key; // Возвращаем сам ключ, если перевод не найден
  }

  // Подстановка переменных {n}, {name} и т.д.
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }

  return str;
}

/**
 * Получить метку языка (БЕЛ, РУС, ENG)
 */
function getLangLabel(lang) {
  return LANG_LABELS[lang] || lang.toUpperCase();
}

/**
 * Переключить язык на следующий
 * @returns {string} новый язык
 */
function cycleLang() {
  const idx = LANG_ORDER.indexOf(currentLang);
  currentLang = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
  try { localStorage.setItem(LANG_STORAGE_KEY, currentLang); } catch (_) {}
  return currentLang;
}

/**
 * Установить конкретный язык
 * @param {string} lang
 */
function setLang(lang) {
  if (LANG_ORDER.includes(lang)) {
    currentLang = lang;
    try { localStorage.setItem(LANG_STORAGE_KEY, lang); } catch (_) {}
  }
}

/**
 * Определить язык из localStorage или системы
 * @returns {string}
 */
function detectLang() {
  try {
    const s = localStorage.getItem(LANG_STORAGE_KEY);
    if (s && LANG_ORDER.includes(s)) return s;
  } catch (_) {}
  // Можно добавить определение по языку браузера
  return 'by';
}

/**
 * Получить текущий язык
 * @returns {string}
 */
function getCurrentLang() {
  return currentLang;
}

/**
 * Получить все доступные языки
 * @returns {string[]}
 */
function getLangOrder() {
  return [...LANG_ORDER];
}

export {
  t,
  loadTranslations,
  currentLang,
  getCurrentLang,
  LANG_ORDER,
  getLangOrder,
  getLangLabel,
  cycleLang,
  setLang,
  detectLang,
  LANG_MAP,
  translations
};
