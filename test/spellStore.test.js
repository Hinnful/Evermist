'use strict';
// The Spell Book's storage: its own IndexedDB store and trash (spellStore.js, run here on a small in-memory IndexedDB),
// the merge per spell that sync and a backup share (spellPlan.js), the backup round trip, and Recently deleted.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const P = require('../src/spells/spellPlan.js');
const { trashDue, trashKindOf, trashSectionOf, TRASH_DAY_MS } = require('../src/scenes/trashPlan.js');
// What the store hands back, out of its own realm, for a deep comparison.
const plain = v => JSON.parse(JSON.stringify(v));

// Just what spellStore.js asks of IndexedDB: open with an upgrade, keyed stores, a transaction's requests and its end.
function fakeIndexedDB() {
  const dbs = {};
  const later = fn => setImmediate(fn);
  return {
    open(name) {
      const req = {};
      later(() => {
        const fresh = !dbs[name];
        const data = dbs[name] = dbs[name] || {};
        const db = {
          objectStoreNames: { contains: n => n in data },
          createObjectStore: (n, o) => { data[n] = { key: o.keyPath, rows: new Map() }; },
          transaction(names) {
            const tx = {};
            let pending = 0;
            const done = () => later(() => { if (!pending && tx.oncomplete) tx.oncomplete(); });
            const ask = fn => { const r = {}; pending++; later(() => { r.result = fn(); pending--; done(); }); return r; };
            const copy = v => (v === undefined ? undefined : structuredClone(v));
            tx.objectStore = n => {
              const s = data[n];
              if (!s || ![].concat(names).includes(n)) throw new Error('no store ' + n);
              return {
                get: k => ask(() => copy(s.rows.get(k))),
                getAll: () => ask(() => [...s.rows.values()].map(copy)),
                put: v => ask(() => { s.rows.set(v[s.key], copy(v)); return v[s.key]; }),
                delete: k => ask(() => { s.rows.delete(k); }),
              };
            };
            done();
            return tx;
          },
          close() {},
        };
        req.result = db;
        if (fresh && req.onupgradeneeded) req.onupgradeneeded();
        req.onsuccess();
      });
      return req;
    },
  };
}

// spellStore.js loaded as the page loads it, on its own fake storage: a backup zip is the `zip` text it reads.
function loadStore() {
  const ls = new Map(), seen = { synced: 0, trash: 0, local: [] }, zip = { spells: null };
  const ctx = vm.createContext({
    ...P, trashDue, console, Promise, Date, JSON, Object, Array, Set, Map, Math, Error, structuredClone, setImmediate,
    indexedDB: fakeIndexedDB(),
    localStorage: { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) },
    syncIndex: { spellsChanged: () => { seen.synced++; } },
    syncNoteLocal: k => seen.local.push(k),
    trashPanelRefresh: () => { seen.trash++; },
    window: { electronAPI: { readBackupSpells: async () => zip.spells } },
  });
  const gs = fs.readFileSync(path.join(__dirname, '../src/combat/gameSystemPlan.js'), 'utf8');
  const src = fs.readFileSync(path.join(__dirname, '../src/spells/spellStore.js'), 'utf8');
  const store = vm.runInContext(gs + '\n;' + src + '\n;spellStore', ctx);
  return { store, ls, seen, zip };
}

const DND = { name: 'Искристый шар', nameEn: 'Sparkle Orb', system: 'dnd', level: 3, school: 'воплощение', castTime: '1 действие',
  text: 'Шар искр.', source: "Player's Handbook", aliases: ['next.dnd.su/spells/10514'] };
const PF = { name: 'Ember Lance', system: 'pf2', level: 3, traits: ['Fire'], traditions: ['arcane'], text: 'A lance.', source: 'Player Core' };

describe('the spell store', () => {
  it('saves spells and loads them back, each with a uid and an edit time, Pathfinder\'s stamped and D&D\'s not', async () => {
    const { store, seen } = loadStore();
    const [d, p] = await store.save([DND, PF]);
    assert.match(d.uid, P.SPELL_UID_RE);
    assert.ok(d.edited > 0);
    assert.equal(d.system, undefined);
    assert.equal(p.system, 'pf2');
    const back = await store.all();
    assert.deepEqual(back.map(r => r.name).sort(), ['Ember Lance', 'Искристый шар']);
    assert.deepEqual((await store.get(d.uid)).aliases, ['next.dnd.su/spells/10514']);
    assert.ok(seen.synced > 0, 'a save tells sync');
  });

  it('keeps a spell whole across an edit, its uid the same and its edit time newer', async () => {
    const { store } = loadStore();
    const [d] = await store.save(DND);
    await new Promise(r => setTimeout(r, 2));
    const [e] = await store.save({ ...d, text: 'Шар искр и дыма.' });
    assert.equal(e.uid, d.uid);
    assert.ok(e.edited > d.edited);
    assert.equal((await store.all()).length, 1);
  });
});

describe('Recently deleted for spells', () => {
  it('lists a deleted spell under «spell:», writes its deletion record, and Restore brings it back as an edit now', async () => {
    const { store, ls, seen } = loadStore();
    const [d] = await store.save(DND);
    await store.remove(d.uid, 1000);
    assert.equal(await store.get(d.uid), null);
    const rows = await store.trashRows();
    assert.deepEqual(plain(rows), [{ id: 'spell:' + d.uid, at: 1000, name: 'Искристый шар', kind: 'spell' }]);
    assert.equal(trashKindOf(rows[0].id), 'spell');
    assert.equal(trashSectionOf(rows[0]), 'spell');
    assert.deepEqual(JSON.parse(ls.get(P.SPELLS_GONE_KEY)), { [d.uid]: 1000 });
    assert.ok(seen.local.includes(P.SPELLS_GONE_KEY), 'the deletion record reaches the Campaign record');
    assert.equal(await store.restore(d.uid), true);
    const back = await store.get(d.uid);
    assert.equal(back.text, DND.text);
    assert.ok(back.edited > 1000);
    assert.deepEqual(await store.trashRows(), []);
    assert.equal(ls.has(P.SPELLS_GONE_KEY), false);
  });

  it('empties the trash for good, and purges only the spells past 30 days', async () => {
    const { store } = loadStore();
    const [a, b] = await store.save([DND, PF]);
    const now = 100 * TRASH_DAY_MS;
    await store.remove(a.uid, now - 31 * TRASH_DAY_MS);
    await store.remove(b.uid, now - 2 * TRASH_DAY_MS);
    await store.purgeDue(now);
    assert.deepEqual((await store.trashRows()).map(r => r.id), ['spell:' + b.uid]);
    await store.emptyTrash();
    assert.deepEqual(await store.trashRows(), []);
    assert.equal(await store.restore(b.uid), false);
    assert.deepEqual(await store.all(), []);
  });
});

describe('merging two copies of the book (sync and a backup)', () => {
  const spell = (uid, edited, text) => ({ uid, name: 'Spell ' + uid, level: 1, text, edited });

  it('edit here, delete there later: the deletion wins, in either order of merging', () => {
    const here = { spells: { a: spell('a', 100, 'edited here') }, gone: {} };
    const there = { spells: {}, gone: { a: 200 } };
    const m1 = P.spellsMerge(here, there), m2 = P.spellsMerge(there, here);
    assert.deepEqual([Object.keys(m1.spells), m1.gone, m1.remove], [[], { a: 200 }, ['a']]);
    assert.deepEqual([Object.keys(m2.spells), m2.gone, m2.put], [[], { a: 200 }, []]);
  });

  it('delete there, edit here later: the edit wins, in either order, and leaves this trash', () => {
    const here = { spells: { a: spell('a', 300, 'edited after') }, gone: {} };
    const there = { spells: {}, gone: { a: 200 } };
    const m1 = P.spellsMerge(here, there), m2 = P.spellsMerge(there, here);
    assert.deepEqual([m1.spells.a.text, m1.gone, m1.remove], ['edited after', {}, []]);
    assert.deepEqual([m2.spells.a.text, m2.gone, m2.put.map(r => r.uid), m2.back], ['edited after', {}, ['a'], ['a']]);
  });

  it('takes each spell\'s later edit and keeps the spells only one side has', () => {
    const m = P.spellsMerge({ spells: { a: spell('a', 100, 'old'), b: spell('b', 500, 'mine') }, gone: {} },
      { spells: { a: spell('a', 400, 'new'), c: spell('c', 50, 'theirs') }, gone: {} });
    assert.deepEqual(Object.values(m.spells).map(r => r.text).sort(), ['mine', 'new', 'theirs']);
    assert.deepEqual(m.put.map(r => r.uid).sort(), ['a', 'c']);
  });

  it('writes and reads one canonical text, and refuses what is not one', () => {
    const text = P.spellsPayload({ b: spell('b', 2, 'x'), a: spell('a', 1, 'y') }, { z: 9, 'bad id!': 3 });
    assert.equal(text, P.spellsPayload({ a: spell('a', 1, 'y'), b: spell('b', 2, 'x') }, { z: 9 }));
    assert.deepEqual(Object.keys(P.spellsParse(text).spells), ['a', 'b']);
    assert.deepEqual(P.spellsParse(text).gone, { z: 9 });
    assert.equal(P.spellsParse('{"format":99,"spells":[]}'), null);
    assert.equal(P.spellsParse('not json'), null);
    assert.equal(P.spellClean({ uid: '../x', name: 'n' }), null);
  });

  it('merges through the store: a spell deleted on the other computer lands in this trash at its deletion\'s time', async () => {
    const { store } = loadStore();
    const [d] = await store.save(DND);
    const changed = await store.mergeText(JSON.stringify({ format: 1, spells: [], gone: { [d.uid]: d.edited + 10 } }));
    assert.deepEqual(plain(changed), { ok: true, changed: true });
    assert.equal(await store.get(d.uid), null);
    assert.deepEqual((await store.trashRows()).map(r => r.at), [d.edited + 10]);
    assert.deepEqual(plain(await store.mergeText('nonsense')), { ok: false, changed: false });
  });
});

describe('the spells in a backup', () => {
  it('round-trips: exported, deleted here, imported back; and a later deletion in the file takes a spell out', async () => {
    const one = loadStore();
    const [d, p] = await one.store.save([DND, PF]);
    one.zip.spells = await one.store.backupPayload();
    assert.ok(one.zip.spells);

    const two = loadStore();
    two.zip.spells = one.zip.spells;
    assert.equal(await two.store.adoptBackup('/x.zip', {}), true);
    assert.deepEqual((await two.store.all()).map(r => r.uid).sort(), [d.uid, p.uid].sort());
    assert.equal(await two.store.adoptBackup('/x.zip', {}), false, 'a second import changes nothing');
    // campaign.json's deletion records alone, later than the spell's edit.
    two.zip.spells = null;
    assert.equal(await two.store.adoptBackup('/x.zip', { [p.uid]: p.edited + 1 }), true);
    assert.deepEqual((await two.store.all()).map(r => r.uid), [d.uid]);
  });

  it('carries nothing for an empty book', async () => {
    assert.equal(await loadStore().store.backupPayload(), null);
  });
});
