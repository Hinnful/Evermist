# Evermist's notes

What Evermist adds to the harness plugin's notes rules (`skills/release/notes.md`, which `/release` reads first). The
notes are a short message from whoever builds Evermist to a DM who just updated it, and they land on a public
release page for good. `check-notes.js` and CI read the four word blocks below; each must stay.

```
4.9.2 - Hints are no longer annoying
Hints now don't suggest things you've already done

* "Reveal part of the map" no longer shows on maps that already have something revealed
* Effects hint skips maps that already have effects
* After "Got it", the next hint now waits a minute
```

```
4.9.0 - Effects got their own button
Effects is now a separate mode next to Room

* E is the new hotkey for Effects
* Effects button is now blue while it's on. Toolbar border glows in the selected material's color
* Esc drops the current effect. Second Esc leaves Effects
```

## Evermist's words

- **The thing in the app, called by its name on screen.** "Show on TV now opens a window on Linux", never "On
  Linux desktops that ..., Show on TV now ...".
- **Plain words over exact ones.** "Groups now display maps inside them at high zoom-out", not "a group shows its
  first three maps as a fan of cards".
- **Never "it's X, not Y".** "The fog's look is now a theme" says it; adding "not colour settings" says it twice,
  and the DM refuses it.
- **Evermist's own vocabulary only.** An effect is an effect, never a burn or a flame. A room is a room. Nothing
  from a table, a session or a campaign enters the notes.
- **"Claude" never appears.** The feature is the "AI assistant"; `check-notes.js` refuses the name.
- **The DM's content stays out**: campaign, map, place and character names. A map used to find a bug is not a
  feature; describe its kind: "a map mixing caves with built rooms".

## The word blocks

`check-notes.js` refuses a sentence that opens with a word from this block, a condition or an instruction:

```never-open-with
on
in
when
if
with
after
before
while
once
whenever
drag
press
click
open
use
select
choose
turn
hold
go
```

Filler, refused anywhere:

```filler-words
as well
finally
delve
robust
seamless
```

Private words, refused anywhere. While the app is open, `check-notes.js` also refuses the group, map, road and fight
names in it; a false hit on a name goes in `allowed-names`.

```private-words
he
she
his
her
him
my
fixture
scenario
rig
guard hook
```

```allowed-names
```
