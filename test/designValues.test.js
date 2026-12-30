'use strict';

// The values of the design system stand in one file, docs/design-system/values.json: raw ones, and the roles that point at them.
// base.css and the registry's token tables are written from it by `node tools/design-registry.js`; a value written anywhere else, or a
// role that holds one itself, fails here.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, readRules } = require('../tools/coverage/registry');
const { rootTokens } = require('../tools/design-growth');
const { PARTS: ALL, readData, markers, stale } = require('../tools/design-registry');
const { FILE, format, valueFaults, cssValue } = require('../tools/design-registry/values');

const DATA = readData(), PARTS = ALL.filter((p) => p.from === FILE);
const staleIn = (data, read, parts = PARTS) => stale({ [FILE]: data }, read, parts);
const RUN = 'change ' + FILE + ' and run `node tools/design-registry.js`';

describe('design system: its values are data', () => {
  it('writes base.css and the registry from the data', () => {
    assert.deepEqual(staleIn(DATA), [], 'a block written from the data was edited by hand, or the data changed and nothing was written: ' + RUN);
    // A second :root would be a value the block does not hold.
    const css = fs.readdirSync(path.join(ROOT, 'src/css')).filter((f) => f.endsWith('.css')).map((f) => readRules('src/css/' + f)).join('\n');
    assert.deepEqual(rootTokens(css), Object.keys(DATA.roles), 'a value on :root outside the written block: ' + RUN);
  });
  it('points every role at raw values, and uses every raw one', () => {
    assert.deepEqual(valueFaults(DATA), []);
  });
  it('keeps the data one value a line, in its order', () => {
    assert.ok(readRules(FILE) === format(DATA), FILE + ': one raw value, one role and one row a line, as its neighbours are, and no name twice');
  });
  it('says the domain set is this app\'s own', () => {
    assert.deepEqual(DATA.tables.Domain.flatMap((r) => r.roles || []).filter((n) => DATA.roles[n].of !== 'domain'), []);
  });
});

describe('design system: the checks of its values bite', () => {
  const base = () => ({ units: { colour: '', space: 'px', face: '' }, raw: { colour: { blue: '#0a72bf' }, space: { 's-1': 2, 's-2': 4 }, face: { plain: ['serif'] } },
    roles: { '--a': { raw: 'blue', alpha: 0.2, of: 'core', for: 'x' }, '--b': { raw: 's-1', of: 'core', for: 'x' }, '--c': { raw: 's-2', of: 'domain', for: 'x' }, '--f': { raw: 'plain', of: 'core', for: 'x' } },
    tables: { Gap: [{ value: 0, for: 'none' }, { roles: ['--b'] }] } });
  const faults = (change) => { const d = base(); change(d); return valueFaults(d); };
  it('sees a literal in a role, a lost or unused raw value, a colour twice, a scale out of order and a step with no role', () => {
    assert.deepEqual(faults(() => {}), []);
    assert.deepEqual(faults((d) => { d.roles['--b'].raw = 2; }), ['--b: raw 2 is no raw value', 's-1: no role uses it']);
    assert.deepEqual(faults((d) => { d.roles['--b'].value = '2px'; }), ['--b: holds value of its own']);
    assert.deepEqual(faults((d) => { d.roles['--b'].face = 'serif'; delete d.roles['--c'].of; }), ['--b: face "serif" is no role with a face', '--c: says neither core nor domain']);
    assert.deepEqual(faults((d) => { d.raw.colour.sky = '#0a72bf'; }), ['sky: no role uses it', 'sky: a colour the palette has already']);
    assert.deepEqual(faults((d) => { d.raw.space['s-2'] = 1; }), ['s-2: a scale runs from its smallest step up']);
    assert.deepEqual(faults((d) => { d.tables.Gap.push({ value: 10, for: 'x' }); }), ['Gap table: a row of 10 with no role']);
  });
  it('sees a block edited by hand, a changed value and a lost marker', () => {
    const [part] = PARTS, [open, close] = markers(part), of = (text) => staleIn(DATA, () => text, [part]);
    const text = open + '\n' + part.render(DATA) + '\n' + close;
    assert.deepEqual(of(text), []);
    assert.deepEqual(of(text.replace('--sp-m: 8px', '--sp-m: 9px')), ['src/css/base.css: :root']);
    assert.throws(() => of(part.render(DATA)), /lost the markers/);
  });
  it('writes a solid said on purpose, a tint, a short hex and a curve as the stylesheet does', () => {
    const d = { units: {}, raw: { colour: { w: '#ffffff', b: '#153955' }, curve: { c: [0, 0, 0.2, 1] } } };
    assert.deepEqual([{ raw: 'w' }, { raw: 'b' }, { raw: 'b', alpha: 1 }, { raw: 'w', alpha: 0.04 }, { raw: 'c' }].map((r) => cssValue(d, r)),
      ['#fff', '#153955', 'rgb(21, 57, 85)', 'rgba(255, 255, 255, 0.04)', 'cubic-bezier(0, 0, .2, 1)']);
  });
});
