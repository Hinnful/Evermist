'use strict';
// fogBar.js — the fog on the bar: Reveal all, Reveal outside rooms and Hide all as three bare clouds that act on the whole map, and the
// fog mode as three clouds in a well, first in the row of the Brush and of every room shape. The well sets what the Brush and the next
// shape do to the fog and nothing else: a press on it with Select in hand never changes the tool and never touches a room (a room's own
// clouds are roomSwitcher.js's).

// Struck-out cloud reveals, striped cloud is Half, solid cloud hides.
const FOG_CLOUDS = [
  { value: 'reveal', icon: 'cloudOff', title: 'Reveal - what you paint or draw is shown to the players' },
  { value: 'half', icon: 'cloudHalf', title: 'Half - explored, but the party is not there now' },
  { value: 'shroud', icon: 'cloudSolid', title: 'Hide - what you paint or draw is hidden from the players' },
];

// The three as a well: `lit` the one in force, `o` its name, its act, titles of its own ({ value: title }) and why it is off.
function fogClouds(lit, { titles, off, ...o }) {
  return kit.well({ ...o, snug: true, value: lit,
    items: FOG_CLOUDS.filter(c => !o.no || c.value !== o.no).map(c => ({ ...c, cloud: c.value, title: (titles && titles[c.value]) || c.title, disabled: off })) });
}

// Lit is the paint direction. Half is absent under the Brush, which paints into a cleared-or-opaque fog with no third value, and the
// clouds grey while a repair is lit (a held key, or one armed), which takes its fog from the rooms it hits.
function fogModeWell() {
  return fogClouds(tool, { name: 'fx-switch', act: 'fog', no: shape === 'brush' ? 'half' : '', off: repairShown() && 'Merge, Cut out and Split take the rooms\' own fog' });
}

// The whole map in one press. Reveal outside rooms greys on a map with no rooms; two maps leave it to the column, whose rooms the bar
// cannot see. The pointer over one shows what it would do (fogPreview.js).
function wholeMapTools() {
  const one = (name, icon, title, act, kind, disabled) => kit.tool({ name, icon, title, act, at: kind, does: { over: 'peek', down: 'peekEnd' }, disabled });
  return kit.toolGroup([
    one('tb-reveal-all', 'cloudOff', 'Reveal all - show the players the whole map, every room included', 'revealAll', 'reveal'),
    one('tb-reveal-outside', 'cloudOutside', 'Reveal outside rooms - show the players the map around the rooms, every room stays as it is', 'revealOutside', 'outside',
      !panesActive && !polygons.length && 'This map has no rooms yet'),
    one('tb-hide-all', 'cloudSolid', 'Hide all - hide the whole map from the players, every room included', 'hideAll', 'hide'),
  ], { name: 'tb-whole' });
}
const wholeMapActs = {
  revealAll: () => { fogPreviewEnd(); revealAllMap(); },
  revealOutside: () => { fogPreviewEnd(); revealOutsideMap(); },
  hideAll: () => { fogPreviewEnd(); hideAllMap(); },
  peek: (kind, { on }) => { if (on) fogPreviewSet(kind); else fogPreviewEnd(); },
  peekEnd: () => fogPreviewEnd(),
};

// Reveal all and Hide all act on the whole map, every room included; undo and the transition ride along.
// In Auto sync the TV follows at once and nothing takes a reveal back from it, so Auto asks first; in Manual
// the TV waits for the push. Hide all takes no guard.
function revealAllMap() {
  const go = () => { if (!paneForward('reveal-all')) revealAllRooms(); };
  if (!autoSync) { go(); hintsRoomsAsk(); return; }
  kit.ask({
    title: 'Reveal the whole map?',
    message: 'Updates are Auto, so the players see every room at once.',
    confirmLabel: 'Reveal all',
    onConfirm: () => { go(); hintsRoomsAsk(); },
    onCancel: hintsRoomsAsk,   // either answer shows the hint
  });
}
// The ground no room covers, every room as it is. Asks in Auto as Reveal all does.
function revealOutsideMap() {
  const go = () => { if (!paneForward('reveal-outside')) revealOutsideRooms(); };
  if (!autoSync) { go(); return; }
  kit.ask({
    title: 'Reveal the map around the rooms?',
    message: 'Updates are Auto, so the players see the map around the rooms at once. Every room stays as it is.',
    confirmLabel: 'Reveal outside rooms',
    onConfirm: go,
  });
}
function hideAllMap() {
  if (paneForward('shroud-all')) return;
  shroudAllRooms();
}
