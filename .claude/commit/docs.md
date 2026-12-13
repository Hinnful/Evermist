## Step 4 - File what the work settled

Everything here describes CODE, so it is true the moment the code is written. Check each
destination, skip any that has nothing, never manufacture an entry. `npm test` holds the shape
rules for all of them, so a red test names the fix.

**A settled call → one of three ledgers.** Anything the session decided rather than deferred: an
approach built then rejected, something reverted, a design settled so it stops being re-litigated.
The destination follows the question it answers:

- *Why is the code, or the repo's tooling, this shape?* → the file `docs/DECISIONS.md`'s table names for the
  code the change touched; a new topic gets a file and a line there. Past tense.
- *What is the product, what will it never do?* → `docs/PRODUCT.md`. Declarative.
- *Why does the working process have this shape?* → `docs/decisions/process.md`. Past tense.
- *How does the process run now?* → `.claude/rules/process.md`, rules only and under 200 lines;
  how the pipeline and `/release` run → `docs/architecture/releases.md`. Present tense.

One heading, a status tag from the file's own vocabulary, at most a short paragraph. `npm test`
(`test/houseRules.test.js`) rejects an untagged entry and one over 14 lines. A style preference is a rule, and rules go to
`CLAUDE.md` or `PRODUCT.md`.

**An entry that changes or reverses an earlier one marks the earlier one in place**: retag it (`REVERTED`,
`REOPENED`) or add a one-line pointer to the new entry, so no superseded entry reads as current.

**Write about the decision, never about the people.** The repo is public. A phrase that reports
who said, asked, ruled or recommended something, and a verbatim chat quote, read as leaked notes about
a named person. Write "rejected on product grounds: …" instead. The same rule holds in
`ARCHITECTURE.md` and `CLAUDE.md`; `test/houseRules.test.js` refuses the usual phrases in every doc.

**Changed behaviour → the subsystem's file in `docs/architecture/`** (listed in `docs/ARCHITECTURE.md`).
A changed subsystem, or a description there this change made wrong. A bug fix that preserves behaviour needs no edit. A new, moved or renamed module
fails `npm test` until both module maps and the skill trigger map name it.

**A spent spec → deleted.** If this chunk came from a spec file in `specsDir` (`.claude/harness.json`), delete it.
If only half of it shipped, leave the file and say so.

**This step asks nothing.** Report what you filed in a line or two.
