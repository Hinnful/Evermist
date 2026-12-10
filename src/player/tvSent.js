'use strict';
// tvSent.js — the TV's side of the DM window: what it was last sent (the map, its fog, the view, the turn, the theme
// and the weather), what waits for Send, and the overlays that cover the whole TV. A TV that reopens or reconnects
// in Manual gets exactly the record back, while the unsent prep waits for Send.

// ⚠ NOT THE LIVE STATE. sendToPlayer reads the live fog, so answering a reopened TV from it in Manual
// hands over every unsent reveal.
let tvSent = null;

// Pure: the record after `msg` went to the TV. A map payload starts it, carrying `mapSrc` (what a fresh
// map URL is made from); fog without a map before it has nothing to show.
function tvSentAfter(rec, msg, mapSrc) {
  if (!msg) return rec;
  if (msg.type === 'scene-clear') return null;
  if (msg.type === 'fog-update' && msg.mapUrl) {
    const rec2 = { ...msg, view: msg.view || null, mapSrc: mapSrc || null };
    delete rec2.mapUrl; delete rec2.sceneChange; delete rec2.fogChanged;
    return rec2;
  }
  if (!rec) return rec;
  if (msg.type === 'fog-update') {
    const next = { ...rec };
    for (const k of Object.keys(msg)) {
      if (k === 'sceneChange' || k === 'fogChanged' || msg[k] === undefined) continue;
      next[k] = msg[k];
    }
    return next;
  }
  if (msg.type === 'view-snap') {
    const view = { ...msg };
    delete view.type;
    return { ...rec, view };
  }
  if (msg.type === 'tv-fit') return { ...rec, tvTurn: msg.turn };
  if (msg.type === 'fog-theme') return { ...rec, fogTheme: msg.theme };
  if (msg.type === 'weather') {
    return { ...rec, weather: msg.weather, timeOfDay: msg.timeOfDay, weatherMask: msg.mask !== undefined ? msg.mask : rec.weatherMask };
  }
  return rec;
}

// Pure: the map payload that puts the record back on a TV that holds nothing.
function tvSentReplay(rec, mapUrl) {
  const rest = { ...rec };
  delete rest.mapSrc;
  return { ...rest, type: 'fog-update', mapUrl, sceneChange: false, fogChanged: false, view: rec.view || undefined };
}

// Every message that changes what the TV shows goes through here, so the record is never behind it.
function tvPost(msg, mapSrc) {
  if (!playerWindow || playerWindow.closed) return;
  playerWindow.postMessage(msg, '*');
  tvSent = tvSentAfter(tvSent, msg, mapSrc);
}

// The TV now holds something this record does not describe: Two maps left, its halves the TV's.
function tvSentForget() { tvSent = null; }

// A Manual TV that asked again with prep held gets the record; false when there is none to give.
// `onSent` runs once the payload went out (a video map's path is read first).
function tvReplay(onSent) {
  const rec = tvSent;
  if (!rec || !rec.mapSrc || !canSendToPlayer()) return false;
  const post = (mapUrl) => {
    if (!playerWindow || playerWindow.closed || tvSent !== rec) return;
    playerWindow.postMessage(tvSentReplay(rec, mapUrl), '*');
    onSent(rec);
  };
  const src = rec.mapSrc;
  if (src.blob) post(URL.createObjectURL(src.blob));
  else if (src.sceneId && window.electronAPI) {
    window.electronAPI.getVideoFilePath(src.sceneId).then(p => { if (p) post('file:///' + p.replace(/\\/g, '/')); }).catch(() => {});
  } else return false;
  return true;
}

// ─── What waits for Send ─────────────────────────────────────────────────────
// Manual holds what the DM changed until Send: `scene` a map the TV was not given, `view` a framing, `turn` a Turn
// pick, `theme` the fog's animation; `unsent` anything at all, fog included, and marks the Send control. The
// controls call tvHold; only Send, Manual to Auto and a TV asking again deliver (playerWindow.js).
let tvPending = { scene: false, view: false, turn: false, theme: false, unsent: false };
// The open scene was deleted: the TV shows its waiting screen and nothing reaches it until the DM opens a scene
// or pushes by hand (sendToPlayerNow).
let tvHeld = false;

// Pure: the pending set after `op`. hold: waits for Send and marks it ('fog' marks alone); owe: waits unmarked,
// for a held TV rather than for Manual; release: no longer waits; delivered: a push carried all but the theme,
// which travels in its own message.
function tvPendingAfter(p, op, kind) {
  if (op === 'hold') return kind === 'fog' ? { ...p, unsent: true } : { ...p, [kind]: true, unsent: true };
  if (op === 'owe') return { ...p, [kind]: true };
  if (op === 'release') return { ...p, [kind]: false };
  if (op === 'delivered') return { ...p, scene: false, view: false, turn: false, unsent: false };
  return p;
}

function tvHold(kind)    { tvPending = tvPendingAfter(tvPending, 'hold', kind); }
function tvOwe(kind)     { tvPending = tvPendingAfter(tvPending, 'owe', kind); }
function tvRelease(kind) { tvPending = tvPendingAfter(tvPending, 'release', kind); }
function tvDelivered()   { tvPending = tvPendingAfter(tvPending, 'delivered'); }
function tvWaiting(kind) { return tvPending[kind]; }
function tvUnsent()      { return tvPending.unsent; }
function tvHeldSet(on)   { tvHeld = !!on; }

// ─── Overlays over the whole TV ──────────────────────────────────────────────
// A picture or the turn order covers the whole TV, so in two-map mode it goes to the shell, never to a half. Each
// overlay registers its type and the resend a TV that opened, reopened or turned to Two maps gets; the Player's
// and the shell's inboxes each carry a handler for every type (tvOverlays.test.js).
const _tvOverlays = new Map();   // type -> resend

function tvOverlay(type, resend) { _tvOverlays.set(type, resend); }

function sendToTv(msg) {
  if (panesActive) { if (stageIsOpen()) _stageWindow.postMessage(msg, '*'); }
  else if (playerWindow && !playerWindow.closed) playerWindow.postMessage(msg, '*');
}

function tvOverlaysResend() { for (const resend of _tvOverlays.values()) resend(); }

if (typeof module !== 'undefined') module.exports = { tvSentAfter, tvSentReplay, tvPendingAfter };
