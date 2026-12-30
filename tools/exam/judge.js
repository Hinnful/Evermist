'use strict';

// judge.js - what the exam makes of one fault: the edit that seeds it, and the verdict on the checks that went red.

// One edit put into `text`; null when its anchor is not there exactly once.
//   { end }            put at the file's end
//   { create }         the text of a new file (`text` is null when there is none, as it must be)
//   { after, add } / { before, add } / { replace, add }   put after, before or in place of the anchor
function applyEdit(text, edit) {
  if (edit.create !== undefined) return text === null ? edit.create : null;
  if (text === null) return null;
  if (edit.end !== undefined) return text + edit.end;
  const anchor = edit.after ?? edit.before ?? edit.replace;
  const at = text.indexOf(anchor);
  if (!anchor || at < 0 || text.indexOf(anchor, at + 1) >= 0) return null;
  const head = text.slice(0, at), tail = text.slice(at + anchor.length);
  return head + (edit.after ? anchor + edit.add : edit.before ? edit.add + anchor : edit.add) + tail;
}

// A check is { kind: 'test', file, name, crashed } or { kind: 'lint', rule }. A test file that fell over judged nothing,
// so it owns no fault.
function owns(caughtBy, check) {
  if (check.kind === 'lint') return caughtBy === 'lint: ' + check.rule;
  if (check.crashed) return false;
  const m = /^(test\/\S+\.test\.js)(?:: (.+))?$/.exec(caughtBy);
  return m ? check.file === m[1] && check.name.includes(m[2] || '') : check.name.includes(caughtBy);
}

const nameOf = (check) => check.kind === 'lint' ? 'lint: ' + check.rule : check.crashed ? check.file + ' fell over' : check.name;

// `lost`: the file whose anchor is gone. `reds`: what went red with the fault in and was not red before. `known`: every test that ran without it.
function judge(fault, { lost = false, reds = [], known = null } = {}) {
  const others = [...new Set(reds.filter((r) => !owns(fault.caughtBy, r)).map(nameOf))];
  const say = (status, by = others) => ({ id: fault.id, intent: fault.intent, caughtBy: fault.caughtBy, status, by });
  if (fault.live) return { ...say('live', []), ...(lost && { note: 'its anchor is lost in ' + lost }) };
  if (lost) return { ...say('anchor lost', []), note: lost };
  const mine = [...new Set(reds.filter((r) => owns(fault.caughtBy, r)).map(nameOf))];
  if (mine.length) return { ...say('caught', mine), ...(fault.pending && { note: 'drop its pending mark' }) };
  const out = say(fault.pending ? 'pending' : others.length ? 'by chance' : 'not caught');
  const own = known && !fault.caughtBy.startsWith('lint: ') && known.filter((k) => owns(fault.caughtBy, k));
  if (own && !own.length) out.note = 'no check of that name';
  else if (own && own.every((k) => k.red)) out.note = 'its check is red with no fault in';
  return out;
}

const STATUSES = ['caught', 'by chance', 'not caught', 'pending', 'anchor lost', 'live'];
function tally(verdicts) {
  const count = Object.fromEntries(STATUSES.map((s) => [s, verdicts.filter((v) => v.status === s).length]));
  return { count, ok: verdicts.every((v) => v.status === 'caught' || v.status === 'live') };
}

module.exports = { applyEdit, judge, tally };
