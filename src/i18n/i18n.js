'use strict';

// i18n.js — the interface language: t(), and which one the library speaks (kit/speak.js swaps the English on the page).
// The language is fixed for the life of the window, so text only ever goes one way. In English
// nothing here runs at all.

const I18N_KEY = 'evermist-lang';

// Every language but English, the key: its name on the switch, its words and its plural forms. A new language is its
// dictionary file and one line here.
const I18N_DICTS = { ru: { name: 'Русский', words: RU, plural: RU_PLURAL } };
const _i18nHas = code => Object.hasOwn(I18N_DICTS, code);

function _i18nStored() {
  try { const s = localStorage.getItem(I18N_KEY); return s === 'en' || _i18nHas(s) ? s : null; }
  catch (_) { return null; }
}

// ⚠ No stored choice means follow the computer, existing installs included.
function _i18nComputer() {
  const code = String(navigator.language || '').toLowerCase().split(/[-_]/)[0];
  return _i18nHas(code) ? code : 'en';
}

const I18N_LANG = _i18nStored() || _i18nComputer();
const I18N_DICT = I18N_DICTS[I18N_LANG] || null;   // null in English

function t(src, vars) {
  return i18nFill(I18N_DICT ? i18nLookup(I18N_DICT.words, src) : src, vars);
}
t.plural = function (n, one, other, vars) { return i18nPlural(I18N_LANG, I18N_DICT && I18N_DICT.plural, n, one, other, vars); };

// Settings' pick: English, then each dictionary's own name; the one kept for the next start, which may differ from the running one; and a
// new one kept.
const languageNames = () => [['en', 'English'], ...Object.entries(I18N_DICTS).map(([code, d]) => [code, d.name])];
const languagePicked = () => _i18nStored() || I18N_LANG;
function languageSet(code) { try { localStorage.setItem(I18N_KEY, code); } catch (_) {} }

kit.speak({ say: t, words: I18N_DICT && I18N_DICT.words, code: I18N_LANG, still: new URLSearchParams(location.search).get('mode') === 'player' });
