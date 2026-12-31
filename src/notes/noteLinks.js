'use strict';
// noteLinks.js — what the app answers the library about the links in its texts (kit/frame.js `links`): what one leads to and is called
// now, what «@» offers and can make, where a press goes, what the card under it says. What an id names is mentionIndex.js's.

const _NL_KINDS = NE_KINDS.map(k => [k.id, k.label]).concat([['monster', 'Monster or NPC']]);

// The one way a note opens what it names: a creature on its Bestiary page, the Notes window left as it is; anything
// else in the Notes window. `key` is the tree's, `target` what notesShow takes.
function neOpen(key, target) {
  if (target.kind === 'monster') { bestiaryOpenOn(target.id); return; }
  if (target.kind === 'spell' || target.kind === 'article') { spellBookOpenOn(target.id); return; }
  nwShow();
  if (!ntGoKey(key)) notesShow(target);
}

function _nlOpen(kind, id) {
  const r = mxResolve(kind, id);
  if (!r || !r.target || !r.key) return;
  if (kind === 'fight') { cbSetOpen(true); cbShowFight(id); return; }
  neOpen(r.key, r.target);
}

// A new entry from a name typed after "@". Answers the link to it.
function _nlMake(kind, name) {
  let made = null;
  if (kind === 'monster') {
    const b = cbNewBlock(combatUniqueName(cbState.blocks, name, '', gameSystemNow()));
    b.listed = true;
    cbSave();
    made = { name: b.name, kind: 'monster', id: mxMonsterUid(b) };
    if (bsIsOpen()) bestiaryRender();
  } else {
    const e = notesEntryAdd(kind, name, kind);
    made = { name: e.name, kind: 'entry', id: e.id };
  }
  mxBump();
  return made;
}

// The stored text to keep: its shown names brought up to date. A refresh that would pass the cap is refused, says
// so, and leaves the words as typed.
function notesNamed(raw) {
  const r = mxRefreshText(raw);
  if (!r.refused) return r.text;
  kit.notice(t('A renamed entry no longer fits in this note. Shorten the note to show its new name.'));
  return raw;
}

// ─── The card under a link ───────────────────────────────────────────────────

// The Reference's record a link stands for, or null.
function _nlRecord({ page, note, named }) {
  const by = uid => spellBookIndex().concat(articleIndex()).find(r => r.uid === uid) || null;
  if (named) return by(ruleNamed(named));
  if (page) return page.kind === 'article' ? by(page.id) : page.kind === 'spell' ? slkRecord(page) : null;
  return note.kind === 'spell' || note.kind === 'article' ? by(note.id) : null;
}

function _nlWhole(r) {
  const cast = articleIs(r) ? '' : [spgActionsText(r.actions) || r.cast || r.castTime, r.range, r.duration].filter(Boolean).join(', ');
  return { title: r.name, word: articleIs(r) ? r.kind : spellWhere(r), lead: cast, text: r.text, more: r.higher && { title: spgHigherWord(r), text: r.higher },
    open: link => refLink(Object.assign(link, { system: gsOf(r) })) };
}

// What is no record: a map, a room, a creature, or a name nothing answers to.
function _nlShort({ page, note }) {
  const b = page && page.kind === 'monster' && cbState.blocks[page.id];
  const r = b ? mxResolve('monster', mxMonsterUid(b)) : note && note.kind && note.id ? mxResolve(note.kind, note.id) : null;
  if (r) return { title: r.name != null ? r.name : note.name, word: t(r.word), say: mpPlain(r.note).trim().split('\n').slice(0, 4).join('\n').slice(0, 200) || t('No note yet.') };
  return { title: note && note.name, word: t('Not found'),
    say: page && page.kind === 'spell' ? t('It is not in the Reference. Press to look for it or to load it.') : t('Nothing by this name exists any more.') };
}

async function _nlCard(link) {
  if (!sbk.ready || sbk.stale) await spellBookReadNow();
  const r = _nlRecord(link);
  return r ? _nlWhole(r) : link.named ? null : _nlShort(link);
}

kit.answers({ links: { find: (kind, id) => mxResolve(kind, id), point: tok => pageMention(tok), offers: about => mxCandidates(about), kinds: _NL_KINDS,
  make: _nlMake, open: _nlOpen, card: _nlCard, longest: () => notesCap() } });
