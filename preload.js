'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('electronAPI', {
  // Electron 32 removed File.path. webUtils.getPathForFile is the supported
  // replacement and MUST be called here in the preload — it is not available to the
  // renderer under contextIsolation. Returns null for a File with no path on disk
  // (one built in-page rather than picked or dropped), so callers can fall back to
  // sending bytes. Without this, saveVideoFile(file.path, …) rejected with
  // ERR_INVALID_ARG_TYPE and stranded the "Saving video map…" overlay forever.
  getPathForFile: (file) => {
    try { return webUtils.getPathForFile(file) || null; } catch (_) { return null; }
  },

  // A Dungeon Alchemist map ships with its floor plan as a sibling file. Main resolves the
  // sibling from the map's own path; there is deliberately no way to ask it for an
  // arbitrary path. Resolves to { name, text } or null.
  findFloorPlan: (mapPath) => ipcRenderer.invoke('find-floor-plan', mapPath),

  // Claude's map tools (src/mcp/mcpScenes.js): a search of the usual folders, and the bytes of a map or a folder's maps.
  findMapFiles: (query) => ipcRenderer.invoke('find-map-files', query),
  listMapFolder: (path) => ipcRenderer.invoke('list-map-folder', path),
  readMapFiles: (path, opts) => ipcRenderer.invoke('read-map-files', path, opts),
  readBestiaryFile: (path) => ipcRenderer.invoke('read-bestiary-file', path),
  // Claude's import tools (src/mcp/mcpImport.js): a floor plan or module text named by path.
  readPrepFile: (path, kind) => ipcRenderer.invoke('read-prep-file', path, kind),
  // The Example Map that ships inside the app (src/scenes/exampleMap.js): { video, plan, data, pictures } or { error }.
  readExampleMap: () => ipcRenderer.invoke('example-map-read'),

  toggleFullscreen: () => ipcRenderer.send('toggle-fullscreen'),

  // The window NAME, so main shows the right one: two-column mode opens a Player per column.
  playerReveal: (name) => ipcRenderer.send('player-reveal', name),
  // The start-up work is done (playerWindow.js): main hands off from the splash.
  bootIdle: () => ipcRenderer.send('boot-idle'),
  // A start-up step done, for the splash's bar; `line` is the text under it.
  bootProgress: (step, line) => ipcRenderer.send('boot-progress', { step, line }),
  // No WebGL at all (renderer.js): the splash shows this message and stays, and the app window never shows.
  bootFailed: (msg) => ipcRenderer.send('boot-failed', msg),

  // Show on TV (src/player/tvControl.js). Main owns the screens; the DM window only asks.
  listDisplays: () => ipcRenderer.invoke('displays-list'),
  placePlayer: (name, displayId) => ipcRenderer.invoke('player-place', name, displayId),
  extendDisplay: () => ipcRenderer.invoke('display-extend'),
  tvReportedSize: (displayId) => ipcRenderer.invoke('tv-reported-size', displayId),
  onDisplaysChanged: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('displays-changed', handler);
    return () => ipcRenderer.removeListener('displays-changed', handler);
  },

  // Native window fullscreen fires no DOM event, so main pushes the state instead. The
  // Player relays it to the DM, which is the only window with a button to reflect it on.
  onFullscreenState: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('fullscreen-state', handler);
    return () => ipcRenderer.removeListener('fullscreen-state', handler);
  },

  saveVideoFile: (sourcePath, sceneId, mimeType) =>
    ipcRenderer.invoke('save-video-file', sourcePath, sceneId, mimeType),
  saveVideoBlob: (sceneId, arrayBuffer, mimeType) =>
    ipcRenderer.invoke('save-video-blob', sceneId, arrayBuffer, mimeType),
  getVideoFilePath: (sceneId) =>
    ipcRenderer.invoke('get-video-file-path', sceneId),
  readVideoFile: (sceneId) =>
    ipcRenderer.invoke('read-video-file', sceneId),
  syncAvailable: () => ipcRenderer.invoke('sync-available'),
  syncDrive: (op, arg) => ipcRenderer.invoke('sync-drive', op, arg),
  hashVideoFile: (sceneId) =>
    ipcRenderer.invoke('hash-video-file', sceneId),
  deleteVideoFile: (sceneId) =>
    ipcRenderer.invoke('delete-video-file', sceneId),
  saveVideoPending: (sceneId, arrayBuffer, mimeType) =>
    ipcRenderer.invoke('save-video-pending', sceneId, arrayBuffer, mimeType),
  trashMapFile: (sceneId) => ipcRenderer.invoke('trash-map-file', sceneId),
  untrashMapFile: (sceneId) => ipcRenderer.invoke('untrash-map-file', sceneId),
  purgeTrashFile: (sceneId) => ipcRenderer.invoke('purge-trash-file', sceneId),
  onVideoSaveProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('video-save-progress', handler);
    return () => ipcRenderer.removeListener('video-save-progress', handler);
  },

  // A campaign module ships as a PDF, so the app converts it. Main-process only — the reason is
  // at the top of electron/pdfText.js.
  extractPdfText: (arrayBuffer) => ipcRenderer.invoke('extract-pdf-text', arrayBuffer),
  extractPdfTextPath: (filePath) => ipcRenderer.invoke('extract-pdf-text-path', filePath),

  fetchStatPage: (url) => ipcRenderer.invoke('fetch-stat-page', url),

  showSaveDialog: (opts) => ipcRenderer.invoke('show-save-dialog', opts),
  backupZipOpen: (destPath) => ipcRenderer.invoke('backup-zip-open', destPath),
  backupZipAddScene: (scene, done, total) => ipcRenderer.invoke('backup-zip-add-scene', scene, done, total),
  backupZipFinish: (rest) => ipcRenderer.invoke('backup-zip-finish', rest),
  readBackupManifest: (zipPath) => ipcRenderer.invoke('read-backup-manifest', zipPath),
  // Resolves null when the zip carries no module text, which is every backup written before it shipped.
  readBackupModuleText: (zipPath) => ipcRenderer.invoke('read-backup-module-text', zipPath),
  readBackupCombat: (zipPath) => ipcRenderer.invoke('read-backup-combat', zipPath),
  readBackupCampaign: (zipPath) => ipcRenderer.invoke('read-backup-campaign', zipPath),
  readBackupWorldBackground: (zipPath) => ipcRenderer.invoke('read-backup-world-background', zipPath),
  // Resolves null when the zip carries no gallery, which is every backup written before it shipped.
  readBackupGallery: (zipPath) => ipcRenderer.invoke('read-backup-gallery', zipPath),
  // Resolves null when the zip carries no spells, which is every backup written before the Spell Book.
  readBackupSpells: (zipPath) => ipcRenderer.invoke('read-backup-spells', zipPath),
  readBackupArticles: (zipPath) => ipcRenderer.invoke('read-backup-articles', zipPath),
  extractBackupScene: (zipPath, assignment) => ipcRenderer.invoke('extract-backup-scene', zipPath, assignment),
  settleImportVideo: (id, ext, keep) => ipcRenderer.invoke('settle-import-video', id, ext, keep),
  cancelBackup: () => ipcRenderer.invoke('cancel-backup'),
  onBackupProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('backup-progress', handler);
    return () => ipcRenderer.removeListener('backup-progress', handler);
  },

  onDisplayInfo: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('display-info', handler);
    return () => ipcRenderer.removeListener('display-info', handler);
  },

  // Fires when the OS minimizes or restores this window — visibilitychange does
  // not fire reliably on Windows minimize, so we use the main-process event instead.
  onWindowVisibility: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('window-visibility', handler);
    return () => ipcRenderer.removeListener('window-visibility', handler);
  },

  diagAppendLine: (mode, line) => ipcRenderer.send('diag-append-line', mode, line),

  // The About box's version number. Main reads it from package.json, so it survives bumps.
  getAppVersion: () => ipcRenderer.invoke('app-version'),

  // Auto-update. getUpdateState catches up a renderer that loaded after the check answered.
  getUpdateState: () => ipcRenderer.invoke('update-state'),
  onUpdateStatus: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('update-status', handler);
    return () => ipcRenderer.removeListener('update-status', handler);
  },
  installUpdate: () => ipcRenderer.send('install-update'),
  moveToApplications: () => ipcRenderer.send('move-to-applications'),
  openReleasesPage: () => ipcRenderer.send('open-releases-page'),
  openReleasePage: (tag) => ipcRenderer.send('open-release-page', tag),

  // Per-process working set for the memory probe (src/dev/memProbe.js). Main-process only:
  // a renderer sees just its own JS heap, and the allocations that matter here are native.
  memMetrics: () => ipcRenderer.invoke('mem-metrics'),
  listMapFiles: () => ipcRenderer.invoke('list-map-files'),

  // Music (src/ui/music.js). Each entry carries a file:// URL main built with pathToFileURL; a
  // path joined in the renderer breaks on the spaces and Cyrillic downloaded titles carry.
  listMusicFiles: () => ipcRenderer.invoke('music-list'),
  pickMusicFiles: () => ipcRenderer.invoke('music-pick-files'),
  copyMusicFiles: (paths) => ipcRenderer.invoke('music-copy-files', paths),
  deleteMusicFile: (name) => ipcRenderer.invoke('music-delete', name),
  trashMusicFile: (name, token) => ipcRenderer.invoke('music-trash', name, token),
  untrashMusicFile: (token, name) => ipcRenderer.invoke('music-untrash', token, name),
  purgeTrashedMusic: (token) => ipcRenderer.invoke('music-purge-trash', token),

  // ⚠ Main rebuilds the address and never trusts `raw` as a bare argument — see ytdlpTarget.
  musicLookup: (kind, id, raw) => ipcRenderer.invoke('music-lookup', { kind, id, raw }),
  musicDownload: (id, url) => ipcRenderer.invoke('music-download', { id, url }),
  readSound: (name) => ipcRenderer.invoke('sound-read', name),   // src/ui/soundboard.js
  // The DM's own sounds in userData/sounds, by bare file name (src/ui/soundboard.js).
  listOwnSounds: () => ipcRenderer.invoke('sound-own-list'),
  readOwnSound: (name) => ipcRenderer.invoke('sound-own-read', name),
  copyOwnSounds: (paths) => ipcRenderer.invoke('sound-own-copy', paths),
  trashSoundFile: (name, token) => ipcRenderer.invoke('sound-own-trash', name, token),
  untrashSoundFile: (token, name) => ipcRenderer.invoke('sound-own-untrash', token, name),
  purgeTrashedSound: (token) => ipcRenderer.invoke('sound-own-purge-trash', token),
  musicYtdlpLatest: () => ipcRenderer.invoke('music-ytdlp-latest'),
  musicYtdlpUpdate: () => ipcRenderer.invoke('music-ytdlp-update'),
  // Closing the DM window waits for its last save (main.js); the window answers once it has landed (scenes.js).
  onCloseFlush: (callback) => ipcRenderer.on('close-flush', () => callback()),
  closeFlushed: () => ipcRenderer.send('close-flushed'),
  // The Claude connection (src/mcp/mcpTools.js): main asks, the DM window answers by the request's id.
  onMcpRequest: (callback) => {
    const handler = (_event, req) => callback(req);
    ipcRenderer.on('mcp-request', handler);
    return () => ipcRenderer.removeListener('mcp-request', handler);
  },
  mcpReply: (id, result) => ipcRenderer.send('mcp-reply', id, result),
  mcpReady: () => ipcRenderer.send('mcp-ready'),
  // Resolves '' once Claude has been handed its extension to install, else the reason it was not.
  connectClaude: () => ipcRenderer.invoke('mcp-connect-claude'),
  // { off, seen }: off while Settings' Disconnect makes Evermist refuse every Claude call; seen once Connect or a call came.
  claudeState: () => ipcRenderer.invoke('mcp-claude-state'),
  disconnectClaude: () => ipcRenderer.invoke('mcp-disconnect-claude'),
  onMusicProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('music-progress', handler);
    return () => ipcRenderer.removeListener('music-progress', handler);
  },
});
