'use strict';
// Every overlay over the whole TV (tvSent.js's tvOverlay) reaches both TVs: a single Player and the two-map shell.
// A missing handler is silent: the overlay vanishes when the DM turns Two maps on.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const espree = require('espree');
const { PLAYER_INBOX } = require('../src/player/playerMessages.js');
const { STAGE_INBOX } = require('../src/player/stage.js');

const ROOT = path.join(__dirname, '..');

function jsIn(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = dir + '/' + e.name;
    return e.isDirectory() ? jsIn(rel) : e.name.endsWith('.js') ? [rel] : [];
  });
}

// The type of every tvOverlay('type', resend) call.
function registered() {
  const types = [];
  for (const rel of jsIn('src')) {
    const ast = espree.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script' });
    (function walk(n) {
      if (!n || typeof n.type !== 'string') return;
      if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'tvOverlay') {
        assert.equal(n.arguments[0].type, 'Literal', rel + ': tvOverlay takes its type as a literal');
        types.push(n.arguments[0].value);
      }
      for (const k of Object.keys(n)) {
        const v = n[k];
        if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v);
      }
    })(ast);
  }
  return types;
}

describe('overlays over the whole TV', () => {
  const types = registered();

  it('finds the picture and the turn order registered', () => {
    for (const t of ['tv-picture', 'initiative']) assert.ok(types.includes(t), t + ' is not registered through tvOverlay');
  });

  it('gives every registered overlay a Player handler and a two-map shell handler', () => {
    const faults = [];
    for (const t of types) {
      if (typeof PLAYER_INBOX[t] !== 'function') faults.push(t + ' has no handler in playerMessages.js PLAYER_INBOX');
      if (typeof STAGE_INBOX[t] !== 'function') faults.push(t + ' has no handler in stage.js STAGE_INBOX');
    }
    assert.deepEqual(faults, []);
  });
});
