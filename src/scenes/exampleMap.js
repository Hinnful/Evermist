'use strict';
// exampleMap.js — the empty Campaign's "Open the example": the Example Map that ships in `sample/` added to the library
// with its floor plan's rooms, doors and lights, its effects, the rooms named and noted in the interface language with
// the entrance revealed and every other room hidden, then opened with the Map settings pane shut. Beside the map it
// adds a lore entry the notes mention, the two SRD 5.2.1 creatures to the Bestiary, a fight, a picture group and a music
// group.
// Built from the same functions Claude's tools call, without their undo steps. Runs only on the click.

let _exampleBusy = false;
const EXAMPLE_MIN_MS = 1000;

// The rooms, lights and effects onto a new scene's plain shape (mcpMapPlan.js), named from `data` in `lang`, each note's
// "@{lore}" and "@{fight}" turned into the stored mention `links` holds.
function _exampleRooms(d, plan, data, lang, links) {
  const derived = describePlan(plan);
  if (!derived) throw new Error('The example floor plan draws no rooms.');
  const size = planGridSize(plan, d.mapWidth);
  d.gridConfig = size == null ? d.gridConfig : { ...d.gridConfig, cellSize: size };
  d.polygons = planPolygons(derived, d.mapWidth, d.gridConfig);
  d.nextPolygonId = d.polygons.length + 1;
  d.lightShapes = planLightShapes(plan, d.mapWidth, d.nextEffectId);
  d.nextEffectId += d.lightShapes.length;
  d.floorPlan = plan;
  d.floorPlanName = data.planFile;
  const text = r => r[lang] || r.en;
  const note = r => text(r).notes.replace(/@\{(\w+)\}/g, (m, k) => links[k] || m);
  const open = new Set(data.reveal || []);
  for (const r of data.rooms) {
    const room = d.polygons.find(p => p.id === r.plan);
    if (!room) continue;
    if (r.outline) {
      const out = mcpRoomOutline(r.outline, d.mapWidth, d.mapHeight);
      if (!out.error) applyPieceToShape(room, mcpRoomReshape(room, out.verts, d.mapWidth, d.mapHeight).piece);
    }
    room.name = sanitizeRoomName(text(r).name, room.name);
    room.desc = sanitizeRoomDesc(note(r));
    if (open.has(r.plan)) room.mode = 'reveal';
  }
  for (const r of data.added) {
    const out = mcpRoomOutline(r.outline, d.mapWidth, d.mapHeight);
    if (out.error) continue;
    mcpRoomInsert(d.polygons, mcpRoomNew(d.nextPolygonId++, out.verts, text(r).name, note(r), 'shroud', ''), d.gridConfig.cellSize);
  }
  for (const fx of data.effects || []) {
    const ring = mcpPctRing(fx.outline, d.mapWidth, d.mapHeight);
    if (ring.error) continue;
    const id = d.nextEffectId++;
    d.effects.push({ id, uid: esRandomUid(), vertices: ring.vertices, material: fx.material, cornerRadius: 0, name: mcpFxName(fx.material) + ' ' + id });
  }
}

// The lore entry, reused when one of its name is there already. Answers its stored mention.
function _exampleLore(data, lang) {
  const lore = data.lore[lang] || data.lore.en;
  const had = mpeFind(notesEntriesAll(), 'lore', lore.name);
  const e = had.entry || notesEntryAdd('lore', lore.name, 'lore');
  if (!had.entry) notesEntrySetNote(e.id, lore.notes);
  return mpToken(e.name, 'entry', e.id);
}

// A party member as the fight table keeps a creature typed into Add creature, then given its AC and max HP.
function _exampleAlly(p, lang, id) {
  const sb = combatSnapshot(combatBlankBlock('', p[lang] || p.en));
  sb.ac = String(p.ac);
  sb.hp = String(p.hp);
  return { id, init: '', name: sb.name, hp: '', ac: sb.ac, conds: [], side: 'ally', sb, sbChanged: true };
}

// The creatures into the Bestiary under the SRD's source, a library that has them keeping its own; then the fight:
// the party, and the first creature `count` times over, opened. Answers the fight's stored mention.
function _exampleBestiary(data, lang) {
  const parsed = (data.monsters[lang] || data.monsters.en).map(s => statBlockFromLines(s.split('\n'))).filter(b => b && !statBlockUnclean(b));
  if (!parsed.length) throw new Error('The example creatures could not be read.');
  if (cbAddBlocks(parsed, data.source).failed) throw new Error('Evermist\'s storage is full.');
  const entry = Object.values(cbState.blocks).find(b => b.name === parsed[data.fight.monster].name && b.source === data.source);
  const name = data.fight[lang] || data.fight.en;
  const party = data.fight.party.map(p => _exampleAlly(p, lang, cbState.nextId++));
  const built = mcpFightRows({ [entry.id]: entry }, [{ name: entry.name, count: data.fight.count }], cbState.nextId);
  const fight = { id: combatFightId(), name, rows: party.concat(built.rows) };
  cbState.nextId = built.nextId;
  bcClose();
  combatTakeFight(cbState, fight);
  cbSave();
  cbRender();
  cbFightsTitle();
  bestiaryRender();
  return mpToken(name, 'fight', fight.id);
}

// The pictures into Pictures, named in `lang`, gathered in one group of their own at the top.
async function _examplePictures(data, files, lang) {
  const spec = data.pictures;
  if (!spec || !files || !files.length) return;
  const ids = [];
  for (const f of files) {
    const item = spec.items.find(i => i.file === f.file);
    const p = await galleryAddFile(new File([f.bytes], f.file, { type: 'image/jpeg' }));
    if (!p) continue;
    await galleryRenameTo(p.id, item[lang] || item.en).catch(() => {});
    ids.push(p.id);
  }
  if (!ids.length) return;
  const gk = galleryNewGroupKey(), L = libClone(galleryLayoutNow());
  L.groups[gk] = { name: sanitizeGroupName(spec.group[lang] || spec.group.en), members: [] };
  L.groupOrder.unshift(gk);
  galleryCommit(libMove(L, ids, gk, null));
}

// The loops into the music folder, each under a free name so a track already there is never written over, then named
// in `lang` and gathered in one group of their own at the top, in the text's order.
async function _exampleMusic(data, files, lang) {
  const spec = data.music;
  if (!spec || !files || !files.length) return;
  const added = [];
  for (const f of files) {
    const res = await window.electronAPI.copyMusicFiles([f.path]);
    const name = res && res.added && res.added[0];
    if (name) added.push({ name, item: spec.items.find(i => i.file === f.file) });
  }
  if (!added.length) return;
  await _muRefreshTracks();
  for (const a of added) setMusicLabel(a.name, a.item[lang] || a.item.en);
  const group = sanitizeGroupName(spec.group[lang] || spec.group.en);
  const names = added.map(a => a.name);
  putMusicGroup(group, 0, names);
  setMusicGroup(names, group);
}

async function exampleMapOpen() {
  if (_exampleBusy || !window.electronAPI || !window.electronAPI.readExampleMap) return;
  _exampleBusy = true;
  // The window a map import shows, held up through every step, so a fast disk never makes the open look like a flicker.
  mapProgressHold('Opening the example…');
  try {
    const got = await window.electronAPI.readExampleMap();
    updateMapProgress(10);
    if (got.error) throw new Error(got.error);
    const data = JSON.parse(got.data);
    const lang = I18N_LANG === 'ru' ? 'ru' : 'en';
    const links = { lore: _exampleLore(data, lang), fight: _exampleBestiary(data, lang) };
    updateMapProgress(20);
    await _examplePictures(data, got.pictures, lang);
    updateMapProgress(35);
    await _exampleMusic(data, got.music, lang);
    updateMapProgress(50);
    mxBump();
    const made = await addMapsToLibrary([new File([got.video], 'Example Map.mp4', { type: 'video/mp4' })], { x: 0, y: 0 }, true);
    const id = made.ids[0];
    if (!id) throw new Error(made.failures.join(' ') || 'The example map would not open.');
    updateMapProgress(80);
    const keys = mcpMapKeys(['rooms', 'lights', 'effects', 'grid', 'plan']);
    const rec = await sceneStore.loadScene(id);
    const d = Object.assign(mcpMapRecordRead(rec, keys, { grid: captureGridConfig() }), { mapWidth: rec.mapWidth, mapHeight: rec.mapHeight });
    _exampleRooms(d, got.plan, data, lang, links);
    await sceneStore.updateScene(id, r => { mcpMapRecordWrite(r, d, keys); });
    await worldSceneSet(id, { name: data.name[lang] || data.name.en });
    worldAssignAll();
    sceneListChanged();
    updateMapProgress(100);
    await mapProgressRelease(EXAMPLE_MIN_MS);
    worldMapOpenScene(id);
    // The whole map free to look at: Map settings would otherwise come back as the Campaign closes.
    dockOpen(null);
    mxBump();
  } catch (err) {
    await mapProgressRelease(0);
    console.error('[exampleMap] failed', err);
    messageDialog({ title: t('The example did not open'), message: String((err && err.message) || err) });
  } finally {
    _exampleBusy = false;
  }
}
