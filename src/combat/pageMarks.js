'use strict';
// pageMarks.js — the text of a page's block. It is an entry's text (entryMarks.js) with what the old fields have no place for: a counter
// that carries its own key, `{@counter N key}`, a state number, `{@val N}`, and a link by its name alone, `{@spell Name|English}`, whose
// page may not be there. A link followed at once by a counter or a number wears them. Pure; unit-tested in test/pageBlocks.test.js.

const _pmEm = (typeof module !== 'undefined' && module.exports) ? { ...require('./entryMarks.js'), ...require('../notes/mentionPlan.js') }
  : { emInline, emInlineText, emPlain, mpToken, mpMentions };

const PM_MARK = /\{@counter (\d{1,2}) ([^{}]+)\}|\{@val (\d{1,2})\}|\{@(spell|monster|article) ([^{}|]+)(?:\|([^{}|]*))?\}/g;
const PM_MAX = 20;

// A key may come from a name; a brace in it would end the mark.
const _pmKeyOut = k => String(k).replace(/[{}\n]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
const _pmKeyIn = k => k.replace(/%(7b|7d|0a)/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

// Runs as emInline has them, and { k: 'ctr', n, key }, { k: 'val', n }, { k: 'nm', kind, name, en }.
function pmRuns(t) {
  const s = String(t || ''), out = [];
  let at = 0;
  for (const m of s.matchAll(PM_MARK)) {
    const n = +(m[1] || m[3]);
    if (!m[4] && (n < 1 || n > PM_MAX)) continue;
    out.push(..._pmEm.emInline(s.slice(at, m.index)));
    out.push(m[1] ? { k: 'ctr', n, key: _pmKeyIn(m[2]) } : m[3] ? { k: 'val', n } : { k: 'nm', kind: m[4], name: m[5], ...(m[6] && { en: m[6] }) });
    at = m.index + m[0].length;
  }
  return out.concat(_pmEm.emInline(s.slice(at)));
}

function _pmRun(r) {
  if (r.k === 'ctr' && r.key) return `{@counter ${r.n} ${_pmKeyOut(r.key)}}`;
  if (r.k === 'val') return `{@val ${r.n}}`;
  if (r.k === 'nm') return `{@${r.kind} ${r.name.replace(/[{}|]/g, '')}${r.en ? '|' + r.en.replace(/[{}|]/g, '') : ''}}`;
  return _pmEm.emInlineText([r]);
}
const pmText = runs => runs.map(_pmRun).join('');
const pmCounter = (n, key) => _pmRun({ k: 'ctr', n, key });
const pmName = (name, en, kind = 'spell') => _pmRun({ k: 'nm', kind, name, en });
const pmIsLink = r => !!r && (r.k === 'mn' || r.k === 'nm');

// As the old fields store it: a counter without its key, a number apart from the words round it. `plain`: a link as its name, for a field
// no reader looks for a mention in; `count(n)`: a counter's own words there.
function pmOld(t, o = {}) {
  const runs = typeof t === 'string' ? pmRuns(t) : t;
  let out = '';
  runs.forEach((r, i) => {
    if (r.k === 'ctr') out += o.count ? o.count(r.n) : `{@counter ${r.n}}`;
    else if (r.k === 'val') {
      const next = runs[i + 1];
      out += (out && !/[\s(]$/.test(out) ? ' ' : '') + r.n + (next && (pmIsLink(next) || /^[\p{L}\p{N}]/u.test(next.s || '')) ? ' ' : '');
    } else if (r.k === 'nm' || (r.k === 'mn' && o.plain)) out += r.name;
    else out += _pmEm.emInlineText([r]);
  });
  return out;
}

// An old text with its counters keyed: key(i) for the i-th one.
function pmFrom(text, key) {
  return String(text || '').replace(/\{@counter (\d{1,2})\}/g, (m, n) => (+n >= 1 && +n <= PM_MAX ? pmCounter(+n, key()) : m));
}

// The words alone: what a name is compared by and what a search reads.
const pmPlain = t => pmRuns(t).map(r => (r.k === 'text' ? r.s : r.k === 'val' ? String(r.n) : pmIsLink(r) ? r.name : '')).join('');

// Where an action's name ends in its text: [end of the name, start of what follows]. It runs to the first full stop, or over a short
// text with none; null when the text opens with a sentence too long for a name.
const PM_STEP = /\{@(?:counter|as|val|spell|monster|article) [^{}]*\}|@\[(?:\\.|[^\]\\\n])*\]\([a-z]+:[^()\s]+\)|\{@[bi] |\}|[^]/gu;
function pmNameEnd(t) {
  let n = 0, dot = false;
  for (const m of String(t).matchAll(PM_STEP)) {
    const c = m[0];
    if (c === '\n') return null;
    if (c === '.' && /^(?:\s|$)/.test(t.slice(m.index + 1))) return n ? [m.index, Math.min(t.length, m.index + 2)] : null;
    if (c === '.') dot = true;
    if (c !== '}' && !/^\{@[bi] $/.test(c)) n++;
    if (n > 70) return null;
  }
  return n < 60 && !dot ? [t.length, t.length] : null;
}

// Every counter of a text given another key: f(run, its place among them).
function pmRekey(t, f) {
  let i = 0;
  return pmText(pmRuns(t).map(r => (r.k === 'ctr' ? { ...r, key: f(r, i++) } : r)));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PM_MAX, pmRuns, pmText, pmCounter, pmName, pmIsLink, pmOld, pmFrom, pmPlain, pmNameEnd, pmRekey };
}
