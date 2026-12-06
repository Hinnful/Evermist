# Audit misses

What the DM found after an audit said the interface was done, and what catches it now, if anything
(`.claude/rules/process.md`, "Proving it works"). A step that shows up here twice is not working.

The sweeps first named here (`design-sweep`, `lib.hoverSweep`, `lib.shiftSweep`, `lib.surfaceSweep` and the
inventory) were deleted when the components took over the look. What exists now: `board-check` runs
`lib.alignSweep` and `lib.inkSweep` over the components page (`tools/specimen.html`) and over mockup boards; every
rig run carries `tools/rig/look.js`, whose `LOOK:` lines name cut text, a surface at the window's edge, a covered
control and a `<button>` or `<input>` with no component, only on screens that run opens, and never fail it.

## 2026-11-23, after the design-system audit

The audit compared 12 screens at rest with the previous release and ran the alignment sweep. It opened no
pop-up, menu or row state, and read whole screens at a quarter size.

| Finding | Should have caught it | Caught now by |
|---|---|---|
| Right-click menus outside the fight table 1.2x smaller | Opening every menu | No automatic check. Every menu wears the one Menu component (`design-system.md`, "Atoms"), so one size is drawn, not measured |
| Plate swallowed by a hovered fight row | Hover state | No automatic check performs hover |
| Open Bestiary row loses its tint under the pointer | Hover over a state | No automatic check performs hover |
| CR plate merges with a ticked row | Ticked state | No automatic check |
| Checkbox jumps 3px when ticked | A state change | No automatic check |
| Filters: native scrollbar, native range select | Opening every pop-up | No automatic check; `base.css` styles the one scrollbar (a fix, not a check) |
| Text against the select's sides | Padding inside controls | No automatic check |
| Filters' two secondary buttons side by side; a line over "Save" in the legend; the source tag's height | Reading close-ups against the rules | The outside reviewer, an audit step done by hand |

## 2026-11-23, after the first round of fixes

| Finding | Should have caught it | Caught now by |
|---|---|---|
| The range filter's open list is the browser's own | Opening the list | No automatic check |
| Text against the select's sides | Padding inside controls | No automatic check |
| The source tag on the baseline reads low | Reading close-ups against the rules | The outside reviewer; the rule now names the tag's centring |
| A trashed sound's name cut at the bottom, on the audit's own close-up | The clip check, which looked only at cap-trimmed text | `look.js` names vertically cut text as a `LOOK:` line, on screens a rig run opens; it fails nothing |

The first inventory run then found what no one had reported: 70 rows off on surfaces the sweep had never opened,
and the outside reviewers found the cap trim cutting the tails of у and р in every search and filter field. The
clip check that caught those left with `lib.surfaceSweep`; `look.js`'s cut-text line is the nearest check now.

## 2026-11-23, BACKLOG 311 and 312

| Finding | Should have caught it | Now caught by |
|---|---|---|
| The CR badge's hover, the item's first line, never performed | A check written from the item's words, run with real input | `guard-builder.js` `Accept:`, `ship.js --accept` |
| 312's new-action placeholder reported as passed, never exercised | Re-checking each DoD line against the builder's report | `ship.js --accept` marks per line |

## 2026-11-24, the vertical-alignment bug, again

| Finding | Should have caught it | Now caught by |
|---|---|---|
| Small texts 3.6px below the buttons in a head with a big title; the crumbs' › 2px low; 13 more rows | An alignment check measuring what the eye sees | `lib.alignSweep` (every item on the row's centre line: capitals, ink, box), run by `board-check` on the components page and mockup boards only; app windows are no longer swept |
