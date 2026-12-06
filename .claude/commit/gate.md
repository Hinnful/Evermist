## Step 2 - The gate

One script, the release gate's checks on the working files:

```
node .claude/commit/gateStamp.js
```

It runs `npm test` (which regenerates the gitignored What's new list first), `npm run lint`, the size guards
(`tools/check-guards.js`), the components page (`tools/specimen.html` through `board-check`, every component in every
variant and state) and the rig's blocker set at low priority, in about four minutes, and prints each step's time. A
clean run stamps the app's files, and `ship.js` refuses a release whose files changed since. CI runs the same set
again on the packaged app and on every platform; the local run exists because a red found here costs about four minutes
and a red found there costs a whole gate. The house rules on comments, file size, the module maps and the public docs
are tests, so a red here can be one of those; its message says what to fix.

**BLOCK on red.** Report which check failed and what it said. Do not set the version and do not
write notes. Fix it and run the script again; a fault on the components page is fixed in its component.

**Never verify by eye what a check can drive.** Look, feel and performance are the DM's call.
Correctness is yours.
