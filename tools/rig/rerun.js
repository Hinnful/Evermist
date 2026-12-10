'use strict';

// What one scenario's attempts add up to. Each attempt is `{ failed, booted }`; `booted` is false when the app never
// came up. A pass after a first attempt whose app never started is a pass: that failure says nothing about the app.
// A pass after any other failure is a flake, and a flake fails the run: a blocking check that fails while the app
// works is rewritten or deleted (docs/decisions/testing-and-the-rig.md), and a race in the app looks exactly like one.
function scenarioVerdict(attempts) {
  const last = attempts[attempts.length - 1];
  if (last.failed) return 'fail';
  if (attempts.length === 1) return 'pass';
  return attempts.slice(0, -1).every((a) => a.booted === false) ? 'pass' : 'flaky';
}

module.exports = { scenarioVerdict };
