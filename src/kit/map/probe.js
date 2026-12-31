'use strict';
// probe.js — `kit.probe`: what the map holds and how its film is doing, as numbers, for the runs that watch the app itself. It only reads.

const _probeSize = (label, x) => (x && x.width && x.height ? [{ label, w: x.width, h: x.height, bytes: x.width * x.height * 4 }] : []);

kit.probe = {
  // The film: { on, ready (readyState), paused, buffering: stopped by us while it fills, alive: its frames still come, shown, w, h, seconds, long:
  // its whole length, watched: a stop of it would be noticed, since: when its frames began (performance.now()), 0 while they have not }.
  film: () => ({ on: videoEnabled, open: !!mapVideo, ready: mapVideo ? mapVideo.readyState : 0, paused: !!mapVideo && mapVideo.paused, buffering: _bufferingPause, alive: videoRVFCId !== null,
    shown: videoDOMActive, w: mapVideo ? mapVideo.videoWidth : 0, h: mapVideo ? mapVideo.videoHeight : 0, seconds: mapVideo ? mapVideo.currentTime : 0,
    long: mapVideo && isFinite(mapVideo.duration) ? mapVideo.duration : 0, watched: !!_videoWatchdogId, since: _videoLoopStartedAt || 0 }),
  // Every long-lived canvas at 4 bytes a px, which is what the browser keeps whatever was drawn: [{ label, w, h, bytes }].
  canvases(picture) {
    const clouds = cloudFrames.length ? [{ label: 'cloudFrames×' + cloudFrames.length, w: CLOUD_PX, h: CLOUD_PX, bytes: cloudFrames.length * CLOUD_PX * CLOUD_PX * 4 }] : [];
    return [].concat(_probeSize('picture', picture), _probeSize('filmPiece', playerMapTexCanvas), _probeSize('fog', fogDataCanvas), _probeSize('fogBrush', baseFogCanvas),
      _probeSize('fogSoft', fogBlurCanvas), _probeSize('fogFading', fogTransPrev), _probeSize('fogScratch', _fogScratch), clouds, _probeSize('cloudBlend', cloudBlendCanvas),
      ...Object.entries(_map.layers).map(([name, l]) => _probeSize('#' + name, l.el)), _probeSize('#picture', pixiApp && pixiApp.view));
  },
  // The textures by name, one shared by two told once, and what the renderer keeps for its next frames.
  textures() {
    const seen = new Map(), items = [];
    for (const [label, t] of [['picture', pixiMapTexture && pixiMapTexture.baseTexture], ['fogSoft', pixiFogBlurBT], ['fog', pixiFogDataBT], ['clouds', pixiFogCloudBT], ['fogFading', pixiFogTransBT]]) {
      if (!t || !t.width || !t.height) continue;
      if (seen.has(t.uid)) items.push({ label, shares: seen.get(t.uid) }); else { seen.set(t.uid, label); items.push(..._probeSize(label, t)); }
    }
    const pool = { count: 0, bytes: 0 }, kept = pixiApp && pixiApp.renderer.filter.texturePool.texturePool;
    for (const list of Object.values(kept || {})) for (const t of list || []) { pool.count++; pool.bytes += t.width * t.height * 4; }
    return { items, total: items.reduce((n, t) => n + (t.bytes || 0), 0), pool };
  },
  mostTexture: () => pixiGetMaxTexSize(),
  hidden: () => document.hidden,
  // A line across the top of the window that stays: a run says what it caught.
  banner(words) {
    let el = document.getElementById('probe-banner');
    if (!el) { el = _kitHost('<div class="probe-banner" id="probe-banner" data-no-i18n></div>'); }
    el.textContent = words;
  },
};
