'use strict';
// which.js — which of the app's pages this is: the DM's window, the Player's, or a pane, the whole app in a frame, one per column of
// two-map mode, with its chrome put away. `paneId` names the column and is what its Player window and its IPC are keyed by, so it stands in
// every message this page sends.
const isPlayer = new URLSearchParams(location.search).get('mode') === 'player';
const isPane = new URLSearchParams(location.search).get('mode') === 'pane';
const paneId = new URLSearchParams(location.search).get('pane') || '';
