'use strict';
// mapSettingsPane.js — the dock's Map settings pane: the grid, weather and fog, rooms and lights, and the floor plan's card. It reads the
// app's own state, the selected column's in two-map mode, and every change goes through the function that owns it.

const _MS_GRID_TYPES = [{ value: 'square', icon: 'gridSquare', title: 'Square' }, { value: 'hex-pointy', icon: 'gridHex', title: 'Hex' }];
const _MS_LINES = [{ value: 'solid', title: 'Solid' }, { value: 'dashed', title: 'Dashed' }, { value: 'dotted', title: 'Dotted' }];
const _MS_WIDTHS = [{ value: 1, title: 'Thin' }, { value: 2, title: 'Medium' }, { value: 4, title: 'Thick' }];
const _MS_COLOURS = [['#ffffff', 'White'], ['#000000', 'Black'], ['#8a8f98', 'Grey'], ['#e8b23a', 'Gold'], ['#d9574a', 'Red']];
const _MS_TOD = [{ value: 'none', icon: 'none', title: 'None' }, { value: 'day', icon: 'day', title: 'Day' }, { value: 'dusk', icon: 'dusk', title: 'Dusk' }, { value: 'night', icon: 'night', title: 'Night' }];
const _MS_FOG = [{ value: 'default', icon: 'cloud', title: 'Default' }, { value: 'blood', icon: 'drops', title: 'Blood' }, { value: 'toxic', icon: 'flask', title: 'Toxic' },
  { value: 'ice', icon: 'icicles', title: 'Ice' }, { value: 'fire', icon: 'fire', title: 'Fire' }];
const MS_CELL = { min: 10, max: 400 };

let _msView = null, _msPicker = null;
// What the selected column says it wears, in two-map mode, where the shell holds none of its own.
const _msTold = { fogTheme: undefined, weather: undefined, timeOfDay: undefined };
// The grid being fitted to the map, here or in a column.
let _msFitting = false;

const _msPct = () => Math.round(Math.max(0, Math.min(1, gridOpacity)) * 100);

// "31 by 22 squares", from the open map (the selected column's in two-map mode). Nothing with no map.
function _msCells() {
  const { mapWidth: w, mapHeight: h } = paneScope();
  if (!(w > 0 && h > 0 && gridSize > 0)) return undefined;
  return gridMode === 'square'
    ? t.plural(Math.round(h / gridSize), '{c} by {n} square', '{c} by {n} squares', { c: Math.round(w / gridSize) })
    : t.plural(Math.round(h / (1.5 * gridSize)), '{c} by {n} hex', '{c} by {n} hexes', { c: Math.round(w / (gridSize * Math.sqrt(3))) });
}

const _msGrid = () => kit.part({ name: 'cp-sec-grid', title: 'Grid', bodyName: 'cp-grid-body', end: [
  kit.press({ name: 'cp-grid-reset', kind: 'tertiary', dense: true, icon: 'reset', label: 'Reset', title: 'Reset grid settings', act: 'resetGrid' }),
  kit.switch({ name: 'cp-grid-switch', on: gridEnabled, label: 'Grid', title: 'Grid (G)', act: 'grid' })] }, [
  kit.block('Type', kit.well({ name: 'cp-gridtype-row', items: _MS_GRID_TYPES, value: gridMode, act: 'type' })),
  kit.block('Cell size', kit.row2([
    kit.stepper({ name: 'grid-size-num', names: ['cp-grid-dec', 'cp-grid-inc'], value: Math.round(gridSize), unit: 'px', title: 'Cell size', less: 'Smaller cells', more: 'Bigger cells', act: 'cell', step: 'cellStep' }),
    kit.press({ name: 'cp-grid-calibrate', icon: 'fit', label: 'Fit to map', title: 'Fit the grid to the map: drag a square across the map\'s own cells', on: _msFitting, act: 'fit' })]),
  { value: _msCells(), valueName: 'cp-grid-count' }),
  kit.block('Line style', kit.well({ name: 'cp-gridline-row', items: _MS_LINES.map(l => ({ ...l, icon: kit.lineSample({ pattern: l.value }) })), value: gridLineStyle, act: 'line' })),
  // A width that is none of the three lights nothing.
  kit.block('Thickness', kit.well({ name: 'cp-gridwidth-row', items: _MS_WIDTHS.map(w => ({ ...w, icon: kit.lineSample({ weight: w.value }) })), value: gridLineWidth, act: 'width' })),
  kit.block('Colour', kit.swatches({ name: 'cp-grid-swatches', colours: _MS_COLOURS, value: gridColor.toLowerCase(), act: 'colour', any: { name: 'cp-grid-custom', title: 'Any colour', act: 'anyColour' } })),
  kit.block('Opacity', kit.slider({ name: 'cp-grid-opacity', value: _msPct(), title: 'Grid opacity', act: 'opacity' }), { value: _msPct() + '%', valueName: 'cp-grid-opacity-val' }),
]);

// Each fog's icon wears its theme's door-light colour, or its own.
function _msFogTone(id) {
  const rec = fogThemeRecord(id);
  return rec.icon ? 'var(' + rec.icon + ')' : 'rgb(' + rec.doorLight.map(v => Math.round(v * 255)).join(',') + ')';
}
const _msWeather = () => weatherNormalize(_msTold.weather === undefined ? weatherId : _msTold.weather);

function _msFog() {
  const wx = _msWeather();
  return kit.part({ name: 'cp-sec-fog', title: 'Weather and Fog', end: kit.press({ name: 'cp-fog-reset', kind: 'tertiary', dense: true, icon: 'reset', label: 'Reset',
    title: 'Reset weather, time of day and the fog theme', act: 'resetFog' }) }, [
    kit.block('Time of day', kit.well({ name: 'cp-tod-row', items: _MS_TOD, value: timeOfDayNormalize(_msTold.timeOfDay === undefined ? timeOfDayId : _msTold.timeOfDay), act: 'timeOfDay' })),
    // Nine presets do not read as a row of icons, so Weather alone is a field whose list names every preset.
    kit.block('Weather', kit.pick({ name: 'cp-wx-field', wide: true, icon: kit.weather(wx), value: t(WEATHER_PRESETS[wx].label), own: true, title: 'Weather on this map', listTitle: 'Every weather', act: 'weather' })),
    kit.block('Fog', kit.well({ name: 'cp-fogtheme-row', items: _MS_FOG.map(f => ({ ...f, tone: _msFogTone(f.value) })), value: fogThemeRecord(_msTold.fogTheme === undefined ? fogTheme : _msTold.fogTheme).id, act: 'fog' })),
  ]);
}

// The load button with no plan, its card with one; read from the selected column in two-map mode.
function _msPlan() {
  const { hasPlan, planRooms: rooms, planLights: lights, planName: file } = paneScope();
  // A plan stored before its file name was kept reads "Floor plan".
  return kit.block('Floor plan', [
    hasPlan ? kit.loaded({ name: 'cp-plan-card', headName: 'cp-plan-head', icon: 'file', label: file ? file.replace(/\.(dd2vtt|uvtt|df2vtt)$/i, '') : t('Floor plan'), full: file, own: true, act: 'loadPlan', title: 'Load another floor plan',
      sub: t('{rooms}, {lights}', { rooms: t.plural(rooms, '{n} room', '{n} rooms'), lights: lights ? t.plural(lights, '{n} light', '{n} lights') : t('no lights') }),
      remove: { name: 'cp-plan-remove', title: 'Remove the floor plan', act: 'removePlan' },
      acts: [{ name: 'btn-floorplan', icon: 'polygon', label: 'Draw rooms', title: 'Draw Rooms from the floor plan', disabled: !rooms && 'The floor plan has no rooms', act: 'drawRooms' },
        { name: 'btn-lights-redraw', icon: 'polygon', label: 'Draw lights', title: 'Redraw the lights from the floor plan', disabled: !lights && 'The floor plan has no lights', act: 'drawLights' }] })
      : kit.press({ name: 'cp-src-plan', icon: 'file', label: 'Load floor plan…', title: 'Load a floor plan for this map', disabled: !(panesActive || currentScene) && 'Open a map first', act: 'loadPlan' }),
    kit.files({ name: 'cp-plan-input', accept: '.dd2vtt,.uvtt,.df2vtt', act: 'planFile' })]);
}

const _msRooms = () => kit.part({ name: 'cp-sec-rooms', title: 'Rooms and lights' }, [
  kit.switches([
    kit.switchRow({ name: 'cp-labels-row', on: showRoomLabels, label: 'Room names', title: 'Room names on your screen only. The TV never shows them. (L)', act: 'labels' }),
    kit.switchRow({ name: 'cp-lights-row', on: !paneScope().lightsHidden, label: 'Lights', title: 'Lights', act: 'lights' })]),
  _msPlan(),
]);

const _msShow = () => kit.pane({ title: kit.words(mapNameShown(), { name: 'scene-dd-name', own: true }), end: kit.press({ name: 'btn-two-maps', kind: 'tertiary', dense: true, icon: 'twoMaps', label: 'Two maps',
  title: panesActive ? 'Back to one map' : 'Show a second map beside this one', on: panesActive, act: 'twoMaps' }) }, [_msGrid(), _msFog(), _msRooms()]);

// ⚠ A reset ASKS FIRST: it is a word on the section's title, so the question is the only warning there is.
const _msAskReset = (message, run) => kit.ask({ title: 'Reset settings?', message, confirmLabel: 'Reset', danger: true, onConfirm: run });

const _msActs = {
  twoMaps: () => toggleTwoMaps(),
  grid: () => gridSet({ gridEnabled: !gridEnabled }),
  type: type => gridSet({ gridMode: type, gridEnabled: true }),   // picking a type turns the grid on
  cell: (at, { value }) => { const n = kit.number(value, MS_CELL); if (n === null) mapSettingsDraw(); else gridSet({ gridSize: n }); },
  cellStep: at => gridSet({ gridSize: Math.max(MS_CELL.min, Math.min(MS_CELL.max, Math.round(gridSize) + +at)) }),
  line: style => gridSet({ gridLineStyle: style }),
  width: w => gridSet({ gridLineWidth: +w }),
  colour: c => gridSet({ gridColor: c }),
  anyColour: (at, { from }) => _msPicker.open(from),
  opacity: (at, { value }) => gridSet({ gridOpacity: value / 100 }),
  // The gesture draws the shape the grid is made of, so every grid type can be fitted, one switched off too: gridMode keeps its value.
  // ⚠ In two-map mode it runs inside the column, whose dock is hidden; the column reports back (`pane-calibrate`, panes.js).
  fit: () => { if (panesActive) paneForward('calibrate', { on: !paneScope().gridCalArmed }); else armGridCalibration(!gridCalArmed); },
  resetGrid: () => _msAskReset('Grid type, size, line style, thickness, colour and opacity go back to their defaults.', gridReset),
  timeOfDay: id => chooseTimeOfDay(id),
  weather: (at, { from }) => kit.menu(WEATHER_IDS.map(id => ({ id, label: WEATHER_PRESETS[id].label, on: id === _msWeather(), icon: kit.weather(id), run: () => chooseWeather(id) })), from, { gap: 10 }),
  fog: id => setFogTheme(id),
  resetFog: () => _msAskReset('Weather goes back to No weather, time of day to None, and the fog theme to Default.', () => {
    setFogTheme('default');
    chooseWeather('none');
    chooseTimeOfDay('none');
  }),
  labels: () => toggleRoomLabels(),
  lights: () => { if (!paneForward('lights-toggle')) toggleLightsHidden(); },   // a column turns its own, and reports back
  loadPlan: () => kit.askFiles('cp-plan-input'),
  planFile: (at, { value }) => { if (!paneForward('plan-file', { file: value[0] })) loadPlanFile(value[0]); },
  removePlan: () => kit.ask({ title: 'Remove the floor plan?', message: 'Rooms and lights already drawn stay. Load it again any time.', confirmLabel: 'Remove', danger: true,
    onConfirm: () => { if (!paneForward('plan-remove')) removeFloorPlan(); } }),
  drawRooms: () => { if (!paneForward('floorplan')) drawStoredFloorPlan(); },
  drawLights: () => { if (!paneForward('lights-plan')) drawPlanLights(); },
};

function initMapSettings() {
  _msView = kit.view('dock-pane-scene', { show: _msShow, acts: _msActs });
  _msPicker = kit.popout('cp-pop-grid', {
    show: () => ({ title: 'Grid colour', body: kit.body(kit.picker({ name: 'cp-grid-picker', label: 'Colour', hue: 'Hue', value: gridColor, alpha: _msPct(), alphaTitle: 'Grid opacity', does: { type: 'colour', save: 'opacity' } })) }),
    acts: { colour: (at, { value }) => gridSet({ gridColor: value }), opacity: (at, { value }) => gridSet({ gridOpacity: value / 100 }) },
  });
  initGridCalibrate();
}

// ⚠ A COLUMN SAYS WHEN ITS PANE WOULD READ DIFFERENTLY: the shell draws the pane from the selected column (paneScope), and a forwarded
// load, removal or toggle lands whenever the column is done. Only on a change, since a light's drag ends here every frame.
let _msToldShell = null;
function _msTellShell() {
  if (!isPane) return;
  const s = paneScope(), now = [s.lightsHidden, s.hasPlan, s.planRooms, s.planLights, s.planName].join('|');
  if (now === _msToldShell) return;
  _msToldShell = now;
  paneTellShell({ type: 'pane-settings-changed' });
}

// The one redraw, called by whatever changed something the pane shows. `told`: what the selected column wears; `fitting`: the grid being
// fitted, here or there.
function mapSettingsDraw(told, fitting) {
  _msTellShell();
  if (told) Object.assign(_msTold, told);
  if (fitting !== undefined) _msFitting = fitting;
  if (!_msView) return;
  _msView.draw();
  _msPicker.draw();
}
