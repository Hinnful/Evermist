'use strict';
// answers.js — what the app answers the library (kit/frame.js): where a viewing setting is kept, the search and Help,
// and the other pages of two maps.
kit.answers({
  // A viewing setting fails quietly: the window opens where a new one does.
  keep: {
    get(viewKey) { try { return localStorage.getItem(viewKey); } catch (_) { return null; } },
    set(viewKey, text) { try { localStorage.setItem(viewKey, text); } catch (_) {} },
  },
  find: () => searchOpen(),
  help: () => toggleLegend(),
  farMenu: msg => paneMenuSend(msg),
  // A column has no window of its own: the DM window closes its last one (panes.js).
  farClose: isPane ? () => { paneTellShell({ type: 'pane-window-close' }); return true; } : null,
});
