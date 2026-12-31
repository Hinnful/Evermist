'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { UI_ESC_ORDER, uiEscSteps, uiEscRun } = require('../src/kit/escape');

// Two screens that both hold things to put down, the rig reaching only a few of the mixes.
describe('one Esc puts down one thing, in one order', () => {
  const held = new Set(['drawing', 'pick', 'tool', 'layer']), down = [];
  const take = (k) => () => { if (!held.delete(k)) return false; down.push(k); return true; };
  let open = true;
  // Written out of order on purpose: the list decides.
  uiEscSteps({ layer: take('layer'), pick: take('pick') }, { early: true, when: () => open });
  uiEscSteps({ tool: take('tool'), drawing: take('drawing') }, { early: true, when: () => true });
  uiEscSteps({ mode: () => { down.push('late'); return true; } }, { when: () => true });

  it('takes the nearest first over every screen that has the key, one a press', () => {
    const e = {}, order = (list) => list.map((k) => UI_ESC_ORDER.indexOf(k));
    for (let i = 0; i < 4; i++) assert.equal(uiEscRun(e, true), true);
    assert.deepEqual(down, ['drawing', 'pick', 'tool', 'layer']);
    assert.deepEqual(order(down), order(down).slice().sort((a, b) => a - b));
    assert.equal(uiEscRun(e, true), false, 'with nothing to put down the key goes on');
  });
  it('asks no screen that has not got the key, and a late one only on its own turn', () => {
    held.add('layer'); open = false;
    assert.equal(uiEscRun({}, true), false);
    assert.equal(held.has('layer'), true);
    assert.equal(uiEscRun({}, false), true);
    assert.equal(down.pop(), 'late');
  });
  it('refuses a step the order does not name', () => assert.throws(() => uiEscSteps({ mine: () => true }, { when: () => true })));
});
