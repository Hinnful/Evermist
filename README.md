<p align="center"><img src="assets/icon.svg" width="128" alt="The Evermist logo: a mountain inside a twenty-sided die"></p>

<h1 align="center">Evermist</h1>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/github/v/release/Hinnful/Evermist?label=download&sort=semver" alt="Latest release"></a>
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-2f62bd" alt="Platforms"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="License: MIT"></a>
</p>

Evermist is a free desktop app that shows D&D and Pathfinder maps on a TV at the table, under moving fog. It is for DMs and GMs who run their games in person, with minis on the map. You prepare and run everything from your laptop, music and sound effects included. The TV shows your players only what you reveal: the map, the grid, spell areas, weather and the turn order. Evermist will stay free forever

If your group plays online, Evermist is not for you. Players don't connect to it. It has no tokens and no dice

Evermist is built for D&D 5e, both the 2014 and the 2024 rules, and for Pathfinder 2e, legacy and Remaster. Pick your system once in Settings. Any map shows on the TV, as a still picture or an animated MP4 or WebM. Module import and the bestiary read the books of both systems

![A room revealed on the laptop clears on the TV](assets/reveal.webp)

## Prepare the session

### Add your maps

Add a map as a still picture or an animated MP4 or WebM, at any size. Every map sits on one board, called the Campaign. A longer game can group maps there into towns and dungeons

### Draw the rooms

A room is the part of the map you reveal at the table. Draw it in any shape. You can curve a wall, round a corner or cut a hole for a pillar

Some map editors export walls as a Universal VTT file: `.dd2vtt`, `.uvtt` or `.df2vtt`. Save that file next to the map and press Draw Rooms. Evermist draws every room and door, sizes the grid and places the lights

![One room drawn by hand with rounded corners, then Draw Rooms fills in every other room from the floor plan](assets/draw-rooms.webp)

### Write notes for the rooms

Each room has its own notes. They stay on your laptop and never reach the TV. Type `@` to link a note to another room, a monster, a fight or a faction. Click the link to open it

If you run a published adventure, load its `.pdf`. Start typing a room's name, such as "chapel", and pick `K12. The Chapel` from the list. The room's name and description fill in from the book

![A room's name and description fill in from the module, then an @ link to a character is typed and followed](assets/prep.webp)

## Run the session

### Reveal rooms as the party explores

Pick a room and reveal it. A room the party has left can stay half-shrouded. Doors glow in the fog, so players see where they can go. Manual mode holds your next reveal until you press Send. To point at something, Ctrl+middle-click the map, and a gold mark shows on the TV

### Set the mood

Each map has its own fog theme: Default, Fire, Ice, Toxic or Blood. A room you reveal clears in the theme's own way

![On the TV the fog turns from Ice to Blood to Fire, and a room is revealed in each](assets/themes.webp)

Add rain, a storm or snow, and set the light to day, dusk or night

![On the TV rain falls on a road, turns to snow, then the light turns to dusk](assets/weather.webp)

### Mark spell areas

Pick what a spell leaves on the map, such as fire, a poison cloud, webs or grease. Place it as a circle, cone, line or wall. On the TV its edge moves. The grid stays visible inside it, so everyone can count the squares

![A cone of cold and a circle of fire go down on the laptop, and the TV shows them](assets/effects.webp)

### Run the fight

The fight table gives every creature a row with its initiative, HP, AC and conditions. Type damage as it lands, and the table keeps the total. A monster's stat block opens from the Bestiary next to the table. Each spell slot is a crystal you click to spend

Press Start fight to show the turn order on the TV. It faces both sides of the table. Monsters show only as Monster, and their HP never reaches the TV

![Damage typed into a row and a stat block read, then Start fight puts the turn order on the TV and a new monster joins it](assets/fight.webp)

### Play music and sounds

Paste a YouTube link to a video or a playlist, and the tracks download to your disk. You can also add your own audio files. Everything plays offline. Drop one track on another to group them, such as Tavern, Road and Battle. Click a track, and it fades in over the last one and loops until you pick another

The Sounds pane holds thirty sounds, such as a door creak, a dragon roar or thunder, and you can add your own. Click one, and it plays over the music

### Show two maps at once

When the party splits or a fight spans two floors, show both maps side by side. Each map keeps its own fog and view, so no mini has to move

![The TV showing two animated maps side by side](assets/two-maps.webp)

### Set up the TV

Connect the TV over HDMI and press Show on TV. Evermist finds the TV and puts the map on it. Drag the minimap to move the TV's view. Press 1″ grid to make every square on the TV the size of a mini's base

Ctrl+F finds any map, room, note or monster. Press `?` to see every keyboard shortcut. Connect Google Drive in Settings to keep the same campaign on every computer

## Download

Download the latest version from [**Releases**](../../releases/latest):

| System | File | Notes |
|--------|------|-------|
| Windows | `Evermist-Setup-<version>.exe` | Installs in one click, then keeps itself up to date |
| macOS | `Evermist.dmg` | Universal (Intel and Apple Silicon). Drag it into Applications, then it keeps itself up to date |
| Linux | `Evermist.AppImage` | Make the file executable, then run. Keeps itself up to date |

An update downloads in the background and installs only when you press Restart to update

On an empty Campaign, press Open the example. It adds an animated map with nine rooms already noted, a fight, two monsters, effects, pictures and music. You can try everything before you add your own maps

Evermist isn't code-signed (signing certificates cost money), so your OS shows a one-time security warning the first time you open it. It's harmless

<details>
<summary>Getting past the first-launch warning</summary>

- **Windows:** if "Windows protected your PC" appears, click "More info", then "Run anyway"
- **macOS:** if a warning says Apple could not check Evermist, click "Done". Open System Settings → Privacy & Security, scroll down to the line about Evermist, click "Open Anyway" and confirm. (On macOS 14 or older, right-clicking the app and choosing "Open" also works.)
- **Linux:** make the AppImage executable (`chmod +x Evermist.AppImage`, or Properties → Permissions → Allow executing file as program), then run it as usual

The OS remembers your choice, so this only happens once
</details>

## Own your data

No account, no server, no tracking. Your maps and notes stay on your own disk, and everything works offline

Evermist goes online only when you ask it to. It checks GitHub for updates, downloads music from a link you paste and reads a monster page you paste. If you connect Google Drive, it syncs with your own Drive. If you connect Claude, the Claude app on your computer reads your campaign from Evermist directly. The [privacy policy](https://hinnful.github.io/Evermist/privacy.html) has the full list

Module PDFs are read in a separate locked-down process that can't touch your files

## Running from source

No build step. It's plain JavaScript in an Electron shell

```bash
npm install     # one-time, after cloning
npm start       # launch the app
```

Build an installer for the current platform:

```bash
npm run build         # Windows installer .exe
npm run build:mac     # macOS .dmg
npm run build:linux   # Linux AppImage
```

GitHub Actions builds all three platforms and publishes the release (see [`.github/workflows/release.yml`](.github/workflows/release.yml))

Want to know how the fog rendering or the two-window sync works? [ARCHITECTURE.md](docs/ARCHITECTURE.md) explains it in plain English

## License

[MIT](LICENSE) - free to use, modify, and share

Have a great session
