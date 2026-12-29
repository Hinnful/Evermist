'use strict';
// libraryPane.js — the controller Music, Sounds, Pictures and the fights each put over their list (libraryList.js) and
// the order rules (sceneGroups.js): the list drawn, commit, hold-to-group, new group, rename with the merge question,
// fold, the pane's undo, and several items trashed under one toast.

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

// Ungrouped first, with no heading while there are no groups. A search opens every group and leaves out the ones with no
// match; Ungrouped with nothing in it shows only while a drag is on, as a place to drop.
function _libDraw(c, p) {
  const root = c.root();
  if (!root || libHold(root)) return;
  root.textContent = '';
  if (c.empty && !c.present().length) { root.append(c.empty()); return; }
  const q = p.filtering(), has = uiFind(c.query().trim()), sections = p.sections();
  for (const sec of sections) {
    const keys = sec.items.filter(k => has(c.label(k)));
    if (q && !keys.length) continue;
    if (sections.length === 1) { root.append(...c.rows(keys)); continue; }
    const shut = !q && p.shut(sec.key), el = libSection(sec.key, sec.key ? c.nameOf(sec.key) : t('Ungrouped'), shut);
    if (shut && c.head) c.head(el.firstChild, keys);
    if (!keys.length && !sec.blank) el.classList.add('lib-empty');
    el.lastChild.append(...(keys.length || !sec.blank ? [] : [libBlankRow()]), ...c.rows(keys));
    root.append(el);
  }
  if (!root.firstChild) root.append(uiNoMatch());
}

// The blank group goes when the pane shuts, and another computer's layout is taken whole. `c`: pane (its dock
// name; none for a free window's list), root() the list, present() the keys there are, lib() the layout as drawn,
// nameOf(gk), query() what is searched for in label(key), rows(keys) the nodes of these items, empty() what stands in a
// list with none, head(gh, keys) a folded heading's own mark, get() and put(L) the stored layout, save(edited), render(),
// seed() for a first commit with nothing stored, shutKey for what is folded.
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
  const keyOf = c.keyOf || (() => libGroupKey());
  const newName = L => uniqueGroupName(t('New group'), L.groupOrder.map(c.nameOf));
  // Undo is the Notes tree's: each change keeps what it changes beforehand, 30 deep, and Ctrl+Z with the pane in use
  // puts the last back, with no toast. A delete is a step too: { back }, the Undo of its toast. snap() and restore(s) replace the
  // step's copy of the stored layout, for a pane that keeps more (Music's groups, Pictures' names).
  const steps = [];
  const copy = x => JSON.parse(JSON.stringify(x));
  const snap = c.snap || (() => { const L = c.get(); return L && copy({ order: L.order, groups: L.groups, groupOrder: L.groupOrder, labels: L.labels }); });
  const restore = c.restore || (s => { if (s && c.get()) { Object.assign(c.get(), copy(s)); c.save(true); c.render(); } });
  const p = {
    redraw: c.render,
    filtering: () => !!c.query().trim(),
    sections: () => libSections(c.lib(), c.present()),
    groups: () => p.sections().filter(s => s.key).map(s => ({ key: s.key, name: c.nameOf(s.key) })),
    draw: () => _libDraw(c, p),
    mark() {
      if (!c.get() && c.seed) c.put(c.seed());
      steps.push(snap());
      if (steps.length > 30) steps.shift();
    },
    undo() {
      while (steps.length && steps[steps.length - 1].back && steps[steps.length - 1].back.used()) steps.pop();
      if (!steps.length) return;
      const s = steps.pop();
      if (s.back) s.back(); else restore(s);
    },
    // What went to the Trash comes back with Ctrl+Z.
    trashed: back => { steps.push({ back }); },
    shut: gk => !!shutNow()[gk || ''],
    commit: c.commit || (L => {
      if (!c.get() && c.seed) c.put(c.seed());
      const was = c.get(), same = libSameStored(L, was);
      Object.assign(was, { order: L.order, groups: L.groups, groupOrder: L.groupOrder });
      if (!same) c.save(true);
      c.render();
    }),
    moveTo: (keys, g) => p.commit(libMove(c.lib(), keys, g, null)),
    move: (keys, g, before) => p.commit(libMove(c.lib(), keys, g, before)),
    ungroup: g => p.commit(libUngroup(c.lib(), g)),
    // The picked items held over another: the group holds the target, then them in their order.
    hold(drags, target) {
      p.mark();
      const L = c.lib(), name = newName(L);
      const r = libHoldGroup(L, drags[0], target, keyOf(name), name);
      p.commit(r.made && drags.length > 1 ? libMove(r.L, drags, r.group, null) : r.L);
      if (r.made) p.groupRename(r.group, true);
    },
    // `keys` into a new group at the top, or a blank one with none; its name field opens. Naming it is the same step.
    newGroup(keys) {
      p.mark();
      const L = c.lib(), name = newName(L), gk = keyOf(name);
      p.commit(libNewGroup(L, keys || [], gk, name));
      p.groupRename(gk, true);
    },
    groupRename(gk, fresh) {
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
    // Each key through one(key), which puts it in the Trash and answers what brings it back; one toast names them all and
    // its Undo brings them all back. What the disk refused stays, told in one message.
    async trash(kind, keys, one) {
      const names = [], backs = [], kept = [];
      let why = null;
      for (const k of keys) {
        const name = c.label(k);
        let back = null;
        try { back = await one(k); } catch (err) { why = err; }
        if (back) { backs.push(back); names.push(name); } else kept.push(name);
      }
      if (backs.length) p.trashed(uiTrashed(kind, names, async () => { for (const back of backs) await back(); }));
      if (kept.length) uiTrashRefused(kept, why);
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
