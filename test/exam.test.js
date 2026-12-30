'use strict';

// How the exam judges (tools/exam/judge.js) and what a fault's record must carry. The exam itself is `node tools/exam.js`.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { GROUPS } = require('../tools/exam/faults');
const { applyEdit, judge, tally } = require('../tools/exam/judge');

const FAULT = { id: 'colour', intent: 'a colour written on a screen', seed: [{ file: 'a.css', end: 'x' }], caughtBy: 'holds the colours rule' };
const red = (name, file = 'test/a.test.js', crashed = false) => ({ kind: 'test', file, name, crashed });
const ok = (...verdicts) => tally(verdicts).ok;

describe('the exam: judging', () => {
  it('takes a red from the owning check as a catch, whatever else is red', () => {
    const v = judge(FAULT, { reds: [red('has a Russian entry'), red('holds the colours rule')] });
    assert.equal(v.status, 'caught');
    assert.equal(ok(v), true);
  });

  it('fails a red from another check as caught by chance, and names it', () => {
    const v = judge(FAULT, { reds: [red('has a Russian entry')] });
    assert.deepEqual([v.status, v.by], ['by chance', ['has a Russian entry']]);
    assert.equal(ok(v), false);
  });

  it('fails a fault nothing saw, and says when its check is gone', () => {
    const v = judge(FAULT, { known: [red('has a Russian entry')] });
    assert.deepEqual([v.status, v.note], ['not caught', 'no check of that name']);
    assert.equal(ok(v), false);
  });

  it('fails a lost anchor, a pending fault included', () => {
    const v = judge({ ...FAULT, pending: true }, { lost: 'a.css' });
    assert.equal(v.status, 'anchor lost');
    assert.equal(ok(v), false);
  });

  it('fails a pending fault until its own check goes red', () => {
    const fault = { ...FAULT, caughtBy: 'test/new.test.js', pending: true };
    const waits = judge(fault, { reds: [red('has a Russian entry')] });
    assert.equal(waits.status, 'pending');
    assert.equal(ok(waits), false);
    assert.equal(judge(fault, { reds: [red('anything', 'test/new.test.js')] }).status, 'caught');
  });

  it('counts a live fault neither way', () => {
    const live = judge({ ...FAULT, live: true });
    assert.equal(live.status, 'live');
    assert.equal(ok(live, judge(FAULT, { reds: [red('holds the colours rule')] })), true);
    assert.equal(ok(live, judge(FAULT)), false);
  });

  it('tells an owner by its file, by a name in its file, or by its lint rule', () => {
    const by = (caughtBy, check) => judge({ ...FAULT, caughtBy }, { reds: [check] }).status;
    assert.equal(by('test/a.test.js: colours', red('holds the colours rule')), 'caught');
    assert.equal(by('test/a.test.js: colours', red('holds the motion rule')), 'by chance');
    assert.equal(by('test/b.test.js', red('holds the colours rule')), 'by chance');
    assert.equal(by('lint: no-undef', { kind: 'lint', rule: 'no-undef' }), 'caught');
    assert.equal(by('lint: no-undef', { kind: 'lint', rule: 'no-empty' }), 'by chance');
  });

  it('takes no catch from a test file that fell over', () => {
    assert.equal(judge({ ...FAULT, caughtBy: 'test/a.test.js' }, { reds: [red('test/a.test.js', 'test/a.test.js', true)] }).status, 'by chance');
  });
});

describe('the exam: seeding', () => {
  it('puts text at the end, after, before and in place of an anchor, and in a new file', () => {
    assert.equal(applyEdit('a b', { end: '$&' }), 'a b$&');
    assert.equal(applyEdit('a b', { after: 'a', add: '$&' }), 'a$& b');
    assert.equal(applyEdit('a b', { before: 'b', add: '1' }), 'a 1b');
    assert.equal(applyEdit('a b', { replace: 'b', add: '' }), 'a ');
    assert.equal(applyEdit(null, { create: 'new' }), 'new');
  });

  it('gives nothing for an anchor that is gone or stands twice, a missing file, or a new file that is there', () => {
    assert.equal(applyEdit('a b', { after: 'c', add: '1' }), null);
    assert.equal(applyEdit('a a', { after: 'a', add: '1' }), null);
    assert.equal(applyEdit(null, { end: '1' }), null);
    assert.equal(applyEdit('a', { create: 'new' }), null);
  });
});

describe('the exam: the faults', () => {
  const all = GROUPS.flatMap((g) => g.faults);
  it('gives every fault an id of its own, an intent, a seed and the check that owns it', () => {
    const faults = all.filter((f) => !['id', 'intent', 'caughtBy'].every((k) => typeof f[k] === 'string' && f[k])
      || !Array.isArray(f.seed) || !f.seed.length || f.seed.some((e) => !e.file)).map((f) => f.id || JSON.stringify(f));
    assert.deepEqual(faults, []);
    assert.deepEqual(all.map((f) => f.id).filter((id, i, ids) => ids.indexOf(id) !== i), [], 'an id used twice');
  });
});
