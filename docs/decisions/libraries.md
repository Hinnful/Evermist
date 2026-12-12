# Decisions - libraries

What was decided about Music, Sounds and Pictures: their libraries, their players and the list pattern they share, and why it held.
The code is `src/ui/music*.js`, `src/ui/sound*.js`, `src/ui/library*.js` and `src/gallery/`.

Status tags and the paragraph budget: see the main ledger's header.

---

## Music

### Web Audio was built for the crossfade and rejected · `REJECTED` (2026-09-08)
`createMediaElementSource` into two `GainNode`s was the obvious route, and it risks total
silence: Chromium taints a source it reads as cross-origin, and the app is served from
`file://`, whose origin is opaque. Nothing would have caught it before playback existed.
Playback is two `HTMLAudioElement`s with a volume ramp on a 40ms timer instead, each deck
owning its own timer. The stutter that a gain ramp would have avoided only bites on a
minimised window, which is not a state anyone is in while clicking tracks.

### No ffmpeg, and the audio format is sorted by quality not container · `SETTLED` (2026-09-08)
`bestaudio[protocol^=http]`. YouTube serves audio-only streams as whole files, so nothing needs
converting and ffmpeg stays out of the installer - 80-140MB per platform. The protocol filter
excludes HLS manifests, which arrive as segments and would need ffmpeg to join.
An earlier selector preferred `ext=m4a` and took 129k AAC where the same upload offered 131k
Opus. Chromium decodes both natively, so a container preference buys nothing and costs bitrate
on an upload carrying a high-quality track. Never constrain the format by container.

### Only an address the main process built reaches yt-dlp's argv · `SETTLED` (2026-09-08)
yt-dlp reads `--exec` off its own command line, so a pasted string beginning with `-` would be
arbitrary command execution from the main process. `ytdlpTarget` rebuilds a canonical address
from the parsed id; anything not YouTube goes through the URL parser, whose output always starts
with its scheme. Every call carries `--ignore-config`, ends its options with `--`, and spawns
with an argument array and no shell. A track name from the renderer is checked for containment
inside the music folder the same way - `isSafeId` cannot be used, because a name carries spaces
and Cyrillic.

### yt-dlp is pinned for the build and self-updating at runtime · `SETTLED` (2026-09-08)
`tools/fetch-ytdlp.js` fetches a named release tag from `postinstall` into a gitignored
`vendor/`, so two builds of one release tag ship the same binary. What RUNS is a copy in
`userData`, because a binary inside the install cannot rewrite itself and yt-dlp stops working
within weeks when YouTube changes. The download panel's Update button rewrites that copy, and
appears only when a newer release exists.

### The music library has no database · `SETTLED` (2026-09-08)
The folder is the library: a download writes a file, a delete removes one, and every list is a
read of the folder. Track durations are read off the files each run rather than stored. The
"already downloaded" check reads the video id back out of the filename, so nothing has to
predict yt-dlp's per-OS sanitisation - a predicted name stops matching silently.

### A music group is a name a track carries, never a subfolder · `REJECTED` (2026-10-02)
Subfolders of the music folder were built as groups and dropped the same day: nothing in the app
can make one, and a DM will not arrange an app's data folder by hand. Where a group is kept and why
is in `musicGroups.js`.

## Sounds

### The soundboard plays decoded buffers through Web Audio · `SETTLED` (2026-10-01)
Copies of one sound overlap by design, and one file open on two `<audio>` elements stalls
Chromium's media pipeline. So the main process reads each file's bytes over IPC and the renderer
decodes them into an `AudioBuffer` once. That leaves no `file://` source for Web Audio to taint,
which was the reason music rejected it, and any number of copies can play at once.

### The DM adds their own sounds · `SHIPPED` (5.12.0, 2026-11-11; built-ins fixed, no sound groups and rename-by-file REVERSED 2026-11-12)
Asked for crystal, jingle-bell and gear sounds, the answer was an Add sound button rather than more built-ins, too small
for a backlog item. Files copy into `userData/sounds`, sit in one "My sounds" group (no DM-made groups), are named by file
name, and rename by renaming the file, so no new persisted field. × on hover trashes with Undo (an exception to the trash
icon). Sync follows music; sounds stay out of the backup zip; over 10 MB is refused. The built-ins cannot be hidden,
renamed or deleted. Rolling back to 5.11.0 leaves a trashed sound as a track that will not restore and its purge leaves the
file behind, accepted.

### A left click adds a copy, a right click stops the newest · `SETTLED` (2026-10-01; "no stop-all" reversed 2026-11-12: the Sounds card has a round stop-all button)
A second press of a playing sound starts another copy over it, for a second thunderclap or a
longer laugh. There is no stop-all control: the sounds last seconds. A prototype where a second
press stopped the sound was rejected on product grounds.

## The players and the shared list

### Music and Sounds are players in the dock · `SETTLED` (2026-10-02)
A round play/pause, the track, level bars, the state line, the volume slider and the download bar;
the sounds are tiles two to a row. The top play group and its pills are gone. Music groups came
later the same day, below. **Amended 2026-11-12:** sounds are 30px rows, not tiles ("Music, Sounds and Pictures share one
list pattern").

### Music, Sounds and Pictures share one list pattern · `SETTLED` (2026-11-12)
Header: title and a "+ Add" word button (a bare + icon was rejected on readability); Music's opens a list, Sounds and
Pictures open the file picker. The item under the pointer shows a ⋯ with Rename, Move to group and Delete; Ctrl+R renames
(F2 rejected: nobody knows it). Drag reorders with a blue line; held over another item's middle, a drop makes a group of
the two. A group exists only while it holds items (empty music groups are dropped on upgrade); its ⋯ holds Rename and
Ungroup. New items land at the top of Ungrouped. Built-in sounds rename, move, group and delete like own ones, and a sound
group is the DM's to make. A rename changes the shown name only, never the file, so it works on a playing track, reaches
other computers by content hash and Windows cannot refuse it. Pictures keep their tiles and gain groups and order. The
kernel is `sceneGroups.js`, the DOM in `libraryList.js`, the stored shapes in `libraryPlan.js`. **Reverses** "The DM adds
their own sounds" (built-ins fixed, no sound groups, rename by file name) and "A left click adds a copy, a right click stops
the newest" (no stop-all). **Out:** dragging between panes, sort buttons.
**Amended 2026-12-12** by "One list for the whole app": no group count, double-click renames, Notes and the fights join.

### Right-click opens the ⋯ menu in Music, Sounds and Pictures · `SETTLED` (2026-12-03; reverses "In Music and Sounds the right-click stops, so the menu lives in ⋯ only")
Right-click on an item or a group heading opens the same menu as its ⋯; a playing item's menu starts with Stop, so stopping is
one click further but the menu is where a DM looks first. The earlier reasoning (no menu competing with stop) is dropped.

### New groups come from a header button and Move to group · `SETTLED` (2026-12-03; amends "Music, Sounds and Pictures share one list pattern")
**Amended 2026-12-12** by "One list for the whole app".
A folder-plus icon button in the pane's header makes an empty group at the top with its name open; ⋯ → Move to group ends with
"New group...". An empty group stays only while the pane is open and is never saved, so "a group exists only while it holds items"
still holds for what is stored. **Rejected:** a row in the Add menu (one more click to add files), a "+ New group" row at the end
of the list (out of reach in a long list), a word button "Group" (truncates the pane title).

### One list for the whole app · `SETTLED` (2026-12-12; amends "Music, Sounds and Pictures share one list pattern" and "New groups come from a header button and Move to group")
Notes and the fight list join the pattern. Head: the list's title, the New group icon, a "+ New ..."/"+ Add" word button; under it a search in every list, worded "Find a ..." (Notes gains one); group headings 14 bold over 12 rows, and a group count is dropped everywhere; a ⋯ on hover on every list row with a right-click menu (map shapes, Campaign cards and tables are not lists); a double-click renames in every list, even where the first click plays (a double-click in Sounds plays one copy). **Rule, always:** a group heading is at least 2px larger than its rows, held by `designSystem.test.js` and `board-check`; it recurred because the heading was a variant of the row with no Type cell and every board copied the component. Notes: New moves from the tree's foot to its head ("+ Новая", group icon, "Найти заметку"); the tree is never narrower than 240 (at 200 a wider font squeezed the head's buttons); the group icon works only while a map, room or road is shown (a Notes group holds rooms or roads), greyed with a tooltip otherwise. **Bugs fixed on the way:** the Sounds card changed height when a sound started and the list jumped 17px; Move to group's list opened over its own menu (now anchored on the whole menu); the Notes drop line reached past the rows' rounded corners; the faction flag icon sat 0.3-0.47px low.

### Dragging to group failed because the target moved the rows · `SETTLED` (2026-12-03)
On drag start the empty Ungrouped drop target appeared at the top and pushed every row down, so the aimed hold landed elsewhere and
no group formed. It sits at the bottom. The hold is 300 ms (was 500) and, once aimed, survives drift anywhere in the middle
15-85% of the row (it reset outside 30-70%).

### Library save failures use the notes' "not being saved" dialog · `SETTLED` (6.4.1, 2026-12-10)
Music, sounds, pictures and the backdrop report a failed save through that dialog, not silently. A failed music-folder listing is "unknown", never "all tracks deleted". Pictures dropped with files that are not pictures are added and the refused files named, as the picker does. `libraryPane()` in `libraryPane.js` is the one controller Music, Sounds and Pictures configure.

### Music, Sounds and Pictures pick several, and undo while the pane is in use · `SETTLED` (6.4.2, 2026-12-10)
Picking works the Bestiary's way: Ctrl/Shift-click, Esc clears, Ctrl+A picks all; move, delete and drag act on every picked item. A picked row wears the blue tint of a picked Campaign card, never the grey plate, which means "playing" in Music; a picked picture tile wears a blue ring. A plain click with nothing picked still plays, adds or shows. Ctrl+Z works as in the Notes tree: it acts while the pane is in use, over what each change replaced.

### A sound found with Ctrl+F is marked, never played · `SETTLED` (6.4.2, 2026-12-10)
The pick opens Sounds, opens the sound's group, clears the filter and highlights the row, as a track or picture pick already did.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### Thirty built-in CC0 sounds, and the DM adds none · `REOPENED` (2026-11-11, superseded by "The DM adds their own sounds")
A curated set in six groups of five ships inside the app, as Freesound HQ previews of sounds
each page licenses CC0; `assets/sounds/SOURCES.md` lists them. Uploading the DM's own files
waits for a later version. The groups and their place in the panel are how a sound is found,
so there are no pins and no search.

### A group is renamed by its name alone · `REVERTED` (2026-11-12, a group renames through its ⋯)
The pencil beside a group's name is gone, in the scene library and in Music: two ways to the same
action is one too many. It had been added because a bare name read as a label; the name now
lightens on hover instead. A group's ⋯ now holds Rename and Ungroup, in every library list.

### The Music pane has an Add files button · `REVERTED` (2026-11-12, now the "+ Add" word button; the picker and the file rules stay)
An icon button between New group and Add from YouTube opens a native multi-file picker filtered to the music
list's audio extensions and copies the files flat into the music folder, never overwriting: a taken name becomes
"Name (2).ext", compared case-insensitively (`uniqueMusicName`). Non-audio files are refused and reported through
`messageDialog`. The folder stays flat; groups are made in the app. The empty state no longer says to drop files into
the folder: "No music yet. Add files, or add from YouTube."
