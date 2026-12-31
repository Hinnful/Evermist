'use strict';
// worldBackup.js — what Export and Import in Settings' Campaign section do. Export saves the scenes picked on
// the map, or everything when none is picked, to a .zip (backup.js); Import takes a .zip from a picker,
// or dropped on the world map (transferImport.js).

// The maps a press on Settings' Export saves alone, or none, which is everything.
function worldBackupPicked() { return worldMapOpen ? worldMapPicked() : []; }

// `ids` is a pick, or empty for the whole world. A pick that is every scene is the whole world too.
function worldBackupExport(ids) {
  const all = allScenes.map(s => s.id), pick = ids && ids.length ? ids : all;
  doExport(pick, { partial: pick.length < all.length });
}

// A held file counts only when it could be an export: a drag does not show a name, so an unnamed
// type passes and the import itself refuses what is not a zip.
const _wbkMayBeZip = held => held.length === 1 && held[0].kind === 'file' && (!held[0].type || /zip/.test(held[0].type));

function worldBackupInit() {
  kit.filesOver('wm', { zone: 'wm-dropveil', say: 'Drop to import this file', may: _wbkMayBeZip, drop: files => restorePickedZip(files[0]) });
}
