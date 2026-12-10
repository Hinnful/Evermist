'use strict';
// What the TV was last sent: a TV that reopens in Manual gets this back, never the held prep.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { tvSentAfter, tvSentReplay, tvPendingAfter } = require('../src/player/tvSent.js');

const blob = { size: 1 };
const map = { type: 'fog-update', mapUrl: 'blob:a', mapSceneId: 'A', fogImage: 'fog1', view: { mapCX: 1, mapCY: 2, viewW: 3, viewH: 4 },
  fogTheme: 'default', tvTurn: 0, sceneChange: true, fogChanged: true };

describe('tvSentAfter', () => {
  it('keeps fog that came before any map out of the record', () => {
    assert.equal(tvSentAfter(null, { type: 'fog-update', fogImage: 'x' }), null);
  });

  it('follows the map with every later fog, view, turn and theme', () => {
    let rec = tvSentAfter(null, map, { blob });
    rec = tvSentAfter(rec, { type: 'fog-update', fogImage: 'fog2', view: undefined, sceneChange: false });
    assert.equal(rec.fogImage, 'fog2');
    assert.deepEqual(rec.view, map.view, 'a fog update with no view keeps the last one');
    rec = tvSentAfter(rec, { type: 'view-snap', mapCX: 5, mapCY: 6, zoom: 0.8 });
    assert.deepEqual(rec.view, { mapCX: 5, mapCY: 6, zoom: 0.8 });
    rec = tvSentAfter(rec, { type: 'tv-fit', turn: 180 });
    rec = tvSentAfter(rec, { type: 'fog-theme', theme: 'blood' });
    assert.equal(rec.tvTurn, 180);
    assert.equal(rec.fogTheme, 'blood');
    assert.equal(rec.mapSceneId, 'A');
    assert.equal(rec.mapSrc.blob, blob);
  });

  it('ignores what does not change the picture, and forgets on a clear', () => {
    const rec = tvSentAfter(null, map, { blob });
    assert.equal(tvSentAfter(rec, { type: 'ping', x: 1, y: 1 }), rec);
    assert.equal(tvSentAfter(rec, { type: 'scene-clear' }), null);
  });
});

describe('tvSentReplay', () => {
  it('is a first map payload with a fresh URL and no source inside it', () => {
    const rec = tvSentAfter(tvSentAfter(null, map, { blob }), { type: 'fog-update', fogImage: 'fog2' });
    const msg = tvSentReplay(rec, 'blob:b');
    assert.equal(msg.type, 'fog-update');
    assert.equal(msg.mapUrl, 'blob:b');
    assert.equal(msg.fogImage, 'fog2');
    assert.equal(msg.sceneChange, false);
    assert.equal(msg.fogChanged, false);
    assert.equal('mapSrc' in msg, false);
  });
});

describe('weather in the record', () => {
  it('follows a weather push, keeps the mask a preset change left out, and replays it', () => {
    let rec = tvSentAfter(null, { ...map, weather: 'none', timeOfDay: 'none', weatherMask: null }, { blob });
    rec = tvSentAfter(rec, { type: 'weather', weather: 'rain', timeOfDay: 'none', mask: 'data:m1' });
    rec = tvSentAfter(rec, { type: 'weather', weather: 'snow', timeOfDay: 'dusk' });
    assert.equal(rec.weather, 'snow');
    assert.equal(rec.timeOfDay, 'dusk');
    assert.equal(rec.weatherMask, 'data:m1');
    const msg = tvSentReplay(rec, 'blob:b');
    assert.equal(msg.weather, 'snow');
    assert.equal(msg.weatherMask, 'data:m1');
  });
});

describe('tvPendingAfter', () => {
  const none = { scene: false, view: false, turn: false, theme: false, unsent: false };

  it('holds a kind and marks Send; fog marks alone; owing waits unmarked', () => {
    assert.deepEqual(tvPendingAfter(none, 'hold', 'view'), { ...none, view: true, unsent: true });
    assert.deepEqual(tvPendingAfter(none, 'hold', 'fog'), { ...none, unsent: true });
    assert.deepEqual(tvPendingAfter(none, 'owe', 'theme'), { ...none, theme: true });
  });

  it('a delivery clears all but the theme, and a release clears one kind and keeps the mark', () => {
    const all = { scene: true, view: true, turn: true, theme: true, unsent: true };
    assert.deepEqual(tvPendingAfter(all, 'delivered'), { ...none, theme: true });
    assert.deepEqual(tvPendingAfter(all, 'release', 'scene'), { ...all, scene: false });
  });
});
