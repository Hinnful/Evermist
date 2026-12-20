'use strict';

// backup.js — zip-based export (Electron-only), and the pieces an import adopts around its scenes
// (transferImport.js). Every IPC call needs window.electronAPI, and the app globals resolve lazily.

// ── Helpers ──────────────────────────────────────────────────────────────────

function resolveSceneName(desiredName, usedNames) {
  if (!usedNames.has(desiredName)) { usedNames.add(desiredName); return desiredName; }
  let n = 2;
  while (usedNames.has(`${desiredName} (${n})`)) n++;
  const name = `${desiredName} (${n})`;
  usedNames.add(name);
  return name;
}

function mapExtFromScene(scene) {
  if (scene.mapType === 'video') {
    const m = (scene.mapPath || '').match(/\.[^.]+$/);
    return m ? m[0] : (scene.mapBlob && /mp4/.test(scene.mapBlob.type) ? '.mp4' : '.webm');
  }
  const t = scene.mapBlob && scene.mapBlob.type ? scene.mapBlob.type : 'image/jpeg';
  if (t.includes('png')) return '.png';
  if (t.includes('gif')) return '.gif';
  return '.jpg';
}

// The record's fields that go in the zip as files, or name a file on this disk.
const BACKUP_FILE_FIELDS = ['mapBlob', 'mapPath', 'baseFogBlob', 'baseFogPNG', 'thumbnail', 'pictureBlobs'];

// What one scene writes to the zip's manifest: every field of the record but its files, the ones below normalised.
// ⚠ NEVER A WHITELIST: a field a later release added rides along, so a map exported after a /rollback keeps it.
function sceneBackupMeta(scene, mapExt, mapMimeType, picList) {
  const rest = {};
  for (const k of Object.keys(scene)) if (!BACKUP_FILE_FIELDS.includes(k)) rest[k] = scene[k];
  return {
    ...rest,
    id:            scene.id,
    name:          scene.name,
    group:         scene.group || '',
    worldPos:      scene.worldPos,
    mapType:       scene.mapType || 'image',
    mapWidth:      scene.mapWidth,
    mapHeight:     scene.mapHeight,
    mapMimeType,
    mapExt,
    polygons:      esWithUids(scene.polygons),
    nextPolygonId: scene.nextPolygonId || 1,
    notes:         scene.notes,
    pictures:      picList,
    effects:       esWithUids(scene.effects),
    nextEffectId:  scene.nextEffectId || 1,
    lightsHidden:  !!scene.lightsHidden,
    lightShapes:   scene.lightShapes || [],
    floorPlan:     scene.floorPlan,
    floorPlanName: scene.floorPlanName,
    gridConfig:    scene.gridConfig || {},
    fogSettings:   scene.fogSettings,
    fogTheme:      scene.fogTheme,
    weather:       scene.weather,
    timeOfDay:     scene.timeOfDay,
    tvFit:         scene.tvFit,
    createdAt:     scene.createdAt || 0,
    sortOrder:     scene.sortOrder || 0,
    // The part times an import compares. Absent on a record never saved since they existed.
    edits:         scene.edits,
  };
}

async function blobToArrayBuffer(blob) {
  if (!blob) return null;
  return blob.arrayBuffer();
}

async function dataURLToArrayBuffer(dataURL) {
  try {
    const resp = await fetch(dataURL);
    return resp.arrayBuffer();
  } catch { return null; }
}

// ── Export logic ──────────────────────────────────────────────────────────────

// One scene's files as the export sends them to main.
async function sceneExportData(scene) {
  const mapExt = mapExtFromScene(scene);
  // A video that never reached the disk plays from the library, so it goes from there.
  const mapBuffer = scene.mapType !== 'video' || !scene.mapPath ? await blobToArrayBuffer(scene.mapBlob) : null;

  let fogBuffer = null;
  if (scene.baseFogBlob) {
    fogBuffer = await blobToArrayBuffer(scene.baseFogBlob);
  } else if (scene.baseFogPNG) {
    fogBuffer = await dataURLToArrayBuffer(scene.baseFogPNG);
  }

  const thumbBuffer = await blobToArrayBuffer(scene.thumbnail);

  const picList = pictureBackupList(scene.polygons, scene.pictureBlobs || {});
  const pictures = [];
  for (const p of picList) {
    pictures.push({ name: pictureZipName(p.id, p.type), buffer: await blobToArrayBuffer(scene.pictureBlobs[p.id]) });
  }

  const mapMimeType = scene.mapBlob
    ? (scene.mapBlob.type || 'image/jpeg')
    : (mapExt === '.mp4' ? 'video/mp4' : 'video/webm');

  return {
    id: scene.id,
    mapType: scene.mapType || 'image',
    mapExt,
    metadata:      sceneBackupMeta(scene, mapExt, mapMimeType, picList),
    mapBuffer,
    fogBuffer,
    thumbBuffer,
    pictures,
  };
}

// Scene SELECTION is the caller's job: it passes the ids straight in. `opts.partial` keeps only the places,
// roads and notes that belong to those scenes (worldPickPlan.js), and leaves the campaign note and the party marker out.
// `opts.destPath` skips the save dialog, which no test can drive.
async function doExport(selectedIds, opts) {
  if (!window.electronAPI) return;

  const now = new Date();
  const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const destPath = (opts && opts.destPath) || await window.electronAPI.showSaveDialog({
    title: t('Save export'),
    defaultPath: `evermist-export-${ymd}.zip`,
    filters: [{ name: 'Evermist Export', extensions: ['zip'] }],
  });
  if (!destPath) return;

  const unsubProgress = window.electronAPI.onBackupProgress(({ done, total }) => {
    updateMapProgress(Math.round((done / total) * 100));
  });

  setMapProgressRun('', destPath.split(/[\\/]/).pop());
  const job = mapJobStart({ title: 'Stop the export?', message: 'The unfinished export file is deleted.' },
    () => window.electronAPI.cancelBackup());
  showMapProgress('Creating export…');
  let opened = false, added = 0, finishing = false;
  try {
    // ⚠ The open scene and each Two-maps column save 5s after their last edit, and the zip is read from the store.
    if (currentScene && selectedIds.includes(currentScene.id)) await doAutoSave();
    await Promise.all(livePanes().map(flushPaneScene));
    // ⚠ ONE SCENE AT A TIME: the whole library in one message stalls the renderer once it outgrows its memory.
    for (let i = 0; i < selectedIds.length; i++) {
      if (job.stopped) break;
      const scene = await sceneStore.loadScene(selectedIds[i]);
      if (!scene) continue;
      const data = await sceneExportData(scene);
      if (job.stopped) break;
      // Opened on the first scene found, so an export with none never touches a file already at destPath.
      if (!opened) { await window.electronAPI.backupZipOpen(destPath); opened = true; }
      const r = await window.electronAPI.backupZipAddScene(data, i + 1, selectedIds.length);
      if (r && r.cancelled) break;
      added++;
    }

    if (!added || job.stopped) { hideMapProgress(); return; }

    // The module text is CAMPAIGN-level, so it goes in once at the zip root, not per scene. Null
    // when nothing is loaded, and the zip then looks exactly as it always did.
    const moduleTextJson = typeof mtBackupPayload === 'function' ? mtBackupPayload() : null;

    const combatJson = typeof cbBackupPayload === 'function' ? cbBackupPayload(cbFightsBackupLayout(), cbPartyBackup(), gameSystemBackup()) : null;
    const sub = opts && opts.partial
      ? wpSubset(selectedIds, allScenes.map(s => ({ id: s.id, group: sanitizeGroupName(s.group) })), worldPlacesExport(), worldRoadsExport(), notesPlacesAll(), notesRoadsAll())
      : null;
    const campaignJson = sub
      ? notesCampaignPayload({ places: sub.placeNotes, shapes: sub.shapes, roads: sub.roads, roadNotes: sub.roadNotes,
        groupUids: mxGroupUidsOf(Object.keys(sub.shapes).concat(Object.keys(sub.placeNotes))) })
      : notesCampaignPayload({ text: notesCampaignGet(), textAt: notesCampaignAt(), places: notesPlacesAll(), shapes: worldPlacesExport(),
        roads: worldRoadsExport(), roadNotes: notesRoadsAll(), party: worldPartyExport(), entries: notesEntriesAll(), groupUids: mxGroupUids(),
        gone: { entries: notesEntriesGone(), pictures: galleryGone(), places: worldPlacesGone(), roads: worldRoadsGone(), spells: spellStore.goneRead() },
        order: notesOrderExport() });
    const worldBg = await worldBackgroundBackupPayload();
    // The gallery belongs to no scene, so an export of picked scenes leaves it out.
    const gallery = opts && opts.partial ? null : await galleryBackupPayload();
    // The Spell Book belongs to no map either.
    const spells = opts && opts.partial ? null : await spellStore.backupPayload();
    finishing = true;
    const wrote = await window.electronAPI.backupZipFinish({ moduleText: moduleTextJson, combat: combatJson, campaign: campaignJson, worldBg, gallery, spells });
    hideMapProgress();
    if (wrote && wrote.cancelled) return;
    // ⚠ REPORTED, NEVER DROPPED: the record still exports, so the backup looks complete.
    const gone = (wrote && wrote.missingVideos) || [];
    if (gone.length) messageDialog({
      title: t.plural(gone.length, 'One map is not in the export', '{n} maps are not in the export'),
      message: t('Everything else was saved. These maps had no image file left on disk, so they ' +
                 'went into the export without one:') + String.fromCharCode(10, 10) + gone.join(String.fromCharCode(10)),
    });
  } catch (err) {
    hideMapProgress();
    if (job.stopped) return;
    console.error('Export failed:', err);
    messageDialog({
      title: 'Export failed',
      message: t('The export file is incomplete, so delete it and try again.') + '\n\n' + (err.message || err),
    });
  } finally {
    // A stopped or failed export is abandoned, and main deletes the unfinished file.
    if (opened && !finishing) await window.electronAPI.backupZipFinish(null).catch(() => {});
    mapJobEnd(job);
    setMapProgressRun('');
    unsubProgress();
  }
}

// ── Import logic ──────────────────────────────────────────────────────────────

// Merges rather than asks, because the module-text question may already be on screen: a stat
// block the DM has keeps theirs, and the backup's fight lands only on an empty table. `say` stands in for
// messageDialog when Claude imports (mcpImport.js).
async function adoptCombatFromZip(zipPath, say = messageDialog, remap) {
  let json = null;
  try {
    json = await window.electronAPI.readBackupCombat(zipPath);
  } catch (err) {
    console.error('Reading the fight from backup failed:', err);
    return;
  }
  if (!json || typeof cbMergePayload !== 'function') return;
  let layout = null, party = null, system = null;
  try {
    const d = JSON.parse(json);
    layout = d && d.fightsLayout;
    party = d && d.party;
    system = d && d.gameSystem;
    // A transfer's monster notes follow the maps and groups they name.
    if (remap) {
      for (const b of Object.values(d.blocks || {})) if (b && typeof b.notes === 'string') b.notes = remap(b.notes);
      json = JSON.stringify(d);
    }
  } catch (_) { /* cbMergePayload reports a file that does not parse */ }
  const st = cbMergePayload(json);
  if (!st.ok) say({ title: 'Fight table not imported', message: t('The maps came in, but the fight table did not.') + '\n\n' + st.error });
  // The merge keeps every fight's id, so the file's layout names the fights it added as they are here.
  else { cbFightsAdoptBackup(layout, st.added); cbPartyAdopt(party); gameSystemAdopt(system); }
}

// Adopt the campaign's module text out of a restored zip. ⚠ Runs only AFTER every scene is saved
// and the bar is down: a dialog must not open over the progress bar, and a module-text problem must
// not strand a half-restore.

// With `say` (Claude's import) nothing is asked: what is loaded stays, and `say` is told.
async function adoptModuleTextFromZip(zipPath, say) {
  let json = null;
  try {
    json = await window.electronAPI.readBackupModuleText(zipPath);
  } catch (err) {
    console.error('Reading module text from backup failed:', err);
    return;
  }
  // No entry is the NORMAL case, and the only correct response is to do nothing: that is every
  // backup written before module text shipped.
  if (!json) return;
  if (typeof mtRestorePayload !== 'function') return;

  const incoming = typeof mtDeserialize === 'function' ? mtDeserialize(json) : null;
  const incomingName = (incoming && incoming.sourceName) || t('the module text in this file');
  const current = typeof mtLoadedSourceName === 'function' ? mtLoadedSourceName() : null;

  const adopt = () => {
    const st = mtRestorePayload(json);
    if (st.ok) return;
    // The scenes are already saved, so this is a footnote and not a failure.
    (say || messageDialog)({
      title: 'Module text not imported',
      message: t('The maps came in, but the module text did not.') + '\n\n' + st.error,
    });
  };

  if (!current) { adopt(); return; }
  if (say) {
    say({ title: 'Module text kept', message: t('This file carries “{incoming}”, and “{current}” stays loaded.', { incoming: incomingName, current: current }) });
    return;
  }

  // Replace or keep, nothing in between - so name both books and let the DM choose.
  confirmDialog({
    title: 'Replace the module text?',
    message: t('This file carries “{incoming}”, and “{current}” is loaded now. ' +
               'Evermist holds one module at a time, so one of them goes.\n\nRoom names and ' +
               'descriptions already written to your maps stay as they are either way.',
               { incoming: incomingName, current: current }),
    confirmLabel: 'Use the file’s',
    cancelLabel: 'Keep what I have',
    onConfirm: adopt,
  });
}

// Imports a picked export. The real path comes from the preload bridge; main reads it off disk.
function restorePickedZip(f) {
  const zipPath = (window.electronAPI && window.electronAPI.getPathForFile)
    ? window.electronAPI.getPathForFile(f)
    : null;
  if (zipPath) {
    restoreFromZipPath(zipPath);
  } else {
    messageDialog({
      title: 'Import needs the desktop app',
      message: 'Importing a .zip reads it straight off disk, which the browser will not allow. Open Evermist as the app to import this.',
    });
  }
}

if (typeof module !== 'undefined') module.exports = { resolveSceneName, mapExtFromScene, sceneBackupMeta };
