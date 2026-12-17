'use strict';
// mcpFights.js — Claude's fight tools: create, read, edit and delete a fight. The fight the DM has open is the
// one at the table, so it is never edited or deleted from here. Each change records how to put it back. A fight's
// group is its place in the fight column's layout (combatFights.js).

function _mcpFightsShown() { cbSave(); cbRender(); cbFightsTitle(); }

// One fight by name, or the reason there is not exactly one.
function _mcpFight(name) {
  const q = String(name || '').trim().toLowerCase();
  const hits = cbState.fights.filter(f => String(f.name || '').trim().toLowerCase() === q);
  if (hits.length === 1) return { fight: hits[0] };
  if (!hits.length) return { error: 'No fight is called "' + (name || '') + '". list_campaign shows the fights.' };
  return { error: 'More than one fight is called "' + name + '". Rename one in Evermist first.' };
}

// Every fight in the column's order, with its group (null: none).
function mcpFightsListed() {
  const L = cbFightsLayout(), byId = new Map(cbState.fights.map(f => [f.id, f]));
  return libSections(L, cbState.fights.map(f => f.id)).flatMap(s => s.items.map(id => ({ name: byId.get(id).name, group: s.key ? L.groups[s.key].name : null })));
}

// The fight into the group named `group` (made when missing, "" for none), as one step with the change it rides on.
// Answers the layout to put back on undo, or an error.
function _mcpFightGroup(id, group) {
  if (group === undefined) return { was: null };
  const was = cbFightsLayout(), r = mcpFightToGroup(was, id, group, cbFightsGroupKey());
  if (r.error) return r;
  cbFightsCommit(r.L);
  return { was };
}

// A tool's `system`: 'dnd' or 'pf2', else the one the DM picked in Settings. Null for a word that is neither.
function _mcpSystem(raw) {
  if (raw === undefined || raw === null || raw === '') return gameSystemNow();
  return raw === GS_DND || raw === GS_PF2 ? raw : null;
}
const _MCP_SYSTEM_BAD = 'system is "dnd" (D&D 5e) or "pf2" (Pathfinder 2e).';

const _mcpMissing = missing => missing.map(x => x.name + (x.suggest && x.suggest.length ? ' (the bestiary has: ' + x.suggest.join(', ') + ')' : ''));

function _mcpOpenRefuse(fight, what) {
  return fight.id === cbState.openId ? _mcpNo('Not done: "' + fight.name + '" is the fight open at the table, and ' + what + ' would change it under the DM. Ask the DM to open another fight first.') : null;
}

// An undo refused, its step kept, while the fight is the one at the table: its rows live there, not on the fight.
function _mcpOpenKeep(fight) {
  if (fight.id === initiativeTvFight()) throw Object.assign(new Error('Not undone: "' + fight.name + '" is the fight running on the TV, and undoing would change what the players see. Ask the DM to end the fight first.'), { mcpKeep: true });
  if (fight.id === cbState.openId) throw Object.assign(new Error('Not undone: "' + fight.name + '" is the fight open at the table, and undoing would change it under the DM. Ask the DM to open another fight first.'), { mcpKeep: true });
}

// The undo of a fight Claude made, refused with its step kept when the DM changed it since: undoing a make is no delete.
function _mcpFightKeep(fight, left) {
  if (mcpFightLeft(fight.name, combatFightRows(cbState, fight)) !== left) throw Object.assign(new Error('Not undone: the DM has changed the fight "' + fight.name + '" since Claude made it, and undoing would erase that too. The DM can delete it by hand.'), { mcpKeep: true });
}

function _mcpCreateFight(args) {
  const name = String(args.name || '').trim() || 'New fight';
  const system = _mcpSystem(args.system);
  if (!system) return _mcpNo(_MCP_SYSTEM_BAD);
  const built = mcpFightRows(cbState.blocks, args.monsters, cbState.nextId, null, system);
  const left = (built.missing.length ? ' Left out, not in the bestiary: ' + _mcpMissing(built.missing).join('; ') + '.' : '') +
    (built.refused.length ? ' Left out: ' + built.refused.join(' ') : '');
  if (!built.rows.length) return _mcpNo('No fight was created: none of the monsters is a ' + gsLabel(system) + ' creature in the bestiary.' + left);
  if (args.group !== undefined && typeof args.group !== 'string') return _mcpNo('A group is a name, or "" for no group.');
  const fight = gsStamp({ id: combatFightId(), name, rows: built.rows }, system);
  cbState.nextId = built.nextId;
  cbState.fights.push(fight);
  _mcpFightGroup(fight.id, args.group);
  _mcpFightsShown();
  const made = mcpFightLeft(fight.name, fight.rows);
  // Row ids only grow on undo, or a row added since would share one with the next.
  return mcpDone('created the fight "' + name + '"', async () => {
    _mcpOpenKeep(fight);
    _mcpFightKeep(fight, made);
    cbState.fights = cbState.fights.filter(f => f.id !== fight.id);
    _mcpFightsShown();
  }, 'Created the ' + gsLabel(system) + ' fight "' + name + '" with ' + built.rows.length + ' rows' + (args.group ? ' in the group "' + mcpFightGroup(cbFightsLayout(), fight.id) + '"' : '') + '.' + left);
}

function _mcpReadFight(args) {
  const found = _mcpFight(args.name);
  if (found.error) return _mcpNo(found.error);
  const f = found.fight;
  return _mcpOk({ name: f.name, system: gsOf(f), group: mcpFightGroup(cbFightsLayout(), f.id), openAtTheTable: f.id === cbState.openId,
    monsters: combatFightRows(cbState, f).map(mcpFightRowRead) });
}

function _mcpEditFight(args) {
  const found = _mcpFight(args.name);
  if (found.error) return _mcpNo(found.error);
  const f = found.fight;
  const open = f.id === cbState.openId;
  if (f.id === initiativeTvFight()) return _mcpNo('Not done: "' + f.name + '" is the fight running on the TV, and anything added to it would show there. Ask the DM to add it themselves, or to end the fight first.');
  if (open) {
    const why = mcpOpenFightRefusal(args, cbState.rows) || mcpRowsRefusal(args);
    if (why) return _mcpNo('Not done: "' + f.name + '" is the fight open at the table, and ' + why + ' would change it under the DM. Only adding monsters and raising a count are allowed there. Ask the DM to open another fight first.');
  }
  const newName = args.newName === undefined ? null : String(args.newName).trim();
  if (newName === '') return _mcpNo('A fight needs a name.');
  if (args.group !== undefined && typeof args.group !== 'string') return _mcpNo('A group is a name, or "" for no group.');
  if (_mcpOnlyGroup(args)) return _mcpMoveFight(f, args.group);
  if (args.group !== undefined) return _mcpEditAndMove(f, args);
  const edit = mcpEditRows(cbState.blocks, open ? cbState.rows : (f.rows || []), args, cbState.nextId, gsOf(f));
  if (open) return _mcpEditOpen(f, edit, newName);
  const details = mcpRowEdits(edit.rows, args.rows);
  edit.rows = details.rows;
  edit.notes.push(...details.errors);
  const changed = edit.changed || details.changed || (newName && newName !== f.name);
  if (!changed) return _mcpNo('Nothing changed.' + (edit.notes.length ? ' ' + edit.notes.join(' ') : ''));
  const was = { name: f.name, rows: f.rows || [], nextId: cbState.nextId };
  if (newName) f.name = newName;
  f.rows = edit.rows;
  cbState.nextId = edit.nextId;
  _mcpFightsShown();
  const left = JSON.stringify({ name: f.name, rows: f.rows });
  const notes = [...edit.notes, ...(edit.missing.length ? ['Left out, not in the bestiary: ' + _mcpMissing(edit.missing).join('; ') + '.'] : [])];
  return mcpDone('edited the fight "' + was.name + '"', async () => {
    _mcpOpenKeep(f);
    if (JSON.stringify({ name: f.name, rows: f.rows }) !== left) throw Object.assign(new Error('Not undone: the fight "' + f.name + '" has changed there since Claude\'s change, and undoing it would erase that too.'), { mcpKeep: true });
    Object.assign(f, { name: was.name, rows: was.rows });
    cbState.nextId = Math.max(cbState.nextId, was.nextId);
    _mcpFightsShown();
  }, 'Edited the fight "' + (newName || was.name) + '": now ' + edit.rows.length + ' rows.' + (notes.length ? ' ' + notes.join(' ') : ''));
}

// Additions to the open fight go into the table's own rows in place; undo takes those rows out again.
function _mcpEditOpen(f, edit, newName) {
  if (!edit.changed && !newName) return _mcpNo('Nothing changed.' + (edit.notes.length ? ' ' + edit.notes.join(' ') : ''));
  const have = new Map(cbState.rows.map(r => [r.id, r]));
  const added = edit.rows.filter(r => !have.has(r.id)).map(r => r.id);
  cbState.rows.splice(0, cbState.rows.length, ...edit.rows.map(r => have.get(r.id) || r));
  cbState.nextId = edit.nextId;
  _mcpFightsShown();
  const notes = [...edit.notes, ...(edit.missing.length ? ['Left out, not in the bestiary: ' + _mcpMissing(edit.missing).join('; ') + '.'] : [])];
  const left = Object.fromEntries(cbState.rows.filter(r => added.includes(r.id)).map(r => [r.id, JSON.stringify(r)]));
  return mcpDone('added ' + added.length + ' row(s) to the open fight "' + f.name + '"', async () => {
    const gone = new Set(added), rows = combatFightRows(cbState, f);
    const why = mcpAddedRowsRefusal(f.name, rows, left, f.id === initiativeTvFight());
    if (why) throw Object.assign(new Error(why), { mcpKeep: true });
    for (let i = rows.length - 1; i >= 0; i--) if (gone.has(rows[i].id)) rows.splice(i, 1);
    _mcpFightsShown();
  }, 'Added ' + added.length + ' row(s) to "' + f.name + '", the fight open at the table: now ' + edit.rows.length + ' rows.' + (notes.length ? ' ' + notes.join(' ') : ''));
}

function _mcpDuplicateFight(args) {
  const found = _mcpFight(args.name);
  if (found.error) return _mcpNo(found.error);
  const newName = args.newName === undefined ? null : String(args.newName).trim();
  if (newName === '') return _mcpNo('A fight needs a name.');
  const copy = cbDuplicateFight(found.fight.id);
  if (newName) copy.name = newName;
  _mcpFightsShown();
  const left = mcpFightLeft(copy.name, copy.rows);
  return mcpDone('duplicated the fight "' + found.fight.name + '"', async () => {
    _mcpOpenKeep(copy);
    _mcpFightKeep(copy, left);
    cbState.fights = cbState.fights.filter(f => f.id !== copy.id);
    _mcpFightsShown();
  }, 'Duplicated the fight "' + found.fight.name + '" as "' + copy.name + '" with ' + copy.rows.length + ' rows.');
}

// To the Trash whole, as the DM's delete; the undo restores it from there and its row leaves.
async function _mcpDeleteFight(args) {
  const found = _mcpFight(args.name);
  if (found.error) return _mcpNo(found.error);
  const f = found.fight;
  const refuse = _mcpOpenRefuse(f, 'deleting it');
  if (refuse) return refuse;
  if (f.id === initiativeTvFight()) return _mcpNo('Not done: "' + f.name + '" is the fight running on the TV, and only the DM ends it. Ask the DM to end the fight first.');
  if (args.confirmed !== true) return _mcpOk(mcpWouldDelete('fight', { name: f.name, rows: (f.rows || []).length }));
  const rows = f.rows || [];
  const [id] = await sceneTrash.putItems([{ kind: 'fight', key: f.id, name: combatFightLabel(f.name, t), rec: gsStamp({ id: f.id, name: f.name, rows }, gsOf(f)),
    place: cbState.fights.indexOf(f) }], Date.now());
  combatDeleteFight(cbState, f.id, combatFightId, gameSystemNow());
  _mcpFightsShown();
  return mcpDone('deleted the fight "' + f.name + '"', () => _mcpFromTrash(id, f.name),
    'Deleted the fight "' + f.name + '" with its ' + rows.length + ' rows. It is in the Trash for 30 days.');
}

// An undo of Claude's delete: the item back from the Trash. Refused when it is no longer there and not back either.
async function _mcpFromTrash(id, name) {
  if (await sceneTrash.restoreItem(id)) return;
  const kind = trashKindOf(id), key = id.slice(kind.length + 1);
  const here = kind === 'fight' ? cbState.fights.some(f => f.id === key) : Object.values(cbState.blocks).some(b => (b.uid || b.id) === key);
  if (!here) throw new Error('Not undone: "' + name + '" is no longer in the Trash.');
}

// The picked game system's monsters, unless Claude asks for the other's.
function _mcpBestiary(args) {
  const system = _mcpSystem(args.system);
  if (!system) return _mcpNo(_MCP_SYSTEM_BAD);
  const hits = combatSearchBlocks(gsBlocksOf(cbState.blocks, system), args.query || '');
  return _mcpOk({ system, total: hits.length, monsters: hits.slice(0, 60).map(b => Object.assign({ name: b.name, system: gsOf(b), cr: b.cr || null, source: b.source || null },
    b.kind === 'hazard' ? { kind: _mcpKind(b), level: b.level } : {})) });
}

// Only a group named: the fight's rows are not touched, so the open fight may move too.
function _mcpOnlyGroup(args) {
  return args.group !== undefined && !['newName', 'remove', 'counts', 'sides', 'add', 'rows'].some(k => args[k] !== undefined);
}

// The rows changed as without a group, then the fight moved, both on that one step: its undo puts the group back first.
function _mcpEditAndMove(f, args) {
  const last = _mcpSteps[_mcpSteps.length - 1], res = _mcpEditFight(Object.assign({}, args, { group: undefined }));
  const step = _mcpSteps[_mcpSteps.length - 1];
  if (res.isError || step === last) return res;
  const g = _mcpFightGroup(f.id, args.group), left = JSON.stringify(cbFightsLayout()), rows = step.undo;
  step.undo = async () => {
    if (JSON.stringify(cbFightsLayout()) === left) cbFightsCommit(g.was);
    await rows();
  };
  const now = mcpFightGroup(cbFightsLayout(), f.id);
  return _mcpOk(res.text + (now ? ' It is in the group "' + now + '".' : ' It is in no group.'));
}

function _mcpMoveFight(f, group) {
  const g = _mcpFightGroup(f.id, group);
  if (g.error) return _mcpNo(g.error);
  const left = JSON.stringify(cbFightsLayout()), now = mcpFightGroup(cbFightsLayout(), f.id);
  return mcpDone('moved the fight "' + f.name + '"', async () => {
    if (JSON.stringify(cbFightsLayout()) !== left) throw Object.assign(new Error('Not undone: the fight list\'s order or groups changed since Claude\'s change, and undoing it would erase that too.'), { mcpKeep: true });
    cbFightsCommit(g.was);
  }, now ? 'Moved the fight "' + f.name + '" into the group "' + now + '".' : 'Moved the fight "' + f.name + '" out of its group.');
}

const MCP_FIGHTS_TOOLS = { create_fight: _mcpCreateFight, read_fight: _mcpReadFight, edit_fight: _mcpEditFight,
  duplicate_fight: _mcpDuplicateFight, delete_fight: _mcpDeleteFight, list_bestiary: _mcpBestiary };
