---
paths:
  - "index.html"
  - "splash.html"
  - "stage.html"
  - "src/**"
  - "closed-screens/**"
---

# Closed screens

**A screen is put together from the library and draws nothing of its own.** The library is `src/kit`; the screens are `index.html`, `splash.html`, `stage.html`, `src`, all but the library, and the app's
state and data live there with them. A screen says what is shown and what each press does; how it looks is the library's business alone. The ban,
`closed-screens/`, refuses the rest: an element, a style, a size or a colour of its own, a package that draws. There is no list of exceptions, and
no comment or annotation lifts it. The project's gate runs it with the contrast test.

## A screen lacks something

1. Look through the library for the same action or the same role; the line over each component says when it is used. The same action looks and
   behaves the same everywhere: use what is there.
2. Nothing there: **add it to the library first**, then use it on the screen. A component one screen uses is fine.
3. A component is the whole element with its behaviour, "a button with a list" and never a chevron to put beside a button. It is named for its
   role, not for the screen, and the line over it is its only description.
4. It takes words, facts and actions, **never a class, a style, a colour, a size or a space**. When two screens need two spacings, those are two
   roles, or one of the screens is wrong. No component before a screen needs it, no option that no screen passes.

A screen names an action. **The library never hands a screen an element, an event or a root**: it hands over words and facts.
`kit.view(place, { show, acts })` draws what `show()` answers, and `acts` names what each press does.

## The library

- **It knows nothing of the app**: no state, no storage, no file of a screen. What it needs is handed to it. It may call code of the app that only
  reckons, where the ban allows it.
- **One name, one component.** A second one under a taken name is refused, for it would take the first one's place without a word.
- **Numbers and colours stand in `src/kit/values.css` alone**; a look changes there in one line. A new colour joins the names the contrast test reads. A
  pair that fails is a wrong colour, never a wrong test.
- A style sheet names a role by a class, never an id.
- **The owner judges the look, on a mockup**: no test of beauty and no walk over the screens is written. What is tested is the ban, the contrast
  and the behaviour of the components, which the project writes for its own: what a press and a way back do.

## When the ban refuses

It names the file, the line and what was drawn there. The way out is always the library. Never reword the code until the check stops seeing it: a
name put together from pieces, code kept in a string, a type forced on a value are the same handmade element, hidden. If something seems
impossible to build this way, stop and bring it to the owner.

## Who is told

- **The library changed**: the release notes name each new or changed component and value in a line, by what the owner sees. A changed look is
  shown to the owner before the release.
- **The ban changed** (what is closed, `library` and `screens` in the settings, its place in the gate or the build): the owner is told first, in a line of
  its own, with the reason, and the change waits for the owner's yes. A screen that has moved joins `screens` without one.
- `outside`, `reckons` and `noPage` are a technical list that Claude keeps: what the ban cannot look into and what draws nothing. Whoever writes an entry has
  looked into the thing first. **A package that draws an interface goes into none of them**: the library draws. When there is no doing without one, ask the owner.
- `"apca": false` in `contrast` leaves the contrast test to WCAG alone: the owner's call too, printed at every run, never a way to turn a faint colour green.

## What is the core's

The ban, the contrast test and this text come from Playbook and are the same in every project; `closed-screens/core.json` says which version stands
here, and an edit of such a file is refused by name. What is this project's stands in `closed-screens/settings.json`, in the library and in rules of its
own beside this file. A change of the core is made in Playbook and comes here when the owner asks for an update (`/playbook:update-core`);
asking is the owner's yes to it.
