/**
 * i18n — локализация (BE / RU / EN)
 * Глобальные переменные: TRANSLATIONS, currentLang, t(), loadTranslations(), cycleLang()
 */

var LANG_ORDER = ['by', 'ru', 'en'];
var LANG_MAP = { by: 'bel', ru: 'rus', en: 'eng' };
var LANG_LABELS = { by: 'БЕЛ', ru: 'РУС', en: 'ENG' };
var translations = {};
var currentLang = detectLang();

function detectLang() {
  try { var s = localStorage.getItem('tavern_brawl_lang'); if (s && LANG_ORDER.includes(s)) return s; } catch (e) {}
  return 'by';
}

async function loadTranslations(base) {
  base = base || './assets/lang/';
  var promises = LANG_ORDER.map(function(lang) {
    return fetch(base + LANG_MAP[lang] + '.json').then(function(r) {
      if (r.ok) return r.json().then(function(data) { translations[lang] = data; });
      translations[lang] = {};
    }).catch(function() { translations[lang] = {}; });
  });
  await Promise.all(promises);
}

function t(key, vars) {
  vars = vars || {};
  var dict = translations[currentLang] || {};
  var str = dict[key];
  if (str === undefined) str = translations.ru && translations.ru[key];
  if (str === undefined) str = translations.en && translations.en[key];
  if (str === undefined) str = key;
  for (var k in vars) str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
  return str;
}

function getLangLabel(lang) { return LANG_LABELS[lang] || lang.toUpperCase(); }

function cycleLang() {
  var idx = LANG_ORDER.indexOf(currentLang);
  currentLang = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
  try { localStorage.setItem('tavern_brawl_lang', currentLang); } catch (e) {}
}

function setLang(lang) {
  if (LANG_ORDER.indexOf(lang) !== -1) {
    currentLang = lang;
    try { localStorage.setItem('tavern_brawl_lang', lang); } catch (e) {}
  }
}

function applyLang() {
  document.documentElement.lang = currentLang === 'by' ? 'be' : currentLang;
  document.querySelectorAll('[data-i18n]').forEach(function(el) {
    el.textContent = t(el.dataset.i18n);
  });
  var lb = document.getElementById('lang-btn');
  if (lb) lb.textContent = getLangLabel(currentLang);
}
