'use strict';
// companionSwitch.js — Settings' "Crystal companion" switch and where it is kept.
// ⚠ Stored only when off, so a missing key means on and the previous release ignores it.

const COMPANION_OFF_KEY = 'evermist.companionOff';

function companionStoredOn() {
  try { return localStorage.getItem(COMPANION_OFF_KEY) !== '1'; } catch (_) { return true; }
}

function companionSwitchInit() {
  const host = document.getElementById('settings-companion');
  if (!host) return;
  host.innerHTML = uiSwitchRowHtml({ label: t('Crystal companion'), attrs: { 'data-no-i18n': true } });
  uiSwitchWire(host.firstChild, { get: companionStoredOn, set: on => {
    try { if (on) localStorage.removeItem(COMPANION_OFF_KEY); else localStorage.setItem(COMPANION_OFF_KEY, '1'); } catch (_) {}
    companionSetOn(on);
  } });
}
