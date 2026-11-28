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
BACKLOG 276 (Google's unverified-app warning) can only close with a privacy policy on a proven domain.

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
- App pictures cropped large; a tap opens the whole picture.
- The fog switch sits beside EN/RU.
- A still finger on the fog clears a growing circle with a vibration per step; a moving finger brushes.
- A bottom pill says to hold a finger on the fog, until the first hold.
- Only the potions line is a gold hint; other side lines are plain text.
- The download button keeps "Windows".
- No backdrop blur.
- Every text sits on its capital-height centre.
