'use strict';
// The import the Bestiary and the Spell Book share (src/ui/importQueue.js), on a catalogue of plain names and pages that
// never leave this file: a page `#name` holds that name, `#list a b` is a list of them, `#bad` does not read.
const { describe, it, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { importQueue } = require('../src/ui/importQueue.js');

const own = ['window', 't', 'confirmDialog', 'noticeToast', 'uiFailed'].map(k => [k, global[k]]);
after(() => { for (const [k, v] of own) if (v === undefined) delete global[k]; else global[k] = v; });

const URL0 = 'https://www.site.test/', url = n => URL0 + n;
let pages, toasts, asked, answer, fetched, most, open;

// `hold` keeps a page from arriving until the test lets it go.
function setup() {
  pages = {}; fetched = []; most = open = 0; toasts = []; asked = []; answer = true;
  global.t = Object.assign((s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]), { plural: (n, one, many) => (n === 1 ? one : many).replace('{n}', n) });
  global.confirmDialog = o => { asked.push(o.title); (answer ? o.onConfirm : o.onCancel)(); };
  global.noticeToast = m => toasts.push(m);
  global.uiFailed = (title, err, todo) => toasts.push(title + ' ' + todo);
  global.window = { electronAPI: { fetchStatPage: async href => {
    const p = pages[href.slice(URL0.length)];
    fetched.push(href.slice(URL0.length));
    most = Math.max(most, ++open);
    await (p && p.hold || new Promise(r => setTimeout(r, 1)));
    open--;
    return p ? { ok: true, text: p.text } : { ok: false, error: 'no answer' };
  } } };
}

function catalogue(o = {}) {
  const c = { all: new Set(o.has), room: o.room === undefined ? 99 : o.room, landed: [], said: [], done: null };
  c.q = importQueue(Object.assign({
    list: html => (html.startsWith('#list') ? { items: html.split(' ').slice(1).map(n => ({ url: url(n), name: n, book: 'Tome' })) } : null),
    pace: () => 0, fresh: async items => items.filter(i => !c.all.has(i.name)),
    read: html => (html === '#bad' ? { why: 'unclean' } : { names: html.slice(1).split('+') }),
    save(got, book, host, many) {
      const added = got.names.filter(n => !c.all.has(n));
      if (!added.length) return { ids: [], had: got.names.length, at: { id: got.names[0], name: got.names[0] } };
      if (many && c.all.size + added.length > c.room) return { ids: [], full: true };
      added.forEach(n => c.all.add(n));
      c.from = book || host;
      return { ids: added, system: 'dnd', had: got.names.length - added.length };
    },
    forget: ids => ids.forEach(n => c.all.delete(n)),
    landed: (id, fromList, had) => { if (id) c.landed.push([id, !!fromList, !!had]); if (o.step) o.step(c); },
    said: (system, n) => c.said.push([system, n]), done: job => { c.done = job; },
    words: { many: n => n + ' things', empty: 'an empty list', had: n => n + ' is already in' },
  }, o.over));
  return c;
}
const idle = async (c, still = () => c.q.queue.some(q => q.state !== 'failed') || c.q.job()) => {
  for (let i = 0; i < 400; i++) { await new Promise(r => setTimeout(r, 1)); if (!still()) break; }
  await new Promise(r => setTimeout(r, 5));
};
const page = (n, text = '#' + n, hold) => { pages[n] = { text, hold }; };
const rows = c => c.q.queue.map(q => [q.url.slice(URL0.length), q.state, q.why]);

describe('importQueue', () => {
  beforeEach(setup);

  it('puts a link in, tells it landed, and leaves no row', async () => {
    page('orc', '#orc+orc captain');
    const c = catalogue();
    c.q.links([url('orc')]);
    await idle(c);
    assert.deepEqual([[...c.all], c.landed, c.said, rows(c), c.from], [['orc', 'orc captain'], [['orc', false, false], ['orc captain', false, false]], [['dnd', 2]], [], 'site.test']);
  });

  it('keeps a page that failed with why, tries it again, and goes on to the next link', async () => {
    page('bad', '#bad');
    page('orc');
    const c = catalogue();
    c.q.links(['not a link', url('gone'), url('bad'), url('orc')]);
    await idle(c);
    assert.deepEqual(c.q.queue.map(q => [q.state, q.why]), [['failed', 'That is not a web link.'], ['failed', 'no answer'], ['failed', 'unclean']]);
    assert.deepEqual([...c.all], ['orc']);
    page('gone', '#elf');
    c.q.retry(c.q.queue[1].id);
    await idle(c);
    assert.deepEqual([[...c.all], c.q.queue.length], [['orc', 'elf'], 2]);
  });

  it('opens a thing already in and adds nothing', async () => {
    page('orc');
    const c = catalogue({ has: ['orc'] });
    c.q.links([url('orc')]);
    await idle(c);
    assert.deepEqual([c.landed, toasts, c.said, rows(c)], [[['orc', false, true]], ['orc is already in'], [], []]);
  });

  it('takes out again what a link dropped while it was read brought in', async () => {
    let go;
    page('orc', '#orc', new Promise(r => { go = r; }));
    const c = catalogue();
    c.q.links([url('orc')]);
    await new Promise(r => setTimeout(r, 2));
    c.q.drop(c.q.queue[0].id);
    go();
    await idle(c);
    assert.deepEqual([[...c.all], c.landed, c.said], [[], [], []]);
  });

  it('reads a list past what is in already, and says what came of it', async () => {
    page('all', '#list orc elf bad imp');
    page('elf', '#elf+orc');
    page('bad', '#bad');
    page('imp');
    const c = catalogue({ has: ['orc'] });
    c.q.links([url('all')]);
    await idle(c);
    assert.deepEqual([...c.all], ['orc', 'elf', 'imp']);
    assert.deepEqual(toasts, ['Tome: added 2, already in 2, not read 1']);
    assert.deepEqual([rows(c), c.from, c.done.systems, c.said], [[['bad', 'failed', 'unclean']], 'Tome', { dnd: 2 }, []]);
    assert.deepEqual(asked, []);
  });

  it('stops midway: what was read stays, the page in flight does not', async () => {
    page('all', '#list a b c');
    page('a');
    page('b');
    page('c');
    const c = catalogue({ step: x => { const j = x.q.job(); if (j && j.at === 2) x.q.stop(); } });
    c.q.links([url('all')]);
    await idle(c);
    assert.deepEqual([[...c.all], toasts], [['a'], ['Tome: added 1, already in 0, not read 0']]);
  });

  it('stopped between two pages, asks the site for no more', async () => {
    page('all', '#list a b');
    page('a');
    page('b');
    const c = catalogue({ over: { landed: (id, many) => { if (many) setTimeout(() => c.q.stop(), 1); }, pace: () => 20 } });
    c.q.links([url('all')]);
    await idle(c);
    await new Promise(r => setTimeout(r, 40));
    assert.deepEqual([fetched, toasts], [['all', 'a'], ['Tome: added 1, already in 0, not read 0']]);
  });

  it('reads one page at a time, links pasted meanwhile after the ones before', async () => {
    for (const n of ['a', 'b', 'c']) page(n);
    const c = catalogue();
    c.q.links([url('a'), url('b')]);
    c.q.links([url('c')]);
    await idle(c);
    assert.deepEqual([fetched, most], [['a', 'b', 'c'], 1]);
  });

  it('ends a list when the disk is full, and keeps what fitted', async () => {
    page('all', '#list a b c');
    page('a');
    page('b');
    page('c');
    const c = catalogue({ room: 1 });
    c.q.links([url('all')]);
    await idle(c);
    assert.deepEqual([[...c.all], c.done.full, c.done.at, c.q.queue], [['a'], true, 2, []]);
  });

  it('keeps a link the store refused as a failed row and goes on; a refused list ends', async () => {
    for (const n of ['a', 'b']) page(n);
    page('all', '#list c d');
    page('c');
    page('d');
    const c = catalogue({ over: { save: async got => { if (got.names[0] !== 'b') throw new Error('Quota exceeded'); return { ids: ['b'], system: 'dnd' }; } } });
    c.q.links([url('a'), url('b'), url('all')]);
    await idle(c);
    assert.deepEqual([rows(c), c.landed, c.done.full, fetched], [[['a', 'failed', 'The disk refused it, so nothing was added.']], [['b', false, false]], true, ['a', 'b', 'all', 'c']]);
  });

  it('asks before more than 20 pages, and reads none after a no', async () => {
    page('all', '#list ' + Array.from({ length: 21 }, (_, i) => 'm' + i).join(' '));
    answer = false;
    let drawn = null;   // the rows at the last redraw
    const c = catalogue({ step: x => { drawn = x.q.queue.length; } });
    c.q.links([url('all')]);
    await idle(c);
    assert.deepEqual([asked, [...c.all], toasts], [['21 things, about 1 minute. Import?'], [], []]);
    assert.equal(drawn, 0, 'the row of a list the DM said no to is still drawn');
  });

  it('says a list with nothing in it is empty', async () => {
    page('all', '#list');
    const c = catalogue();
    c.q.links([url('all')]);
    await idle(c);
    assert.deepEqual(rows(c), [['all', 'failed', 'an empty list']]);
  });
});
