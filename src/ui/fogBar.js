'use strict';
// fogBar.js — the fog on the bar: Reveal all, Reveal outside rooms and Hide all as three bare clouds, the
// fog mode as three clouds that open the picked tool's row. Every row sits centred over the bar (#tools-wrapper) and
// points at no tool. The clouds set what the Brush and the next shape do to the fog and nothing else:
// a click with Select in hand never changes the tool and never touches a room (a room's own clouds
// are roomSwitcher.js's). The old fog trio and its ids stay in the page as the back end.

// Struck-out cloud reveals, striped cloud is Half, solid cloud hides. Half is shapes only.
const FOG_CLOUDS = [
  ['reveal', 'cloudOff', 'Reveal - what you paint or draw is shown to the players'],
  ['half', 'cloudHalf', 'Half - explored, but the party is not there now'],
  ['shroud', 'cloudSolid', 'Hide - what you paint or draw is hidden from the players'],
];

// The well of three clouds, shared with the selected room's popup, which words the titles its own way.
function fogCloudsHtml(tips) {
  return uiWellHtml(FOG_CLOUDS.map(([d, ic, tip]) => ({ cls: 'fx-dir', title: t((tips && tips[d]) || tip), icon: uiIcon(ic, 18),
    attrs: { 'data-dir': d } })), { cls: 'fx-track' });
}

function initFogBar() {
  const mode = document.getElementById('wa-mode');
  mode.innerHTML = fogCloudsHtml();
  mode.firstChild.id = 'fx-switch';
  mode.querySelectorAll('.fx-dir').forEach(b => {
    b.onclick = () => { if (!uiIsDisabled(b)) setPaintDirection(b.dataset.dir); };
  });
  const reveal = document.getElementById('tb-reveal-all'), hide = document.getElementById('tb-hide-all');
  const outside = document.getElementById('tb-reveal-outside');
  reveal.innerHTML = uiIcon('cloudOff', 18);
  outside.innerHTML = uiIcon('cloudOutside', 18);
  hide.innerHTML = uiIcon('cloudSolid', 18);
  fogPreviewInit(reveal, outside, hide);
  reveal.onclick = revealAllMap;
  outside.onclick = revealOutsideMap;
  hide.onclick = hideAllMap;
  refreshFogBar();
}

// Lit is the paint direction. Half is absent under the Brush, which paints into a cleared-or-opaque
// fog with no third value, and the clouds grey while a repair is lit (a held key, or one armed), which
// takes its fog from the rooms it hits.
// Reveal outside rooms greys on a map with no rooms. Two maps leave it to the column, whose rooms the bar cannot see.
function refreshFogBar() {
  const outside = document.getElementById('tb-reveal-outside');
  uiDisable(outside, !panesActive && !polygons.length && 'This map has no rooms yet');
  const repair = !!repairShown();
  document.querySelectorAll('#fx-switch .fx-dir').forEach(b => {
    const d = b.dataset.dir;
    b.classList.toggle('active', d === tool);
    uiDisable(b, repair && 'Merge, Cut out and Split take the rooms\' own fog');
    if (d === 'half') b.style.display = shape === 'brush' ? 'none' : '';
  });
}
