# Architecture - weather

Split out of [ARCHITECTURE.md](../ARCHITECTURE.md): rain, snow and the other weather layers, in the present tense.

Each map carries one weather preset: No weather, Rain, Storm, Snowfall, Blizzard, Fair weather, Mist, Ash or
Dust storm. The DM picks the preset from a named list (a pick field in Map settings showing the current icon and
name; it closes on a pick, an outside click or Escape) and nothing else; there is no strength or wind control. `weather.js` draws it with
one shader (`weatherShader.js`), a full-screen mesh between the map and the fog, so it shows on
revealed ground only. `weatherPlan.js` holds the numbers.

- **Strength wanders on its own.** Rain and snow swell and ease every minute or two, and soft heavy
  patches drift across. Lightning belongs to Storm. Fair weather has light cloud shadows, slow sunbeams
  and one small gust of short wind streaks every 20 to 40 seconds.
- **The ground follows the sky.** Puddles fill in about a minute and dry in about 2.5; settled snow builds
  in about 3 minutes and melts in about 5, faster under rain. Spots come from noise, a brown dirt colour
  and darkness, because maps carry no height data. A map that opens with a preset starts at its settled
  level; build-up happens only on a change during play.
- **Never inside a closed room**, whatever its fog mode. A room with `sky: true` (button `.rf-sky` in the
  room's map popup, `setPolygonsSky`, `setRoomSky`) is open sky and weather falls in it. The field is absent when
  off, rides the room's `shape` edit-stamp part, and the previous release ignores it. A room's pieces share the
  head's value. The DM window paints the room mask (`_wxPaintRooms`) in fog order, last polygon to index 0 so the
  front room wins: a closed room fills, an open-sky room erases; `weatherRoomsKey` includes `sky`. The Player gets
  the PNG mask at the fog stencil's scale, geometry only, and no room records or field. Storm and Blizzard
  darkness still dims a closed room's inside. Claude sets it with `sky` on create_room and edit_room and
  read_scene reports `sky: true`.
- **Mist, Ash and Dust storm.** Mist (Russian "Дымка", never "Туман", which means fog of war) is patchy
  haze with drifting banks, denser over dark ground, covering at most about half the map. Ash falls with a little
  wind and settles in dark grey piles at obstacles. Dust storm is a moving dust wall, streams along the wind, sand
  piling at obstacles and puffs blown off the piles. Piles build in about 3 minutes and fade in about 5 once the
  weather goes; a map that opens with Ash or Dust starts settled. Piles are baked per map from one still of the
  map on both the DM and the Player window (`weatherGroundLeft`, `weatherPileMask`; `todMapStill` in
  `timeOfDay.js` reads the still, a video frame on an animated map): dark ground ahead along the wind is an
  obstacle.
- **Two strengths.** The DM screen shows a third of full; the players' view (held H) shows full. On an
  animated map the DM screen draws rough puddle and snow shapes and the TV the exact ones.
- **A change fades over 8 seconds** and reaches the TV at once, like a fog colour change, never held for
  Send.
- **Saved** as the scene field `weather`; absent means none. It is its own edit-stamp part and rides in
  the backup manifest. For Claude's map edits and undo it joins the fog look's part. The previous release
  ignores the field, so a backup made on it drops the weather, and an id it does not know (the three new ones)
  reads as none, so a rollback opens such a map with no weather. Claude's `weather` and `fogTheme` map parts each undo alone. Claude sets any preset by id or by its English or Russian name.

**Time of day** gives every map four picks, None, Day, Dusk and Night, each one fixed filter with the same
numbers on every map (`timeOfDayPlan.js`, in linear light, its contrast turning about a fixed luminance rather than
the map's own). It is the first stage of the weather pass: the map pixel is graded, then the weather runs on it, so
weather and fog draw on top and lights and effects, drawn above the pass, are untouched. The pass draws whenever
Time of day is not None, even with No weather. Day lifts the dark parts everywhere, rooms included, and takes the
map's own lamp orange off the ground through a lamp mask built from one downscaled still (`todMapStill`). Dusk and Night change
everything outside closed rooms (an open-sky room counts as outside and gives no glow) and add a warm glow just outside each one, from the room mask blurred; inside a room a dark
interior stays as drawn and bright ground dims a little. Both textures are built once per map or room change
(`timeOfDay.js`). Strength, the 8-second fade (old and new grades blended), the push to the TV without Send, the
saved field `timeOfDay` (absent is None, its own edit-stamp part, in the backup manifest) and Claude's own part
that undoes alone all follow Weather. On the DM's animated map, a video under the canvas, Day is a CSS filter on the
video and Dusk and Night a tint fitted on mid grey with the rooms cut out; the TV gets the exact filter.
