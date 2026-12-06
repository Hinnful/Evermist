#!/usr/bin/env node
'use strict';

/*
 * Records when the DM last wrote, for ship.js's yes-check: notes shown to the DM only count as
 * approved by a message that arrives after they passed check-notes.js. A message that asks to commit
 * also leaves `commit-asked`, which guard-commit.js reads.
 *
 * UserPromptSubmit; fail-open on any internal error.
 */

const fs = require('fs');
const path = require('path');
const { readStdin, ROOT } = require('./guard-lib');
const { runDir, sessionIds, isFromDm } = require('../commit/shipRules');
const { runRoot } = require('../commit/runRoot');

// Asks to commit: /commit, or a verb that orders a commit or a push, not negated. Talk ABOUT commits
// ("a commit happens only when I ask") names the noun alone and does not count.
const ASK = /(?:^|[^\p{L}])(?<!не\s)(?:\/commit\b|закоммит\p{L}*|коммит(?:ь|ни|им|ите)(?![\p{L}])|запуш\p{L}*|пуш(?:ь|ни|им)(?![\p{L}])|отправ(?:ь|ляй|им|ляем|ьте)(?![\p{L}])|(?:давай|делай|сделай|пора)\s+(?:\p{L}+\s+)?коммит|(?:commit|ship|push)\s+(?:it|this|that)\b)/iu;
const asksToCommit = (prompt) => typeof prompt === 'string' && ASK.test(prompt);

function main() {
  const p = readStdin();
  if (!isFromDm(p.prompt)) return;
  const now = new Date().toISOString();
  for (const id of sessionIds(p, process.env)) {
    fs.mkdirSync(runDir(runRoot(p.cwd) || ROOT, id), { recursive: true });
    fs.writeFileSync(path.join(runDir(runRoot(p.cwd) || ROOT, id), 'last-user-message'), now + '\n');
    if (asksToCommit(p.prompt)) fs.writeFileSync(path.join(runDir(runRoot(p.cwd) || ROOT, id), 'commit-asked'), now + '\n');
  }
}

if (require.main === module) {
  try {
    main();
  } catch {
    process.exit(0);
  }
}

module.exports = { asksToCommit };
