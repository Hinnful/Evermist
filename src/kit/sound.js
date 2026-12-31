'use strict';
// sound.js — what a screen plays and the card that says so: `kit.track` one long file at a time, `kit.sounds` short ones over each
// other, `kit.player` the card of either.

const _SO_TICK_MS = 40;
const _SO_STOP_S = 0.12;   // a sound stopped fades this fast, so it does not click

// ─── One file at a time, faded into the next ─────────────────────────────────
// ⚠ TWO <audio> ELEMENTS AND A VOLUME RAMP, not Web Audio. `createMediaElementSource` taints a source read as cross-origin into
// silence, and this page is served from opaque-origin `file://`. One element also cannot play the outgoing and incoming file at once.
// Each deck owns its own ramp timer, because a shared one gets cleared by the next pick and leaves a deck at zero.
// o: { fade: ms, level(phase) the loudness 0..1 at a fade's phase 0..1 }.
kit.track = o => {
  let decks = null, active = 0, volume = 1;
  const deck = () => {
    const el = document.createElement('audio');
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    return { el, phase: 0, target: 0, timer: 0, keep: false, at: 0 };
  };
  const loud = d => { d.el.volume = o.level(d.phase) * volume; };
  const empty = d => { try { d.el.removeAttribute('src'); d.el.load(); } catch (_) {} };
  const of = url => (decks && decks.find(d => d.el.getAttribute('src') === url)) || null;

  const tick = d => {
    // ⚠ STEP BY ELAPSED TIME, never per tick. A busy page delivers ticks late, and a fixed step stretched a 2s fade to 10s on a
    // machine drawing at 5fps.
    const now = performance.now(), step = (now - d.at) / o.fade;
    d.at = now;
    d.phase = d.phase < d.target ? Math.min(d.target, d.phase + step) : Math.max(d.target, d.phase - step);
    loud(d);
    if (d.phase !== d.target) return;
    clearInterval(d.timer);
    d.timer = 0;
    if (d.phase !== 0) return;
    d.el.pause();
    if (!d.keep) empty(d);
  };
  // `keep` is what separates a pause from a crossfade: both fade to zero, but only a crossfade gives the file up, and pausing has to
  // leave the place in it where it was.
  const ramp = (d, target, keep) => {
    d.target = target;
    d.keep = !!keep;
    if (d.timer) return;
    d.at = performance.now();
    d.timer = setInterval(() => tick(d), _SO_TICK_MS);
  };
  const start = (d, failed) => { const run = d.el.play(); if (run && typeof run.catch === 'function') run.catch(failed); };

  return Object.freeze({
    // failed() when the file cannot be read or decoded.
    play(url, failed) {
      if (!decks) decks = [deck(), deck()];
      const next = decks[1 - active];
      let src = '';
      // Another file played before this one began reuses the deck and aborts it: that is no failure of this one.
      const broke = err => {
        if ((err && err.name === 'AbortError') || next.el.src !== src) return;
        next.el.onerror = null;
        next.target = 0;
        failed();
      };
      // Reusing a deck that still holds the previous src: setting src releases it, so a file is never open on two elements at once.
      next.el.onerror = broke;
      next.el.src = url;
      src = next.el.src;
      loud(next);
      start(next, broke);
      ramp(next, 1, false);
      ramp(decks[active], 0, false);
      active = 1 - active;
    },
    // Fades out and keeps the place in the file; back from there.
    pause() { if (decks) ramp(decks[active], 0, true); },
    resume() { if (decks) { start(decks[active], () => {}); ramp(decks[active], 1, true); } },
    // Applied through the fade, so a nudge in the middle of one keeps both decks on their curve.
    volume(v) { volume = v; if (decks) decks.forEach(loud); },
    // The seconds played of the file now.
    at: () => (decks ? decks[active].el.currentTime : 0),
    // Whether a file is held: playing, paused or fading out.
    holds: url => !!of(url),
    // Lets go of a file at once, fade or no fade: Windows refuses to move one a media element has open.
    drop(url) {
      const d = of(url);
      if (!d) return;
      clearInterval(d.timer);
      Object.assign(d, { timer: 0, phase: 0, target: 0 });
      d.el.pause();
      empty(d);
    },
    // How long each file plays, one after another: tell(url, seconds), 0 for one that cannot be read. ⚠ A file a deck holds is never
    // opened a second time, which starves the media pipeline: its length is the deck's, or untold until asked again.
    lengths(urls, tell) {
      const left = urls.slice(), probe = document.createElement('audio');
      probe.preload = 'metadata';
      probe.muted = true;
      const next = () => {
        if (!left.length) { probe.removeAttribute('src'); probe.load(); return; }
        const url = left.shift(), held = of(url);
        const done = secs => { probe.onloadedmetadata = probe.onerror = null; tell(url, secs || 0); next(); };
        if (held) { if (isFinite(held.el.duration) && held.el.duration > 0) done(held.el.duration); else next(); return; }
        probe.onloadedmetadata = () => done(probe.duration);
        probe.onerror = () => done(0);
        probe.src = url;
      };
      if (left.length) next();
    },
  });
};

// ─── Short ones, copies over each other ──────────────────────────────────────
// ⚠ DECODED BUFFERS, NEVER AN <audio> PER COPY: one file open on two elements stalls the media pipeline, and copies of one sound
// overlap by design. The screen reads the bytes, so no file:// address reaches Web Audio and nothing is tainted into silence.
// o: { read(id) the bytes, changed(id) a copy began or ended, tick() each frame while any plays }.
kit.sounds = o => {
  let ctx = null, out = null, volume = 1, frame = 0;
  const buffers = new Map(), on = new Map();   // id → [{ src, gain, start, dur }], oldest first

  const ready = () => {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = volume;
      out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  const buffer = id => {
    if (!buffers.has(id)) {
      const got = o.read(id).then(bytes => {
        if (!bytes) throw new Error(id);
        return ctx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      });
      buffers.set(id, got);
      got.catch(() => buffers.delete(id));
    }
    return buffers.get(id);
  };
  const tick = () => {
    frame = 0;
    if (!on.size) return;
    o.tick();
    frame = requestAnimationFrame(tick);
  };

  const at = {
    // Decoded ahead, so the first press of each plays at once.
    load(ids) { ready(); for (const id of ids) buffer(id).catch(() => {}); },
    // One copy more; rejects when the file cannot be read or decoded.
    async play(id) {
      ready();
      const buf = await buffer(id), gain = ctx.createGain(), src = ctx.createBufferSource();
      gain.connect(out);
      src.buffer = buf;
      src.connect(gain);
      const copy = { src, gain, start: performance.now(), dur: buf.duration * 1000 }, list = on.get(id) || [];
      on.set(id, list);
      list.push(copy);
      src.onended = () => {
        gain.disconnect();
        const i = list.indexOf(copy);
        if (i !== -1) list.splice(i, 1);
        if (!list.length && on.get(id) === list) on.delete(id);
        o.changed(id);
      };
      src.start();
      o.changed(id);
      if (!frame) frame = requestAnimationFrame(tick);
    },
    // The newest copy.
    stop(id) {
      const list = on.get(id);
      if (!list) return;
      const copy = list.pop(), now = ctx.currentTime, g = copy.gain.gain;
      if (!list.length) on.delete(id);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + _SO_STOP_S);
      copy.src.stop(now + _SO_STOP_S);
      o.changed(id);
    },
    stopAll(id) { for (const k of id === undefined ? [...on.keys()] : [id]) while (on.has(k)) at.stop(k); },
    // A file that went or changed is read anew.
    forget(id) { buffers.delete(id); },
    volume(v) { volume = v; if (out) out.gain.value = v; },
    // What plays, in the order it began, and how many copies of one, and what is left of the newest, in percent.
    playing: () => [...on.keys()],
    count: id => (on.get(id) || []).length,
    left(id) {
      const list = on.get(id), newest = list && list[list.length - 1];
      return newest ? Math.max(0, 1 - (performance.now() - newest.start) / newest.dur) * 100 : 0;
    },
  };
  return Object.freeze(at);
};

// ─── The card ────────────────────────────────────────────────────────────────
// A round button beside what plays and how it goes, the volume under them. press: { name, act, title, disabled, sign: 'play', 'pause'
// or 'stop' }; now, state: { name, words, own }; rest: nothing is chosen; paused; tall: the state may run to two lines, and the card
// keeps their height; vol: { name, value, title, act, valueName }.
kit.player = o => {
  const stop = o.press.sign === 'stop', words = x => _uiAttrs({ id: x.name, 'data-no-i18n': !!x.own }) + '>' + _uiEsc(x.words);
  return _kn(uiPlayerHtml({ id: o.name, kind: [].concat(o.rest ? 'rest' : [], o.paused ? 'paused' : [], o.tall ? 'tall' : []), html: '<div class="top">' +
    '<button type="button" class="ui-btn round pl-play' + (stop ? '' : ' play') + '"' + _uiOffAttrs(o.press) + _uiAttrs(_ka({ name: o.press.name, act: o.press.act })) + '>' + uiIcon(o.press.sign, stop ? undefined : 16) + '</button>' +
    '<div class="say"><div class="now"' + words(o.now) + '</div><div class="state">' + uiLevelHtml({ n: 4 }) + '<span' + words(o.state) + '</span></div></div></div>' +
    '<div class="vol">' + uiIcon('volume') + _kh(kit.slider(o.vol)) + '<span class="pct"' + _uiAttrs({ id: o.vol.valueName }) + '>' + o.vol.value + '</span></div>' }));
};
