# Decisions - discoverability

The public, past-tense ledger of decisions about **how people and AI search find Evermist**: which
sites list it, what each listing carries, and what was ruled out. [architecture/listings.md](../architecture/listings.md) says what each listing needs now; this file says why it has that shape.

**One heading, a status, and at most a short paragraph.**

---

### Listings aim at AI search, not at the sites' own visitors · `SETTLED` (2026-10-26)
AI assistants recommend an app once several sources describe it the same way, and they read
catalog sites such as AlternativeTo and itch.io heavily. Each listing exists to be one more such
source. A listing's own audience and its reaction to it carry no weight in what the listing says.

### Every listing says plainly who Evermist is not for · `SETTLED` (2026-10-26)
Each description ends with "not a virtual tabletop: players don't connect to it, and it has no
tokens or dice". An AI answer that matches Evermist to a question about online play costs a
recommendation that fits nowhere, and the README's same line already did the matching well.

### AlternativeTo lists Evermist as an alternative to five apps · `SETTLED` (2026-10-26)
Dungeon Revealer, FreeVTT, Roll20, Foundry Virtual Tabletop and Owlbear Rodeo. An app with no
alternatives rarely appears in AlternativeTo's search, and "alternative to X" is the question its
pages answer. The free review queue was chosen over the paid priority review.

### The itch.io download is a link to GitHub's latest release · `SETTLED` (2026-10-26)
The page carries one external file, pointed at `releases/latest`, for Windows, macOS and Linux.
Uploading the installers to itch.io on every release, by hand or by `butler` in the release
workflow, was ruled out: it adds an API secret and a step that can fail, for no gain in search.
Installed copies update from GitHub either way.

### The itch.io AI disclosure marks code only · `SETTLED` (2026-10-26)
itch.io asks every project whether it holds generative-AI output. The answer is yes, for code.
Text & Dialog was judged excessive for the interface wording and the page text, and stays unticked.

### Posting on Reddit · `REJECTED` (2026-10-26)
Reddit is a source AI search quotes often, but the large D&D subreddits refuse self-promotion and
their communities react badly to AI-made work. A real user's mention does the same job and needs
no post.

### A landing page · `REOPENED` (2026-11-09, was PARKED 2026-10-26; BACKLOG 289)
A one-page site on GitHub Pages would give Evermist a home Google trusts more, and it would open
Google Search Console to show which searches find it. Parked until GitHub and the listings have
had a few weeks to show how far they reach on their own.
Unparked on 2026-11-09 as a one-page home on a domain the project owns, carrying the privacy policy.
The privacy policy was then needed to clear Google's unverified-app warning; that warning is gone without it (see "Drive sign-in ships without brand verification" in storage-and-packaging.md).

### The home page, as built · `SETTLED` (2026-11-28; BACKLOG 289)
`site/` holds the built static page: English, Russian, privacy in both, 404, sitemap, robots, two link-preview
pictures, self-served fonts and a copy of the app's fog shaders in `site/app/`, so the page's fog is the app's. The
pipeline that builds it stays off the repo. The release workflow publishes `site/` to GitHub Pages from the landed
`main` commit, only when a change touched it. It serves at `hinnful.github.io/Evermist`, and its canonical, sitemap and
link-preview addresses point there until a domain is chosen. is-a.dev refuses gaming sites and AI-written requests, and
js.org takes only JavaScript-ecosystem projects, so neither free subdomain fits; Search Console and the brand review for
Drive sync follow the domain.

### The home page on a phone · `SETTLED` (2026-11-28)
- TV over laptop, stacked.
- App pictures show whole in their own proportions with an enlarge mark in the corner; the mark takes no taps, a tap
  opens the picture large. Replaces "cropped large"; whole with no mark and a 4:3 crop were rejected.
- The fog switch and the potion shelf fold under a chevron in the top-right corner, in one row with EN/RU (EN/RU moved
  left). The chevron stays while the page scrolls, EN/RU scrolls away. Open, it drops the switch and shelf in one column
  of equal widths; a gold badge counts potions found, and a potion found while shut flies into it. Replaces "the fog
  switch sits beside EN/RU"; a side rail (covers line ends) and a bottom row like the desktop dock were rejected.
- A still finger on the fog clears a growing circle with a vibration per step; a moving finger brushes.
- A bottom pill says to hold a finger on the fog, until the first hold.
- Only the potions line is a gold hint; other side lines are plain text.
- The download button keeps "Windows".
- No backdrop blur.
- Every text sits on its capital-height centre.

### The phone feature showcase is a carousel · `SETTLED` (2026-11-28)
The row of feature pills became a carousel: icon and name above the picture, arrows at its sides, dots under it, a
sideways swipe. It still steps by itself until the visitor picks. The name and caption hold the height of their longest
text so the picture never shifts. A stacked list of all six and a scroll row with a fade and arrow hint were rejected.
Desktop keeps its pills.

### Any home-page picture opens large on a click, at every width · `SETTLED` (2026-11-28)
It was phone only, and the table photo and the fog-theme TV never opened. Background photos behind text stay unclickable.

### An open FAQ answer folds on a click anywhere in it, except on a link · `SETTLED` (2026-11-28)
The whole card lights while pressed and goes dark if the press turns into a scroll. The browser's own tap flash is off site-wide.

### Potions hide beside their section's text column · `SETTLED` (2026-11-28)
Each hides in the nearest full fog next to the text column, not at the screen's edge: on a 2560px screen they sat 650px
from the text and could not be found.

### The home page paints its first screen before the fog · `SETTLED` (2026-11-28)
Fogged sections stay hidden until the fog draws its first frame, with an 8-second fallback that shows them anyway. Only
the first fog theme compiles before that frame, and the potion search and picture-edge masks were made cheap: on a phone
the first frame came at about 0.5 s instead of 1.3 s. The hidden sections now sit under a splash
(see "A splash covers the home page until its fog draws"); the first program is lighter still. The effects and notes clips load only when played on screen, and
the other fog-theme pictures once their row nears: a phone's first load fell from about 5.2 MB to 2.3 MB.

### The home page's clips ship in git; the 404 resolves from the root · `SETTLED` (2026-11-28)
`.gitignore` ignores every `*.mp4` and now excepts `site/img/**/*.mp4`; the three clips were missing from the live page
because of that rule. Pages serves the 404 at any missing path however deep, so its links resolve from the site's root.

### Google's brand review needs the account's root domain; the site stays at /Evermist/ · `SETTLED` (2026-11-29)
Google's brand review requires Search Console ownership of the top private domain. For `hinnful.github.io/Evermist/`
that is `hinnful.github.io` itself: the URL-prefix property for `/Evermist/` is not enough, and the root answers 404
because GitHub serves it only from a repo named `hinnful.github.io`. The review reported "home page unresponsive" and
"not registered to you" while the page answered 200 in 0.6 s. Moving the site into that repo was rejected on product
grounds: the address would lose the word Evermist. A paid domain is declined for now. The privacy policy gained a
"Google user data" section (what is accessed, used, stored, shared, kept and deleted, the Limited Use line, the publisher)
because the review found it did not have sufficient content.

### The home page's fog redraws its clearing only on change · `SETTLED` (2026-11-30)
The page keeps the app's fog shader, but it reads the clearing from three page-sized pictures at half the page's
sharpness, redrawn only for the rows the fog covers and only when a section moves, a room changes state, Reveal all
spreads or the page resizes; a brush stroke redraws the rows near it. Working the clearing out per pixel every frame
lagged integrated graphics and a Mac. The shader reads the pictures through a smooth cubic, and a room that is
opening still works out its reveal clock and rank per pixel. Rejected: a mask at a quarter of the page's sharpness
(steps on edges), one at full sharpness (over 100 MB of video memory on a tall page), and reading the opening room's
number from the picture (steps between two rooms opening side by side).

### The brush's clearing is plain alpha bytes, with no canvas · `SETTLED` (2026-11-30)
The brush's clearing is kept as alpha bytes at a quarter of the page's sharpness and uploaded to the fog as an alpha
texture; there is no brush canvas. The fog reads the brush on every pointer move, and each canvas read-back stalled a busy
page for 10-200 ms, so a weak laptop lagged on the first click. This replaces the brush's canvas in the entry above.

### The home page's first screen is fixed in the HTML · `SETTLED` (2026-11-30)
The fixed look (hero layout and night-sky classes, the star tile) is written into the `<html>` tag, the download button's
system name is set by a small inline script that runs before the large scripts, pictures below the first screen load
lazily and the hero photo loads at high priority. On a slow line the first screen used to re-lay itself and the button
changed its label about two seconds in.

### The home page's start-up pictures are files, not worked out on load · `SETTLED` (2026-11-30)
`tools/bake-site-edges.js` bakes the pictures' cloudy edge masks into `site/img/edge/e<n>-<thin>.png` (pictures 1-16,
wide and thin edge); the fog's cloud frame and the night-sky star tile are baked once into `site/img/bg/`. Working them
out on load held a weak laptop's page for seconds. The cloud picture is preloaded in both pages' head; if it fails to
load, the page works the clouds out as before. SUPERSEDED (2026-12-08, see "The fog's full programs build one at a time, in the visitor's pauses"): a potion's theme
once compiled only when poured, and the pour waited up to 1.5 s for it.
The fog's two start programs (the clearing masks and the current theme) are handed to the driver at once and not
queried until the browser reports them done (`KHR_parallel_shader_compile`); querying early blocked the page until a
compile ended, and a browser without the extension still blocks. The fog's WebGL context is made by a small script in
each page's head one frame after the first paint, so the graphics set-up (over a second on a weak laptop) overlaps the
download; `sf-app.js` takes the canvas and context over (`window.FOG_GL`) or makes its own if the head's has not run.
The cloud picture's preload is fetched at high priority.

### The home page's fog draws less while nothing happens, and steps down on a slow machine · `SETTLED` (2026-11-30)
While only the clouds' drift changes, the fog draws 30 times a second; a scroll, a room opening, Reveal all, the brush
and a pour draw every frame. The drift is slow, and a laptop's graphics chip gets half its time back, more on a 120 Hz
screen. When a second of frames runs long (a middle frame over 25 ms and over 1.5x the screen's own frame, or under 8
frames), the fog steps down its sharpness: the page's own up to 1.25, then 1, .75, .5, stretched to the screen; past the
last step its clouds stand still. The lowest step's look was approved from a screenshot of the four steps. Rejected:
stepping back up in a visit, because the fog would flicker between sharpness steps. A frame of several seconds counts
as long too: a gap over 2.5 s was once skipped, so a machine that slow never stepped down (found when the weak-machine
check hung at full sharpness). Only the gap of a hidden tab is skipped; judging restarts when the tab is shown again.

### The home page's scroll on the weak CI machine stays as it is · `SETTLED` (2026-12-09; BACKLOG 338)
With motion on, the weak-machine check scrolls at about 16-24 fps with 47-117 freezes while rooms open, against 27-36 fps
when rooms open at once; run-to-run noise is about 5 fps. The DM checked the page on a real weak laptop and it runs well
there, so the room opening stays as it is and the item is closed. Tried, each over two CI runs, none beyond noise:
rooms dissolving whole instead of opening with their front once the fog has stepped down; the fog skipping ground that
is clear while a room opens; an opening room drawn 30 times a second after a step down. A CPU profile of the scroll
showed little page JavaScript: the time goes to the browser's own drawing without a graphics chip. Rejected without a
build: rooms reached by the scroll appearing at once on a machine that stepped down (shown on a live board), since a
real weak laptop does not need it. The weak-machine check's scroll figure is not a target on its own.

### `site/` is the only source of the home page · `SETTLED` (2026-11-30)
`site/` is edited directly. The private build pipeline kept as an archive lags the live pages (the phone round's
sources were lost with a deleted worktree), so rebuilding `site/` from it would roll back live fixes.

### Performance is measured only in a capped sandbox · `SETTLED` (2026-11-30)
The rule is in `.claude/rules/process.md`.

### Home page speed is checked on a weak CI machine · `SETTLED` (2026-11-30)
The manual workflow `.github/workflows/site-check.yml` ("Home page on a weak machine") opens the home page (live, or a
branch's `site/`) in Chrome and Edge on a Windows CI machine with no graphics chip, so the fog compiles through Windows'
own shader compiler and draws in software, over a 10 Mbit line, with motion on (see "The weak-machine check measures
with motion on"). `tools/site-check.js` reports when the page shows, when
the fog appears, freezes on the first click and the brush, frame rates and a filmstrip. Its frame rates do not stand for
real hardware; its times to show and its freezes do. Rejected: measuring on the DM's machine, and relying only on family
laptops. Claude starts a run without a yes, like any check that ships nothing. The check logs each phase, caps every browser call, gives each
browser 6 minutes (`LIMIT_MIN`) inside a 7-minute step, and always writes its report with how far it got. `sf-app.js` sets `fog:*` performance marks
(early-context, script, context, compiling, clouds, programs, first-frame) and the report lists them as "Fog start
steps", so it names what the wait before the fog is made of.

### A separate repository at the github.io root for the home page's icon and site name · `REJECTED` (2026-11-30)
Google shows a globe icon and "GitHub Pages documentation" for the home page because it takes both from the host
root, which is a 404. A user-site repository would fix it. Rejected on product grounds: an extra repository is
clutter on the project's GitHub. It stays rejected until the page has its own domain.

### Search work for general phrases such as "dnd map on tv" · `PARKED` (2026-11-30)
Wanted later; it is slow and hard. Not on the backlog until it is picked up.

### Promotion practices: posts, videos, Discord, Steam, tip jars · `REJECTED` (2026-12-03)
Rejected on product grounds. Random tables and smart lights came up in the same research and were not taken up.

### Listings open with what the app is, with five stills from the README clips · `SETTLED` (2026-12-04)
itch.io and AlternativeTo open with what the app is, following the README's opening. Their five screenshots are PNG stills from the README clips: reveal, Fire theme, fight with turn order, effects, snow. Texts and stills are prepared here and pasted by hand by the repo owner. See [architecture/listings.md](../architecture/listings.md).

### The home page gained a Weather feature tab; the Trash and the laptop figures stay as they were · `SETTLED` (2026-12-04)
`site/` gained a "Weather and time of day" tab with a TV-only clip; the effects line names seven effects, from fire to a poison cloud, prep mentions Ctrl+F search, the fight section mentions the Bestiary and the download block the example adventure. The Trash stays off the page: it is not a reason to download. The FAQ's laptop line is unchanged, since new figures need a capped weak-machine measurement.

### A splash covers the home page until its fog draws · `SETTLED` (2026-12-08; BACKLOG 325, 326)
On every machine, a fast one included (it melts away in about 0.3 s): a still frame of the page's own fog
(`site/img/bg/fog-still.jpg`, every section fogged, 1920x1080, baked by `tools/bake-site-fog-still.js` in capped
headless Chromium), the logo and a loading bar. The bar follows the `fog:*` start marks, creeps to 90 % until the first
frame, then runs out in 150 ms. The still then melts away in patches over 1.8 s, drawn with 2D canvas over a coarse noise
field: a second WebGL context costs a weak laptop its set-up. Reduced motion gets a 0.3 s fade; no WebGL leaves it as soon
as the head's early context reports none; `<noscript>` hides it. Mark `splash:gone` is in the site-check report. A
finished page looks better than text arriving seconds before its fog. The bar moves 8 times a second by a compositor
transform: drawing it every frame took processor time from the fog's build on a machine that draws in software. Rejected
on the DM's boards: a logo splash on the night sky, the fog parting from the centre, the fog blown away sideways, and no
splash with only a lighter program.

### The fog's first program is a light Default · `SETTLED` (2026-12-08)
It leaves out the opening room's clock and the pour, which draw nothing at rest, so the look is unchanged; the full
Default builds afterwards. On the weak CI machine the first program builds in 1.7-2.2 s against 2.7-3.2 s (run
48079113224, beside the live site): the fog is ready 0.5 s (Chrome) to 1.4 s (Edge) sooner. A room revealed before the
full Default exists waits for it, then opens with its own animation. Each new program first draws once into a 1x1 target
and what waits on it starts a frame later: a program's first draw makes ANGLE on Windows finish a shader variant and
holds that frame.

### The fog's full programs build one at a time, in the visitor's pauses · `SETTLED` (2026-12-08)
Default, then blood, toxic, ice, fire, each only 200 ms after the last pointer, wheel, key, touch or scroll input, since a
build handed to the driver cannot be stopped. A pour or a room the visitor asks for starts its own build at once. On the
weak CI machine (run 48057840548) scroll and brush run as without a build, and all four themes are ready about 1.5
minutes after load. Rejected: lighter theme programs (they drop the room-opening clock and bring back the steps between
neighbouring rooms, a look rejected 2026-11-30), and building all four right after load without waiting for pauses.

### A potion found before its theme is built waits on its shelf slot · `SETTLED` (2026-12-08)
The bottle is grey and dim, ignores hover, shows a progress cursor and no gold "poured" frame, while its colour rises
from the bottom (clip-path to 86 % over about 4 s). When the theme is ready it pops back to colour and the fog pours from
the shelf slot (from the find spot when the dock is folded, on a phone). Rejected on the DM's boards: a running ring, a
filling ring, a glowing bottle (reads as "click me", not "loading"), bubbles, a sheen, dots.

### The weak-machine check measures with motion on · `SETTLED` (2026-12-08; BACKLOG 337)
The Windows CI machine behind `site-check.yml` runs Windows Server, which ships with animations off; the browser reports
that as reduced motion, and the home page then keeps its fog still, opens rooms at once and only fades the splash.
`tools/site-check.js` sets normal motion through `Emulation.setEmulatedMedia` before the page loads and reports it in a
Motion row: a visitor's laptop has motion on, and reduced motion is the same drawing with less animation, so never the
heavier case. Rejected: a standing second pass with reduced motion. Every run before 2026-12-08, except the acceptance
runs for the splash and the program changes, measured a still fog. Side by side on the live site (run 48095454157 with
motion, 48095462574 still, one run each; Chrome and Edge ranges): the splash leaves 2.6-3.3 s later; loading freezes
total 4.7-6.0 s against 2.1-3.6 s; the first click on the fog runs 46 fps with 6-9 freezes against 61 fps with none; the
brush 29-34 fps against 51; the scroll 20 fps with 62-71 freezes up to 333 ms against 50 fps with 3-5. Idle is the same,
62 fps. Motion adds the splash melt and rooms opening with their animation as the page scrolls, so the still fog left
those out.
