# The library

`src/kit/` is the one place that draws. Screens reach it by `kit` alone (`.claude/rules/closed-screens.md`); its other names (`ui…`, `_kit…`) are its
own. What a part may look like is in `.claude/rules/design-method.md` and `design-evermist.md`; which file holds what, `.claude/rules/modules.md`.

## A part

- **It is named for its role, never for a screen**, takes words, facts and acts, and answers a sealed part (`_kn`) or the few verbs a screen needs.
  The comment over it, at its builder and in its sheet, is its only description: what it is for, when it is used and what each option means.
- **It knows nothing of the app**: no creature, map, fight or record, no state, no storage, no id of a screen. What it needs is handed to it, or
  answered once through `kit.answers` (`frame.js`). It may call pure reckoning of the app (a `*Plan.js`, a geometry), which the ban decides.
- **One name, one part.** The ban refuses a second one under a taken name. `seal.js` loads last, and nobody adds to `kit` after it.
- **It hands back words and facts, never an element or an event.** Where a surface hangs from is a sealed place (`how.from`).
- A thing with a life of its own (a canvas, a typed text) is a mount: `_KIT_MOUNTS[name](el, tell)`, `data-mount` (`view.js`).
- The catalogue shows a part by calling it (`tools/catalog/samples.js`) under its Russian name (`tools/catalog/names.js`); a new one that
  others will look for gets both. Nothing there says how it is drawn.

## Its stylesheets

- **A number or a colour stands in `values.css` alone**; the ban refuses one anywhere else. Its first block is what many parts share, each value with what it is
  for; under it stand the measures one part takes for itself, by its name. Two parts that need one value share it; a new one is a last resort.
- **`primitives.css` lays everything**: a plate, a tag, a line, a stack, words, each once. `components.css` draws the components out of them: a
  selector joins the lists of its parts and names its steps, `--p-h: var(--h-control); --p-x: var(--sp-l)`. ⚠ A step does not reach what is
  inside (`inherits: false`), so a part of a component names its own.
- **A sheet names a role by a class, never an id.** One sheet a group of parts: `dock.css`, `list.css`, `table.css`, and so on.
- **The `<link>` order in `index.html` is the cascade**: `values.css`, `base.css`, `primitives.css`, `components.css`, then the rest. No `@import`,
  no style made by a script. ⚠ The one `@layer` is the board's: an important rule in a layer beats every important rule outside it.
- **A `body` class is a way the whole page is in** (`kit.mode`), and its overrides sit beside what they override.
- `splash.html` and `stage.html` link only the sheets they need.

## How it moves and answers

- **A surface opens and shuts only through `motion.js`**, and is hidden in the motion's `done`. A transition takes its time from the `--m-*` values
  (`test/kitRules.test.js`); the board's and the map's own glide aside.
- **A key heard on the whole page asks `uiTyping` first**, and Esc is answered only by the shared part of what it closes.
- A changed way to answer a press, a key or the wheel is a rule of `tools/catalog/behaviour.js` with its live example in
  `tools/catalog/stage*.js` and its steps in `tools/behaviour-check.js`.
