#!/usr/bin/env node
'use strict';

/*
 * Ship guard - publishing goes through /release and nowhere else. Refuses a push, a merge of the
 * pull request, a new tag and a release edit typed into a shell.
 *
 * WHY A HOOK: ship.js pushes from inside node, which no hook sees, so every `git push` a model types
 * is by definition a way around the yes-check, the backlog check and the branch rules. The same
 * goes for tags and releases, which the release workflow alone creates.
 * /rollback runs through tools/rollback.js for the same reason.
 *
 * PreToolUse; exit 2 is the only channel that reaches the model. Fail-open on any internal error.
 */

const { readStdin, commandsIn } = require('./guard-lib');

const GH = /^gh\s+(?:(?:-R|--repo)\s+\S+\s+)?/;
// `git -C dir push` and `git -c k=v push` are still a push.
const GIT = /^git\s+(?:(?:-C|-c|--git-dir|--work-tree)\s+\S+\s+)*/;

const LIST_FLAGS = /^(?:-l|--list|-d|--delete|-v|--verify|--contains|--no-contains|--points-at|--merged|--no-merged|-n\d*|--sort(?:=.*)?|--format(?:=.*)?)$/;

// `git tag` lists, deletes and verifies freely; a name, or -a/-s/-f/-m/-u, makes a tag.
function makesTag(argv) {
  if (argv.some((a) => LIST_FLAGS.test(a))) return false;
  return argv.some((a) => !a.startsWith('-') || /^-[asfmu]/.test(a) || /^--(?:annotate|sign|force|message|local-user)/.test(a));
}

// A measurement branch ships and lands nothing: no workflow fires on it, so it needs no yes. Every refspec must
// name measure/** outright; a bare push or --all/--mirror/--tags could reach a release branch or a tag.
function measurePush(argv) {
  if (argv.some((a) => /^--(?:all|mirror|tags|follow-tags)$/.test(a))) return false;
  const specs = argv.filter((a) => !a.startsWith('-')).slice(1);
  return specs.length > 0 && specs.every((s) => /^(?:refs\/heads\/)?measure\/[\w./-]+$/.test(s.replace(/^\+/, '').split(':').pop()));
}

// What a single shell segment is refused for, or null.
function refusal(seg) {
  const git = seg.match(GIT);
  if (git) {
    const rest = seg.slice(git[0].length);
    if (/^push\b/.test(rest) && !measurePush(rest.slice(4).split(/\s+/).filter(Boolean))) return 'a git push';
    const tag = rest.match(/^tag\b\s*(.*)$/);
    if (tag && makesTag(tag[1].split(/\s+/).filter(Boolean))) return 'a new tag';
  }
  const gh = seg.match(GH);
  if (gh) {
    const rest = seg.slice(gh[0].length);
    if (/^pr\s+merge\b/.test(rest)) return 'a pull request merge';
    if (/^release\s+(?:create|edit|upload)\b/.test(rest)) return 'a release edit';
  }
  return null;
}

// ⚠ A RERUN HIDES A RED. A job GitHub never gave a machine may be rerun, at most twice per run. A job that ran and
// failed is rerun only once the DM asks for it after it failed: one was once called flaky, rerun green unasked, and
// shipped an autosave bug.
const rerunOf = (seg) => { const m = seg.match(GH); const r = m && seg.slice(m[0].length).match(/^run\s+rerun\s+(\d+)/); return r ? r[1] : null; };
const FAILED = ['failure', 'cancelled', 'timed_out'];
// land runs on every result and goes red with steps when a leg never started, so the jobs after the check never count.
const { TAIL } = require('../../tools/check-gate-jobs.js');
function rerunVerdict(jobs, attempt, asked) {
  const ran = jobs.filter((j) => !TAIL.includes(j.name) && FAILED.includes(j.conclusion) && ((j.steps && j.steps.length) || j.runner_name));
  if (ran.length && asked) return null;
  if (ran.length) return 'a rerun of a job that ran and failed (' + ran.map((j) => j.name).join(', ') + '). It is a red: diagnose it, ' +
    'and rerun it only when the DM asks after it failed';
  if (attempt >= 3) return 'a third attempt of a run whose jobs never got a machine. Tell the DM GitHub has no runners';
  return null;
}
// The DM asks for a rerun: a message of theirs, not negated, names it ("перезапусти", "rerun").
const RERUN_ASK = /(?<!(?:^|[^\p{L}])(?:не|not|never|don['’]?t|do\s+not)\s+)(?:перезапус|перезапуст|rerun|re-run)/iu;
// A yes that opens the DM's reply ("Да", "Да, давай", "ok"), not followed by a negation.
const YES = /^\s*(?:да|ага|давай|ок|окей|yes|yep|ok|okay|sure)(?![\p{L}])(?![\s,.!]*(?:не|not|no)(?![\p{L}]))/iu;
// A reply that also says not to rerun ("Да, но не перезапускай").
const NO_RERUN = /(?:^|[^\p{L}])(?:не|not|never|don['’]?t|do\s+not)\s+(?:перезапус|перезапуст|rerun|re-run)/iu;
// Claude's own question proposing a rerun, as one sentence ending in "?"; a version number's dots stay inside it.
const proposesRerun = (text) => text.split(/(?<=[.!?])\s+|\n/).some((q) => /\?\s*$/.test(q) && RERUN_ASK.test(q));
// Whether the DM, after `sinceMs`, asks for a rerun: a message of theirs that names it, or a yes that answers the
// rerun question Claude asked just before it. Only a message the DM typed counts (`origin.kind` "human");
// notifications, subagents and Claude's own text never ask on their own.
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b && b.type === 'text').map((b) => b.text).join('\n') : '');
const ownText = (o) => textOf(o.message && o.message.content).replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '');
function ownerAskedRerun(lines, sinceMs) {
  let asked = '';
  for (const o of lines) {
    if (!o) continue;
    if (o.type === 'assistant') asked += '\n' + ownText(o);
    if (o.type !== 'user' || !o.origin || o.origin.kind !== 'human') continue;
    const said = ownText(o);
    if (Date.parse(o.timestamp) > sinceMs && (RERUN_ASK.test(said) || (YES.test(said) && !NO_RERUN.test(said) && proposesRerun(asked)))) return true;
    asked = '';
  }
  return false;
}
// The session's transcript, one record a line; unreadable, it holds no ask, so the rerun stays refused.
function transcriptLines(file) {
  try { return require('fs').readFileSync(file, 'utf8').split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }); } catch { return []; }
}
function rerunRefusal(command, transcript) {
  const ids = commandsIn(command).map((seg) => seg && rerunOf(seg)).filter(Boolean);
  for (const id of ids) {
    const { execFileSync } = require('child_process');
    const api = (route) => JSON.parse(execFileSync('gh', ['api', route], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000 }));
    const run = api('repos/{owner}/{repo}/actions/runs/' + id);
    const jobs = api('repos/{owner}/{repo}/actions/runs/' + id + '/attempts/' + run.run_attempt + '/jobs?per_page=100').jobs || [];
    const why = rerunVerdict(jobs, run.run_attempt, ownerAskedRerun(transcriptLines(transcript), Date.parse(run.updated_at)));
    if (why) return why;
  }
  return null;
}

function verdict(p) {
  const command = p && p.tool_input && p.tool_input.command;
  if (typeof command !== 'string') return null;
  for (const seg of commandsIn(command)) {
    const what = seg && refusal(seg);
    if (what) return what;
  }
  return null;
}

function main() {
  const p = readStdin();
  const rerun = typeof (p.tool_input && p.tool_input.command) === 'string' ? (() => { try { return rerunRefusal(p.tool_input.command, p.transcript_path); } catch { return null; } })() : null;
  if (rerun) {
    process.stderr.write('SHIP GUARD - refused: ' + rerun + '.\n\nA job GitHub never started (no steps, no runner) is rerun at most twice per run; a job that ran\nand failed only after the DM asks for a rerun (.claude/commit/release.md, "On red").\n');
    process.exit(2);
  }
  const what = verdict(p);
  if (!what) process.exit(0);
  process.stderr.write(
    'SHIP GUARD - refused: ' + what + '.\n\n' +
      'Nothing is pushed, merged, tagged or released by hand. /release does it: `node .claude/commit/ship.js`\n' +
      'pushes a release/** or change/** branch and opens the pull request, and the release workflow lands\n' +
      'main, tags and publishes once the gate is green. To pull a release back use /rollback, which runs\n' +
      'tools/rollback.js. If a push is truly needed outside both, say so and let the DM decide.\n'
  );
  process.exit(2);
}

if (require.main === module) {
  try {
    main();
  } catch {
    process.exit(0);
  }
}

module.exports = { verdict, makesTag, rerunOf, rerunVerdict, ownerAskedRerun };
