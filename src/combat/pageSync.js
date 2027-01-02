'use strict';
// pageSync.js — the page a record carries, `page: { v: 1, blocks, w, l }`, and its old fields kept as one thing. `w` holds for each piece
// of the record the hash of what was last written there and of what the blocks said then; `l` the blocks each list's entries came from, in
// the list's order. The page is made by the first edit; until then, and where another writer changed a piece, blocks are derived from the
// fields. Only the pieces of changed blocks are written. Pure; unit-tested in test/pageSync.test.js.

const _ps = (typeof module !== 'undefined' && module.exports)
  ? { ...require('./pageMarks.js'), ...require('./pageBlocks.js'), ...require('./pagePf2.js'), ...require('./pf2EditPlan.js'), ...require('./limitedUses.js'), ...require('./pf2Adjust.js') }
  : { pmRuns, pmText, pmCounter, pmOld, pmPlain, pmRekey, pmIsLink, pbKind, pbWords, pbText, pbGroups, pbEntry, pbEntryBlocks, pbUses, pbLoreText, pbLore, pbFields, pbFieldRaw, pbFieldEmpty,
    pbFieldText, pbFieldBlock, pbValue, pbHeading, pbDerive, PB_LORE, PB_FIRST, PB_TEXT, PB_BIG, PB_LINES, p2TagsRead, p2StrikeRead, pf2EditSet, legendaryPool, LU_POOL_KEY, pf2Adjust };

// ── Hashes and ids ──
function pgHash(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const _sySorted = e => JSON.stringify(Object.keys(e).sort().map(k => [k, e[k]]));
const _syCopy = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const pgMint = pre => pre + Math.floor(Math.random() * 2 ** 48).toString(36);

// ── What the blocks say, piece by piece ──
// A field's value as the record would hold it. Two cards or lines of one field are one: the second is joined to the first.
function _syField(b, f, blocks) {
  const own = blocks.filter(x => (x.k === 'line' ? x.f === f : x.v ? f in x.v : x.k === 'tags' && f === 'tags'));
  if (!own.length) return null;
  const say = own.map(x => (x.v ? x.v[f] : x.t));
  if (f === 'abil') return { v: say[0].map((s, i) => String(s || (say.find(y => y[i]) || [])[i] || '')) };
  if (own[0].v) return { v: [...new Set(say.map(s => String(s || '')).filter(Boolean))].join('; ') };
  return { v: say.map(s => _ps.pmOld(s, { plain: true }).replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).join(f === 'tags' ? ', ' : '; ') };
}

function _syFieldPut(b, f, v) {
  if (f === 'abil') { b.abil = v; return; }
  if (f === 'stealth') {
    const m = v.match(/^((?:DC|СЛ|КС)?\s*[+\-−]?\d+)\s*(?:\(([^]*)\)|[,;]?\s*([^]*))$/i);
    b.stealth = m ? m[1] : v;
    if (m && (m[2] || m[3]) || b.stealthNote) b.stealthNote = m ? m[2] || m[3] || '' : '';
    return;
  }
  if (f === 'tags') {
    const [level, rest] = _ps.p2TagsRead(v);
    b.level = level;
    _ps.pf2EditSet(b, 'traits', rest);
    return;
  }
  if (f === 'quick' && !v) { delete b.quick; return; }
  if (v || b[f] !== undefined) b[f] = v;
}
const _syGone = (b, f) => (f === 'abil' ? Array(6).fill(_ps.pbKind(b) === 'dnd' ? '10' : '') : '');
const _syFw = (b, f) => pgHash(_ps.pbFieldRaw(b, f));
const _syFs = said => (said ? pgHash(JSON.stringify(said.v)) : '');

// Each list's entries as the page has them: [{ id, g }] in order; a ready heading called another way stands in its list as a heading of
// the DM's own, so the previous release keeps the word. After the legendary opening, which the pool is read from.
// An empty block of words is no entry, unless it came as one.
const _syEmpty = g => g.blocks.every(x => x.k !== 'tb' && !_ps.pmText(_ps.pmRuns(x.t)).trim());
function _syLists(groups, cur) {
  const out = {}, came = new Set(Object.values(cur.l).flat());
  for (const g of groups) {
    if (!g.role || g.role === _ps.PB_LORE || (g.blocks && _syEmpty(g) && !came.has(g.id))) continue;
    const list = out[g.role] || (out[g.role] = []);
    if (!g.head) { list.push({ id: g.id, g }); continue; }
    const said = _ps.pmPlain(g.head.t).trim();
    if (said && said !== String(g.head.d || '').trim()) list.push({ id: 'h:' + g.id, g: { id: 'h:' + g.id, role: g.role, blocks: [{ k: 'h', t: _ps.pmText(_ps.pmRuns(g.head.t).filter(r => r.k !== 'ctr')).trim() }] } });
  }
  const leg = out['Legendary actions'];
  if (leg && leg.length > 1 && /^h:/.test(leg[0].id) && !['h', 'act', 'cast'].includes(leg[1].g.blocks[0].k)) leg.unshift(...leg.splice(1, 1));
  return out;
}

const _syEs = e => pgHash(_sySorted(e));

// ── Reading ──
// The page of a record: its blocks, in step with its fields. `b` is left alone.
function pgRead(b, W0) {
  const W = _ps.pbWords(W0), p = b.page;
  if (p && p.v === 1 && Array.isArray(p.blocks) && p.w && p.l) return _syFollow(b, _syCopy(p), W);
  const page = { v: 1, blocks: [], w: {}, l: {} };
  let n = 1;
  for (const [blocks, from] of _ps.pbDerive(b, W)) {
    for (const x of blocks) page.blocks.push({ id: 'd' + n++, ...x });
    if (from) (page.l[from.s] || (page.l[from.s] = []))[from.i] = blocks.length && page.blocks[page.blocks.length - blocks.length].id;
  }
  if (!page.blocks.length) page.blocks.push({ id: 'd' + n, k: 'p', t: '' });
  return _syMark(b, page);
}

// Every piece of a derived page taken as written.
function _syMark(b, page) {
  const groups = _ps.pbGroups(page.blocks, b), at = new Map(groups.filter(g => g.blocks).map(g => [g.id, g]));
  for (const f of _ps.pbFields(b)) page.w[f] = [_syFw(b, f), _syFs(_syField(b, f, page.blocks))];
  page.w.lore = [pgHash(String(b.lore || '')), _syLoreS(groups)];
  for (const s of Object.keys(page.l)) (b.secs[s] || []).forEach((e, i) => _syMarkOne(b, page, at.get(page.l[s][i]), e));
  return page;
}
const _syMarkOne = (b, page, g, e) => { if (g) page.w[g.id] = [_syEs(e), _syEs(_ps.pbEntry(g, b, e))]; };
const _syLoreOf = groups => groups.filter(g => g.role === _ps.PB_LORE);
const _syLoreS = groups => { const own = _syLoreOf(groups); return own.length ? pgHash(_syLoreSay(own)) : ''; };
function _syLoreSay(own) {
  const h = own.find(g => g.head), said = h ? _ps.pmPlain(h.head.t).trim() : '', body = _ps.pbLoreText(own.filter(g => g.blocks));
  return h && said && said !== String(h.head.d || '').trim() ? [said, body].filter(Boolean).join('\n\n') : body;
}

// ── What another writer changed ──
function _syFollow(b, page, W) {
  _syFollowFields(b, page, W);
  const secs = b.secs || {};
  for (const s of new Set([...Object.keys(page.l), ...Object.keys(secs)])) {
    const L = secs[s] || [], ids = page.l[s] || [];
    if (L.length !== ids.length || L.some((e, i) => !page.w[ids[i]] || page.w[ids[i]][0] !== _syEs(e))) _syFollowList(b, page, W, s, L, ids);
  }
  if (!page.blocks.length) page.blocks.push({ id: pgMint('b'), k: 'p', t: '' });
  return page;
}

function _syFollowFields(b, page, W) {
  for (const f of _ps.pbFields(b)) {
    const w = page.w[f];
    if (w && w[0] === _syFw(b, f)) continue;
    const own = page.blocks.filter(x => (x.k === 'line' && x.f === f) || (x.k === 'tags' && f === 'tags') || (x.v && f in x.v)), none = _ps.pbFieldEmpty(b, f);
    const value = _ps.pbValue(b, f), card = _ps.PB_BIG[_ps.pbKind(b)].includes(f) ? 'big' : f === 'abil' || f === 'saves' && _ps.pbKind(b) !== 'dnd' ? f : '';
    if (own.length && card) { own[0].v[f] = value; for (const x of own.slice(1)) x.v[f] = _syGone(b, f); }
    else if (own.length) { if (none) page.blocks = page.blocks.filter(x => !own.includes(x)); else { own[0].t = _ps.pbFieldText(b, f, W); page.blocks = page.blocks.filter(x => x === own[0] || !own.includes(x)); } }
    else if (!none) {
      const big = card === 'big' && page.blocks.find(x => x.k === 'big');
      if (big) big.v[f] = value;
      else _syInsert(page, { id: pgMint('b'), ...(card === 'big' ? { k: 'big', v: Object.fromEntries(_ps.PB_BIG[_ps.pbKind(b)].map(k => [k, k === f ? value : _syGone(b, k)])) } : card ? { k: card, v: { [f]: value } } : _ps.pbFieldBlock(b, f, W)) });
    }
    page.w[f] = [_syFw(b, f), _syFs(_syField(b, f, page.blocks))];
  }
  if (page.w.lore && page.w.lore[0] === pgHash(String(b.lore || ''))) return;
  const groups = _syLoreOf(_ps.pbGroups(page.blocks, b)), old = new Set(groups.filter(g => g.blocks).flatMap(g => g.blocks)), h = groups.find(g => g.head);
  const fresh = String(b.lore || '').trim() ? _ps.pbLore(b.lore).map(x => ({ id: pgMint('b'), ...x })) : [];
  _syCarry([...old], fresh);
  page.blocks = page.blocks.filter(x => !old.has(x));
  if (!h && fresh.length) page.blocks.push({ id: pgMint('b'), ..._ps.pbHeading(_ps.PB_LORE, W.lore) }, ...fresh);
  else if (h) page.blocks.splice(page.blocks.indexOf(h.head) + 1, 0, ...fresh);
  page.w.lore = [pgHash(String(b.lore || '')), _syLoreS(_ps.pbGroups(page.blocks, b))];
}

// A card or a line joins the last one of them, or opens the page.
function _syInsert(page, x) {
  const at = page.blocks.reduce((n, y, i) => (y.v || y.k === 'line' || y.k === 'tags' ? i + 1 : n), 0);
  page.blocks.splice(at, 0, x);
}

// A list another writer changed: its entries find their blocks by what they are, then by name, then by the nearest place left. A found one
// that changed is derived again where it stands; a new one goes after the blocks of the one before it.
function _syFollowList(b, page, W, s, L, ids) {
  const groups = new Map(_ps.pbGroups(page.blocks, b).filter(g => g.blocks).map(g => [g.id, g])), uses = _ps.pbUses(b);
  const left = new Set(ids.map((_, i) => i)), found = L.map(() => -1), take = (i, j) => { found[i] = j; left.delete(j); };
  const name = e => _ps.pmPlain(e.n || '').trim().toLowerCase(), was = id => { const g = groups.get(id); return g ? name(_ps.pbEntry(g, b, null)) : ''; };
  const pass = test => L.forEach((e, i) => { if (found[i] < 0) { const j = [...left].sort((x, y) => Math.abs(x - i) - Math.abs(y - i)).find(x => test(e, ids[x])); if (j !== undefined) take(i, j); } });
  pass((e, id) => page.w[id] && page.w[id][0] === _syEs(e));
  pass((e, id) => !!name(e) && name(e) === was(id));
  pass((e, id) => !/^h:/.test(id) && groups.has(id) && !!e.h === (groups.get(id).blocks[0].k === 'h'));
  const now = [];
  let last = page.blocks.find(x => x.k === 'h' && x.sec === s && !x.rt);
  if (!last && L.length) { last = { id: pgMint('b'), ..._ps.pbHeading(s, W[s === 'Offense' ? 'act' : s] || s) }; const lore = page.blocks.findIndex(x => x.sec === _ps.PB_LORE); page.blocks.splice(lore < 0 ? page.blocks.length : lore, 0, last); }
  for (const j of left) { const g = groups.get(ids[j]); if (g) page.blocks = page.blocks.filter(x => !g.blocks.includes(x)); delete page.w[ids[j]]; }
  L.forEach((e, i) => {
    const id = found[i] < 0 ? '' : ids[found[i]], g = groups.get(id);
    if (id && page.w[id] && page.w[id][0] === _syEs(e)) { now.push(id); if (g) last = g.blocks[g.blocks.length - 1]; return; }
    // The words of a ready heading called another way: taken as they are now.
    if (/^h:/.test(id)) { const h = page.blocks.find(x => x.id === id.slice(2)); if (h) { h.t = [e.n, ...(h.t.match(/\{@counter [^{}]*\}/) || [])].join(' '); page.w[id] = [_syEs(e), _syEs(e)]; now.push(id); return; } }
    const fresh = _ps.pbEntryBlocks(e, b, W, uses, s).map(x => ({ id: pgMint('b'), ...x }));
    if (g) {
      fresh[0].id = g.id;
      _syCarry(g.blocks, fresh);
      const at = page.blocks.indexOf(g.blocks[0]);
      page.blocks = page.blocks.filter(x => !g.blocks.includes(x));
      page.blocks.splice(at, 0, ...fresh);
    } else page.blocks.splice(page.blocks.indexOf(last) + 1, 0, ...fresh);
    last = fresh[fresh.length - 1];
    _syMarkOne(b, page, { id: fresh[0].id, role: s, rt: e.kind === 'routine', blocks: fresh }, e);
    now.push(fresh[0].id);
  });
  page.l[s] = now;
  if (s === 'Legendary actions') _syPoolFrom(page, b);
}

// ── Counters' keys ──
// Every counter of a run of blocks with what it counts: a level, a spell of a level, the name, or its place in the words.
function _syCounted(blocks) {
  const out = [];
  let level = '', i = 0;
  blocks.forEach(x => {
    if (x.k === 'lv') level = (_ps.pmPlain(x.t).match(/\d+/) || [_ps.pmPlain(x.t).trim().toLowerCase()])[0];
    for (const [holder, k] of x.k === 'tb' ? x.rows.flatMap(r => r.map((_, j) => [r, j])) : [[x, 't']]) {
      let link = '', n = 0;
      for (const r of _ps.pmRuns(holder[k])) {
        if (_ps.pmIsLink(r)) link = r.name.toLowerCase(); else if (r.k === 'text') link = '';
        if (r.k !== 'ctr') continue;
        out.push({ holder, k, at: n++, key: r.key, what: x.k === 'lv' ? ['lv:' + level] : level && link ? ['sp:' + level + ':' + link, 'sp:' + link] : ['i:' + i++] });
      }
    }
  });
  return out;
}

// The keys of the blocks that are replaced, given to the same counters of the new ones.
function _syCarry(old, fresh) {
  const had = _syCounted(old), now = _syCounted(fresh);
  for (const rank of [0, 1]) for (const c of now) {
    const i = c.done ? -1 : had.findIndex(h => h.what[rank] && h.what[rank] === c.what[rank]);
    if (i < 0) continue;
    c.done = true;
    const key = had.splice(i, 1)[0].key;
    c.holder[c.k] = _ps.pmRekey(c.holder[c.k], (r, j) => (j === c.at ? key : r.key));
  }
}

// Blocks put on the page again, pasted or doubled: ids and crystals of their own.
function pgFresh(blocks) {
  return blocks.map(x => {
    const c = { ..._syCopy(x), id: pgMint('b') };
    if (c.t) c.t = _ps.pmRekey(c.t, () => pgMint('k'));
    if (c.rows) c.rows = c.rows.map(r => r.map(y => _ps.pmRekey(y, () => pgMint('k'))));
    return c;
  });
}

// ── The legendary pool ──
// It stands in the section's heading and is read from its opening sentence; the two say one number.
const PG_POOL = [/(?:Использования\s+легендарных\s+действий|Legendary\s+Action\s+Uses)\s*:\s*\d+/i, /(?:может|can)\s+(?:совершить|выполнить|take)\s+\d+\s+(?:легендарн|legendary)/i];
const _syPoolHead = blocks => blocks.find(x => x.k === 'h' && x.sec === 'Legendary actions');
const _syHeadN = h => ((h && _ps.pmRuns(h.t).find(r => r.k === 'ctr')) || { n: 0 }).n;
function _syOpening(blocks, h) {
  const x = blocks[blocks.indexOf(h) + 1];
  return x && x.k === 'p' ? x : null;
}
function _syHeadSet(h, n) {
  const runs = _ps.pmRuns(h.t), i = runs.findIndex(r => r.k === 'ctr');
  if (i >= 0) { runs[i].n = n; h.t = _ps.pmText(runs); } else h.t = h.t.trimEnd() + ' ' + _ps.pmCounter(n, _ps.LU_POOL_KEY);
}
function _syPoolFrom(page) {
  const h = _syPoolHead(page.blocks), x = h && _syOpening(page.blocks, h), n = x && _ps.legendaryPool(x.t);
  if (n && n <= 20) _syHeadSet(h, n);
}
function _syPool(blocks, was) {
  const h = _syPoolHead(blocks);
  if (!h) return blocks;
  const x = _syOpening(blocks, h), said = x && _ps.legendaryPool(x.t), h0 = _syPoolHead(was), x0 = h0 && _syOpening(was, h0), n = _syHeadN(h);
  if (!n) return x && x.au ? blocks.filter(y => y !== x) : blocks;
  if (said === n) return blocks;
  if (said && said <= 20 && h0 && n === _syHeadN(h0) && x0 && x0.t !== x.t) { _syHeadSet(h, said); return blocks; }
  const re = said && PG_POOL.find(r => r.test(x.t));
  if (re) { x.t = x.t.replace(re, m => m.replace(/\d+/, n)); return blocks; }
  const ru = blocks.some(y => /[а-яё]/i.test(y.t || '')), out = blocks.slice();
  out.splice(out.indexOf(h) + 1, 0, { id: pgMint('b'), k: 'p', au: 1, t: `${ru ? 'Использования легендарных действий' : 'Legendary Action Uses'}: ${n}.` });
  return out;
}

// ── Writing ──
// The blocks as edited, written into the record: its `page`, and the fields of the pieces that changed. Answers the blocks kept.
function pgWrite(b, edited, W0) {
  const cur = pgRead(b, W0);
  const fields = new Set(_ps.pbFields(b)), seen = new Set();
  let blocks = _syCopy(edited).map(x => {
    if (!x.id || seen.has(x.id)) x.id = pgMint('b');
    seen.add(x.id);
    // A line or a card of the other system is words here.
    if (x.k === 'line' && !fields.has(x.f)) return { id: x.id, k: 'p', t: (x.label ? x.label + ': ' : '') + x.t };
    if (x.k === 'tags' && !fields.has('tags')) return { id: x.id, k: 'p', t: x.t };
    if (x.v && !Object.keys(x.v).some(f => fields.has(f))) return { id: x.id, k: 'p', t: Object.values(x.v).flat().filter(Boolean).join(', ') };
    return x;
  });
  blocks = _syPool(blocks, cur.blocks);
  const page = { v: 1, blocks, w: {}, l: {} }, groups = _ps.pbGroups(blocks, b);
  for (const f of fields) {
    const said = _syField(b, f, blocks), s = _syFs(said), w = cur.w[f] || ['', ''];
    if (s !== w[1]) _syFieldPut(b, f, said ? said.v : _syGone(b, f));
    page.w[f] = [_syFw(b, f), s];
  }
  const lore = _syLoreOf(groups), ls = _syLoreS(groups);
  if (ls !== cur.w.lore[1]) b.lore = lore.length ? _syLoreSay(lore) : '';
  page.w.lore = [pgHash(String(b.lore || '')), ls];
  _syWriteLists(b, page, cur, _syLists(groups, cur));
  b.page = page;
  return blocks;
}

function _syWriteLists(b, page, cur, lists) {
  const secs = b.secs || (b.secs = {}), old = new Map();
  for (const [s, ids] of Object.entries(cur.l)) ids.forEach((id, i) => old.set(id, secs[s][i]));
  const heads = new Set(page.blocks.filter(x => x.k === 'h').map(x => x.sec));
  for (const s of new Set([...Object.keys(cur.l), ...Object.keys(lists), ...Object.keys(secs)])) {
    const list = lists[s] || [], ids = cur.l[s] || [];
    let same = list.length === ids.length && list.every((x, i) => x.id === ids[i]);
    // Strikes, spells and actions share a list, drawn apart until one is moved: then the list takes the page's order.
    if (!same && list.length === ids.length && _syOrder(list.map(x => x.id), cur, b, s)) { const at = new Map(list.map(x => [x.id, x])); list.sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id)); same = at.size === ids.length; }
    const made = list.map(({ id, g }) => {
      const was = old.get(id), e = _ps.pbEntry(g, b, was), hs = _syEs(e), w = cur.w[id];
      if (was && w && w[1] === hs) { page.w[id] = w; return was; }
      same = false;
      page.w[id] = [_syEs(e), hs];
      return e;
    });
    page.l[s] = list.map(x => x.id);
    if (same && secs[s]) continue;
    if (made.length || _ps.pbKind(b) !== 'dnd' || heads.has(s)) secs[s] = made; else delete secs[s];
  }
}

// Whether a list's blocks stand on the page in the order they already had there.
function _syOrder(ids, cur, b, s) {
  const was = _syLists(_ps.pbGroups(cur.blocks, b), cur)[s] || [];
  return was.length === ids.length && was.every((x, i) => x.id === ids[i]);
}

// Blocks edited over a record another writer changed meanwhile: `base` is what the page showed, `mine` what it holds now, `theirs` what the
// record says. A block left alone is theirs now, one that was edited stays, a new one of theirs stands after the one before it.
function pgMerge(base, mine, theirs) {
  const text = l => new Map(l.map(x => [x.id, JSON.stringify(x)])), was = text(base), now = text(theirs), by = new Map(theirs.map(x => [x.id, x]));
  if (base.length === theirs.length && base.every((x, i) => theirs[i].id === x.id && now.get(x.id) === was.get(x.id))) return mine;
  const out = mine.filter(x => by.has(x.id) || was.get(x.id) !== JSON.stringify(x)).map(x => (by.has(x.id) && was.get(x.id) === JSON.stringify(x) ? by.get(x.id) : x));
  theirs.forEach((x, i) => {
    if (was.has(x.id) || out.some(y => y.id === x.id)) return;
    const before = theirs.slice(0, i).reverse().find(y => out.some(z => z.id === y.id));
    out.splice(before ? out.findIndex(z => z.id === before.id) + 1 : 0, 0, x);
  });
  return out;
}

// ── A page kept with a record ──
// As it came from a file, a backup or another computer: only blocks that can be drawn; undefined when it holds none.
const PG_KINDS = ['h', 'act', 'cast', 'line', 'big', 'abil', 'saves', 'tags', 'recall', ..._ps.PB_TEXT];
function pgClean(p) {
  if (!p || typeof p !== 'object' || p.v !== 1 || !Array.isArray(p.blocks) || !p.w || typeof p.w !== 'object' || !p.l || typeof p.l !== 'object') return undefined;
  const ok = x => x && typeof x === 'object' && typeof x.id === 'string' && PG_KINDS.includes(x.k) && (x.k === 'tb' ? Array.isArray(x.rows) && x.rows.length && x.rows.every(r => Array.isArray(r) && r.every(c => typeof c === 'string'))
    : ['big', 'abil', 'saves'].includes(x.k) ? !!x.v && typeof x.v === 'object' && (x.k !== 'abil' || Array.isArray(x.v.abil)) : x.k === 'recall' || typeof x.t === 'string');
  return p.blocks.every(ok) && Object.values(p.l).every(Array.isArray) && Object.values(p.w).every(Array.isArray) ? p : undefined;
}

// An elite or weak row's page: its version's numbers laid over the blocks of its creature; nothing is derived and nothing kept.
function pgAdjusted(b, adj, W0) {
  const page = pgRead(b, W0), c = _ps.pf2Adjust(b, adj), put = (x, from, to) => { if (from && to && from !== to) x.t = x.t.replace(from, () => to); };
  for (const x of page.blocks) {
    if (x.v) for (const f of Object.keys(x.v)) x.v[f] = _ps.pbValue(c, f);
    else if (x.k === 'line' && x.f === 'skills') x.t = x.t.replace(/[+\-−–]\s?\d+/g, m => { const n = parseInt(m.replace(/[−–]/, '-').replace(/\s/g, ''), 10) + (adj === 'elite' ? 2 : -2); return (n < 0 ? '-' : '+') + Math.abs(n); });
    else if (x.k === 'tags') x.t = x.t.replace(/-?\d+/, c.level);
  }
  for (const [s, ids] of Object.entries(page.l)) ids.forEach((id, i) => {
    const e = b.secs[s][i], n = c.secs[s][i], at = page.blocks.findIndex(x => x.id === id), x = page.blocks[at];
    if (!x) return;
    if (e.bonus) { put(x, e.bonus, n.bonus); put(x, e.damage, n.damage); }
    else if (e.kind === 'spells') { const y = page.blocks[at + 1]; if (y && y.k === 'p') { put(y, e.dc, n.dc); put(y, e.attack, n.attack); } }
  });
  return page;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { pgHash, pgMint, pgRead, pgWrite, pgMerge, pgFresh, pgClean, pgAdjusted };
