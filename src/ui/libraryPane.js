'use strict';
// libraryPane.js — the controller Music, Sounds and Pictures each put over their list (libraryList.js) and the order
// rules (sceneGroups.js): commit, hold-to-group, new group, rename with the merge question, fold, the pane's undo, and
// several items trashed under one toast.

// Renaming a group onto a name in use: both groups end up under that heading, once the DM says yes. `text(next, old)`
// is a pane's own wording of the question.
function libAskMerge(next, old, onYes, text) {
  confirmDialog({
    title: 'Merge these groups?',
    message: text ? text(next, old)
      : t('“{next}” already exists. Both groups end up under that one heading, and “{old}” goes away. Nothing is deleted.', { next, old }),
    confirmLabel: 'Merge',
    onConfirm: onYes,
  });
}

// The blank group goes when the pane shuts, and another computer's layout is taken whole. `c`: pane (its dock
// name; none for a free window's list), root() the list, lib() the layout as drawn, nameOf(gk), get() and put(L) the
// stored layout, save(edited), render(), seed() for a first commit with nothing stored, shutKey for what is folded.
// Music, whose group keys are their names and whose layout is two stores, adds keyOf(name), commit(L), rename(gk,
// name), merge(gk, into), dropBlank(), mergeText(next, old), and shut() with shutSave() in place of shutKey.
function libraryPane(c) {
  let shut = null;
  const shutNow = () => {
    if (!c.shutKey) return c.shut();
    if (!shut) { try { shut = JSON.parse(localStorage.getItem(c.shutKey) || '{}') || {}; } catch (_) { shut = {}; } }
    return shut;
  };
  const shutSave = () => {
    if (!c.shutKey) { c.shutSave(); return; }
    try { localStorage.setItem(c.shutKey, JSON.stringify(shut)); } catch (_) {}
  };
  const keyOf = c.keyOf || (() => libGroupKey(Date.now(), Math.random()));
  const newName = L => uniqueGroupName(t('New group'), L.groupOrder.map(c.nameOf));
  // Undo is the Notes tree's: each change keeps what it changes beforehand, 30 deep, and Ctrl+Z with the pane in use
  // puts the last back, with no toast. A delete is the Trash's and never a step. snap() and restore(s) replace the
  // step's copy of the stored layout, for a pane that keeps more (Music's groups, Pictures' names).
  const steps = [];
  const copy = x => JSON.parse(JSON.stringify(x));
  const snap = c.snap || (() => { const L = c.get(); return L && copy({ order: L.order, groups: L.groups, groupOrder: L.groupOrder, labels: L.labels }); });
  const restore = c.restore || (s => { if (s && c.get()) { Object.assign(c.get(), copy(s)); c.save(true); c.render(); } });
  const p = {
    mark() {
      if (!c.get() && c.seed) c.put(c.seed());
      steps.push(snap());
      if (steps.length > 30) steps.shift();
    },
    undo() { if (steps.length) restore(steps.pop()); },
    shut: gk => !!shutNow()[gk || ''],
    commit: c.commit || (L => {
      if (!c.get() && c.seed) c.put(c.seed());
      const was = c.get(), same = libSameStored(L, was);
      Object.assign(was, { order: L.order, groups: L.groups, groupOrder: L.groupOrder });
      if (!same) c.save(true);
      c.render();
    }),
    // The picked items held over another: the group holds the target, then them in their order.
    hold(drags, target) {
      p.mark();
      const L = c.lib(), name = newName(L);
      const r = libHoldGroup(L, drags[0], target, keyOf(name), name);
      p.commit(r.made && drags.length > 1 ? libMove(r.L, drags, r.group, null) : r.L);
      if (r.made) p.renameGroup(r.group, true);
    },
    // `keys` into a new group at the top, or a blank one with none; its name field opens. Naming it is the same step.
    newGroup(keys) {
      p.mark();
      const L = c.lib(), name = newName(L), gk = keyOf(name);
      p.commit(libNewGroup(L, keys || [], gk, name));
      p.renameGroup(gk, true);
    },
    renameGroup(gk, fresh) {
      libEditGroup(c.root(), gk, c.nameOf(gk), typed => {
        const r = libRenamePlan(c.lib(), gk, typed, c.nameOf);
        if (!r) return;
        if (!r.merge) {
          if (!fresh) p.mark();
          (c.rename || ((g, name) => p.commit(libRenameGroup(c.lib(), g, name))))(gk, r.name);
          return;
        }
        const merge = c.merge || ((g, into) => p.commit(libMergeGroups(c.lib(), g, into)));
        libAskMerge(c.nameOf(r.merge), c.nameOf(gk), () => { if (!fresh) p.mark(); merge(gk, r.merge); }, c.mergeText);
      });
    },
    fold(gk) {
      const s = shutNow(), k = gk || '';
      if (s[k]) delete s[k]; else s[k] = true;
      shutSave();
      c.render();
    },
    adopt(theirs) {
      c.put(theirs);
      c.save();
      c.render();
    },
    // Items another computer named before their files landed here, named now they have.
    resolve(byHash, clean) {
      const next = c.get() && syLayoutResolve(c.get(), byHash);
      if (next) p.adopt(clean(next));
    },
  };
  const dropBlank = c.dropBlank || (() => {
    const L = c.get();
    if (!L || !L.groupOrder.some(g => L.groups[g].blank)) return;
    const S = libStored(L);
    Object.assign(L, { order: S.order, groups: S.groups, groupOrder: S.groupOrder });
    c.render();
  });
  // A blank group lives only while its dock pane is open. A free window's list (no `pane`) calls dropBlank as it shuts.
  if (c.pane) document.addEventListener('dockpane', e => { if (e.detail !== c.pane) dropBlank(); });
  p.dropBlank = dropBlank;
  return p;
}

// Each key through `one(key)`, which trashes it quietly and answers { id, kind, label, onBack } or null; one toast
// names them all and its Undo brings them all back.
async function libTrashAll(keys, one) {
  const items = [];
  for (const k of keys) { const it = await one(k); if (it) items.push(it); }
  if (items.length) await showTracksUndo(items);
}
