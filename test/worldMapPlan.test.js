'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/world/worldMapPlan.js');

const sc = (id, group, pos) => ({ id, group, worldPos: pos });

describe('wmPlanPositions', () => {
  it('never stacks two scenes on one spot', () => {
    const list = Array.from({ length: 14 }, (_, i) => sc('s' + i, i < 9 ? 'A' : i < 12 ? 'B' : '', null));
    const out = W.wmPlanPositions(list);
    const keys = Object.values(out).map(p => p.x + ',' + p.y);
    assert.equal(new Set(keys).size, 14);
  });

  it('treats a position that is not finite as missing', () => {
    const out = W.wmPlanPositions([sc('a', '', { x: NaN, y: 1 }), sc('b', '', 'x')]);
    assert.deepEqual(Object.keys(out).sort(), ['a', 'b']);
  });

  it('puts a late arrival under its own group, and a loose one under the layout', () => {
    const list = [sc('a', 'Vallaki', { x: 0, y: 0 }), sc('b', 'Vallaki', { x: 240, y: 0 }),
                  sc('c', 'Krezk', { x: 2000, y: 0 }), sc('n', 'Vallaki'), sc('l', '')];
    const out = W.wmPlanPositions(list);
    assert.deepEqual(Object.keys(out).sort(), ['l', 'n']);
    assert.equal(out.n.x, 0);
    assert.ok(out.n.y > 0);
    assert.ok(out.l.y > 0);
    assert.equal(out.l.x, 0);
  });

  it('never puts a loose late arrival on a spot just given to a group late arrival', () => {
    const list = [sc('a', 'Hall', { x: 0, y: 0 }), sc('b', 'Hall'), sc('c', 'Hall'), sc('l', '')];
    const out = W.wmPlanPositions(list);
    const spots = [{ x: 0, y: 0 }, ...Object.values(out)].map(p => p.x + ',' + p.y);
    assert.equal(new Set(spots).size, spots.length, JSON.stringify(out));
    assert.ok(out.l.y > out.b.y, 'the loose one sits below the new row of the group');
  });

});

describe('wmSideBySide and wmMatches', () => {
  it('lands a new scene beside the last one, clear of every card', () => {
    const last = { x: 0, y: 0 }, taken = [W.wmCardRect(last)];
    const a = W.wmFreeSpot(last, taken, true);
    assert.deepEqual(a, { x: W.WM_STEP_X, y: 0 });
    taken.push(W.wmCardRect(a));
    const b = W.wmFreeSpot(a, taken, true);
    assert.deepEqual(b, { x: 2 * W.WM_STEP_X, y: 0 });
    taken.push(W.wmCardRect({ x: 3 * W.WM_STEP_X, y: 0 }));
    const c = W.wmFreeSpot(b, taken, true);
    const hit = r => taken.some(t => r.x < t.x + t.w && t.x < r.x + r.w && r.y < t.y + t.h && t.y < r.y + r.h);
    assert.ok(!hit(W.wmCardRect(c)) && Math.hypot(c.x - b.x, c.y - b.y) <= W.WM_STEP_Y + 1);
  });

});

describe('wmCleanPos and wmBesideOffset', () => {
  it('keeps a finite position and nothing else', () => {
    assert.deepEqual(W.wmCleanPos({ x: 1, y: 2, extra: 3 }), { x: 1, y: 2 });
    for (const bad of [null, undefined, 5, 'a', {}, { x: 1 }, { x: '1', y: 2 }, { x: NaN, y: 0 }, { x: Infinity, y: 0 }]) {
      assert.equal(W.wmCleanPos(bad), null, JSON.stringify(bad));
    }
  });

  it('puts a restored block right of the existing layout, top edges level', () => {
    const o = W.wmBesideOffset([{ x: 0, y: 100 }, { x: 1000, y: 300 }], [{ x: 50, y: 20 }, { x: 250, y: 90 }]);
    assert.equal(50 + o.dx, 1000 + W.WM_CARD_W + 400);
    assert.equal(20 + o.dy, 100);
  });
});

describe('a card inside a polygon', () => {
  const sq = W.wmRectShape(0, 0, 600, 400);
  const card = (x, y) => W.wmCardRect({ x, y });

  it('is in when the whole card is, and out when one pixel is not', () => {
    assert.ok(W.wmRectInPoly(card(300, 200), sq));
    assert.ok(W.wmRectInPoly(card(W.WM_CARD_W / 2, W.WM_CARD_H / 2), sq), 'a card flush with the corner is in');
    assert.ok(!W.wmRectInPoly(card(W.WM_CARD_W / 2 - 1, W.WM_CARD_H / 2), sq), 'one pixel past the left wall is out');
    assert.ok(!W.wmRectInPoly(card(300, 400 - W.WM_CARD_H / 2 + 1), sq), 'one pixel past the bottom wall is out');
    assert.ok(!W.wmRectInPoly(card(900, 200), sq));
  });

  it('is out when a notch cuts across it with all four corners in', () => {
    const u = [{ x: 0, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 400 }, { x: 400, y: 400 }, { x: 400, y: 200 }, { x: 200, y: 200 }, { x: 200, y: 400 }, { x: 0, y: 400 }];
    assert.ok(W.wmRectInPoly(card(100, 300), u), 'the left leg holds a card');
    assert.ok(!W.wmRectInPoly(card(300, 300), u), 'the notch is across it');
  });

  it('is out when a corner of the polygon pokes into it', () => {
    const star = [{ x: 0, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 400 }, { x: 300, y: 150 }, { x: 0, y: 400 }];
    assert.ok(!W.wmRectInPoly(card(300, 130), star));
  });

  it('belongs to the smallest polygon that holds it, and to none outside every one', () => {
    const shapes = Object.assign(Object.create(null), { Big: W.wmRectShape(0, 0, 1200, 800), Small: W.wmRectShape(0, 0, 600, 400) });
    assert.equal(W.wmPlaceOf(card(300, 200), shapes), 'Small');
    assert.equal(W.wmPlaceOf(card(900, 600), shapes), 'Big');
    assert.equal(W.wmPlaceOf(card(5000, 5000), shapes), '');
    assert.equal(W.wmPlaceOf(card(300, 200), null), '');
  });

  it('takes a name that is also an Object property', () => {
    const shapes = Object.assign(Object.create(null), { constructor: W.wmRectShape(0, 0, 600, 400) });
    assert.equal(W.wmPlaceOf(card(300, 200), shapes), 'constructor');
  });
});

describe('polygon helpers', () => {
  it('finds a free slot that holds a card, or none', () => {
    const sq = W.wmRectShape(0, 0, 600, 400);
    const slot = W.wmSlotInPoly(sq, []);
    assert.ok(slot && W.wmRectInPoly(W.wmCardRect(slot), sq));
    const taken = [W.wmCardRect(slot)];
    const next = W.wmSlotInPoly(sq, taken);
    assert.ok(next && (next.x !== slot.x || next.y !== slot.y));
    assert.equal(W.wmSlotInPoly(W.wmRectShape(0, 0, 100, 100), []), null);
  });

  it('a full outline still yields a spot inside it, a different one for each card', () => {
    const full = W.wmRectShape(0, 0, 600, 400);
    const taken = [];
    for (let y = 0; y <= 400; y += 40) for (let x = 0; x <= 600; x += 40) taken.push(W.wmCardRect({ x, y }));
    assert.equal(W.wmSlotInPoly(full, taken), null);
    const spots = [];
    for (let i = 0; i < 3; i++) {
      const s = W.wmSpotInOutline(full, taken);
      assert.ok(W.wmPointInPoly(s, full));
      assert.ok(!spots.some(p => p.x === s.x && p.y === s.y));
      spots.push(s);
      taken.push(W.wmCardRect(s));
    }
  });
});

describe('a place built like a room', () => {
  const sq = W.wmRectShape(0, 0, 400, 400);

  it('keeps the rounding and the curves a room carries, and drops what is malformed, and sets a stray field apart', () => {
    const ok = W.wmCleanPlace({ vertices: sq, cornerRadius: 30, cornerRadii: [null, 10, null, 0],
                                handles: [null, { ix: 1, iy: 2, ox: 3, oy: 4 }, null, null], junk: 1 });
    assert.deepEqual(Object.keys(ok).sort(), ['cornerRadii', 'cornerRadius', 'handles', 'unknown', 'vertices']);
    assert.deepEqual(ok.unknown, { junk: 1 });
    assert.equal(W.wmCleanPlace(sq).vertices.length, 4, 'a bare array is a place from before rounding');
    assert.equal(W.wmCleanPlace({ vertices: sq, cornerRadii: [1, 2] }).cornerRadii, undefined, 'radii for the wrong count are dropped');
    assert.equal(W.wmCleanPlace({ vertices: sq, handles: [null, { ix: 'a' }, null, null] }).handles, undefined);
    assert.equal(W.wmCleanPlace({ vertices: sq, cornerRadius: -5 }).cornerRadius, undefined);
    for (const bad of [null, 5, {}, { vertices: [] }]) assert.equal(W.wmCleanPlace(bad), null);
  });

  it('answers the true outline: a rounded corner cuts the card that fits the square', () => {
    const plain = W.wmOutline({ vertices: sq });
    const round = W.wmOutline({ vertices: sq, cornerRadius: 100 });
    assert.ok(round.length > plain.length);
    const card = { x: 0, y: 0, w: W.WM_CARD_W, h: W.WM_CARD_H };
    assert.ok(W.wmRectInPoly(card, plain), 'flush in the square corner');
    assert.ok(!W.wmRectInPoly(card, round), 'out of a corner rounded away');
    assert.ok(W.wmRectInPoly({ x: 100, y: 100, w: 200, h: 140 }, round));
  });

});

describe('stored shapes', () => {
  const tri = [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 0, y: 9 }];

  it('cleans a shape: three finite points or nothing', () => {
    assert.deepEqual(W.wmCleanShape(tri), tri);
    for (const bad of [null, 5, 'x', {}, [], tri.slice(0, 2), [...tri, { x: NaN, y: 0 }], [...tri, null], [...tri, { x: '1', y: 2 }], Array(500).fill({ x: 1, y: 1 })]) {
      assert.equal(W.wmCleanShape(bad), null, JSON.stringify(bad).slice(0, 40));
    }
  });

  it('reads the shapes of a campaign.json, and reports what it dropped', () => {
    const ok = W.wmParseShapes(JSON.stringify({ placeShapes: { Vallaki: tri, constructor: tri } }));
    assert.equal(ok.broken, false);
    assert.deepEqual(Object.keys(ok.shapes).sort(), ['Vallaki', 'constructor']);
    assert.deepEqual(ok.shapes.Vallaki, { vertices: tri }, 'a place is a record, an old bare array included');
    assert.equal(Object.getPrototypeOf(ok.shapes), null);
    assert.equal(W.wmParseShapes('{"placeShapes":{"A":[1,2]}}').broken, true);
    for (const bad of ['[]', 'null', '7', '"s"']) assert.equal(W.wmParseShapes('{"placeShapes":' + bad + '}').broken, true, bad);
  });

  it('treats a missing file, a missing key and a file that does not parse as normal', () => {
    assert.deepEqual([W.wmParseShapes(null).broken, W.wmParseShapes('{}').broken, W.wmParseShapes('{nope').broken], [false, false, false]);
    assert.equal(Object.keys(W.wmParseShapes('{}').shapes).length, 0);
  });
});

describe('how far the map reaches', () => {
  it('shows every card and place at the floor, for a wide map in a tall window and a tall map in a wide one', () => {
    const cases = [
      { view: { w: 600, h: 1000 }, pts: [{ x: 0, y: 0 }, { x: 6000, y: 300 }] },
      { view: { w: 1000, h: 600 }, pts: [{ x: 0, y: 0 }, { x: 300, y: 6000 }] },
    ];
    for (const c of cases) {
      const ext = W.wmExtent(c.pts, null), box = ext.box;
      const z = W.wmZoomFloor(ext, c.view);
      assert.ok((box.x1 - box.x0) * z < c.view.w && (box.y1 - box.y0) * z < c.view.h, 'the content overflows the window at the floor');
      // the camera the clamp allows at the floor still has the whole box on screen
      const cam = W.wmClampCamera({ cx: 99999, cy: 99999, z: 0.001 }, c.view, ext);
      assert.equal(cam.z, z);
      const hw = c.view.w / 2 / z, hh = c.view.h / 2 / z;
      assert.ok(cam.cx - hw <= box.x0 && cam.cx + hw >= box.x1 && cam.cy - hh <= box.y0 && cam.cy + hh >= box.y1, 'the clamped camera cuts the content off');
    }
  });

});

describe('wmCleanPlace: the id and times a merge matches by', () => {
  const sq = [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }];
  it('keeps the uid and the part times, and a field a later release added apart in `unknown`', () => {
    const c = W.wmCleanPlace({ vertices: sq, uid: 'p1', edits: { shape: 5, name: 7, notes: 0, junk: 9 }, extra: 1 });
    assert.equal(c.uid, 'p1');
    assert.deepEqual(c.edits, { shape: 5, name: 7, junk: 9 }, 'a later release part time rides along; a zero does not');
    assert.equal(c.extra, undefined);
    assert.deepEqual(c.unknown, { extra: 1 });
    assert.deepEqual(W.wmCleanPlace(c).unknown, { extra: 1 }, 'a live record keeps its own');
    assert.equal(W.wmCleanPlace({ vertices: sq, name: 'Town', id: 7, mode: 'place' }).unknown, undefined, 'runtime fields are not extras');
  });
  it('drops a uid that is not text and times that are not numbers', () => {
    const c = W.wmCleanPlace({ vertices: sq, uid: 4, edits: { shape: 'x', name: -2 } });
    assert.equal(c.uid, undefined);
    assert.equal(c.edits, undefined);
  });
});

