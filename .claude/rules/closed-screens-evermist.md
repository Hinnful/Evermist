---
paths:
  - "index.html"
  - "stage.html"
  - "splash.html"
  - "src/**"
  - "closed-screens/**"
---

# Closed screens in Evermist

What [closed-screens.md](closed-screens.md) leaves to the project. That file is Playbook's and is never edited here; "the owner" in it is the DM.

- **To see what the library has**: `grep -n "^  [a-zA-Z]*[:(]\|^kit\." src/kit/*.js`, and the catalogue (`npm start catalog`) shows each part. How a part is
  added: `src/kit/CLAUDE.md`.
- **A new screen is a file of `src/pages/`**; an old one stays where its subsystem keeps it. `index.html` holds an empty `<div id="…"></div>` for it and
  its `<script src>`.
- **`npm test` runs the ban and the contrast test**; `node closed-screens/check.mjs` runs the ban alone.
- **Code with no page stands in `electron/`**, never in `src/` under an entry of `noPage`.
- **A change of the ban never travels inside another change.**
