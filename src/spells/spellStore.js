'use strict';
// spellStore.js — the spells on disk (reference/recordStore.js) in `evermist-spells`: { uid, name, …, edited } under their
// uid, and a deleted spell whole in its trash. The deletion records sit in `evermist.spellsGone`, which rides in the
// Campaign record; the rules are spellPlan.js.

const spellStore = (() => {
  function goneRead() {
    try { return recordGoneClean(JSON.parse(localStorage.getItem(SPELLS_GONE_KEY) || 'null')); } catch (_) { return {}; }
  }
  function _goneWrite(gone) {
    try {
      if (Object.keys(gone).length) localStorage.setItem(SPELLS_GONE_KEY, JSON.stringify(recordGoneClean(gone)));
      else localStorage.removeItem(SPELLS_GONE_KEY);
    } catch (err) { uiSaveFailed('spellsGone', err); }
    if (typeof syncNoteLocal === 'function') syncNoteLocal(SPELLS_GONE_KEY);
  }

  const store = recordStore({
    db: 'evermist-spells', name: 'spells', prefix: 'spell:', kind: 'spell', uid: 's', failed: 'spells', clean: spellClean,
    gone: {
      read: goneRead,
      put: list => _goneWrite({ ...goneRead(), ...Object.fromEntries(list.map(g => [g.uid, g.at])) }),
      drop: uids => { const gone = goneRead(); uids.forEach(u => delete gone[u]); _goneWrite(gone); },
    },
    changed: () => { if (typeof syncIndex !== 'undefined') syncIndex.spellsChanged(); },
  });

  const exportText = async () => { const m = await store.mine(); return spellsPayload(m.recs, m.gone); };
  async function mergeText(text) {
    const theirs = spellsParse(text);
    return theirs ? { ok: true, changed: await store.merge(theirs) } : { ok: false, changed: false };
  }
  // Deletion records alone, from the Campaign record or a backup's campaign.json.
  const adoptGone = goneMap => store.merge({ recs: {}, gone: recordGoneClean(goneMap) });

  // A backup's spells.json: null with no spell and no deletion to carry.
  async function backupPayload() {
    const m = await store.mine();
    return Object.keys(m.recs).length || Object.keys(m.gone).length ? spellsPayload(m.recs, m.gone) : null;
  }
  // A backup's spells merged in as sync merges them; `goneFile` is its campaign.json's deletion records. A backup
  // without spells can still delete.
  async function adoptBackup(zipPath, goneFile) {
    const text = await window.electronAPI.readBackupSpells(zipPath);
    const theirs = (text && spellsParse(text)) || { recs: {}, gone: {} };
    const gone = { ...theirs.gone };
    for (const [uid, at] of Object.entries(recordGoneClean(goneFile))) gone[uid] = Math.max(gone[uid] || 0, at);
    return store.merge({ recs: theirs.recs, gone });
  }

  return { ...store, exportText, mergeText, adoptGone, goneRead, backupPayload, adoptBackup };
})();
