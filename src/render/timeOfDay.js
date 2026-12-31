'use strict';
// timeOfDay.js — the open map's Time of day: the DM's pick. How it is drawn is the library's (kit/map/dayLight.js), its kinds
// timeOfDayPlan.js's.

// instant: a map opening. Otherwise the grade fades from what is on screen. Answers whether anything changed.
function setTimeOfDay(id, instant) {
  const next = timeOfDayNormalize(id);
  if (!instant && next === timeOfDayId) return false;
  timeOfDayId = next;
  kit.sky.time(next, instant);
  if (!instant) weatherMarkSend();
  return true;
}

// What the DM's control does: in two-map mode the selected column owns the map.
function chooseTimeOfDay(id) {
  if (paneForward('time-of-day', { id })) { mapSettingsDraw({ timeOfDay: timeOfDayNormalize(id) }); return; }
  applyTimeOfDayChoice(id);
}

function applyTimeOfDayChoice(id) {
  if (timeOfDayNormalize(id) !== timeOfDayId) undoSettingsPush();
  if (setTimeOfDay(id, false)) scheduleAutoSave();
  mapSettingsDraw({ timeOfDay: undefined });
}
