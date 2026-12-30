'use strict';
// Just what recordStore.js asks of IndexedDB: open with an upgrade, keyed stores, a transaction's requests and its end.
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

module.exports = { fakeIndexedDB };
