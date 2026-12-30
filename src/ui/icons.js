'use strict';
// Every icon on the DM's screens, one drawing per thing on a 24 box. index.html writes `<i data-icon="key">`, filled
// here before the splash lifts. Size and line width are the stylesheets': `--ic` picks a row of the Icon size table
// (registry.md, "Icons"), and `.ui-icon` draws every line at `--icon-stroke` CSS px whatever the size.

const UI_ICON_PATHS = {
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  // A sidebar of a text, and the two styles of its words.
  boxed: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7 10h10M7 14h6"/>',
  bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
  italic: '<path d="M10 5h7M7 19h7M14 5l-4 14"/>',
  // The thin stroke between a Pathfinder strike's three bonuses.
  slash: '<path d="M15 4l-6 16"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  export: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
  link: '<path d="M10 14a4 4 0 005.66 0l3-3a4 4 0 00-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 00-5.66 0l-3 3a4 4 0 005.66 5.66l1-1"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  plan: '<path d="M12 3.75l8.5 6.2-3.2 10.3H6.7L3.5 9.95z"/>',
  collapse: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16M8 10l2 2-2 2"/>',
  undo: '<path d="M9 13.5L4 8.5l5-5"/><path d="M4 8.5h10a6 6 0 010 12h-3"/>',
  // ↺, before the word on every Reset.
  reset: '<path d="M4.5 12.5a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4v4h4"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  brush: '<path d="M20.5 4.058c-2 .4-6.6 4.6-8.7 7.4l2.3 2.3c2.8-2.1 7-6.7 6.4-9.7z"/><path d="M10.9 12.958c-1.9-.3-3.6 1-3.9 3-.2 1.6-1 2.6-3.5 3.1 3.6 1.9 8.3.6 9.2-2.6.3-1.3-.2-2.6-1.8-3.5z"/>',
  // Open sky: a room with no top, drops falling in.
  sky: '<path d="M4 11v9h16v-9"/><path d="M8.6 3.5l-1 2.6M12.6 6l-1 2.6M16.6 3.5l-1 2.6M10.6 11.5l-1 2.6M14.6 11.5l-1 2.6"/>',
  cloud: '<path d="M7 18h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.6 4.2 4.2 0 0 0 7 18z"/>',
  door: '<path d="M6.5 19.5V10a5.5 5.5 0 0 1 11 0V19.5"/><path d="M3.5 19.5h17"/><circle cx="14.6" cy="13.5" r="1.05" fill="currentColor" stroke="none"/>',
  // The fog's three states as one cloud: struck out (Reveal), striped (Half), solid (Hide). The stripes
  // are clipped to the cloud, and @ID@ gives every copy of the icon a clip of its own.
  cloudOff: '<path d="M7 18h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.6 4.2 4.2 0 0 0 7 18z"/><path d="M3.5 3.5l17 17"/>',
  cloudHalf: '<defs><clipPath id="@ID@"><path d="M7 18h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.6 4.2 4.2 0 0 0 7 18z"/></clipPath></defs><g clip-path="url(#@ID@)" stroke-width="1.3"><path d="M4 16l8-8M7.5 19l10-10M12 20l8-8M2 12l6-6"/></g><path d="M7 18h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.6 4.2 4.2 0 0 0 7 18z"/>',
  cloudSolid: '<path d="M7 18h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.6 4.2 4.2 0 0 0 7 18z" fill="currentColor" fill-opacity=".65"/>',
  cloudOutside: '<defs><clipPath id="@ID@b"><rect x="11.8" width="13" height="24"/></clipPath><clipPath id="@ID@c"><path d="M7 18h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.6 4.2 4.2 0 0 0 7 18z"/></clipPath></defs><path d="M9.6 5.852A6 6 0 0 0 6.3 9.6A4.2 4.2 0 0 0 7 18H9.6" pathLength="100" stroke-dasharray="8.5714 14.2857"/><g clip-path="url(#@ID@b)"><path d="M7 18h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.6 4.2 4.2 0 0 0 7 18z" fill="currentColor" fill-opacity=".65"/></g><g clip-path="url(#@ID@c)"><path d="M12.6 2V20"/></g>',
  // The edit row's own: Pen and Bend in its well, Intersect and Exclude beside Merge and Cut out.
  pen: '<path d="M12 3.2l5.4 8.4-3.2 5.6H9.8l-3.2-5.6z"/><circle cx="12" cy="11.4" r="1.3" fill="currentColor" stroke="none"/><path d="M12 3.2v6.6M9.6 20.6h4.8"/>',
  bend: '<path d="M4 17.25c2-8.5 14-8.5 16 0"/><circle cx="12" cy="10.85" r="1.5" fill="currentColor" stroke="none"/><path d="M6 6.75h12" opacity=".45"/>',
  intersect: '<rect x="4" y="4" width="11" height="11" rx="1.5" stroke-dasharray="2.5 2.5"/><rect x="9" y="9" width="11" height="11" rx="1.5" stroke-dasharray="2.5 2.5"/><rect x="9" y="9" width="6" height="6" fill="currentColor" stroke="none"/>',
  exclude: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5V9H9v6H5.5A1.5 1.5 0 0 1 4 13.5zM20 18.5a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5V15h6V9h3.5A1.5 1.5 0 0 1 20 10.5z" fill="currentColor" fill-opacity=".55"/><rect x="9" y="9" width="6" height="6" stroke-dasharray="2 2"/>',
  chev: '<path d="M7 9.5l5 5 5-5"/>',
  next: '<path d="M10 7l5 5-5 5"/>',
  check: '<path d="M5 12.25l4.5 4.5L19 7.25"/>',
  dash: '<path d="M6 12h12"/>',
  // Nothing stands here, in a list of names: a dash as long as the text's own, from the box's left edge. ⚠ Its end stops
  // short of the right one: the browser cuts the box to whole pixels, and the round end with it.
  blank: '<path d="M1.2 12h20.4"/>',
  equals: '<path d="M6 9.5h12M6 14.5h12"/>',
  scrub: '<path d="M7 8l-4 4 4 4M17 8l4 4-4 4M3 12h18"/>',
  line: '<path d="M5 12h16"/><circle cx="3.6" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  wall: '<rect x="3" y="8" width="18" height="8" rx="1" fill="currentColor" fill-opacity=".3"/><path d="M3 12h18M9 8v4M15 8v4M6 12v4M12 12v4M18 12v4"/>',
  // An arrow: Open, on the world map's bar over a picked scene (a box around it read as a download). More is three dots.
  open: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  more: '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  // Optically centred: the triangle's centroid, not its box, sits on the centre, so the box is W/6 right of it.
  play: '<path d="M8.9 6.75L18.1 12 8.9 17.25z" fill="currentColor" stroke-width="2.5"/>',
  stop: '<rect x="6.2" y="6.2" width="11.6" height="11.6" rx="1.6" fill="currentColor"/>',
  broom: '<path d="M19 3l-7 7"/><path d="M8.5 9.5l6 6"/><path d="M8.5 9.5c-2 1-4.5 1.5-6 1.5 1 4.5 4 8 8.5 10 .5-2 1-4.5 3.5-5.5"/><path d="M6 14l2 2"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>',
  book: '<path d="M3 5h6A3 3 0 0 1 12 8v11a2 2 0 0 0-2-2H3z"/><path d="M21 5h-6a3 3 0 0 0-3 3v11a2 2 0 0 1 2-2h7z"/>',
  tv: '<rect x="2.8" y="4.2" width="18.4" height="12.6" rx="2"/><path d="M12 16.8v3M8 19.8h8"/>',
  folderPlus: '<path d="M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.3a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M12 10.5v5.4M9.3 13.2h5.4"/>',
  // The toolbar and the edit row: the tools and the repairs.
  select: '<path d="M5 4.2l6.4 15.6 2.1-6.1 6.1-2.1L5 4.2z"/>',
  snap: '<path d="M9 3.5v17M15 3.5v17M3.5 9h17M3.5 15h17" opacity=".55"/><circle cx="15" cy="9" r="2.6" fill="currentColor" stroke="none"/>',
  straight: '<path d="M5 4.5v15h15"/><path d="M5 14.5h5v5"/>',
  polygon: '<path d="M12 4.4l8 5.8-3.05 9.4H7.05L4 10.2z"/><circle cx="12" cy="4.4" r="1.5" fill="currentColor" stroke="none"/><circle cx="20" cy="10.2" r="1.5" fill="currentColor" stroke="none"/><circle cx="16.95" cy="19.6" r="1.5" fill="currentColor" stroke="none"/><circle cx="7.05" cy="19.6" r="1.5" fill="currentColor" stroke="none"/><circle cx="4" cy="10.2" r="1.5" fill="currentColor" stroke="none"/>',
  rect: '<rect x="4.5" y="5.5" width="15" height="13" rx="1.6"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  cone: '<path d="M5 5.4l14 7-14 7z"/><circle cx="5" cy="5.4" r="1.6" fill="currentColor" stroke="none"/>',
  ring: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>',
  flame: '<path d="M12 3.15c0.6 2.9 2.4 4.6 3.8 6.4 1.3 1.6 2.2 3.2 2.2 5.3a6 6 0 0 1-12 0c0-2.3 1.2-3.9 2.4-5.2 0.3 1.5 1 2.5 2.1 3-0.5-3.3 0.4-6.6 1.5-9.5z"/><path d="M12 13.15c1 1.2 2.3 2.3 2.3 3.9a2.3 2.3 0 0 1-4.6 0c0-1.5 1-2.5 2.3-3.9z"/>',
  merge: '<path d="M5 5h10v4h4v10H9v-4H5z"/>',
  cutout: '<path d="M5 5h10v4H9v6H5z"/><path d="M9 9h10v10H9z" stroke-dasharray="2.5 2.5"/>',
  split: '<rect x="4.5" y="5.5" width="15" height="13" rx="1.6"/><path d="M8.5 3.5l3.5 8-2.5 4.5 2.5 4.5" stroke-dasharray="3 2.5"/>',
  roadDraw: '<path d="M5 19.5c5-1 2-7 7-8s3-6 7-7" stroke-dasharray="3 2.5"/><circle cx="5" cy="19.5" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="4.5" r="1.7" fill="currentColor" stroke="none"/>',
  marker: '<path d="M12 1.333L14.333 10.333L22.667 12.667L14.333 15L12 24L9.667 15L1.333 12.667L9.667 10.333Z"/><circle cx="12" cy="12.667" r="2.133" fill="currentColor" stroke="none"/>',
  cornerAll: '<path d="M3 9V6.75A3.75 3.75 0 0 1 6.75 3H9"/><path d="M15 3h2.25A3.75 3.75 0 0 1 21 6.75V9"/><path d="M21 15v2.25a3.75 3.75 0 0 1-3.75 3.75H15"/><path d="M9 21H6.75A3.75 3.75 0 0 1 3 17.25V15"/>',
  cornerOne: '<path d="M3.75 20.625V9.375A6 6 0 0 1 9.75 3.375H21"/>',
  // The rail, and the kinds of thing the Notes tree and the search list.
  campaign: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9S14.6 18.4 12 21c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/>',
  notes: '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5"/><path d="M8.5 13h7M8.5 17h5"/>',
  beast: '<path d="M6 11a6 6 0 0 1 12 0V15.5l-2.6 4.5H8.6L6 15.5z"/><path d="M6.6 8.7C4.8 7.9 3.8 6.1 3.9 4M17.4 8.7c1.8-.8 2.8-2.6 2.7-4.7"/><path d="M9 12.7l1.6.9M15 12.7l-1.6.9M10.2 17h3.6"/>',
  spell: '<path d="M3.857 20.7l11.143-11.143"/><path d="M17.571 3.3l.943 2.571 2.571.943-2.571.943-.943 2.571-.943-2.571-2.571-.943 2.571-.943z" fill="currentColor"/><path d="M8.571 4.843v2.4M7.371 6.043h2.4M19.714 15.128v2.4M18.514 16.328h2.4"/>',
  sliders: '<path d="M2.571 6h18.857M2.571 12h18.857M2.571 18h18.857"/><circle cx="14.571" cy="6" r="2.571"/><circle cx="7.714" cy="12" r="2.571"/><circle cx="16.286" cy="18" r="2.571"/>',
  music: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M9 18V5l12-2v13"/>',
  sound: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>',
  picture: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 9"/>',
  fight: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.1 2.4c-.7.2-1.2.9-1.2 1.6v.3"/><circle cx="11.5" cy="16.9" r=".9" fill="currentColor" stroke="none"/>',
  room: '<path d="M4 4h16v16H4z"/><path d="M4 12h7v8"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  road: '<path d="M5 21C8 14 9 9 7 3M19 21c-3-7-4-12-2-18"/><path d="M12 4v3M12 11v3M12 18v2"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  folder: '<path d="M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.3a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  faction: '<path d="M5 20.5v-17h11l-2 4 2 4H5"/>',
  lore: '<path d="M6 3h10l4 4v14H6z"/><path d="M9 11h8M9 15h8"/>',
  // The blocks an entry's text turns a line into (entryEditor.js): a paragraph, a list, a table, a section heading.
  paragraph: '<path d="M5 7h14M5 12h14M5 17h9"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11"/><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
  table: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 10h17M10 5v14"/>',
  heading: '<path d="M5 6v12M13 6v12M5 12h8M17 10l2.5-1.5V18"/>',
  // An entry's handle in edit: drag it to move the entry, click it for the block's menu.
  grip: '<circle cx="9" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.5" fill="currentColor" stroke="none"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  // Windows, panes and fields.
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  back: '<path d="M14 7l-5 5 5 5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  edit: '<path d="M4 19.31h4L19 8.31a2.1 2.1 0 00-3-3L5 16.31z"/>',
  swap: '<path d="M7 10h14l-4-4"/><path d="M17 14H3l4 4"/>',
  twoMaps: '<rect x="3" y="5" width="7.5" height="14" rx="1.5"/><rect x="13.5" y="5" width="7.5" height="14" rx="1.5"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  volume: '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7"/>',
  // Map settings: the grid, the time of day, the fog themes.
  gridSquare: '<rect x="2.571" y="2.571" width="18.857" height="18.857" rx="1.714"/><path d="M2.571 9.429h18.857M2.571 15.429h18.857M9.429 2.571v18.857M15.429 2.571v18.857"/>',
  gridHex: '<path d="M12 1.714l8.571 5.143v10.286L12 22.286l-8.571-5.143V6.857z"/>',
  fit: '<path d="M2.571 7.714V2.571h5.143M16.286 2.571h5.143v5.143M21.429 16.286v5.143h-5.143M7.714 21.429H2.571v-5.143"/><path d="M12 7.2v9.6M7.2 12h9.6"/>',
  none: '<circle cx="12" cy="12" r="8.571"/><path d="M6 18L18 6"/>',
  day: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.25v2.4M12 19.35v2.4M2.25 12h2.4M19.35 12h2.4M5.1 5.1l1.65 1.65M17.25 17.25l1.65 1.65M5.1 18.9l1.65-1.65M17.25 6.75l1.65-1.65"/>',
  dusk: '<path d="M2.25 15.6h19.5"/><path d="M6.9 15.6a5.1 5.1 0 0 1 10.2 0"/><path d="M12 4.65v2.4M4.95 7.95l1.65 1.65M19.05 7.95l-1.65 1.65"/><path d="M7.5 19.35h9"/>',
  night: '<path d="M19.2 15.45A7.95 7.95 0 0 1 8.55 4.8a7.95 7.95 0 1 0 10.65 10.65z"/>',
  drops: '<path d="M9 5.19C10.29 8.63 13.3 11.64 13.3 14.65A4.3 4.3 0 0 1 4.7 14.65C4.7 11.64 7.71 8.63 9 5.19z"/><path d="M17.2 4.15C17.95 6.15 19.7 7.9 19.7 9.65A2.5 2.5 0 0 1 14.7 9.65C14.7 7.9 16.45 6.15 17.2 4.15z"/><path d="M17 15.05C17.45 16.25 18.5 17.3 18.5 18.35A1.5 1.5 0 0 1 15.5 18.35C15.5 17.3 16.55 16.25 17 15.05z"/>',
  flask: '<path d="M9.8 3h4.4" fill="none"/><path d="M10.6 3v5.8a6.5 6.5 0 1 0 2.8 0V3"/><path d="M6.4 14.5h11.2" fill="none"/><circle cx="10" cy="17.5" r="0.9"/><circle cx="14" cy="16.6" r="0.7"/>',
  icicles: '<path d="M3 4.5h18" fill="none"/><path d="M4.5 4.5l1.9 8.5 1.9-8.5M9.6 4.5l2.4 15 2.4-15M15.8 4.5l1.8 6.5 1.8-6.5"/>',
  fire: '<path d="M12 4.1c1.2 3.6 5.5 5.6 5.5 10.3a5.5 5.5 0 0 1-11 0c0-2.6 1.5-4.2 2.6-5.2.3 1.7 1.3 2.7 2.6 3.1-.1-3.1-1-5.6.3-8.2z"/>',
  // Settings' seat at the TV: the TV, and the chair on one side of it.
  seatBelow: '<rect x="4.5" y="3.75" width="15" height="10.5" rx="1.5"/><rect x="9" y="17.25" width="6" height="3.75" rx="1.2" fill="currentColor" stroke="none"/>',
  seatAbove: '<rect x="4.5" y="9.75" width="15" height="10.5" rx="1.5"/><rect x="9" y="3" width="6" height="3.75" rx="1.2" fill="currentColor" stroke="none"/>',
  seatLeft: '<rect x="8.25" y="6" width="13.5" height="12" rx="1.5"/><rect x="2.25" y="9" width="3.75" height="6" rx="1.2" fill="currentColor" stroke="none"/>',
  seatRight: '<rect x="2.25" y="6" width="13.5" height="12" rx="1.5"/><rect x="18" y="9" width="3.75" height="6" rx="1.2" fill="currentColor" stroke="none"/>',
  // The TV card.
  // The minimap's two: one filled square of a grid (its size on the TV), and a frame aimed at a point (the DM's view).
  cell: '<rect x="8.6" y="8.6" width="6.8" height="6.8" fill="currentColor" stroke="none"/><path d="M8.6 2.5v19M15.4 2.5v19M2.5 8.6h19M2.5 15.4h19"/>',
  focus: '<path d="M3.429 8.571V5.429a2 2 0 0 1 2-2h3.142M15.429 3.429h3.142a2 2 0 0 1 2 2v3.142M20.571 15.429v3.142a2 2 0 0 1-2 2h-3.142M8.571 20.571H5.429a2 2 0 0 1-2-2v-3.142"/><circle cx="12" cy="12" r="3.4"/>',
  send: '<path d="M6 3.943L20.229 12 6 20.057z"/>',
  fullscreen: '<path d="M3.429 8.571V3.429h5.143M15.429 3.429h5.143v5.143M20.571 15.429v5.143h-5.142M8.571 20.571H3.429v-5.142"/>',
  exitFull: '<path d="M8.571 3.429v5.143H3.429M20.571 8.571h-5.142V3.429M15.429 20.571v-5.142h5.142M3.429 15.429h5.143v5.142"/>',
  // The damage types on the fight table's attacks: Tabler Icons outline paths (MIT, © 2020-2024 Paweł Kuna, tabler.io/icons).
  dmgSlashing: '<path d="M20 4v5l-9 7l-4 4l-3 -3l4 -4l7 -9z"/><path d="M6.5 11.5l6 6"/>',
  dmgPiercing: '<path d="M5 12l14 0"/><path d="M15 16l4 -4"/><path d="M15 8l4 4"/>',
  dmgBludgeoning: '<path d="M11.414 10l-7.383 7.418a2.091 2.091 0 0 0 0 2.967a2.11 2.11 0 0 0 2.976 0l7.407 -7.385"/><path d="M18.121 15.293l2.586 -2.586a1 1 0 0 0 0 -1.414l-7.586 -7.586a1 1 0 0 0 -1.414 0l-2.586 2.586a1 1 0 0 0 0 1.414l7.586 7.586a1 1 0 0 0 1.414 0z"/>',
  dmgAcid: '<path d="M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0c2.602 -2.105 3.262 -5.708 1.566 -8.546l-4.89 -7.26c-.42 -.625 -1.287 -.803 -1.936 -.397a1.376 1.376 0 0 0 -.41 .397l-4.893 7.26c-1.695 2.838 -1.035 6.441 1.567 8.546z"/>',
  dmgCold: '<path d="M10 4l2 1l2 -1"/><path d="M12 2v6.5l3 1.72"/><path d="M17.928 6.268l.134 2.232l1.866 1.232"/><path d="M20.66 7l-5.629 3.25l.01 3.458"/><path d="M19.928 14.268l-1.866 1.232l-.134 2.232"/><path d="M20.66 17l-5.629 -3.25l-2.99 1.738"/><path d="M14 20l-2 -1l-2 1"/><path d="M12 22v-6.5l-3 -1.72"/><path d="M6.072 17.732l-.134 -2.232l-1.866 -1.232"/><path d="M3.34 17l5.629 -3.25l-.01 -3.458"/><path d="M4.072 9.732l1.866 -1.232l.134 -2.232"/><path d="M3.34 7l5.629 3.25l2.99 -1.738"/>',
  dmgFire: '<path d="M12 11.5c2 -2.96 0 -7 -1 -8c0 3.038 -1.773 4.741 -3 6c-1.226 1.26 -2 3.24 -2 5a6 6 0 1 0 12 0c0 -1.532 -1.056 -3.94 -2 -5c-1.786 3 -2.791 3 -4 2z"/>',
  dmgForce: '<path d="M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6z"/>',
  dmgLightning: '<path d="M13 3l0 7l6 0l-8 11l0 -7l-6 0l8 -11"/>',
  dmgNecrotic: '<path d="M12 4c4.418 0 8 3.358 8 7.5c0 1.901 -.755 3.637 -2 4.96l0 2.54a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-2.54c-1.245 -1.322 -2 -3.058 -2 -4.96c0 -4.142 3.582 -7.5 8 -7.5z"/><path d="M10 17v3"/><path d="M14 17v3"/><path d="M9 11m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M15 11m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>',
  dmgPoison: '<path d="M9 3l6 0"/><path d="M10 9l4 0"/><path d="M10 3v6l-4 11a.7 .7 0 0 0 .5 1h11a.7 .7 0 0 0 .5 -1l-4 -11v-6"/>',
  dmgPsychic: '<path d="M15.5 13a3.5 3.5 0 0 0 -3.5 3.5v1a3.5 3.5 0 0 0 7 0v-1.8"/><path d="M8.5 13a3.5 3.5 0 0 1 3.5 3.5v1a3.5 3.5 0 0 1 -7 0v-1.8"/><path d="M17.5 16a3.5 3.5 0 0 0 0 -7h-.5"/><path d="M19 9.3v-2.8a3.5 3.5 0 0 0 -7 0"/><path d="M6.5 16a3.5 3.5 0 0 1 0 -7h.5"/><path d="M5 9.3v-2.8a3.5 3.5 0 0 1 7 0v10"/>',
  dmgRadiant: '<path d="M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7"/>',
  dmgThunder: '<path d="M21 12h-2c-.894 0 -1.662 -.857 -1.761 -2c-.296 -3.45 -.749 -6 -2.749 -6s-2.5 3.582 -2.5 8s-.5 8 -2.5 8s-2.452 -2.547 -2.749 -6c-.1 -1.147 -.867 -2 -1.763 -2h-2"/>',
};

let _iconSeq = 0;

// `size` is the default for a place no stylesheet sizes: 12, 14, 16 or 18.
function uiIcon(k, size) {
  const s = size || 14;
  const id = 'uiic' + (++_iconSeq);
  return `<svg class="ui-icon i-${k} ic-${s}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${UI_ICON_PATHS[k].replace(/@ID@/g, id)}</svg>`;
}

// Each <i data-icon="key" data-size="n"> under `root` becomes its icon, keeping the i's id, classes, title and style.
function uiIconFill(root) {
  for (const el of root.querySelectorAll('i[data-icon]')) {
    const t = document.createElement('template');
    t.innerHTML = uiIcon(el.dataset.icon, +el.dataset.size || 0);
    const svg = t.content.firstChild;
    for (const a of el.attributes) {
      if (a.name === 'class') svg.classList.add(...a.value.split(/\s+/).filter(Boolean));
      else if (!/^data-(icon|size)$/.test(a.name)) svg.setAttribute(a.name, a.value);
    }
    el.replaceWith(svg);
  }
}

// The nine weather glyphs, 14 on screen, outside the library but on its line width. Each 16 viewBox centres its drawing
// by its ink, so it stands centred on a name beside it: [viewBox, drawing].
const _UI_WX_DOT = (x, y) => `<circle cx="${x}" cy="${y}" r=".75" fill="currentColor" stroke="none"/>`;
const UI_WEATHER_ICONS = {
  none: ['0 0 16 16', '<circle cx="8" cy="8" r="5.714"/><path d="M4 12L12 4"/>'],
  rain: ['0.59 -0.32 16 16', '<path d="M4.5 9.5h7a2.7 2.7 0 0 0 .3-5.4 3.6 3.6 0 0 0-6.9.9A2.3 2.3 0 0 0 4.5 9.5z"/><path d="M5.5 11.5l-.8 2M8.5 11.5l-.8 2M11.5 11.5l-.8 2"/>'],
  storm: ['0.59 0.68 16 16', '<path d="M4.5 9.5h7a2.7 2.7 0 0 0 .3-5.4 3.6 3.6 0 0 0-6.9.9A2.3 2.3 0 0 0 4.5 9.5z"/><path d="M8.5 10.5l-1.5 2.5h2l-1.5 2.5"/>'],
  snowfall: ['0 0 16 16', '<path d="M8 1.5v13M2.4 4.75l11.2 6.5M2.4 11.25l11.2-6.5"/>'],
  blizzard: ['0.3 0 16 16', '<path d="M6 1.5v9M2.1 3.75l7.8 4.5M2.1 8.25l7.8-4.5"/><path d="M8.5 12h6M10.5 14.5h4"/>'],
  fair: ['-0.05 -0.75 16 16', '<circle cx="5.5" cy="5.5" r="2.3"/><path d="M5.5 1v1M1 5.5h1M2.3 2.3l.7.7M8.7 2.3l-.7.7"/><path d="M6 13.5h6.5a2.3 2.3 0 0 0 .2-4.6 3 3 0 0 0-5.7.7A2 2 0 0 0 6 13.5z"/>'],
  // Sun behind haze, a volcano with ash, a dune under wind.
  mist: ['0 -0.75 16 16', '<path d="M5.2 7a2.8 2.8 0 0 1 5.6 0"/><path d="M8 2v1M3.6 3.8l.7.7M12.4 3.8l-.7.7"/><path d="M2 9.5h12"/><path d="M3.5 12.5h9"/>'],
  ash: ['0 -0.08 16 16', '<path d="M2.5 14.2l3.8-6.4h3.4l3.8 6.4"/>' + _UI_WX_DOT(7, 4.8) + _UI_WX_DOT(9.4, 3.4) + _UI_WX_DOT(8.6, 1.8) + _UI_WX_DOT(11, 5.2)],
  dust: ['0 -0.45 16 16', '<path d="M1.5 13.5c2.6-3.4 6-4.3 9-2.9 1.3.6 2.4 1.6 4 2.9"/><path d="M2 4.8h8a1.6 1.6 0 1 0-1.6-1.6"/><path d="M3.5 7.6h7"/>'],
};

function uiWeatherIcon(id) {
  const g = UI_WEATHER_ICONS[id] || UI_WEATHER_ICONS.none;
  return `<svg class="ui-icon i-wx ic-14" width="14" height="14" viewBox="${g[0]}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${g[1]}</svg>`;
}

// Pathfinder's action costs, ten tall at the text's size: one, two or three actions, a free action, a reaction.
const _UI_DIAMOND = x => `<path d="M${x} 0.8 ${x + 4.2} 5 ${x} 9.2 ${x - 4.2} 5Z"/>`;
const UI_ACTION_W = { 1: 10, 2: 17, 3: 24, free: 10, reaction: 12 };
const UI_ACTION_PATHS = {
  1: _UI_DIAMOND(5),
  2: _UI_DIAMOND(5) + _UI_DIAMOND(12),
  3: _UI_DIAMOND(5) + _UI_DIAMOND(12) + _UI_DIAMOND(19),
  free: '<path d="M5 1.6 8.4 5 5 8.4 1.6 5Z" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  reaction: '<path d="M2 8.5C2 4 5 1.5 8.6 1.5V0L11.6 3 8.6 6V4.4C6 4.4 4 6 3.6 8.5Z"/>',
};

function uiAction(k) {
  const w = UI_ACTION_W[k];
  return w ? `<svg class="i-act" width="${w}" height="10" viewBox="0 0 ${w} 10" fill="currentColor">${UI_ACTION_PATHS[k]}</svg>` : '';
}

if (typeof document !== 'undefined') uiIconFill(document);
