# Decisions

The map of the ledger of settled calls: what was tried, what was rejected, what was reverted, and
why. Each subsystem keeps its entries in one file in [decisions/](decisions/), live entries first and
the ones no longer current under `## History` at its end. Before changing code, find its row in the
table below and read both files it names; before deciding, or re-proposing, anything, read the topic's
file. A new entry goes there too.

This file is written in the **past tense**: what was built, what was tried, what was rejected.
Rules live in [CLAUDE.md](../CLAUDE.md), how the app works in
[ARCHITECTURE.md](ARCHITECTURE.md), and what the product is and will never be in
[PRODUCT.md](PRODUCT.md). A scope call or a positioning statement belongs there, not here.

**Status tags:** `SETTLED` (this is the shape, don't redesign it) · `REJECTED` (built or
proposed, then killed) · `REVERTED` (shipped, then taken back out) · `PARKED` (wanted,
deferred) · `WON'T FIX` (real, deliberately not fixed) · `SHIPPED` (landed in a named
version) · `REOPENED` (closed once, now live again). A guard rejects an entry with no tag.

**Adding an entry:** one heading, a status, and at most a short paragraph. If an entry needs
more than that, the excess belongs in the commit message.

**Write about the DECISION, never about the people.** This file is public. No "the user", no
"he/she said", no "I recommended", no quoted remarks from a chat log. Those read as leaked
internal notes about a named person, and the attribution carries no information anyway: what
a future reader needs is what was decided and why it held, not who said it. Write
"rejected on product grounds: …", not "he rejected it because …". Where a decision came from
someone's judgement rather than a measurement, say that impersonally ("judged not worth the
cost") and move on.

---

## Where to read before changing code

Every `src/` folder sits in exactly one row. A file named in another row belongs to that row instead.

| Code | How it works now | Why it is this shape |
|---|---|---|
| `src/combat/`, `electron/statBlockFetch.js`, `electron/pageKind.js` | [fight-table.md](architecture/fight-table.md) | [combat.md](decisions/combat.md) |
| `src/spells/` | [spell-book.md](architecture/spell-book.md) | [combat.md](decisions/combat.md) |
| `src/world/`, `src/notes/`, `src/search/` | [ARCHITECTURE.md](ARCHITECTURE.md) | [campaigns.md](decisions/campaigns.md) |
| `src/ui/`, `src/i18n/`, `src/cursor/`, `splash.html` | [hints.md](architecture/hints.md), [interface-language.md](architecture/interface-language.md), [pointer-companion.md](architecture/pointer-companion.md), [ARCHITECTURE.md](ARCHITECTURE.md) | [interface.md](decisions/interface.md) |
| `src/css/`, `src/ui/components.js`, `src/ui/motion.js`, `src/ui/motionPlan.js`, `tools/catalog.html`, `tools/catalog/`, `tools/board-check.js` | [design-system.md](../.claude/rules/design-system.md), [src/css/CLAUDE.md](../src/css/CLAUDE.md) | [look.md](decisions/look.md) |
| `src/gallery/`, `src/ui/music.js`, `src/ui/musicDownload.js`, `src/ui/musicGroups.js`, `src/ui/musicPlan.js`, `src/ui/soundboard.js`, `src/ui/soundList.js`, `src/ui/libraryList.js`, `src/ui/libraryPlan.js`, `electron/music.js`, `electron/musicHashes.js`, `electron/sounds.js`, `electron/soundFiles.js`, `tools/fetch-ytdlp.js` | [ARCHITECTURE.md](ARCHITECTURE.md) | [libraries.md](decisions/libraries.md) |
| `src/mcp/`, `electron/mcpBridge.js`, `electron/mcpConfig.js`, `electron/mcpShim.js` | [claude-connection.md](architecture/claude-connection.md) | [claude-connection.md](decisions/claude-connection.md) |
| `src/shapes/`, `src/rooms/`, `src/ui/editRow.js`, `src/ui/editRowPane.js` | [rooms.md](architecture/rooms.md) | [rooms-and-room-card.md](decisions/rooms-and-room-card.md) |
| `src/rooms/vttPlan.js`, `src/rooms/vttHoles.js`, `src/rooms/floorPlan.js`, `src/shapes/doorGeometry.js`, `electron/floorPlan.js` | [rooms.md](architecture/rooms.md) | [floor-plan.md](decisions/floor-plan.md) |
| `src/render/effects.js`, `src/render/effectFlame.js`, `src/render/effectBolts.js`, `src/render/effectCloud.js`, `src/render/effectMaterials.js`, `src/render/effectShaderKinds.js`, `src/render/effectTemplate.js`, `src/render/effectTemplateUniforms.js`, `src/render/effectKinds/`, `src/ui/effectsRow.js`, `src/ui/effectsTool.js`, `src/ui/effectPopup.js`, `src/ui/effectPickerPlan.js` | [sync.md](architecture/sync.md), [rooms.md](architecture/rooms.md) | [map-effects.md](decisions/map-effects.md) |
| `src/content/`, `electron/pdfText.js` | [module-text.md](architecture/module-text.md) | [module-text.md](decisions/module-text.md) |
| `src/render/video.js`, `src/render/videoDiag.js`, `electron/videoFiles.js` | [animated-maps.md](architecture/animated-maps.md) | [video.md](decisions/video.md) |
| `src/player/`, `src/ui/seatAlignment.js`, `stage.html`, `electron/displays.js`, `electron/tvSize.js` | [sync.md](architecture/sync.md), [two-maps.md](architecture/two-maps.md) | [player-sync.md](decisions/player-sync.md) |
| `src/fog/`, `src/render/` | [fog.md](architecture/fog.md), [render-loop.md](architecture/render-loop.md), [weather.md](architecture/weather.md) | [rendering-and-fog.md](decisions/rendering-and-fog.md) |
| `src/scenes/`, `electron/`, `main.js`, `preload.js`, `src/ui/updater.js` | [export-import.md](architecture/export-import.md), [drive-sync.md](architecture/drive-sync.md), [map-folders.md](architecture/map-folders.md) | [storage-and-packaging.md](decisions/storage-and-packaging.md) |
| `.github/workflows/`, `tools/check-release.js`, `tools/check-update-metadata.js`, `tools/ci-jobs.js`, `tools/release-page.js`, `tools/build-changelog.js`, `tools/release-notes.js`, `tools/rollback.js` | [releases.md](architecture/releases.md) | [storage-and-packaging.md](decisions/storage-and-packaging.md) |
| `src/dev/`, `tools/rig/`, `test/` | [testing.md](architecture/testing.md) | [testing-and-the-rig.md](decisions/testing-and-the-rig.md) |
| `src/state.js`, `src/undo.js`, `index.html` | [module-map.md](architecture/module-map.md), [ARCHITECTURE.md](ARCHITECTURE.md) | [docs-and-guards.md](decisions/docs-and-guards.md) |
| `site/` | [listings.md](architecture/listings.md) | [discoverability.md](decisions/discoverability.md) |

## Topics with no code of their own

- [process.md](decisions/process.md) - how work on Evermist runs: the slash commands, the builder and the other agents, and what CI took over.
- [docs-and-guards.md](decisions/docs-and-guards.md) - the repo's docs, rules and the guard hooks in `.claude/hooks/` that enforce them.
- [discoverability.md](decisions/discoverability.md) - which sites list Evermist, what each listing says, and the home page.
- [positioning.md](decisions/positioning.md) - where Evermist draws its line against virtual tabletops.
- [corrections.md](decisions/corrections.md) - reasoning that turned out wrong in a way that would repeat.
- [audit-misses.md](decisions/audit-misses.md) - what the DM found after an interface audit said it was done, and what catches each now.
