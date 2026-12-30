'use strict';
// The reference's articles on disk (articleStore.js over recordStore.js), run on a small in-memory IndexedDB: a book's sync
// record, two computers brought together, a book deleted and brought back whole, and the backup round trip.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { fakeIndexedDB } = require('./support-idb.js');
const R = require('../src/reference/recordPlan.js');
const A = require('../src/reference/articlePlan.js');
const { trashDue, trashKindOf, trashSectionOf } = require('../src/scenes/trashPlan.js');
const { syKeyOk } = require('../src/scenes/syncPlan.js');
const { keyToName, nameToKey } = require('../electron/syncRemote.js');

function loadStore() {
  const seen = { books: [] }, zip = { articles: null };
  const ctx = vm.createContext({
    ...R, ...A, trashDue, console, setImmediate, structuredClone, indexedDB: fakeIndexedDB(),
    syncIndex: { articlesChanged: ids => seen.books.push([...ids]) }, trashPanelRefresh: () => {},
    window: { electronAPI: { readBackupArticles: async () => zip.articles } },
  });
  const read = f => fs.readFileSync(path.join(__dirname, '../src/reference', f), 'utf8');
  return { store: vm.runInContext(read('recordStore.js') + '\n;' + read('articleStore.js') + '\n;articleStore', ctx), seen, zip };
}

const art = (name, source, more) => ({ name, source, kind: 'Rule', text: 'Text of ' + name, ...more });
const names = async s => (await s.all()).map(r => r.name).sort();

describe('the articles\' store', () => {
  it('sends one record a book, under a key and a file name sync accepts, and only the book an edit was in', async () => {
    const { store, seen } = loadStore();
    const [a, b] = await store.save([art('Poisoned', 'Big Book'), art('Mists', 'Module')]);
    const books = (await store.books()).map(x => x.id).sort();
    assert.deepEqual(books, [R.recordBookId(a), R.recordBookId(b)].sort());
    for (const id of books) {
      assert.ok(syKeyOk('articles:' + id));
      assert.equal(nameToKey(keyToName('articles:' + id)), 'articles:' + id);
    }
    seen.books.length = 0;
    const rev = Object.fromEntries((await store.books()).map(x => [x.id, x.rev]));
    await store.save({ ...a, text: 'Changed' });
    assert.deepEqual(seen.books, [[R.recordBookId(a)]]);
    const after = Object.fromEntries((await store.books()).map(x => [x.id, x.rev]));
    assert.notEqual(after[R.recordBookId(a)], rev[R.recordBookId(a)]);
    assert.equal(after[R.recordBookId(b)], rev[R.recordBookId(b)]);
  });

  it('an article moved to another source changes both books', async () => {
    const { store, seen } = loadStore();
    const [a] = await store.save(art('Poisoned', 'Big Book'));
    seen.books.length = 0;
    const [m] = await store.save({ ...a, source: 'Other' });
    assert.deepEqual(seen.books[0].sort(), [R.recordBookId(a), R.recordBookId(m)].sort());
    const old = await store.bookTexts([R.recordBookId(a)]);
    assert.equal(old[R.recordBookId(a)], null);
  });

  it('brings two computers together: an edit, a deletion and a new article all arrive, and the second pass changes nothing', async () => {
    const one = loadStore().store, two = loadStore().store;
    const [a, b] = await one.save([art('Poisoned', 'Big Book'), art('Prone', 'Big Book')]);
    const id = R.recordBookId(a);
    const pass = async (from, to) => (await to.mergeText((await from.bookTexts([id]))[id], id)).changed;
    assert.equal(await pass(one, two), true);
    await new Promise(r => setTimeout(r, 3));
    await one.save({ ...a, notes: 'mine' });
    await two.remove(b.uid);
    await two.save(art('Stunned', 'Big Book'));
    await pass(two, one);
    await pass(one, two);
    assert.deepEqual(await names(one), ['Poisoned', 'Stunned']);
    assert.deepEqual(await names(two), ['Poisoned', 'Stunned']);
    assert.equal((await two.get(a.uid)).notes, 'mine');
    assert.equal(await pass(one, two), false);
    assert.equal((await one.bookTexts([id]))[id], (await two.bookTexts([id]))[id], 'both hash the book the same');
  });

  it('a book deleted at once is one row, and Restore brings all of it back', async () => {
    const { store } = loadStore();
    const saved = await store.save([art('A', 'Big Book'), art('B', 'Big Book'), art('C', 'Module')]);
    await store.remove(saved.map(r => r.uid), 1000);
    const rows = await store.trashRows();
    assert.deepEqual(rows.map(r => [r.name, r.n || 1]).sort(), [['Big Book', 2], ['C', 1]]);
    const book = rows.find(r => r.n);
    assert.equal(trashKindOf(book.id), 'article');
    assert.equal(trashSectionOf(book), 'article');
    assert.equal(await store.restore(book.id.slice('article:'.length)), true);
    assert.deepEqual(await names(store), ['A', 'B']);
    assert.deepEqual((await store.trashRows()).map(r => r.name), ['C']);
  });

  it('round-trips a backup, its deletions included, and takes one written before there were articles', async () => {
    const one = loadStore(), two = loadStore();
    const [a, b] = await one.store.save([art('A', 'Big Book', { system: 'pf2' }), art('B', 'Module')]);
    two.zip.articles = await one.store.backupPayload();
    assert.equal(await two.store.adoptBackup('/x.zip'), true);
    assert.deepEqual(await names(two.store), ['A', 'B']);
    assert.equal((await two.store.get(a.uid)).system, 'pf2');
    await new Promise(r => setTimeout(r, 3));
    await one.store.remove(b.uid);
    two.zip.articles = await one.store.backupPayload();
    await two.store.adoptBackup('/x.zip');
    assert.deepEqual(await names(two.store), ['A']);
    two.zip.articles = null;
    assert.equal(await two.store.adoptBackup('/x.zip'), false);
    assert.equal(await loadStore().store.backupPayload(), null);
  });
});
