const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  getPolyBBox,
  polyRings,
  flatVertexCount,
  flatVertexRef,
  copyShapeRings,
  encodeShapeForSave,
  decodeShapeFromSave,
  buildRoundedPolyPath,
  insetPolygon,
  outsetPolygon,
  insetPolyRings,
  snapToAxis,
  coneVertices,
  circleVertices,
  wrapOffset,
  cloudBlendIndices,
  cloudBlendElapsedSec,
  animLogScale,
  animSliderFromVal,
  fogDirtyRegion,
} = require('../src/fog/fogGeometry.js');

// Records path commands so buildRoundedPolyPath can be tested without a real canvas.
function recordingCtx() {
  const calls = [];
  return {
    calls,
    moveTo: (x, y) => calls.push(['moveTo', x, y]),
    lineTo: (x, y) => calls.push(['lineTo', x, y]),
    arcTo: (x1, y1, x2, y2, r) => calls.push(['arcTo', x1, y1, x2, y2, r]),
    arc: (cx, cy, r, a1, a2, ccw) => calls.push(['arc', cx, cy, r, a1, a2, ccw]),
    bezierCurveTo: (...a) => calls.push(['bez', ...a]),
    closePath: () => calls.push(['closePath']),
  };
}

const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

const rect = (x1, y1, x2, y2) =>
  [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];

// A keep with a courtyard: one outer outline, one hole.
const keep = { vertices: rect(0, 0, 100, 100), holes: [rect(30, 30, 70, 70)] };
const plain = { vertices: rect(0, 0, 100, 100) };

describe('rings', () => {
  it('counts one hole after the outer outline', () => {
    assert.equal(polyRings(keep).length, 2);
    assert.equal(flatVertexCount(keep), 8);
    assert.deepEqual(flatVertexRef(keep, 4), { ring: 1, i: 0 });
    assert.deepEqual(flatVertexRef(keep, 7), { ring: 1, i: 3 });
    assert.equal(flatVertexRef(keep, 8), null);
  });

  it('skips a hole ring too short to enclose anything', () => {
    const bad = { vertices: rect(0, 0, 10, 10), holes: [[{ x: 1, y: 1 }, { x: 2, y: 2 }]] };
    assert.equal(polyRings(bad).length, 1);
    assert.equal(flatVertexCount(bad), 4);
  });

  it('copies every ring point by point and keeps every other field', () => {
    const src = { ...keep, id: 7, name: 'Keep', cornerRadii: [1, null, 3, null, 0, 0, 0, 0] };
    const copy = copyShapeRings(src);
    assert.deepEqual(copy, src);
    copy.holes[0][0].x = 999;
    assert.equal(src.holes[0][0].x, 30, 'the copy shares its hole with the original');
    assert.equal(copy.cornerRadii.length, 8);
    assert.equal('holes' in copyShapeRings(plain), false, 'a record with no hole gained one');
  });
});

describe('downgrade safety', () => {
  it('writes a revealed room with a hole as a shroud, and reads its mode back', () => {
    const live = { ...keep, mode: 'reveal' };
    const saved = encodeShapeForSave(live);
    assert.equal(saved.mode, 'shroud', 'an older build would reveal the courtyard');
    assert.equal(saved.modeWithHoles, 'reveal');
    const back = decodeShapeFromSave(saved);
    assert.equal(back.mode, 'reveal');
    assert.equal('modeWithHoles' in back, false);
    assert.deepEqual(back, live);
  });

  it('leaves a record with no hole exactly as it is', () => {
    const live = { ...plain, mode: 'reveal' };
    assert.equal(encodeShapeForSave(live), live);
    assert.equal(decodeShapeFromSave(live), live);
  });

  it('leaves a shrouded room with a hole alone, and an effect too', () => {
    assert.equal(encodeShapeForSave({ ...keep, mode: 'shroud' }).modeWithHoles, undefined);
    assert.equal(encodeShapeForSave({ ...keep, material: 'fire' }).modeWithHoles, undefined);
  });
});

describe('buildRoundedPolyPath', () => {
  it('clamps the radius to half the shorter adjacent edge', () => {
    const ctx = recordingCtx();
    // Radius 100 far exceeds the 10px edges → clamped to min(100, 5, 5) = 5.
    buildRoundedPolyPath(ctx, square, 100, null);
    const firstArc = ctx.calls.find(c => c[0] === 'arcTo');
    assert.equal(firstArc[5], 5);
  });

  it('honors per-vertex radius overrides, falling back to defaultR on null', () => {
    const ctx = recordingCtx();
    buildRoundedPolyPath(ctx, square, 3, [0, null, 4, 4]);
    const arcs = ctx.calls.filter(c => c[0] === 'arcTo');
    // vertex 0 has r=0 → sharp (no arc); vertices 1,2,3 are rounded → 3 arcs.
    assert.equal(arcs.length, 3);
  });
});

describe('buildRoundedPolyPath rounds a curved anchor', () => {
  // A square whose bottom wall bows gently outward (away from the square, y<0).
  const bowed = {
    vertices: square,
    handles: [{ ix: 0, iy: 0, ox: 0, oy: -3 }, { ix: 0, iy: -3, ox: 0, oy: 0 }, null, null],
  };

  it('fillets a handled anchor against its own tangent instead of staying sharp', () => {
    const ctx = recordingCtx();
    buildRoundedPolyPath(ctx, bowed.vertices, 2, null, null, bowed.handles);
    const arcTos = ctx.calls.filter(c => c[0] === 'arcTo');
    const arcs = ctx.calls.filter(c => c[0] === 'arc');
    assert.equal(arcTos.length, 2, 'the two anchors with no curved side keep the old arcTo path');
    assert.equal(arcs.length, 2, 'the two anchors beside the bowed wall round too, not sharp');
  });

  it('refuses rather than guesses when a curve leaves no sane tangent to fillet', () => {
    // An extreme bend whose tangent at the anchor runs nearly parallel to the straight wall it
    // meets there — a well-defined circle, but one nowhere near the corner. Stays sharp instead.
    const wild = [{ ix: 0, iy: 0, ox: 0, oy: 12 }, { ix: 0, iy: 12, ox: 0, oy: 0 }, null, null];
    const ctx = recordingCtx();
    buildRoundedPolyPath(ctx, square, 2, null, null, wild);
    assert.equal(ctx.calls.filter(c => c[0] === 'arc').length, 0);
    const bez = ctx.calls.find(c => c[0] === 'bez');
    assert.deepEqual([bez[5], bez[6]], [10, 0], 'the untrimmed curve reaches its real anchor');
  });
});

describe('buildRoundedPolyPath with holes', () => {
  it('traces each hole as its own subpath, wound against the outer ring', () => {
    const ctx = recordingCtx();
    // Both rings are given the SAME winding, so the tracer has to reverse the hole.
    const hole = rect(3, 3, 7, 7);
    buildRoundedPolyPath(ctx, square, 0, null, [hole]);
    const moves = ctx.calls.filter(c => c[0] === 'moveTo');
    const closes = ctx.calls.filter(c => c[0] === 'closePath');
    assert.equal(moves.length, 2);
    assert.equal(closes.length, 2);
    const traced = ctx.calls.slice(5).filter(c => c[0] !== 'closePath').map(c => [c[1], c[2]]);
    const forward = hole.map(v => [v.x, v.y]);
    assert.notDeepEqual(traced, forward, 'the hole kept the outer ring winding');
    assert.deepEqual(traced, forward.slice().reverse());
  });

  it('leaves a ring already wound the other way alone', () => {
    const ctx = recordingCtx();
    const hole = rect(3, 3, 7, 7).slice().reverse();
    buildRoundedPolyPath(ctx, square, 0, null, [hole]);
    const traced = ctx.calls.slice(5).filter(c => c[0] !== 'closePath').map(c => [c[1], c[2]]);
    assert.deepEqual(traced, hole.map(v => [v.x, v.y]));
  });

  it('takes a per-vertex radius for a hole from the flat index', () => {
    const ctx = recordingCtx();
    const radii = [0, 0, 0, 0, 2, 0, 0, 0];   // the hole's FIRST vertex, flat index 4
    buildRoundedPolyPath(ctx, square, 0, radii, [rect(3, 3, 7, 7)]);
    const arcs = ctx.calls.filter(c => c[0] === 'arcTo');
    assert.equal(arcs.length, 1);
    assert.deepEqual([arcs[0][1], arcs[0][2]], [3, 3]);
  });

});

describe('insetPolygon', () => {
  it('returns the input unchanged for dist <= 0 or <3 vertices', () => {
    assert.equal(insetPolygon(square, 0), square);
    assert.equal(insetPolygon(square, -2), square);
    const line = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
    assert.equal(insetPolygon(line, 5), line);
  });

  it('produces the same inset regardless of winding direction', () => {
    const ccw = [...square].reverse();
    const inCW = insetPolygon(square, 2);
    const inCCW = insetPolygon(ccw, 2);
    // CCW result is the reversed CW result — same shape, opposite order.
    assert.deepEqual(inCCW, [...inCW].reverse());
  });
});

describe('wrapOffset', () => {
  it('wraps negative values into [0, tile)', () => {
    assert.equal(wrapOffset(-1, 10), 9);
    assert.equal(wrapOffset(-13, 10), 7);
  });
});

describe('cloudBlendIndices', () => {
  it('wraps idxB around the last frame', () => {
    const r = cloudBlendIndices(15.5, 16);
    assert.equal(r.idxA, 15);
    assert.equal(r.idxB, 0);
    assert.ok(Math.abs(r.blend - 0.5) < 1e-9);
  });

  it('handles negative pos: -0.5 wraps to frame 15 with blend 0.5', () => {
    const r = cloudBlendIndices(-0.5, 16);
    assert.equal(r.idxA, 15);
    assert.equal(r.idxB, 0);
    assert.ok(Math.abs(r.blend - 0.5) < 1e-9);
  });

});

describe('cloudBlendElapsedSec', () => {
  it('returns real elapsed seconds, not one tick', () => {
    // A 100ms throttle on a 180Hz display skips ~17 ticks; the morph must still
    // advance by the full 0.1s or it would run ~18x slow.
    assert.ok(Math.abs(cloudBlendElapsedSec(1100, 1000, 0.1) - 0.1) < 1e-9);
  });

  it('clamps a long stall so the morph cannot jump forward', () => {
    // e.g. window hidden for 30s, or a scene switch
    assert.equal(cloudBlendElapsedSec(31000, 1000, 0.1), 0.1);
  });

});


describe('animLogScale / animSliderFromVal', () => {
  const base = 0.5;

  it('animSliderFromVal is the inverse of animLogScale at slider=250', () => {
    const val = animLogScale(250, base);
    assert.ok(Math.abs(animSliderFromVal(val, base) - 250) < 1e-8);
  });

  it('animSliderFromVal returns 0 when baseVal is 0', () => {
    assert.strictEqual(animSliderFromVal(0.5, 0), 0);
  });

  it('animSliderFromVal returns 0 when currentVal is 0', () => {
    assert.strictEqual(animSliderFromVal(0, base), 0);
  });
});

describe('snapToAxis', () => {
  const ref = { x: 100, y: 100 };

  it('snaps only the smaller deviation when both axes are in range', () => {
    // dx = 6, dy = 2 → y wins, x is left alone.
    assert.deepStrictEqual(snapToAxis({ x: 106, y: 98 }, [ref], 10), { x: 106, y: 100 });
  });

  it('picks the nearest axis across multiple references', () => {
    const a = { x: 0, y: 50 }, b = { x: 200, y: 0 };
    // dy to a = 7, dx to b = 3 → b's x wins.
    assert.deepStrictEqual(snapToAxis({ x: 197, y: 57 }, [a, b], 10), { x: 200, y: 57 });
  });

  it('is a no-op with a zero threshold, no refs, or null entries', () => {
    assert.deepStrictEqual(snapToAxis({ x: 100.5, y: 300 }, [ref], 0), { x: 100.5, y: 300 });
    assert.deepStrictEqual(snapToAxis({ x: 100.5, y: 300 }, [], 10), { x: 100.5, y: 300 });
    assert.deepStrictEqual(snapToAxis({ x: 100.5, y: 300 }, [null], 10), { x: 100.5, y: 300 });
  });
});

describe('coneVertices', () => {
  const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b);
  // ⚠ THE CORNERS ARE THE FIRST AND LAST VERTEX, not v[1] and v[2]. The far edge is an arc, so
  // everything between them is arc, and a check reading v[2] measures a chord of the bulge.
  const corners = v => [v[1], v[v.length - 1]];
  const width = v => { const [a, b] = corners(v); return Math.hypot(a.x - b.x, a.y - b.y); };
  const midFar = v => { const [a, b] = corners(v); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  // The rule the whole shape exists to honour: a cone is as wide at its far end as it is long.
  // The bulge must not touch it — that is why the corners are fixed and only the edge bows.
  it('makes the far end exactly as wide as the cone is long', () => {
    for (const tip of [{ x: 100, y: 0 }, { x: 0, y: -250 }, { x: -60, y: 80 }]) {
      const v = coneVertices({ x: 0, y: 0 }, tip, 0);
      near(width(v), Math.hypot(tip.x, tip.y));
    }
  });

  it('curves the same way round whatever direction it points', () => {
    // Signed area keeps its sign, so fog fill and the effects shader see one winding convention.
    const area = v => {
      let a = 0;
      for (let i = 0; i < v.length; i++) {
        const p = v[i], q = v[(i + 1) % v.length];
        a += p.x * q.y - q.x * p.y;
      }
      return a / 2;
    };
    const signs = [{ x: 100, y: 0 }, { x: 0, y: 100 }, { x: -100, y: 0 }, { x: 0, y: -100 }]
      .map(tip => Math.sign(area(coneVertices({ x: 0, y: 0 }, tip, 0))));
    assert.deepStrictEqual(signs, [signs[0], signs[0], signs[0], signs[0]]);
  });

  it('rounds the direction to the snap step', () => {
    // 20 degrees, snapped to 15, must come out pointing at exactly 15.
    const r = 20 * Math.PI / 180;
    const v = coneVertices({ x: 0, y: 0 }, { x: Math.cos(r) * 100, y: Math.sin(r) * 100 }, 15);
    const m = midFar(v);
    near(Math.atan2(m.y, m.x) * 180 / Math.PI, 15, 1e-9);
    near(Math.hypot(m.x, m.y), 100);   // snapping the angle must not change the length
  });

  it('refuses a zero-length drag rather than returning a degenerate shape', () => {
    assert.strictEqual(coneVertices({ x: 7, y: 7 }, { x: 7, y: 7 }, 0), null);
  });
});

describe('circleVertices', () => {
  const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b);
  it('a zero-length drag gives a circle of radius zero, not a throw', () => {
    const v = circleVertices({ x: 3, y: 3 }, { x: 3, y: 3 }, 4);
    for (const p of v) { near(p.x, 3, 1e-9); near(p.y, 3, 1e-9); }
  });
});

describe('outsetPolygon and insetPolyRings', () => {
  it('grows a ring whichever way it is wound', () => {
    const cw = rect(0, 0, 10, 10);
    const ccw = cw.slice().reverse();
    assert.deepEqual(outsetPolygon(cw, 1), rect(-1, -1, 11, 11));
    // The bisector formula is winding-agnostic, so a reversed ring grows by the same points.
    const grownCcw = outsetPolygon(ccw, 1);
    assert.equal(Math.min(...grownCcw.map(v => v.x)), -1);
    assert.equal(Math.max(...grownCcw.map(v => v.x)), 11);
  });

  it('shrinks the outline and grows every hole by the same distance', () => {
    const out = insetPolyRings(keep, 5);
    assert.deepEqual(out.vertices, rect(5, 5, 95, 95));
    assert.equal(out.holes.length, 1);
    const b = getPolyBBox(out.holes[0]);
    assert.deepEqual(b, { minX: 25, minY: 25, maxX: 75, maxY: 75 });
  });

  it('drops a hole that the feather closes over', () => {
    const tiny = { vertices: rect(0, 0, 100, 100), holes: [[{ x: 50, y: 50 }, { x: 51, y: 50 }]] };
    assert.deepEqual(insetPolyRings(tiny, 5).holes, []);
  });
});


// A room repaint trusts every pixel outside its box, so a wrong box leaves stale fog on screen and on the TV.
describe('fogDirtyRegion', () => {
  const box = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
  const rooms = () => [
    { id: 1, sig: 'a', box: box(0, 0, 10, 10) },
    { id: 2, sig: 'b', box: box(8, 0, 20, 10) },    // shares a wall with 1
    { id: 3, sig: 'c', box: box(50, 50, 60, 60) },  // far away
  ];
  it('repaints nothing when no room changed', () => {
    assert.deepEqual(fogDirtyRegion(rooms(), rooms(), 0, 100, 100), { rect: null });
  });
  it('repaints a changed room and the room beside it, not the far one', () => {
    const now = rooms(); now[0].sig = 'a2';
    assert.deepEqual(fogDirtyRegion(rooms(), now, 0, 100, 100).rect, box(0, 0, 20, 10));
  });
  it('covers where a moved room was and where it is now', () => {
    const now = rooms(); now[2] = { id: 3, sig: 'c2', box: box(70, 70, 80, 80) };
    assert.deepEqual(fogDirtyRegion(rooms(), now, 0, 100, 100).rect, box(50, 50, 80, 80));
  });
  it('reaches a room within the grow distance, for a door beside the change', () => {
    const now = rooms(); now[2].sig = 'c2';
    now.push({ id: 4, sig: 'd', box: box(62, 50, 70, 60) });
    const before = rooms().concat([{ id: 4, sig: 'd', box: box(62, 50, 70, 60) }]);
    assert.deepEqual(fogDirtyRegion(before, now, 0, 100, 100).rect, box(50, 50, 60, 60));
    assert.deepEqual(fogDirtyRegion(before, now, 3, 100, 100).rect, box(50, 50, 70, 60));
  });
  it('covers a deleted room and an added one, clipped to the canvas', () => {
    const now = rooms().slice(0, 2).concat([{ id: 9, sig: 'n', box: box(90, 90, 120, 120) }]);
    assert.deepEqual(fogDirtyRegion(rooms(), now, 0, 100, 100).rect, box(50, 50, 100, 100));
  });
  it('falls back to a full rebuild on an unknown build, a repeated id or a new order', () => {
    assert.equal(fogDirtyRegion(null, rooms(), 0, 100, 100).full, true);
    assert.equal(fogDirtyRegion(rooms(), rooms().concat([{ id: 1, sig: 'x', box: box(0, 0, 1, 1) }]), 0, 100, 100).full, true);
    assert.equal(fogDirtyRegion(rooms(), rooms().reverse(), 0, 100, 100).full, true);
  });
});
