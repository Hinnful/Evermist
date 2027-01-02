'use strict';
// creaturePage.js — a creature's page in the Bestiary, on an entry and on a fight row's copy, a Pathfinder creature's and a hazard's too: a run of blocks
// read and typed in one look (kit.doc), then the DM's notes. What the blocks say of the record is pageSync.js's, what «/» offers pageAsks.js's;
// here are the cards, and the typing and presses of every Bestiary page (`creatureWire`).

const CP_PF_CELLS = { Str: 0, Dex: 1, Con: 2, Int: 3, Wis: 4, Cha: 5 };

// ── The cards ──
// AC and HP are the numbers reached for mid-fight: large, the armour or the dice under them.
function _cpBig(x, b, ed) {
  const kind = pbKind(b), v = x.v, f = (path, value, ph) => (ed ? kit.field(path, value, ph) : value || '—'), line = (label, k, value, ph) => ({ kind: 'line', label, value: ed ? kit.field(k, value, ph) : value || '—' });
  const big = (label, k) => { const p = kind === 'dnd' ? combatSplitBig(v[k]) : pf2BigRead(v[k]); return { label, value: f(k + '.n', p.n, '—'), note: ed ? kit.field(k + '.note', p.note, '') : p.note || undefined }; };
  const top = kind === 'dnd' ? [big(t('Armor Class'), 'ac'), big(t('Hit Points'), 'hp')] : [big(pf2Word('PF2: Armor Class'), 'ac'), big(pf2Word('PF2: Hit Points'), 'hp')];
  if (kind === 'dnd') return kit.cards([top, [{ kind: 'line', slot: 'init', label: t('Initiative'), value: kit.signed(combatInitMod(b)) }, line(t('Speed'), 'speed', v.speed, '—')]]);
  if (kind === 'pf2') return kit.cards([top, [{ kind: 'line', label: t('Perception'), value: ed ? kit.field('perception', v.perception, '+0') : pf2Num(v.perception) }, line(t('Speed'), 'speed', v.speed, '—')]]);
  return kit.cards([top, ...(ed || v.hardness || v.bt ? [[line(pf2Word('PF2 hazard: Hardness'), 'hardness', v.hardness, '—'), line(_p2Cap(pf2Word('PF2 hazard: broken threshold {n}', { n: '' }).trim()), 'bt', v.bt, '—')]] : [])]);
}

const _cpMod = (abil, i) => kit.signed(combatAbilityMod(abil[i]));
function _cpAbil(x, b, ed) {
  const v = x.v.abil;
  if (pbKind(b) !== 'dnd') return kit.labelled(t('Modifiers'), kit.cards([Object.entries(CP_PF_CELLS).map(([k, i]) => ({ kind: 'cell', label: t(k), value: ed ? kit.field('abil.' + i, v[i], '+0') : pf2Num(v[i]) }))]));
  return kit.labelled(t('Abilities'), kit.cards([CB_ABILITIES.map((k, i) => {
    const s = bsSave({ ...b, abil: v }, i);
    return { kind: 'cell', slot: 'abil.' + i, label: t(k), value: _cpMod(v, i), note: ed ? kit.field('abil.' + i, v[i], '10') : v[i], foot: kit.signed(s.value), strong: s.listed };
  })]), [t('Modifier'), t('Score'), t('Save')]);
}

function _cpSaves(x, b, ed) {
  const v = pf2SavesRead(x.v.saves), cells = kit.cards([PF2_SAVES.map(([k, s]) => ({ kind: 'cell', label: t(k), value: ed ? kit.field('saves.' + s, v[s], '+0') : pf2Num(v[s]) }))]);
  return kit.labelled(t('Saving Throws'), [cells, (ed || v.note) && kit.lines([kit.line(t('Saving Throws'), ed ? kit.field('saves.note', v.note, '—') : v.note)])]);
}
const _cpCard = (x, b, ed) => (x.k === 'big' ? _cpBig : x.k === 'abil' ? _cpAbil : x.k === 'saves' ? _cpSaves : () => pf2Recall(b))(x, b, ed);

// A Strike's multiple attack penalty after its bonus: «+12/7/2», an agile weapon's -4 and -8; a hazard's may take none.
function _cpMore(x, b) {
  const s = pbKind(b) !== 'dnd' && !b.noMap && p2StrikeRead(x.t), at = s ? x.t.indexOf(s.bonus, pmNameEnd(x.t)[1] + s.n.length) : -1;
  if (at < 0) return null;
  const n = parseInt(s.bonus, 10), ag = /agile|быстр/i.test(s.traits.join(' '));
  return { at: at + s.bonus.length, say: [n - (ag ? 4 : 5), n - (ag ? 8 : 10)].map(v => '/' + (v < 0 ? '−' : '') + Math.abs(v)).join('') };
}

// A value typed in a card, put into its block: answers what else on the page it moves, or false for one that is not taken. AC and max HP take
// no letters.
function _cpTyped(x, b, path, text) {
  const [f, part] = path.split('.');
  if (['ac', 'hp'].includes(f) && part === 'n' && /\p{L}/u.test(text)) return false;
  if (f === 'abil') {
    x.v.abil[+part] = text.trim();
    if (pbKind(b) !== 'dnd') return {};
    const like = { ...b, abil: x.v.abil };
    return { [path]: _cpMod(x.v.abil, +part), [path + '.foot']: kit.signed(bsSave(like, +part).value), ...(part === '1' && { init: kit.signed(combatInitMod(like)) }) };
  }
  if (!part) { x.v[f] = text.trim(); return {}; }
  if (pbKind(b) === 'dnd') { const p = { ...combatSplitBig(x.v[f]), [part]: text }; x.v[f] = combatJoinBig(p.n, p.note); return {}; }
  const like = { ac: '', hp: '', saves: '', ...x.v };
  pf2EditSet(like, path, text);
  x.v[f] = like[f];
  return {};
}

// ── The page ──
// `noNotes` for a fight's copy with no entry behind it: the notes are an entry's, and it has none. `doc` is the wire's run of blocks.
function creaturePage(b, editing, noNotes, doc) {
  const meta = gsOf(b) !== GS_PF2 && (editing ? kit.meta(kit.field('meta', b.meta, 'Size, type, alignment')) : b.meta && kit.meta(b.meta));
  return kit.page({ system: gsOf(b), edition: spellEditionOf(b), editing }, [meta, doc.part(), !noNotes && kit.notes('Tactics, where it lives in your campaign, what it knows')]);
}

// The notes are the entry's, on a fight row's copy too.
function creatureNotes(page, b) {
  const about = 'monster:' + b.id;
  kit.mountNotes(page, { about, notes: b.notes, ...notesNamedIn(() => mxRefOf({ tg: { kind: 'monster', id: b.id }, block: b }), about) });
}

// What a link on a creature's page opens: a spell and a rule in the Reference beside it, a creature here.
function _cpLink(ref) {
  if (ref.kind === 'spell') slkOpen(ref);
  else if (ref.kind === 'article') slkOpenOn(ref.id);
  else if (ref.id) bestiaryOpenOn(ref.id);
}

const _cpLinks = blocks => (JSON.stringify(blocks).match(/\]\([a-z]+:[\w-]+\)/g) || []).join();

// The fields an edit of the blocks may move, for who follows the page: the list, the crumbs, the fight row.
const CP_HEARD = ['ac', 'hp', 'quick', 'secs', 'abil', 'cr', 'level', 'traits'];

// The page's typing and presses, wherever it sits. `ed.block()` is what it edits, `ed.edited(field)` hears every change, `ed.redraw()` draws
// the page again; own: { entry() whose notes stand under it, editing(), adj() an elite or weak row's version, spent() and spend(map), acts of its own }.
// Answers the run of blocks its page is made of.
function creatureWire(el, ed, own) {
  let known = { blocks: [] };   // the page as it was last shown
  const shown = () => { const b = ed.block(), adj = !own.editing() && own.adj && own.adj(); return adj ? pgAdjusted(b, adj, paWords()) : pgRead(b, paWords()); };
  const doc = kit.doc(el, {
    on: () => !!ed.block(), editing: () => own.editing(), key: () => ed.block(), get: () => (known = shown()).blocks,
    put(blocks) {
      const b = ed.block(), had = b.page ? b.page.blocks : [], was = CP_HEARD.map(f => JSON.stringify(b[f])), W = paWords();
      // The first edit gives the creature the page it was drawn by, so a change made meanwhile finds its blocks.
      if (!b.page) b.page = known;
      const kept = pgWrite(b, pgMerge(known.blocks, blocks, pgRead(b, W).blocks), W);
      known = JSON.parse(JSON.stringify(b.page));
      CP_HEARD.forEach((f, i) => { if (JSON.stringify(b[f]) !== was[i]) ed.edited(f); });
      // A link put in or taken out changes what «Appears in» says elsewhere.
      if (_cpLinks(blocks) !== _cpLinks(had)) mxBump();
      cbSaveSoon();
      return kept;
    },
    names: () => pageNames(ed.block(), own.spent()), spent: () => own.spent() || {}, offers: () => entryOffers(ed.block()), point: r => paPoint(ed.block(), r), named: (kind, name) => paNamed(ed.block(), kind, name),
    asks: blocks => paAsks(ed.block(), blocks), turns: x => PA_TURNS.filter(([, k]) => k !== x.k), more: x => _cpMore(x, ed.block()), turn: (x, k) => paTurn(ed.block(), x, k), next: paNext, bold: x => pbActName(x),
    label: x => paLine(ed.block(), x.f), ph: x => PA_EMPTY[x.k], card: (x, editing) => _cpCard(x, ed.block(), editing), typed: (x, path, text) => _cpTyped(x, ed.block(), path, text),
  });
  kit.wire(el, {
    on: () => !!ed.block(), link: _cpLink, enter: { name: () => doc.focus() },
    typed: (path, text) => { ed.block()[path] = text; ed.edited(path); cbSaveSoon(); },
    noted: () => (own.entry() || {}).notes || '',
    notes: text => { const e = own.entry(); if (e) { e.notes = notesNamed(text); mxBump(); cbSaveSoon(); } },
    spend: (key, n, on) => { const s = spellToggle(own.spent(), key, n, on); own.spend(s); return s; },
    acts: own.acts,
  });
  return doc;
}
