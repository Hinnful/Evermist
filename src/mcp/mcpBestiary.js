'use strict';
// mcpBestiary.js — Claude's bestiary tools: read a stat block, add a monster from pasted text, and import
// monsters from web pages or a PDF book. Text goes through the same parser and clean-read check an import
// uses, so a block that does not read cleanly is refused. An import never replaces an entry.

const MCP_MAX_LINKS = 10;
const _mcpMonsterSource = args => String(args.source || '').trim() || 'Claude';

// Takes entries back out of the bestiary: what undo_last_change does to an import.
function _mcpDropEntries(ids) {
  for (const id of ids) delete cbState.blocks[id];
  cbSave();
  bestiaryRender();
}

// The monsters Claude added, as it left them (id → mcpBlockLeft), for the undo to compare with.
const _mcpBlocksLeft = ids => Object.fromEntries(ids.filter(id => cbState.blocks[id]).map(id => [id, mcpBlockLeft(cbState.blocks[id])]));

// The undo of an add, refused with its step kept when the DM changed a monster since: undoing an add is no delete.
function _mcpDropUnchanged(left) {
  const changed = mcpBlocksChanged(cbState.blocks, left);
  if (changed.length) throw Object.assign(new Error('Not undone: the DM has changed ' + changed.map(n => '"' + n + '"').join(', ') + ' in the bestiary since Claude added it, and undoing would erase that too. The DM can delete it by hand.'), { mcpKeep: true });
  _mcpDropEntries(Object.keys(left));
}

// What a bestiary entry is: a Pathfinder hazard (a trap, a haunt) says so, simple or complex.
const _mcpKind = b => (b.kind === 'hazard' ? (b.complex ? 'complex hazard' : 'simple hazard') : 'creature');

// Any system's monster by name; `system` narrows two of one name. The reply says the system.
function _mcpReadStatBlock(args) {
  const q = String(args.name || '').trim().toLowerCase();
  if (args.system !== undefined && args.system !== GS_DND && args.system !== GS_PF2) return _mcpNo(_MCP_SYSTEM_BAD);
  const hits = Object.values(cbState.blocks).filter(b => String(b.name || '').toLowerCase() === q
    && (!args.source || String(b.source || '').toLowerCase() === String(args.source).toLowerCase())
    && (args.system === undefined || gsOf(b) === args.system));
  if (!hits.length) return _mcpNo('No monster is called "' + (args.name || '') + '" in the bestiary. list_bestiary searches it.');
  if (hits.length > 1) return _mcpNo('More than one monster is called "' + args.name + '". Give its source or system: ' + hits.map(b => (b.source || '(none)') + ' (' + gsOf(b) + ')').join(', ') + '.');
  const said = combatSnapshot(hits[0]);
  delete said.page;   // the same words again, as the page's blocks
  return _mcpOk(Object.assign(said, { system: gsOf(hits[0]), kind: _mcpKind(hits[0]) }));
}

// New text for one monster, read the way add_monster reads it: a Pathfinder creature's as Pathfinder text. A block that
// does not read cleanly changes nothing.
function _mcpEditMonster(args) {
  const found = mcpFindMonster(cbState.blocks, args.name, args.source);
  if (found.error) return _mcpNo(found.error);
  const pf = gsOf(found.entry) === GS_PF2;
  const parsed = pf ? pf2BlocksInText(String(args.text || ''))[0] : statBlockFromLines(String(args.text || '').split(/\r?\n/));
  const hazard = found.entry.kind === 'hazard';
  if (!parsed || hazard !== (parsed.kind === 'hazard')) return _mcpNo('No stat block found in that text, so "' + found.entry.name + '" is unchanged. ' + (hazard ? 'It is a Pathfinder 2e hazard: paste its stat block, its "Name HAZARD 3" line first.'
    : pf ? 'It is a Pathfinder 2e creature: paste one creature\'s stat block, its "Name CREATURE 3" line first.' : 'Paste one monster\'s stat block, name first.'));
  const unclean = pf ? parsed.unclean : statBlockUnclean(parsed);
  if (unclean) return _mcpNo('The stat block could not be read cleanly (' + unclean + '), so "' + found.entry.name + '" is unchanged. Check the text and send it again.');
  const made = mcpReplacedEntry(cbState.blocks, found.entry, parsed);
  if (made.error) return _mcpNo(made.error);
  const old = found.entry, id = old.id;
  // The DM's own words for a section go back beside the new text, so the previous release has them too.
  if (made.entry.page) pgWrite(made.entry, pgRead(made.entry, paWords()).blocks, paWords());
  cbState.blocks[id] = made.entry;
  if (!cbSave(true)) { cbState.blocks[id] = old; return _mcpNo('Nothing was changed: Evermist\'s storage is full.'); }
  bestiaryRender();
  bestiaryChanged(id);
  const left = JSON.stringify(cbState.blocks[id]);
  return mcpDone('replaced the stat block of "' + old.name + '"', async () => {
    if (JSON.stringify(cbState.blocks[id]) !== left) throw Object.assign(new Error('Not undone: the monster "' + made.entry.name + '" has changed there since Claude\'s change, and undoing it would erase that too.'), { mcpKeep: true });
    cbState.blocks[id] = old; cbSave(); bestiaryRender(); bestiaryChanged(id);
  },
    'Replaced the stat block of "' + old.name + '"' + (made.entry.name !== old.name ? ', now "' + made.entry.name + '"' : '') + '. Fights already built keep their own copies.');
}

function _mcpDuplicateMonster(args) {
  const found = mcpFindMonster(cbState.blocks, args.name, args.source);
  if (found.error) return _mcpNo(found.error);
  const made = mcpCopiedEntry(cbState.blocks, found.entry, args.newName);
  if (made.error) return _mcpNo(made.error);
  const id = made.entry.id;
  cbState.blocks[id] = made.entry;
  if (!cbSave(true)) { delete cbState.blocks[id]; return _mcpNo('Nothing was added: Evermist\'s storage is full.'); }
  bestiaryRender();
  const left = _mcpBlocksLeft([id]);
  return mcpDone('copied the monster "' + found.entry.name + '"', async () => _mcpDropUnchanged(left), 'Copied "' + found.entry.name + '" as "' + made.entry.name + '" in the bestiary.');
}

// To the Trash whole, as the DM's delete; the undo restores it from there and its row leaves.
async function _mcpDeleteMonster(args) {
  const found = mcpFindMonster(cbState.blocks, args.name, args.source);
  if (found.error) return _mcpNo(found.error);
  const kept = found.entry;
  if (args.confirmed !== true) return _mcpOk(mcpWouldDeleteMonster(kept));
  const [id] = await sceneTrash.putItems([{ kind: 'monster', key: kept.uid || kept.id, name: kept.name, rec: kept }], Date.now());
  if (cbState.blocks[kept.id] === kept) delete cbState.blocks[kept.id];
  cbSave();
  bestiaryRender();
  return mcpDone('deleted the monster "' + kept.name + '"', () => _mcpFromTrash(id, kept.name),
    'Deleted the monster "' + kept.name + '" from the bestiary; it is in the Trash for 30 days. Fights already built keep their own copies.');
}

// A Pathfinder creature, read the way a book's boxes are: the first one in the text.
function _mcpAddPf2(args) {
  const parsed = pf2BlocksInText(String(args.text || ''))[0];
  if (!parsed) return _mcpNo('No Pathfinder 2e stat block found in that text. Paste one creature\'s or hazard\'s stat block, its "Name CREATURE 3" or "Name HAZARD 3" line first.');
  if (parsed.unclean) return _mcpNo('The stat block could not be read cleanly (' + parsed.unclean + '), so nothing was added. Check the text and send it again.');
  return _mcpAdded(args, [parsed], parsed, (parsed.kind === 'hazard' ? _mcpKind(parsed) + ', ' : '') + 'level ' + parsed.level);
}

function _mcpAddMonster(args) {
  if (args.system === GS_PF2) return _mcpAddPf2(args);
  if (args.system !== undefined && args.system !== GS_DND) return _mcpNo(_MCP_SYSTEM_BAD);
  const parsed = statBlockFromLines(String(args.text || '').split(/\r?\n/));
  if (!parsed) return _mcpNo('No stat block found in that text. Paste one monster\'s stat block, name first.');
  const unclean = statBlockUnclean(parsed);
  if (unclean) return _mcpNo('The stat block could not be read cleanly (' + unclean + '), so nothing was added. Check the text and send it again.');
  return _mcpAdded(args, statBlockTypes(parsed), parsed, 'CR ' + parsed.cr);   // one monster per type, as the book import reads it
}

function _mcpAdded(args, blocks, parsed, rank) {
  const source = _mcpMonsterSource(args);
  const res = cbAddBlocks(blocks, source);
  if (res.failed) return _mcpNo('Nothing was added: Evermist\'s storage is full.');
  if (!res.added.length) return _mcpNo('"' + parsed.name + '" is already in the bestiary under the source "' + source + '". Use another source to add it as a separate entry.');
  const left = _mcpBlocksLeft(res.added.map(e => e.id));
  return mcpDone('added the monster "' + parsed.name + '" to the bestiary', async () => _mcpDropUnchanged(left), 'Added "' + parsed.name + '" (' + rank + ') to the bestiary, source "' + source + '".');
}

// Each link is a monster's own page, read by the same fetch and parser as the bestiary's link box.
async function _mcpImportLinks(urls) {
  const ids = [], failed = [];
  for (const url of urls.slice(0, MCP_MAX_LINKS)) {
    const r = await cbImport.page(String(url));
    if (r.ids) ids.push(...r.ids);
    if (r.why || r.at || r.list) failed.push(url + ': ' + (r.why || (r.at ? 'already in the bestiary.' : 'a list page. The bestiary\'s own Import reads it.')));
  }
  if (ids.length) bestiaryMarkNew(ids);
  return { ids, said: ids.length + ' monster(s) from ' + urls.slice(0, MCP_MAX_LINKS).length + ' link(s).', failed };
}

async function _mcpImportBook(path) {
  const res = await window.electronAPI.extractPdfTextPath(path);
  if (!res.ok) return { ids: [], said: '', failed: ['The book could not be read: ' + res.error] };
  const name = path.split(/[\\/]/).pop();
  const done = cbImportBookText(res.blockText || res.text, name, res.boxText);
  if (done.failed) return { ids: [], said: '', failed: ['The ' + done.found + ' monsters found do not fit in Evermist\'s storage, so none were added.'] };
  const failed = [];
  if (!done.found) failed.push('No stat blocks in "' + name + '". A scanned book with no text cannot be read.');
  if (done.unread.length) failed.push('Left out, not read cleanly: ' + done.unread.join(', ') + '.');
  return { ids: done.added.map(e => e.id), said: done.added.length + ' new monster(s) from "' + name + '"' + (done.skipped ? ' (' + done.skipped + ' already there)' : '') + '.', failed };
}

// An Evermist export, read by the bestiary's own file reader and added the way its Import does: copies, never replacing.
async function _mcpImportExport(path) {
  const read = await window.electronAPI.readBestiaryFile(path);
  if (read.error) return { ids: [], said: '', failed: [read.error] };
  const monsters = bsReadFile(read.text);
  if (!monsters) return { ids: [], said: '', failed: ['That file is not a bestiary export written by Evermist.'] };
  const added = monsters.map(m => combatAddEntry(cbState.blocks, m));
  if (added.length && !cbSave(true)) {
    added.forEach(b => delete cbState.blocks[b.id]);
    return { ids: [], said: '', failed: ['Evermist\'s storage is full, so none were added.'] };
  }
  if (added.length) bestiaryMarkNew(added.map(b => b.id));
  return { ids: added.map(b => b.id), said: added.length + ' monster(s) from "' + path.split(/[\\/]/).pop() + '".', failed: [] };
}

async function _mcpImportMonsters(args) {
  const urls = [].concat(args.urls || []).filter(Boolean);
  if (!urls.length === !args.path) return _mcpNo('Give either urls (monster pages) or path (a PDF book), not both and not neither.');
  const r = args.path ? await (/\.json$/i.test(String(args.path)) ? _mcpImportExport : _mcpImportBook)(String(args.path)) : await _mcpImportLinks(urls);
  const notes = r.failed.length ? ' ' + r.failed.join(' ') : '';
  if (!r.ids.length) return _mcpNo('Nothing was added.' + notes);
  const left = _mcpBlocksLeft(r.ids);
  return mcpDone('imported ' + r.ids.length + ' monster(s) into the bestiary', async () => _mcpDropUnchanged(left), 'Added ' + r.said + notes);
}

const MCP_BESTIARY_TOOLS = { read_stat_block: _mcpReadStatBlock, add_monster: _mcpAddMonster, edit_monster: _mcpEditMonster,
  duplicate_monster: _mcpDuplicateMonster, delete_monster: _mcpDeleteMonster, import_monsters: _mcpImportMonsters };
