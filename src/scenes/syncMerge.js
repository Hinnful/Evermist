'use strict';
// syncMerge.js — the silent merge entry: a record pulled from another computer, applied with Import's plan rules
// (transferPlan.js) and none of what `restoreFromZipPath` does around them. ⚠ NO exitPanes, commitPendingDelete, forced
// save, progress bar, switchScene, report or dialog: a change never lands under the DM's hands. What the DM has on screen
// is held (`syHeld`) and applied once let go, and a delete in its undo window defers everything. One record per idle
// slice; every stretch that holds the page is timed, and none may pass 50 ms.
// A pulled record is { format, key, ... }. scene: `rec` (the stored record, no Blobs), `thumb` (base64), `blobs`
// { map, fog } as { name, mime }. pic: `pic`, `blob`. local: `text`, `at`. campaign: `text` (syncCampaignText).
// backdrop: `meta`, `blob`. spells: `text` (spellStore.exportText); articles: `text`, one book's (articleStore.bookTexts). sync.js packs them.

const syncMerge = (() => {
  const SLICE_WARN_MS = 50;

  // Times one synchronous stretch, and warns on one that held the page too long.
  function slice(name, fn) {
    const t0 = performance.now();
    try { return fn(); } finally {
      const ms = performance.now() - t0;
      if (ms > SLICE_WARN_MS) console.warn('[sync] a slice of ' + name + ' took ' + Math.round(ms) + ' ms');
    }
  }

  const idle = () => new Promise(r => (window.requestIdleCallback ? window.requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 0)));

  // What a note open in the Notes window lives in, as a record key.
  function openNoteKey() {
    if (typeof nwIsOpen !== 'function' || !nwIsOpen() || typeof _ntSel === 'undefined' || !_ntSel) return null;
    if (_ntSel === 'campaign') return 'local:' + NOTES_CAMPAIGN_KEY;
    let m = /^map:(.+)$/.exec(_ntSel) || /^room:([^:]+):/.exec(_ntSel);
    if (m) return 'scene:' + m[1];
    if (/^monster:/.test(_ntSel)) return 'local:' + CB_KEY;
    if (/^entry:/.test(_ntSel)) return 'local:' + NOTES_ENTRIES_KEY;
    if (/^(place|road):/.test(_ntSel)) return 'campaign';
    return null;
  }

  // An Import, or its Stop, writes records it read before it started: nothing is pulled meanwhile (`syHeld`), and the
  // records it held come once it ends. `running` is the apply or drop in hand, which pause waits out.
  let importing = 0, running = Promise.resolve();
  async function pause() {
    importing++;
    await running;
  }
  function resume() {
    importing = Math.max(0, importing - 1);
    if (!importing && typeof syncEngine !== 'undefined') syncEngine.soon();
  }
  const _track = p => { running = p.catch(() => {}); return p; };

  function context() {
    return {
      importing: importing > 0,
      openScene: currentScene ? currentScene.id : sceneOpening ? sceneOpening.id : null,
      tvScene: tvSceneId,
      paneScenes: panesActive ? livePanes().map(id => panes[id].sceneId).filter(Boolean) : [],
      // A page in the Bestiary being edited holds the bestiary back as the fight table does.
      fightTable: (typeof cbIsOpen === 'function' && cbIsOpen()) || (typeof bsEditing === 'function' && bsEditing()),
      tvFight: typeof initiativeTvFight === 'function' ? initiativeTvFight() : null,
      openNoteKey: openNoteKey(),
    };
  }

  const held = key => syHeld(key, context());
  // A delete the DM can still undo, or an Import, is no moment to touch the library.
  const deferred = () => importing > 0 || (typeof smPending !== 'undefined' && !!smPending);

  const _thumb = b64 => {
    if (typeof b64 !== 'string' || !b64) return null;
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return new Blob([bytes], { type: 'image/jpeg' });
  };
  const _ext = e => (/\.mp4$/.test(e.mapPath || '') ? '.mp4' : '.webm');

  function _cardUpdated(rec) {
    const meta = allScenes.find(s => s.id === rec.id);
    if (meta) Object.assign(meta, sceneMetaOf(rec));
    else { allScenes.push(sceneMetaOf(rec)); allScenes.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)); }
    if (thumbURLs.has(rec.id)) { URL.revokeObjectURL(thumbURLs.get(rec.id)); thumbURLs.delete(rec.id); }
    sceneListChanged();
  }

  // A map another computer deleted moves into this computer's Recently deleted, `at` the deletion record's time so both
  // count the same days. ⚠ NOT deleteScenesWithUndo or commitPendingDelete: no toast, no undo, no switch, and the DM's
  // own pending delete untouched. The caller holds a map on screen and defers while a delete is pending.
  function drop(id, at) {
    return _track(_drop(id, at));
  }
  async function _drop(id, at) {
    const i = allScenes.findIndex(s => s.id === id);
    if (i !== -1) allScenes.splice(i, 1);
    const roads = sceneTrash.roadsOf([id]);
    worldRoadsSceneGone([id]);
    await sceneTrash.put([id], at, roads);
    sceneListChanged();
  }

  async function _scene(r, io, ctx) {
    const e = r.rec;
    if (!e || typeof e.id !== 'string' || !TI_SAFE_ID.test(e.id) || r.key !== 'scene:' + e.id) return { skipped: 'bad' };
    const id = e.id, moment = Date.now(), video = e.mapType === 'video';
    const mb = r.blobs && r.blobs.map, fb = r.blobs && r.blobs.fog;
    const local = await sceneStore.loadScene(id);
    const thumb = slice('thumb', () => _thumb(r.thumb));
    const mapPath = `maps/${id}${_ext(e)}`;

    if (!local) {
      const rec = slice('build', () => ({ ...e, pictureBlobs: {}, mapPath: video ? mapPath : undefined, thumbnail: thumb }));
      // ⚠ A map file is in place BEFORE its record is saved: the index hashes the file as the record lands.
      if (mb && video) { if (await io.video(mb.name, id)) await io.place(id, _ext(e)); }
      else if (mb) rec.mapBlob = await io.blob(mb.name, mb.mime || 'image/jpeg');
      if (fb) rec.baseFogBlob = await io.blob(fb.name, 'image/png');
      if (deferred()) return { skipped: 'file' };
      await sceneStore.putScene(rec);
      _cardUpdated(rec);
      return { applied: true, added: true };
    }

    const missing = video ? !(await window.electronAPI.getVideoFilePath(id)) : !local.mapBlob;
    const opts = { missing, firstSync: ctx.firstSync };
    const early = slice('plan', () => sySceneMerge(local, e, moment, opts)).take;
    // The files the record names, fetched as the record read first wants them.
    const got = {};
    if (early.fog && fb) got.fog = await io.blob(fb.name, 'image/png');
    if (early.map && mb) {
      if (video) got.staged = await io.video(mb.name, id);
      else got.map = await io.blob(mb.name, mb.mime || 'image/jpeg');
    }
    const dropStaged = async () => { if (got.staged) { got.staged = false; await io.dropPart(id); } };
    // The merge onto `cur`, with the files fetched; null when it wants one that was not.
    const build = cur => {
      const m = slice('build', () => sySceneMerge(cur, e, moment, opts)), take = m.take, rec = m.rec;
      if ((take.fog && fb && !('fog' in got)) || (take.map && mb && !('map' in got || 'staged' in got))) return null;
      if (take.fog && fb) { rec.baseFogBlob = got.fog; delete rec.baseFogPNG; }
      if ((take.map && mb || take.fog && fb) && thumb) rec.thumbnail = thumb;
      if (take.map && mb) {
        const size = { mapWidth: e.mapWidth, mapHeight: e.mapHeight };
        if (video) { if (got.staged) Object.assign(rec, size, { mapType: 'video', mapPath, mapBlob: undefined }); }
        else Object.assign(rec, size, { mapType: 'image', mapPath: undefined, mapBlob: got.map });
      }
      if (take.place) { rec.group = sanitizeGroupName(rec.group); rec.worldPos = _tiRestoredPos(rec.worldPos, { dx: 0, dy: 0 }); }
      return { rec, take };
    };
    // ⚠ READ AGAIN AFTER THE DOWNLOADS: a closed map renamed, moved or regrouped meanwhile is not held, and the
    // record read first would put its old name, group and spot back on every computer.
    const cur = await sceneStore.loadScene(id);
    const built = cur && build(cur);
    if (!built) { await dropStaged(); return { skipped: 'file' }; }
    const take = built.take;
    const rec = built.rec;
    if (!take.map) await dropStaged();
    const changed = slice('compare', () => syRecordBody(rec) !== syRecordBody(cur)) || take.fog && fb || take.map && mb;
    if (!changed) { await dropStaged(); return { applied: false, same: true }; }
    if (ctx.keep) await ctx.keep(r.key, cur);
    if (held(r.key) || deferred()) { await dropStaged(); return { skipped: 'file' }; }
    if (got.staged) {
      try { await io.place(id, _ext(e)); } catch (err) {
        console.error('[sync] a map file could not be put in place', err);
        await dropStaged();
        return { skipped: 'file' };
      }
    }
    // The picture it replaces is kept 30 days; a video is kept by placeVideo.
    if (take.map && mb && cur.mapBlob) await io.keepMap(id, cur.mapBlob);
    // ⚠ Again after every await: a map opened meanwhile would save its older copy over this one.
    if (held(r.key) || deferred()) return { skipped: 'file' };
    // ⚠ And the record once more, in the write's own transaction, for an edit made while the file went into place.
    const wrote = await sceneStore.mergeScene(id, last => syFinalScene(last, cur, { rec, take }, build));
    if (!wrote) return { skipped: 'file' };
    // A video a picture replaced is kept as placeVideo keeps one, once the record names the picture.
    if (take.map && mb && !video && cur.mapType === 'video' && wrote.mapType === 'image') await io.keepVideo(id);
    _cardUpdated(wrote);
    return { applied: true };
  }

  async function _pic(r, io, ctx) {
    const p = r.pic, b = r.blob;
    if (!p || typeof p.id !== 'string' || !TI_SAFE_ID.test(p.id) || r.key !== 'pic:' + p.id || !b) return { skipped: 'bad' };
    const have = await galleryStore.get(p.id);
    if (have && !(ctx.remoteAt > ctx.localAt)) return { applied: false };
    // A picture deleted here after its last edit stays out, as from a backup.
    if (!have && galleryGoneApply([], [p], galleryGone(), {}, Date.now()).skip.length) return { applied: false };
    const blob = await io.blob(b.name, p.type || 'image/png');
    if (ctx.keep && have) await ctx.keep(r.key, { id: have.id, name: have.name, added: have.added, named: have.named });
    await galleryStore.put({ id: p.id, name: p.name, added: p.added, named: p.named, blob });
    // A picture restored elsewhere comes back here too, so this computer's Trash lets its copy go.
    await sceneTrash.dropPicture(p.id);
    picsLanded = true;
    return { applied: true };
  }

  // The Pictures pane redrawn once for every picture a drain brought, not once each; a drain that throws leaves it to the next.
  let picsLanded = false;
  async function picturesLanded() {
    if (!picsLanded) return;
    picsLanded = false;
    if (typeof galleryReload === 'function') await galleryReload();
  }

  // The Campaign's places, roads and party marker, and the pictures deleted elsewhere, through Import's own path in.
  // `ctx.sceneIds`: maps on their way here, which a road's end or the marker keeps though they have not landed yet.
  async function _campaign(r, ctx) {
    if (syCampaignText(r.text) === null) return { skipped: 'bad' };
    const moment = Date.now();
    if (ctx.keep) await ctx.keep(r.key, syncCampaignText());
    const world = slice('campaign', () => tiWorldPlan(r.text, [], moment));
    const sceneMap = Object.create(null);
    for (const id of allScenes.map(x => x.id).concat(ctx.sceneIds || [])) sceneMap[id] = id;
    slice('campaign', () => tiAdoptWorld(r.text, world.plans, { dx: 0, dy: 0 }, sceneMap, world.mentions.groupUids));
    await galleryAdoptGone(world.gone.pictures);
    await spellStore.adoptGone(notesParseGone(r.text).spells);
    if (worldMapOpen) slice('campaign', worldMapRefresh);
    if (typeof refreshRoomPanel === 'function') refreshRoomPanel();   // the Notes tree's groups and roads
    return { applied: true };
  }

  // The newer backdrop wins, as from a backup; its picture is fetched only then.
  async function _backdrop(r, io, ctx) {
    const b = r.blob;
    if (typeof r.meta !== 'string' || !b || !syBlobNameOk(b.name)) return { skipped: 'bad' };
    if (ctx.keep) await ctx.keep(r.key, localStorage.getItem('evermist.worldBg'));
    const say = m => console.error('[sync] the backdrop:', m.message);
    return { applied: await worldBackgroundAdopt(r.meta, () => io.blob(b.name, b.type || ''), null, Date.now(), say) === 'took' };
  }

  // The Reference's spells, merged spell by spell (spellPlan.js): the later of an edit and a deletion wins.
  async function _spells(r, ctx) {
    if (typeof r.text !== 'string') return { skipped: 'bad' };
    if (ctx.keep) await ctx.keep(r.key, await spellStore.exportText());
    const res = await spellStore.mergeText(r.text);
    return res.ok ? { applied: res.changed } : { skipped: 'bad' };
  }

  const _bookOf = key => key.slice('articles:'.length);
  // What a record held as one text sends: the Campaign's, the spells' or one book's articles; null for none.
  async function recordText(key) {
    if (key === 'spells') return spellStore.exportText();
    return key === 'campaign' ? syncCampaignText() : (await articleStore.bookTexts([_bookOf(key)]))[_bookOf(key)];
  }

  // One book's articles, merged article by article as the spells are.
  async function _articles(r, ctx) {
    if (typeof r.text !== 'string') return { skipped: 'bad' };
    if (ctx.keep) await ctx.keep(r.key, await recordText(r.key));
    const res = await articleStore.mergeText(r.text, _bookOf(r.key));
    return res.ok ? { applied: res.changed } : { skipped: 'bad' };
  }

  // ─── The synced stored records ──────────────────────────────────────────────
  // ⚠ A NEW SYNCED localStorage KEY IS ONE ROW HERE, and its writer calls syncNoteLocal: syncIndex hashes, syncEngine
  // sends and apply takes exactly these, so a key in no row is neither sent nor taken. A row: `text` what is hashed,
  // `send` what goes up when it differs from `text`, `at` the edit time sent, `adopt` another computer's copy landing
  // (answers as apply does). The Campaign's parts ride in the one `campaign` record (`campaignParts`). Built at first
  // use, since the keys are the owning modules' constants and load after this file.
  let _rows = null, _parts = null;
  const _stored = k => async () => localStorage.getItem(k);
  const _keepStored = (r, ctx) => { if (ctx.keep) ctx.keep(r.key, localStorage.getItem(r.key.slice(6))); };

  // Campaign text, the fight table and the factions and lore go through the rules Import uses for them; module text
  // takes the newer copy and asks nothing.
  function _campaignNotes(r, ctx) {
    const cur = notesCampaignGet(), m = notesPickCampaign(cur, notesCampaignAt(), r.text, r.at, Date.now());
    if (ctx.keep) ctx.keep(r.key, cur);
    if (m.text !== cur) notesCampaignSet(m.text, m.at);
    return { applied: m.text !== cur };
  }
  function _fights(r, ctx) {
    _keepStored(r, ctx);
    const ok = cbMergePayload(r.text).ok;
    if (ok && typeof bsIsOpen === 'function' && bsIsOpen()) _bsRenderPage();
    return { applied: ok };
  }
  function _entries(r, ctx) {
    let d;
    try { d = JSON.parse(r.text); } catch (_) { return { skipped: 'bad' }; }
    _keepStored(r, ctx);
    notesEntriesAdopt(d && d.entries, esGoneClean(d && d.gone));
    if (typeof refreshRoomPanel === 'function') refreshRoomPanel();   // the Notes tree shows what came or went
    return { applied: true };
  }
  // Each list the newer of the two, so a reorder here and another there both survive.
  function _notesOrder(r, ctx) {
    const theirs = notesOrderParse(r.text);
    if (!theirs) return { skipped: 'bad' };
    _keepStored(r, ctx);
    const applied = notesOrderAdopt(theirs);
    if (applied && typeof refreshRoomPanel === 'function') refreshRoomPanel();
    return { applied };
  }
  function _moduleText(r, ctx) {
    if (!(ctx.remoteAt > ctx.localAt)) return { applied: false };
    _keepStored(r, ctx);
    return { applied: mtRestorePayload(r.text).ok };
  }

  function records() {
    if (_rows) return _rows;
    const fights = k => ({ key: k, text: _stored(k), send: () => cbBackupPayload(), adopt: _fights });
    const layout = k => ({ key: k, text: () => syncLayoutText(k), adopt: (r, ctx) => syncLayoutAdopt(r, ctx) });
    _rows = [
      fights(CB_KEY), fights(CB_FIGHTS_KEY),
      { key: NOTES_ENTRIES_KEY, text: _stored(NOTES_ENTRIES_KEY), adopt: _entries },
      { key: NOTES_CAMPAIGN_KEY, text: _stored(NOTES_CAMPAIGN_KEY), at: () => notesCampaignAt(), adopt: _campaignNotes },
      // Sent for the previous release, which reads it beside the note; this one takes the time with the note.
      { key: NOTES_CAMPAIGN_AT_KEY, text: _stored(NOTES_CAMPAIGN_AT_KEY), adopt: () => ({ applied: false }) },
      { key: MT_KEY, text: _stored(MT_KEY), adopt: _moduleText },
      layout(LIB_MUSIC_KEY), layout(LIB_SOUNDS_KEY), layout(LIB_PICTURES_KEY), layout(LIB_FIGHTS_KEY), layout(PARTY_KEY), layout(GAME_SYSTEM_KEY),
      { key: NOTES_ORDER_KEY, text: _stored(NOTES_ORDER_KEY), adopt: _notesOrder },
    ];
    return _rows;
  }
  const record = lsKey => records().find(x => x.key === lsKey) || null;
  // What the one `campaign` record carries: the Campaign's places, roads and party marker, and the deletion records.
  function campaignParts() {
    if (!_parts) _parts = [NOTES_PLACES_KEY, NOTES_ROADS_KEY, WM_SHAPES_KEY, WR_KEY, WPT_KEY, MX_GROUP_UIDS_KEY, WM_GONE_KEY, WR_GONE_KEY, GA_GONE_KEY, SPELLS_GONE_KEY];
    return _parts;
  }

  // The kinds this release applies; the rest are neither sent nor taken.
  const supported = key => key.startsWith('scene:') || key.startsWith('pic:') || key.startsWith('articles:') || key === 'campaign' || key === 'backdrop' || key === 'spells' ||
    (key.startsWith('local:') && !!record(key.slice(6)));

  // `ctx`: firstSync, keep(key, copy), remoteAt, localAt. Never throws for a record it cannot read: it answers skipped.
  function apply(r, io, ctx) {
    return _track(_apply(r, io, ctx));
  }
  async function _apply(r, io, ctx) {
    if (!r || !(r.format <= SY_FORMAT)) return { skipped: 'format' };
    if (r.key.startsWith('scene:')) return _scene(r, io, ctx || {});
    if (r.key.startsWith('pic:')) return _pic(r, io, ctx || {});
    if (r.key === 'campaign') return _campaign(r, ctx || {});
    if (r.key === 'backdrop') return _backdrop(r, io, ctx || {});
    if (r.key === 'spells') return _spells(r, ctx || {});
    if (r.key.startsWith('articles:')) return _articles(r, ctx || {});
    const row = r.key.startsWith('local:') && record(r.key.slice(6));
    if (!row) return { skipped: 'kind' };
    return slice('local', () => row.adopt(r, ctx || {}));
  }

  return { apply, drop, held, deferred, context, idle, slice, supported, records, record, recordText, campaignParts, picturesLanded, cardUpdated: _cardUpdated, pause, resume, importing: () => importing > 0 };
})();
