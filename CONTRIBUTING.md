# Contributing to Evermist

Thanks for trying Evermist. Feedback from real tables is the most useful thing you can send.

## Bugs and ideas

Open an [issue](../../issues/new/choose). There is a form for a bug and one for an idea, and a blank issue
works too. For a bug, the system and the Evermist version save a round of questions. If the bug happens
with one map or floor plan, attach the file.

Before you suggest a big feature, know what Evermist is for: it shows maps on a TV at a real table and helps the DM
prepare and run the session. It will never be a virtual tabletop with tokens or dice, and it never runs the game for
the DM.

## Code

Open an issue first and describe the change, so we agree on it before you write code.

Most of Evermist's code is written by Claude under the rules in [CLAUDE.md](CLAUDE.md), and a pull request
follows the same rules. Tests and checks don't run on a pull request from a fork. When a change is agreed, I
move it onto a branch of this repository, where it goes through the tests, the UI checks and the release.
Your commits keep your name.

To run it locally:

```bash
npm install
npm start
```

`npm test` runs the unit tests and `npm run lint` the lint. How the app is built:
[ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Licence

Evermist is [MIT](LICENSE). What you contribute is shared under the same licence.
