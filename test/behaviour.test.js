'use strict';

// The rules of behaviour (tools/catalog/behaviour.js) and what performs them: none is written that tools/behaviour-check.js never performs, and
// the gate performs them again when a part they run on changed.

const { it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { CAT_BEHAVIOUR } = require('../tools/catalog/behaviour.js');
const { PERFORM } = require('../tools/behaviour-check.js');
const { behaviourFiles } = require('../tools/behaviour-scope.js');

it('performs every rule of behaviour, and no other', () => {
  assert.deepEqual(Object.keys(PERFORM).sort(), Object.values(CAT_BEHAVIOUR).flatMap((p) => p.rules.map((r) => p.id + '.' + r.id)).sort());
});

it('performs them again for a part the live example loads, never for a stylesheet', () => {
  const acts = behaviourFiles(path.join(__dirname, '..'));
  assert.deepEqual(['src/kit/menu.js', 'src/kit/toast.js', 'tools/behaviour-check.js', 'tools/catalog/stage.js'].filter((f) => !acts.has(f)), []);
  assert.equal(acts.has('src/kit/components.css'), false);
});
