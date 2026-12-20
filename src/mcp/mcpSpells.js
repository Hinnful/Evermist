'use strict';
// mcpSpells.js — Claude's Spell Book tools: search and read spells, add one from fields, change one, delete one into
// Recently deleted, and import spell pages and site lists the way the Book's Import reads them (spellImport.js). Every
// write goes through spellStore.js, and the Book redraws from its change. Rules in mcpSpellsPlan.js.

const MCP_SPELL_LIST_ASK = 20;

const _mcpSpellsAll = () => spellStore.all();

// A call's spell: { spell } or a refusal, `system` checked first.
async function _mcpSpellOf(args) {
  if (args.system !== undefined && args.system !== GS_DND && args.system !== GS_PF2) return { no: _mcpNo(_MCP_SYSTEM_BAD) };
  const found = mcpFindSpell(await _mcpSpellsAll(), args.name, args.source, args.system);
  return found.error ? { no: _mcpNo(found.error) } : found;
}

// The undo of spells Claude added: refused, its step kept, when the DM saved one since; else gone with no Trash row.
async function _mcpSpellsDrop(left) {
  const changed = mcpSpellsChanged(await _mcpSpellsAll(), left);
  if (changed.length) throw Object.assign(new Error('Not undone: the DM has changed ' + changed.map(n => '"' + n + '"').join(', ') + ' in the Spell Book since Claude added it, and undoing would erase that too. The DM can delete it by hand.'), { mcpKeep: true });
  const uids = await spellStore.remove(Object.keys(left));
  await spellStore.purge(uids);
}

async function _mcpListSpells(args) {
  const system = _mcpSystem(args.system);
  if (!system) return _mcpNo(_MCP_SYSTEM_BAD);
  const all = await _mcpSpellsAll(), names = spellSearchNames(all);
  const f = Object.assign(spellNoFilter(system), { q: String(args.query || '') });
  const hits = spellSorted(all.filter(r => gsOf(r) === system && spellMatches(r, f, names)), 'name', 1);
  return _mcpOk({ system, total: hits.length, spells: hits.slice(0, 60).map(mcpSpellRow) });
}

async function _mcpReadSpell(args) {
  const got = await _mcpSpellOf(args);
  if (got.no) return got.no;
  const r = Object.assign({}, got.spell, { system: gsOf(got.spell), notes: await mcpeShow(got.spell.notes || '') });
  delete r.uid;
  delete r.edited;
  return _mcpOk(r);
}

async function _mcpAddSpell(args) {
  const system = _mcpSystem(args.system);
  if (!system) return _mcpNo(_MCP_SYSTEM_BAD);
  const made = mcpSpellNew(args, system);
  if (made.error) return _mcpNo(made.error);
  const taken = (await _mcpSpellsAll()).some(r => gsOf(r) === system && r.name === made.rec.name && (r.source || '') === made.rec.source);
  if (taken) return _mcpNo('"' + made.rec.name + '" is already in the Spell Book under the source "' + made.rec.source + '". Use another source to add it as a separate spell.');
  const [saved] = await spellStore.save([made.rec]);
  const left = mcpSpellsLeft([saved]);
  return mcpDone('added the spell "' + saved.name + '" to the Spell Book', () => _mcpSpellsDrop(left),
    'Added "' + saved.name + '" (' + gsLabel(system) + ', level ' + saved.level + ') to the Spell Book, source "' + saved.source + '".');
}

async function _mcpEditSpell(args) {
  const got = await _mcpSpellOf(args);
  if (got.no) return got.no;
  const old = got.spell, made = mcpSpellPatch(old, args.fields);
  if (made.error) return _mcpNo(made.error);
  const [saved] = await spellStore.save([made.rec]);
  return mcpDone('changed the spell "' + old.name + '"', async () => {
    const now = await spellStore.get(old.uid);
    if (!now || now.edited !== saved.edited) throw Object.assign(new Error('Not undone: the spell "' + saved.name + '" has changed or gone from the Spell Book since Claude\'s change, and undoing it would erase that too.'), { mcpKeep: true });
    await spellStore.save([old]);
  }, 'Changed ' + Object.keys(args.fields).join(', ') + ' of "' + saved.name + '".');
}

async function _mcpDeleteSpell(args) {
  const got = await _mcpSpellOf(args);
  if (got.no) return got.no;
  const r = got.spell;
  if (args.confirmed !== true) return _mcpOk(mcpWouldDeleteSpell(r));
  await spellStore.remove([r.uid]);
  return mcpDone('deleted the spell "' + r.name + '"', async () => {
    if (!await spellStore.restore(r.uid)) throw new Error('Not undone: "' + r.name + '" is no longer in Recently deleted.');
  }, 'Deleted the spell "' + r.name + '" from the Spell Book; it is in Recently deleted.');
}

// Each link read once: a spell's own page as { rec, href }, a list as { list, href }, else { why }.
async function _mcpSpellLink(url) {
  const got = await _sbiFetch(url);
  if (got.why) return { why: got.why };
  const href = got.url.href;
  let list = null;
  try { list = spellListOfPage(got.html, href); } catch (err) { console.error('Reading the list failed:', err); }
  if (list) return list.items.length ? { list, href } : { why: 'No spells on that list page.' };
  const read = _sbiRead(got.html, href);
  return read.why ? { why: read.why } : { rec: Object.assign(read.rec, { source: read.rec.source || _sbiHost(href) }), href };
}

async function _mcpImportSpells(args) {
  const urls = [].concat(args.urls || []).map(String).filter(Boolean).slice(0, MCP_MAX_LINKS);
  if (!urls.length) return _mcpNo('Give urls: spell pages or a site\'s spell list, up to ' + MCP_MAX_LINKS + '.');
  const all = await _mcpSpellsAll(), links = [], failed = [];
  let had = 0, fresh = 0, slowest = 0;
  for (const url of urls) {
    const l = await _mcpSpellLink(url);
    if (l.why) { failed.push(url + ': ' + l.why); continue; }
    if (l.rec && !spellListFresh([{ name: l.rec.name, book: l.rec.source }], all).length) { had++; continue; }
    if (l.list) {
      l.items = spellListFresh(l.list.items, all);
      had += l.list.items.length - l.items.length;
      slowest = Math.max(slowest, spellListPace(l.href));
    }
    fresh += l.rec ? 1 : l.items.length;
    links.push(l);
  }
  if (fresh > MCP_SPELL_LIST_ASK && args.confirmed !== true) return _mcpOk(mcpSpellListAsk(fresh, slowest));
  const saved = [];
  let done = 0;
  for (const l of links) {
    if (l.rec) { saved.push(...await spellStore.save([l.rec])); mcpCallProgress(args, ++done, fresh); continue; }
    const pace = spellListPace(l.href);
    for (const item of l.items) {
      const got = await _sbiFetch(item.url);
      const read = got.why ? got : _sbiRead(got.html, got.url.href);
      if (read.why) failed.push((item.name || item.url) + ': ' + read.why);
      else saved.push(...await spellStore.save([Object.assign(read.rec, { source: read.rec.source || item.book || _sbiHost(item.url) })]));
      mcpCallProgress(args, ++done, fresh);
      if (done < fresh) await new Promise(r => setTimeout(r, pace));
    }
  }
  const tail = (had ? ' ' + had + ' already in the Spell Book, skipped.' : '') + (failed.length ? ' Not read: ' + failed.join('; ') + '.' : '');
  if (!saved.length) return _mcpNo('Nothing was added.' + tail);
  const left = mcpSpellsLeft(saved);
  let step = null;
  const res = mcpDone('imported ' + saved.length + ' spell(s) into the Spell Book', async () => {
    const changed = mcpSpellsChanged(await _mcpSpellsAll(), left);
    const keep = new Set(saved.filter(r => changed.includes(r.name)).map(r => r.uid));
    const uids = await spellStore.remove(Object.keys(left).filter(u => !keep.has(u)));
    await spellStore.purge(uids);
    step.undone = changed.length ? 'Kept ' + changed.map(n => '"' + n + '"').join(', ') + ': the DM changed it since.' : '';
  }, 'Added ' + saved.length + ' spell(s): ' + saved.map(r => r.name + ' (' + gsOf(r) + ')').join(', ') + '.' + tail);
  step = _mcpSteps[_mcpSteps.length - 1];
  return res;
}

const MCP_SPELLS_TOOLS = { list_spells: _mcpListSpells, read_spell: _mcpReadSpell, add_spell: _mcpAddSpell, edit_spell: _mcpEditSpell,
  delete_spell: _mcpDeleteSpell, import_spells: _mcpImportSpells };
