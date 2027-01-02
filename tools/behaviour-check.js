#!/usr/bin/env node
'use strict';

// behaviour-check.js — every rule of the catalog's live examples (tools/catalog/behaviour.js), performed with real mouse,
// wheel and keys inside the example (rig/user.js), on a page loaded afresh for each. What the reader sees on the stage is
// read here, never taken from the stage's word; then the rule must have its tick, and a rule not performed none. Then one
// token of the radius and one of the font are changed, and every button and every word on the catalog must follow (token.*).
//
//   node tools/behaviour-check.js [rule …]      a rule by its id (menu.out), or all of them
//
// Exit 0 clean, 1 with one line per failed rule, 3 when the check could not run. The window never shows: headless.js.

const path = require('path');
const { relaunch, inElectron } = require('./headless');
const { CAT_BEHAVIOUR } = require('./catalog/behaviour');

const WIDTH = 1280;
const CATALOG = path.join(__dirname, 'catalog.html');

const need = (ok, what) => { if (!ok) throw new Error(what); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// What is drawn on the stage with the map and the library: the menus on screen, the rooms and which is drawn picked, the
// names of the rows, the name being typed, how far the map and the list are scrolled.
const LIBRARY = `(() => {
  const blue = getComputedStyle(document.documentElement).getPropertyValue('--b-icon').trim();
  const probe = document.body.appendChild(document.createElement('i')); probe.style.color = blue;
  const picked = getComputedStyle(probe).color; probe.remove();
  const shown = (e) => e.getClientRects().length > 0, field = document.querySelector('.lib-row .ui-field.name');
  const rooms = [...document.querySelectorAll('.sg-room')].filter(shown);
  return { menus: [...document.querySelectorAll('.ui-menu-pop')].filter(shown).length, rooms: rooms.length,
    picked: rooms.findIndex((r) => getComputedStyle(r).borderTopColor === picked),
    names: [...document.querySelectorAll('.lib-row')].filter(shown).map((r) => (r.querySelector('.lib-name') || { textContent: null }).textContent),
    field: field ? field.value : null, map: Math.round(document.querySelector('.sg-ground').getBoundingClientRect().top) };
})()`;
// The fields as the reader sees them: what each holds, what the lines under them say is saved, and which one has the keys.
const FIELDS = `(() => {
  const by = (id) => document.getElementById(id), has = document.activeElement;
  return { at: has && has !== document.body ? has.id : '', name: by('sg-name').value, size: by('sg-size').value, find: by('sg-find').value,
    saidName: by('sg-name-saved').textContent, saidSize: by('sg-size-saved').textContent, rows: document.querySelectorAll('#sg-found .ui-row').length,
    ring: getComputedStyle(by('sg-name')).boxShadow !== 'none' };
})()`;
// The two windows as drawn: where each stands, what its page is titled, and which one lies on top where they overlap.
const WINDOWS = `(() => {
  const rail = document.querySelector('.ui-dock-rail').getBoundingClientRect().left, out = { right: rail, bottom: innerHeight, front: null };
  const box = (p) => { const e = document.getElementById(p + '-panel'), r = e.getBoundingClientRect();
    return e.getClientRects().length ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, title: e.querySelector('.ui-wbody .ui-stitle').textContent } : null; };
  const a = out.sn = box('sn'), b = out.sb = box('sb');
  if (!a || !b) return out;
  const x = (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2, y = (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2;
  const on = document.elementFromPoint(x, y), win = on && on.closest('.bsw');
  out.front = win ? win.id.slice(0, 2) : null;
  return out;
})()`;

// The common controls as drawn: where a switch's or a slider's knob stands, which boxes carry a mark, where the ring is, and the
// words under them that say what was saved.
const CONTROLS = `(() => {
  const by = (id) => document.getElementById(id), all = (s) => [...document.querySelectorAll(s)], says = (id) => (by(id) ? by(id).textContent : '');
  const dot = (e) => { const r = e.getBoundingClientRect(), k = getComputedStyle(e, '::after'); return { x: r.left + parseFloat(k.left), y: r.top + parseFloat(k.top) }; };
  const mark = (e) => { const k = getComputedStyle(e, '::after'); return k.content === 'none' ? '' : k.borderLeftStyle === 'solid' && k.borderLeftWidth !== '0px' ? 'v' : '-'; };
  const has = document.activeElement, box = by('sc-box'), area = document.querySelector('.ui-picker-area');
  return { at: has && has !== document.body ? has.id || has.dataset.tick || has.dataset.color || has.className : '',
    switches: all('.ui-switch').map((e) => dot(e).x - e.getBoundingClientRect().left > 8), why: all('.ui-swrow[aria-disabled]').map((e) => e.title).join(),
    beasts: all('#sc-beasts .ui-tick').map(mark).join('|'), tracks: all('#sc-tracks .ui-tick').map(mark).join('|'), all: by('sc-all') ? mark(by('sc-all')) : '',
    knobs: all('.ui-slider').map((e) => dot(e).x), ring: all('#sc-row .ui-swatch').findIndex((e) => getComputedStyle(e).outlineStyle === 'solid' && getComputedStyle(e).outlineColor === getComputedStyle(document.documentElement).getPropertyValue('--b-icon').trim().replace(/^#(..)(..)(..)$/, (m, r, g, b) => 'rgb(' + [r, g, b].map((h) => parseInt(h, 16)).join(', ') + ')')),
    pop: !!by('sc-pop') && by('sc-pop').getClientRects().length > 0, point: area && area.getClientRects().length ? dot(area) : null, code: by('sc-picker-code') ? by('sc-picker-code').value : '',
    said: says('sc-said'), colour: says('sc-colour'), hand: says('sc-hand'), open: says('sc-open'), count: says('sc-count'), scroll: box ? box.scrollTop : 0 };
})()`;
// A box on the stage, in its own coordinates.
const boxOf = (c, sel) => c.see(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; })()`);
// A window over a veil, a pop-out, a toast and a resized window as drawn: what is up, where it stands, how wide its list is.
const UP = `(() => {
  const by = (id) => document.getElementById(id), up = (id) => !!by(id) && by(id).getClientRects().length > 0 && !by(id).getAnimations().length, rail = document.querySelector('.ui-dock-rail');
  const box = (id) => { if (!up(id)) return null; const r = by(id).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const probe = document.body.appendChild(document.createElement('i')); probe.style.color = 'var(--b-icon)'; const blue = getComputedStyle(probe).color; probe.remove();
  const rooms = [...document.querySelectorAll('.sg-room')], ground = document.querySelector('.sg-ground');
  return { one: up('sw-one'), two: up('sw-two'), pop: up('sw-pop'), rooms: rooms.length, picked: rooms.findIndex((r) => getComputedStyle(r).borderTopColor === blue),
    map: ground ? Math.round(ground.getBoundingClientRect().top) : 0, toast: box('sw-toast'), dock: box('dock'), hint: up('sw-hint-ok'), card: up('sw-show'), setup: box('sw-setup'), row: box('context-row'), knob: by('sw-size') ? by('sw-size').value : '',
    panel: box('sw-panel'), list: box('sw-list'), right: rail ? rail.getBoundingClientRect().left : 0, bottom: innerHeight };
})()`;
// A page of blocks as drawn: each block's kind and words, the links and which are dashed, the crystals, the numbers, the open link, the menu, the picked.
const DOC = `(() => {
  const say = (e) => e.textContent.replace(/\\u200b/g, ''), all = [...document.querySelectorAll('[data-doc] [data-b]')], line = document.querySelector('.doc-pill input'), has = document.activeElement;
  return { words: all.map(say), h: all.filter((b) => parseFloat(getComputedStyle(b.querySelector('.doc-x') || b).fontSize) > 16).length, links: [...document.querySelectorAll('[data-doc] .ui-mention')].map((e) => say(e) + (getComputedStyle(e).outlineStyle === 'dashed' ? '?' : '')),
    gems: document.querySelectorAll('[data-doc] .sp-gem').length, val: [...document.querySelectorAll('[data-doc] .ui-value')].map(say).join(), line: line && line.value, at: line && line.selectionStart,
    menu: [...document.querySelectorAll('.doc-menu, .ui-menu-pop')].filter((e) => e.getClientRects().length && !e.getAnimations().length).length, cells: document.querySelectorAll('[data-doc] .em-td').length, cell: !!(has && has.closest('.em-td')),
    on: all.findIndex((b) => b.contains(has)), picked: all.filter((b) => getComputedStyle(b, '::after').content !== 'none').length };
})()`;
const mid = (b, at = 0.5) => ({ x: b.l + b.w * at, y: b.t + b.h / 2 });
const sliderOf = (id) => ':has(> #' + id + ')';

const MORE = '.lib-row > .lib-more:not(.peek)', ROOM = { sel: '.sg-room', nth: 1 }, NAME = { sel: '.lib-name', nth: 2 };
const place = (w) => w && [w.left, w.top, w.right, w.bottom].map(Math.round);

// `u` the hands, `see(what)` the stage read once, `until(what, ok, why)` read until it holds, `hold(ms)` time for a
// thing that must not happen.
async function menuOpen(c) {
  await c.u.click(MORE);
  return c.until(LIBRARY, (s) => s.menus === 1, 'the button opened no menu');
}
async function typeName(c, text) {
  await c.u.dblclick(NAME);
  const s = await c.until(LIBRARY, (x) => x.field !== null, 'a double click on a name opened no field');
  await c.u.type(text);
  await c.until(LIBRARY, (x) => x.field === text, 'the field did not take the new name');
  return s;
}
// A field clicked into and its words replaced.
async function fill(c, sel, text) {
  await c.u.click(sel);
  await c.u.selectAll();
  await c.u.type(text);
}
async function keptBy(c, leave, how) {
  await fill(c, '#sg-name', 'Башня');
  need((await c.see(FIELDS)).saidName === 'Сохранено: Склеп', 'the name was saved before the field was left');
  await leave();
  const s = await c.until(FIELDS, (x) => x.at !== 'sg-name' && x.saidName === 'Сохранено: Башня', how + ' did not save the name and leave the field');
  need(s.name === 'Башня' && !s.ring, how + ' left the field with ' + JSON.stringify(s.name) + (s.ring ? ' and its ring' : ''));
}
const nameIs = (c, name, why) => c.until(LIBRARY, (s) => s.field === null && s.names[2] === name, why);
const windowsUp = (c) => c.until(WINDOWS, (s) => s.sn && s.sb && s.front === 'sb', 'the two windows did not come up, the second in front');

async function veilOpen(c) {
  await c.u.click('#sw-help');
  return c.until(UP, (s) => s.one, 'the button opened no window');
}
async function popOpen(c) {
  await c.u.click('#sw-colour');
  return c.until(UP, (s) => s.pop, 'the button opened no pop-out');
}
async function railRaise(c) {
  const was = await windowsUp(c);
  await c.u.click('#sg-rail-sn');
  await c.hold(300);
  const now = await c.see(WINDOWS);
  need(now.sn, 'the button of a covered window shut it');
  need(now.front === 'sn', 'the button of a covered window did not bring it to the front');
  need(same(place(now.sn), place(was.sn)), 'the window moved as it came to the front');
}
async function railShut(c) {
  await windowsUp(c);
  await c.u.click('#sg-rail-sb');
  await c.until(WINDOWS, (s) => !s.sb, 'the button of a window in full view did not shut it');
  need((await c.see(WINDOWS)).sn, 'the other window shut too');
}
async function railOpen(c) {
  // Moved first, so it stands where nothing but its own memory would put it back.
  await windowsUp(c);
  const at = await c.u.at('#sb-head .ui-crumb.last');
  await c.u.drag(at, { x: at.x + 40, y: at.y + 24 });
  await c.hold(400);
  const stood = place((await c.see(WINDOWS)).sb);
  await c.u.click('#sg-rail-sb');
  await c.until(WINDOWS, (s) => !s.sb, 'the window did not shut');
  // The other window pressed last, so the shut one has to come up over it.
  await c.u.click('#sn-page .ui-stitle');
  await c.u.click('#sg-rail-sb');
  await c.until(WINDOWS, (s) => s.sb, 'the button of a shut window did not open it');
  await c.hold(300);
  const now = await c.see(WINDOWS);
  need(same(place(now.sb), stood), 'the window opened at ' + place(now.sb) + ', it stood at ' + stood);
  need(now.front === 'sb', 'the window opened under the other one');
}

// Each rule by its id: what is done and what must be seen. `also` names the rules its own steps prove on the way.
const DOC_LINK = '.k-act .ui-mention', DOC_TEXT = '.k-p > .doc-x', DOC_ITEM = '.k-li > .doc-x';
const docEnd = async (c, sel) => { await c.u.click(sel); await c.u.press('End'); };
// Words typed at a text's end, a menu waited for, and Enter.
async function docAsk(c, text, sel = DOC_TEXT) {
  await docEnd(c, sel);
  for (const l of text) await c.u.type(l);
  const s = await c.until(DOC, (x) => x.menu === 1, text + ' opened no menu');
  return s;
}
async function docMany(c) {
  const a = await boxOf(c, '.k-act > .doc-x'), b = await boxOf(c, DOC_TEXT);
  await c.u.drag({ x: a.l + 20, y: a.t + a.h / 2 }, { x: b.l + 40, y: b.t + b.h / 2 });
  await c.hold(80);
  return c.until(DOC, (s) => s.picked === 3, 'the blocks between the press and the release are not picked');
}
const PERFORM = {
  'doc.pill': { run: async (c) => {
    const b = await boxOf(c, DOC_LINK);
    await c.u.click({ x: b.l + b.w * 0.4, y: b.t + b.h / 2 });
    const s = await c.until(DOC, (x) => x.line === 'Огненный шар', 'the link did not open');
    need(s.at > 1 && s.at < 9, 'the caret stands at ' + s.at + ', not where it was pressed');
  } },
  'doc.letter': { also: ['doc.pill'], run: async (c) => {
    await c.u.click(DOC_LINK);
    await c.until(DOC, (x) => x.line, 'the link did not open');
    await c.u.press('Backspace');
    await c.until(DOC, (x) => x.line && x.line.length === 11, 'no letter went');
    await c.hold(80);
    await c.u.press('Escape');
    await c.until(DOC, (x) => x.line === null && /\?$/.test(x.links[0]), 'the link with a name nobody has is not dashed');
  } },
  'doc.crystal': { run: async (c) => {
    await docEnd(c, { sel: '.k-act > .doc-x', nth: 1 });
    await c.u.press('Backspace');
    await c.until(DOC, (x) => x.gems === 1, 'one crystal did not go');
  } },
  'doc.inside': { also: ['doc.pill'], run: async (c) => {
    await c.u.click(DOC_LINK);
    await c.until(DOC, (x) => x.line, 'the link did not open');
    await c.u.type('/');
    await c.until(DOC, (x) => x.menu === 1, 'the «/» in a link opened no menu');
    await c.u.press('Enter');
    await c.until(DOC, (x) => x.gems === 3 && x.line, 'no crystal came into the link');
  } },
  'doc.counter': { run: async (c) => { await docAsk(c, ' /счётчик 5'); await c.u.press('Enter'); const s = await c.until(DOC, (x) => x.gems === 7, 'five crystals did not come'); need(!/счётчик/.test(s.words.join()), 'the words typed after the «/» stayed'); } },
  'doc.state': { run: async (c) => { await docAsk(c, ' /счётчик состояния 2'); await c.u.press('Enter'); await c.until(DOC, (x) => x.val === '2', 'the number did not come'); } },
  'doc.link': { run: async (c) => { await docAsk(c, ' @мол'); await c.u.press('Enter'); await c.until(DOC, (x) => x.links.includes('Молния'), 'the link did not come'); } },
  'doc.block': { run: async (c) => { await docAsk(c, '/табл', DOC_ITEM); await c.u.press('Enter'); const s = await c.until(DOC, (x) => x.cells === 4 && x.cell, 'no table came with the caret in it'); need(s.words.length === 6 && !s.words[5], 'the table is not in place of the empty block, with room to write on under it'); } },
  'doc.esc': { run: async (c) => {
    const was = await docAsk(c, ' /');
    await c.u.press('Escape');
    const s = await c.until(DOC, (x) => x.menu === 0, 'Esc left the menu');
    need(s.on === was.on && /\/$/.test(s.words[3]), 'Esc took more than the menu');
  } },
  'doc.enter': { run: async (c) => {
    await c.u.click(DOC_TEXT);
    await c.u.press('Home');
    for (let i = 0; i < 5; i++) await c.u.press('ArrowRight');
    await c.u.press('Enter');
    await c.until(DOC, (x) => x.words[3] === 'Потом' && x.words[4].trim() === 'уходит.' && x.on === 4, 'the text after the caret is not a block of its own');
  } },
  'doc.join': { run: async (c) => { await c.u.click(DOC_TEXT); await c.u.press('Home'); await c.u.press('Backspace'); await c.until(DOC, (x) => x.words.length === 4 && /Потом уходит\.$/.test(x.words[2]), 'the text did not join the one over it'); } },
  'doc.across': { run: async (c) => { await c.u.click(DOC_TEXT); await c.u.press('ArrowDown'); await c.until(DOC, (x) => x.on === 4, 'the caret is not in the next block'); } },
  'doc.drag': { run: async (c) => {
    await c.u.hover(DOC_TEXT);
    const a = await boxOf(c, '.k-p [data-grip]'), b = await boxOf(c, '.k-act');
    await c.u.drag({ x: a.l + a.w / 2, y: a.t + a.h / 2 }, { x: b.l + 40, y: b.t + 2 });
    await c.until(DOC, (x) => x.words[1] === 'Потом уходит.' && x.words.length === 5, 'the block is not where the line stood');
  } },
  'doc.turn': { run: async (c) => {
    await c.u.hover(DOC_TEXT);
    await c.u.click('.k-p [data-grip]');
    await c.until(DOC, (x) => x.menu === 1, 'the handle opened no menu');
    await c.u.click({ sel: '.ui-menu-pop .ui-menu-row', nth: 1 });
    await c.until(DOC, (x) => x.h === 2, 'the block is no heading');
  } },
  'doc.many': { run: docMany },
  'doc.gone': { also: ['doc.many'], run: async (c) => { await docMany(c); await c.u.press('Delete'); await c.until(DOC, (x) => x.words.length === 2, 'the picked blocks stayed'); } },
  'doc.undo': { also: ['doc.many', 'doc.gone'], run: async (c) => { const was = await c.see(DOC); await docMany(c); await c.u.press('Delete'); await c.until(DOC, (x) => x.words.length === 2, 'the picked blocks stayed'); await c.u.press('z', { ctrl: true }); await c.until(DOC, (x) => same(x.words, was.words) && same(x.links, was.links), 'the blocks did not come back'); } },
  'doc.paste': { also: ['doc.many'], run: async (c) => {
    await docMany(c);
    await c.u.press('c', { ctrl: true });
    await c.u.click(DOC_ITEM);
    await c.u.press('v', { ctrl: true });
    await c.until(DOC, (x) => x.words.length === 7 && x.links.length === 2, 'the copies did not come with their links');
  } },
  'field.esc': { run: (c) => keptBy(c, () => c.u.press('Escape'), 'Esc') },
  'field.enter': { run: (c) => keptBy(c, () => c.u.press('Enter'), 'Enter') },
  'field.elsewhere': { run: (c) => keptBy(c, () => c.u.click(ROOM), 'a press elsewhere') },
  'field.range': { run: async (c) => {
    await fill(c, '#sg-size', '900');
    await c.u.press('Enter');
    await c.until(FIELDS, (s) => s.size === '300' && s.saidSize === 'Кисть: 300 пикс', '900 did not become the nearest end');
    await fill(c, '#sg-size', '');
    await c.u.press('Backspace');
    await c.u.press('Escape');
    await c.until(FIELDS, (s) => s.at === '' && s.size === '300', 'an emptied number did not go back to what it was');
  } },
  'field.drag': { run: async (c) => {
    const at = await c.u.at('.sg-size .ui-scrub');
    await c.u.drag(at, { x: at.x + 90, y: at.y });
    await c.until(FIELDS, (s) => +s.size > 40 && s.saidSize === 'Кисть: ' + s.size + ' пикс', 'the arrow dragged to the right did not raise the number');
  } },
  'field.search': { run: async (c) => {
    const was = await c.see(FIELDS);
    await fill(c, '#sg-find', 'лес');
    await c.until(FIELDS, (s) => s.rows === 1 && was.rows > 1, 'the search did not narrow the list');
    await c.u.press('Escape');
    const s = await c.until(FIELDS, (x) => x.at === '', 'Esc did not leave the search');
    need(s.find === 'лес' && s.rows === 1, 'Esc dropped the words of the search or what it had found');
  } },

  'switch.press': { run: async (c) => {
    await c.u.click('#sc-light');
    await c.until(CONTROLS, (s) => s.switches[1] && s.said === 'Сохранено: названия видны, свет горит', 'a press on the switch did not turn it and save it');
  } },
  'switch.label': { run: async (c) => {
    await c.u.click({ text: 'Названия комнат', sel: '.ui-swrow > span' });
    await c.until(CONTROLS, (s) => !s.switches[0] && /спрятаны/.test(s.said), 'a press on the words did not turn the switch');
  } },
  'switch.keys': { also: ['switch.press'], run: async (c) => {
    await c.u.click('#sc-light');
    await c.until(CONTROLS, (s) => s.switches[1], 'a press did not turn the switch');
    await c.hold(100);
    await c.u.press('Enter');
    await c.until(CONTROLS, (s) => !s.switches[1] && /погашен/.test(s.said), 'Enter did not turn the switch that has the focus');
  } },
  'switch.off': { run: async (c) => {
    const was = await c.see(CONTROLS);
    need(was.why, 'the greyed switch does not say why');
    await c.u.click('#sc-off');
    await c.u.click({ text: 'План этажа', sel: '.ui-swrow > span' });
    await c.hold(200);
    const now = await c.see(CONTROLS);
    need(same(now.switches, was.switches) && now.said === was.said, 'a greyed switch answered a press');
  } },

  'tick.press': { run: async (c) => {
    await c.u.click({ sel: '#sc-beasts .ui-tick', nth: 1 });
    const s = await c.until(CONTROLS, (x) => x.beasts === '|v||', 'a press on the box did not tick it alone');
    need(/закрыта/.test(s.open) && s.all === '-', 'a press on the box opened the row, or the box over the list shows no dash');
  } },
  'tick.label': { run: async (c) => {
    await c.u.click({ sel: '#sc-tracks .nm', nth: 2 });
    await c.until(CONTROLS, (s) => s.tracks === 'v||v', 'a press on the words did not tick their row');
  } },
  'tick.keys': { also: ['tick.press'], run: async (c) => {
    await c.u.click({ sel: '#sc-beasts .ui-tick', nth: 2 });
    await c.until(CONTROLS, (s) => s.beasts === '||v|' && s.at === '2', 'the box pressed did not keep the focus as its list was drawn again');
    await c.hold(100);
    await c.u.press('Space');
    await c.until(CONTROLS, (s) => s.beasts === '|||' && s.at === '2', 'Space did not clear the box that has the focus, or the focus was lost');
  } },
  'tick.all': { also: ['tick.press'], run: async (c) => {
    await c.u.click('#sc-all');
    await c.until(CONTROLS, (s) => s.beasts === 'v|v|v|v' && s.all === 'v', 'the box over the list did not tick all of it');
    await c.u.click({ sel: '#sc-beasts .ui-tick', nth: 0 });
    await c.until(CONTROLS, (s) => s.beasts === '|v|v|v' && s.all === '-', 'with a part ticked the box over the list shows no dash');
    await c.u.click('#sc-all');
    await c.until(CONTROLS, (s) => s.beasts === '|||' && s.all === '', 'with something ticked the box over the list did not clear it');
  } },

  'slider.track': { run: async (c) => {
    const b = await boxOf(c, sliderOf('sc-size'));
    for (const at of [0.8, 0.02, 0.99]) {
      await c.u.click(mid(b, at));
      const s = await c.until(CONTROLS, (x) => Math.abs(x.knobs[0] - mid(b, at).x) <= 2, 'a press at ' + at * 100 + '% of the track did not bring the knob under the pointer');
      need(Math.abs(+s.said.match(/\d+/)[0] - at * 100) <= 1, 'the value under the pointer was not saved: ' + s.said);
    }
  } },
  'slider.drag': { run: async (c) => {
    const b = await boxOf(c, sliderOf('sc-size')), was = await c.see(CONTROLS);
    let half = null;
    await c.u.drag({ x: was.knobs[0], y: mid(b).y }, { x: b.r + 60, y: mid(b).y + 30 }, { during: async () => { half = await c.see(CONTROLS); } });
    need(half && half.said !== was.said, 'the value was not saved while the knob was still held');
    await c.until(CONTROLS, (s) => /100$/.test(s.said) && Math.abs(s.knobs[0] - b.r) <= 2, 'dragged past the end, the slider did not stop at it');
  } },
  'slider.keys': { also: ['slider.track'], run: async (c) => {
    await c.u.click(mid(await boxOf(c, sliderOf('sc-size')), 0.6));
    await c.hold(200);
    const n = async () => +(await c.see(CONTROLS)).said.match(/\d+/)[0], v = await n();
    for (const [k, want] of [['ArrowRight', v + 1], ['ArrowLeft', v], ['Home', 0], ['End', 100]]) {
      await c.u.press(k);
      await c.until(CONTROLS, (s) => s.said === 'Сохранено: ' + want, k + ' did not set the slider to ' + want);
      await c.hold(60);
    }
  } },
  'slider.free': { also: ['slider.drag'], run: async (c) => {
    const b = await boxOf(c, sliderOf('sc-size'));
    await c.u.drag({ x: (await c.see(CONTROLS)).knobs[0], y: mid(b).y }, mid(b, 0.8));
    const was = await c.see(CONTROLS);
    need(was.at === 'sc-size', 'the slider dragged has no focus, so the key below asks nothing');
    await c.u.press('b');
    await c.until(CONTROLS, (s) => s.hand === 'В руке: кисть' && s.said === was.said, 'B after a slider was dragged did not take the brush');
  } },
  'slider.off': { run: async (c) => {
    const b = await boxOf(c, sliderOf('sc-dead')), was = await c.see(CONTROLS);
    await c.u.drag({ x: was.knobs[1], y: mid(b).y }, mid(b, 0.1));
    await c.hold(100);
    need(same((await c.see(CONTROLS)).knobs, was.knobs), 'a greyed slider moved under a drag');
    // Tab walks from the live slider to the greyed one.
    await c.u.click(mid(await boxOf(c, sliderOf('sc-size')), 0.4));
    await c.u.press('Tab');
    const at = await c.see(CONTROLS);
    need(at.at === 'sc-dead', 'Tab did not reach the greyed slider, so its keys were not tried: ' + at.at);
    for (const k of ['ArrowRight', 'Home']) await c.u.press(k);
    await c.hold(100);
    need(same((await c.see(CONTROLS)).knobs, at.knobs), 'a greyed slider moved by a key');
  } },

  'swatch.press': { run: async (c) => {
    need((await c.see(CONTROLS)).ring === 3, 'the ring does not stand on the saved colour');
    await c.u.click({ sel: '#sc-row .ui-swatch', nth: 1 });
    await c.until(CONTROLS, (s) => s.ring === 1 && s.colour === 'Сохранено: #8a8f98', 'a press on a colour did not take it');
  } },
  'swatch.keys': { also: ['swatch.press'], run: async (c) => {
    await c.u.click({ sel: '#sc-row .ui-swatch', nth: 0 });
    await c.hold(100);
    await c.u.press('Tab');
    await c.u.press('Enter');
    await c.until(CONTROLS, (s) => s.ring === 1 && s.colour === 'Сохранено: #8a8f98', 'Enter did not take the colour that has the focus');
  } },
  'swatch.any': { run: async (c) => {
    await c.u.click('#sc-any');
    await c.until(CONTROLS, (s) => s.pop && s.point && s.ring === 3, 'the last one opened no picker, or moved the ring by itself');
    await c.u.click(mid(await boxOf(c, '.ui-picker-area'), 0.3));
    const was = await c.until(CONTROLS, (s) => s.ring === 4 && !/d9574a/.test(s.colour), 'a colour of the DM\'s own did not put the ring on the last one');
    await c.u.press('b');
    await c.until(CONTROLS, (s) => s.hand === 'В руке: кисть' && s.pop && s.colour === was.colour, 'B after the square was pressed did not take the brush');
  } },

  'picker.drag': { run: async (c) => {
    const b = await boxOf(c, '.ui-picker-area'), was = await c.see(CONTROLS);
    await c.u.drag(mid(b), { x: b.l + b.w * 0.25, y: b.t + b.h * 0.75 });
    const s = await c.until(CONTROLS, (x) => Math.abs(x.point.x - (b.l + b.w * 0.25)) < 2 && Math.abs(x.point.y - (b.t + b.h * 0.75)) < 2, 'the point did not follow the pointer');
    need(s.colour !== was.colour && s.colour.toUpperCase().endsWith('#' + s.code), 'the colour under the point was not saved');
    await c.u.drag(mid(b), { x: b.r + 40, y: b.t - 40 });
    await c.until(CONTROLS, (x) => Math.abs(x.point.x - b.r) < 1 && Math.abs(x.point.y - b.t) < 1, 'dragged past the corner, the point did not stop at it');
  } },
  'picker.keys': { also: ['picker.drag'], run: async (c) => {
    const b = await boxOf(c, '.ui-picker-area');
    await c.u.click(mid(b));
    await c.hold(200);
    const was = await c.see(CONTROLS);
    await c.u.press('ArrowRight');
    await c.hold(60);
    await c.u.press('ArrowUp');
    await c.until(CONTROLS, (s) => Math.abs(s.point.x - was.point.x - b.w / 100) < 0.6 && Math.abs(was.point.y - s.point.y - b.h / 100) < 0.6 && s.colour !== was.colour, 'the arrows did not move the point one step');
  } },
  'picker.hue': { run: async (c) => {
    const b = await boxOf(c, '.ui-slider.hue'), was = await c.see(CONTROLS);
    await c.u.drag(mid(b, 0.2), mid(b, 0.6));
    const s = await c.until(CONTROLS, (x) => Math.abs(x.knobs[0] - mid(b, 0.6).x) < 2 && x.colour !== was.colour, 'the strip did not change the hue');
    need(same(s.point, was.point), 'the hue moved the point in the square');
  } },
  'picker.code': { run: async (c) => {
    await fill(c, '#sc-picker-code', '0080ff');
    await c.u.press('Enter');
    const s = await c.until(CONTROLS, (x) => x.colour === 'Сохранено: #0080ff' && x.code === '0080FF', 'a typed code was not taken');
    const b = await boxOf(c, '.ui-picker-area'), h = await boxOf(c, '.ui-slider.hue');
    need(Math.abs(s.point.x - b.r) < 1 && Math.abs(s.point.y - b.t) < 1 && s.knobs[0] > h.l + h.w * 0.5, 'the square and the strip did not move to the typed colour');
    await fill(c, '#sc-picker-code', 'zz');
    await c.u.press('Enter');
    await c.until(CONTROLS, (x) => x.code === '0080FF' && x.colour === 'Сохранено: #0080ff', 'a code that is no colour did not go back');
  } },

  'scroll.drag': { run: async (c) => {
    const b = await boxOf(c, '#sc-box');
    await c.u.drag({ x: b.r - 4, y: b.t + 10 }, { x: b.r - 4, y: b.t + 60 });
    await c.until(CONTROLS, (s) => s.scroll > 60, 'the bar dragged did not scroll the list');
  } },
  'scroll.track': { run: async (c) => {
    const b = await boxOf(c, '#sc-box');
    await c.hold(250);   // a bar takes a press only once the page's first frames are drawn
    await c.u.click({ x: b.r - 4, y: b.b - 6 });
    await c.until(CONTROLS, (s) => s.scroll > b.h * 0.6 && s.scroll < b.h * 1.4, 'a press on the track did not move the list by a page');
  } },

  'menu.out': { run: async (c) => {
    const was = await menuOpen(c);
    await c.u.click(ROOM);
    const now = await c.until(LIBRARY, (s) => s.menus === 0, 'a press on the map left the menu open');
    await c.hold(200);
    need(was.picked === 0 && same((await c.see(LIBRARY)).picked, was.picked) && now.rooms === was.rooms, 'the press that closed the menu changed the picked room');
  } },
  'menu.esc': { run: async (c) => {
    const was = await menuOpen(c);
    await c.u.press('Escape');
    await c.until(LIBRARY, (s) => s.menus === 0, 'Esc left the menu open');
    need((await c.see(LIBRARY)).picked === was.picked, 'Esc closed the menu and dropped the picked room too');
  } },
  'menu.wheel': { run: async (c) => {
    const was = await menuOpen(c);
    await c.u.wheel(ROOM, 60);
    await c.until(LIBRARY, (s) => s.menus === 0, 'the wheel outside left the menu open');
    await c.until(LIBRARY, (s) => s.map !== was.map, 'the wheel that closed the menu scrolled nothing under it');
  } },
  'menu.again': { run: async (c) => {
    await menuOpen(c);
    await c.u.click(MORE);
    await c.hold(400);
    need((await c.see(LIBRARY)).menus === 0, 'a second press on the button left a menu open');
  } },
  'menu.keys': { run: async (c) => {
    const was = await menuOpen(c);
    for (const k of ['Delete', 'Backspace', 'r']) await c.u.press(k);
    await c.hold(300);
    const now = await c.see(LIBRARY);
    need(now.rooms === was.rooms && same(now.names, was.names), 'a key pressed under an open menu deleted something');
    need(now.menus === 1, 'a key closed the menu');
  } },
  'menu.pick': { run: async (c) => {
    const was = await menuOpen(c);
    await c.u.click({ sel: '.ui-menu-row.danger' });
    await c.until(LIBRARY, (s) => s.menus === 0, 'a picked row left the menu open');
    const now = await c.see(LIBRARY);
    need(now.names.length === was.names.length - 1 && !now.names.includes(was.names[1]), 'the picked row did nothing');
  } },

  'veil.esc': { run: async (c) => {
    await veilOpen(c);
    await c.u.click('#sw-ask');
    const was = await c.until(UP, (s) => s.one && s.two, 'the second window did not open over the first');
    await c.u.press('Escape');
    const s = await c.until(UP, (x) => !x.two, 'Esc did not close the window opened last');
    await c.hold(200);
    need((await c.see(UP)).one && s.picked === was.picked, 'one Esc closed both windows, or dropped the pick under them');
    await c.u.press('Escape');
    await c.until(UP, (x) => !x.one, 'the next Esc did not close the first window');
    need((await c.see(UP)).picked === was.picked, 'the Esc that closed the window dropped the pick on the map too');
  } },
  'veil.out': { run: async (c) => {
    const was = await veilOpen(c);
    await c.u.click({ x: 12, y: 12 });
    await c.until(UP, (s) => !s.one, 'a press on the dark did not close the window');
    const s = await c.see(UP);
    need(s.picked === was.picked && s.rooms === was.rooms, 'the press on the dark reached the map');
  } },
  'veil.close': { run: async (c) => {
    await veilOpen(c);
    await c.u.click('#sw-one-x');
    await c.until(UP, (s) => !s.one, 'the close button did not close the window');
  } },
  'veil.keys': { run: async (c) => {
    const was = await veilOpen(c);
    await c.u.press('Delete');
    await c.hold(200);
    const s = await c.see(UP);
    need(s.one && s.rooms === was.rooms, 'Delete reached the map under the window, or closed the window');
  } },
  'veil.again': { run: async (c) => {
    await c.u.click(ROOM);   // the keys go to the example
    await c.u.press('?', { shift: true });
    await c.until(UP, (s) => s.one, 'the key did not open the window');
    await c.hold(200);
    await c.u.press('?', { shift: true });
    await c.until(UP, (s) => !s.one, 'the key that opened the window did not close it');
  } },

  'pop.esc': { run: async (c) => {
    const was = await popOpen(c);
    await c.u.press('Escape');
    await c.until(UP, (s) => !s.pop, 'Esc did not close the pop-out');
    need((await c.see(UP)).picked === was.picked, 'the Esc dropped the pick on the map too');
  } },
  'pop.out': { run: async (c) => {
    const was = await popOpen(c);
    await c.u.click(ROOM);
    await c.until(UP, (s) => !s.pop && s.picked === 1 && was.picked === 0, 'a press on a room did not close the pop-out and pick the room');
  } },
  'pop.wheel': { run: async (c) => {
    const was = await popOpen(c);
    await c.u.wheel(ROOM, 60);
    await c.until(UP, (s) => s.map !== was.map, 'the wheel scrolled nothing under the pop-out');
    await c.hold(300);
    need((await c.see(UP)).pop, 'the wheel closed the pop-out');
  } },
  'pop.close': { run: async (c) => {
    await popOpen(c);
    await c.u.click('#sw-pop-x');
    await c.until(UP, (s) => !s.pop, 'the close button did not close the pop-out');
    await popOpen(c);
    await c.u.click('#sw-colour');
    await c.until(UP, (s) => !s.pop, 'a second press on its button did not close the pop-out');
  } },

  'toast.stand': { run: async (c) => {
    const was = await c.until(UP, (s) => s.toast && !s.row, 'no toast stands over the toolbar');
    await c.u.click('#sw-brush');
    const s = await c.until(UP, (x) => x.row && x.toast && x.toast.b <= x.row.t, 'the toast stands over the row that opened');
    need(s.toast.t < was.toast.t, 'the toast did not move up');
    // The middle of the slider, where the toast stood.
    await c.u.click(mid(await boxOf(c, sliderOf('sw-size'))));
    await c.until(UP, (x) => Math.abs(+x.knob - 50) <= 1, 'a press on the slider under the toast did not reach it');
  } },
  'toast.dock': { run: async (c) => {
    const was = await c.until(UP, (s) => s.toast && s.dock, 'no toast stands over the toolbar');
    await c.u.click('#sw-music');
    const s = await c.until(UP, (x) => x.dock.l < was.dock.l - 100 && x.toast && x.toast.r <= x.dock.l, 'the toast lies over the open pane');
    need(s.toast.l >= 0 && s.toast.t === was.toast.t, 'the toast left the window or its height');
    await c.hold(300);   // the stage's own look at where it stands
    await c.u.click('#sw-music');
    await c.until(UP, (x) => Math.abs(x.toast.l - was.toast.l) <= 1, 'the toast did not come back once the pane shut');
  } },
  'toast.close': { run: async (c) => {
    await c.until(UP, (s) => s.toast, 'no toast stands over the toolbar');
    await c.u.click('#sw-toast-x');
    await c.until(UP, (s) => !s.toast, 'the close button did not put the toast away');
  } },
  'toast.keys': { also: ['toast.close'], run: async (c) => {
    await c.until(UP, (s) => s.toast && !s.row, 'no toast stands over the toolbar');
    await c.u.click('#sw-toast-x');
    await c.u.press('b');
    await c.until(UP, (s) => s.row, 'a key of the map pressed right after the close button did nothing');
  } },
  'toast.hint': { run: async (c) => {
    await c.until(UP, (s) => s.toast, 'no toast stands over the toolbar');
    await c.u.click('#sw-hand');
    await c.until(UP, (s) => s.hint && s.toast, 'the tool showed no hint, or the toast went');
    // The same press the DM makes: refused while the toast lies over the button.
    await c.u.click('#sw-hint-ok');
    const s = await c.until(UP, (x) => !x.hint, 'a press on the hint under the toast did not put it away');
    need(s.toast, 'the toast went with the hint');
  } },
  // RED ON: toastPlace before it knew the minimap's card ("is covered by div#sw-toast") and a window over a veil ("does not stand under the window") - 2026-12-28
  'toast.card': { run: async (c) => {
    await c.u.click('#sw-card');
    await c.until(UP, (s) => s.toast && s.card, 'the card did not come up, or the toast went');
    await c.u.click('#sw-show');
    await c.until(UP, (s) => s.toast && !s.card, 'a press on the card\'s button did nothing');
  } },
  'toast.window': { run: async (c) => {
    const was = await c.until(UP, (s) => s.toast, 'no toast stands over the toolbar');
    await c.u.click('#sw-gear');
    const s = await c.until(UP, (x) => x.setup && x.toast && x.toast.t >= x.setup.b, 'the toast does not stand under the window');
    need(s.toast.b <= s.bottom, 'the toast left the window\'s foot');
    await c.u.click('#sw-done');
    await c.until(UP, (x) => !x.setup && x.toast && Math.abs(x.toast.t - was.toast.t) <= 1, 'the button did not shut the window, or the toast did not come back');
  } },

  'edge.list': { run: async (c) => {
    const was = await c.until(UP, (s) => s.panel && s.list, 'the window did not come up'), at = { x: was.list.r, y: was.list.t + was.list.h / 2 };
    await c.u.drag(at, { x: at.x + 40, y: at.y });
    await c.until(UP, (s) => Math.abs(s.list.w - was.list.w - 40) <= 2, 'the list did not follow its edge');
    await c.u.drag({ x: at.x + 40, y: at.y }, { x: was.list.l + 10, y: at.y });
    const s = await c.until(UP, (x) => Math.abs(x.list.w - 90) <= 2, 'the list did not stop at its least width');
    need(same([s.panel.l, s.panel.w], [was.panel.l, was.panel.w]), 'the list\'s edge moved the window');
  } },
  'edge.window': { run: async (c) => {
    const was = await c.until(UP, (s) => s.panel, 'the window did not come up');
    await c.u.drag({ x: was.panel.r - 4, y: was.panel.b - 4 }, { x: was.right + 300, y: was.bottom + 300 });
    const s = await c.until(UP, (x) => x.panel.w > was.panel.w + 20, 'the corner did not resize the window');
    need(Math.abs(s.right - s.panel.r - 8) <= 1 && Math.abs(s.bottom - s.panel.b - 8) <= 1, 'dragged past the edges, the window stands ' + Math.round(s.right - s.panel.r) + ' and ' + Math.round(s.bottom - s.panel.b) + ' from them, not 8');
    need(s.panel.l === was.panel.l && s.panel.t === was.panel.t, 'the corner moved the window');
  } },
  'edge.kept': { run: async (c) => {
    const was = await c.until(UP, (s) => s.panel, 'the window did not come up');
    await c.u.drag({ x: was.panel.r - 4, y: was.panel.b - 4 }, { x: was.panel.r + 36, y: was.panel.b + 26 });
    await c.hold(500);
    const left = (await c.see(UP)).panel;
    need(Math.abs(left.w - was.panel.w - 40) <= 2 && Math.abs(left.h - was.panel.h - 30) <= 2, 'the window did not follow its corner');
    await c.u.click('#sw-panel [data-a="close"]');
    await c.until(UP, (s) => !s.panel, 'the window did not shut');
    await c.u.click('#sw-rail');
    const s = await c.until(UP, (x) => x.panel, 'its button did not open it again');
    need(['l', 't', 'w', 'h'].every((k) => Math.abs(s.panel[k] - left[k]) <= 1), 'it opened at ' + JSON.stringify(s.panel) + ', it was left at ' + JSON.stringify(left));
  } },

  'window.front': { run: async (c) => {
    await windowsUp(c);
    await c.u.click('#sn-page .ui-stitle');
    await c.until(WINDOWS, (s) => s.front === 'sn', 'a press on the window behind did not bring it to the front');
  } },
  'window.edge': { run: async (c) => {
    await windowsUp(c);
    // Every edge in turn, the pointer well past it.
    for (const [dx, dy, edge] of [[-400, 0, 'left'], [0, -400, 'top'], [900, 0, 'right'], [0, 900, 'bottom']]) {
      const at = await c.u.at('#sb-head .ui-crumb.last');
      await c.u.drag(at, { x: at.x + dx, y: at.y + dy });
      const s = await c.see(WINDOWS), gap = { left: s.sb.left, top: s.sb.top, right: s.right - s.sb.right, bottom: s.bottom - s.sb.bottom }[edge];
      need(Math.abs(gap - 8) <= 1, 'dragged past the ' + edge + ' edge, the window stands ' + Math.round(gap) + ' from it, not 8');
    }
  } },
  'window.raise': { run: railRaise },
  'window.shut': { run: railShut },
  'window.open': { also: ['window.shut'], run: railOpen },
  'window.crumb': { run: async (c) => {
    await windowsUp(c);
    await c.u.click('#sb-head .ui-crumb');
    await c.until(WINDOWS, (s) => s.sb.title === 'Гоблин', 'the first step of the breadcrumbs did not open the first page');
    need((await c.see(WINDOWS)).sn.title === 'Таверна', 'it turned the page of the other window too');
  } },
  'window.back': { run: async (c) => {
    await windowsUp(c);
    await c.u.click('#sb-page .ui-btn.link');
    await c.until(WINDOWS, (s) => s.sb.title === 'Вампир', 'the link did not open the next page');
    await c.u.press('ArrowLeft', { alt: true });
    await c.until(WINDOWS, (s) => s.sb.title === 'Огр', 'Alt+Left did not open the page looked at before');
    need((await c.see(WINDOWS)).sn.title === 'Таверна', 'Alt+Left turned the page of the other window too');
  } },
  'window.forward': { also: ['window.back'], run: async (c) => {
    await windowsUp(c);
    // By the header, where the press starts a drag and gives no focus by itself.
    await c.u.click('#sb-head .ui-crumb.last');
    await c.hold(200);
    await c.u.press('ArrowLeft', { alt: true });
    await c.until(WINDOWS, (s) => s.sb.title === 'Гоблин', 'Alt+Left did not open the page looked at before');
    await c.hold(200);   // a person's pace: a key on its heels is handled ahead of the stage's own look
    await c.u.press('ArrowRight', { alt: true });
    await c.until(WINDOWS, (s) => s.sb.title === 'Огр', 'Alt+Right did not return to the page left');
  } },

  'rail.raise': { run: railRaise },
  'rail.shut': { run: railShut },
  'rail.open': { also: ['rail.shut'], run: railOpen },

  'row.enter': { run: async (c) => {
    await typeName(c, 'Склеп');
    await c.u.press('Enter');
    await nameIs(c, 'Склеп', 'Enter did not keep the new name');
  } },
  'row.elsewhere': { run: async (c) => {
    await typeName(c, 'Склеп');
    await c.u.click(ROOM);
    await nameIs(c, 'Склеп', 'a press elsewhere did not keep the new name');
  } },
  'row.esc': { run: async (c) => {
    const picked = (await c.see(LIBRARY)).picked;
    await typeName(c, 'Склеп');
    await c.u.press('Escape');
    await nameIs(c, 'Склеп', 'Esc did not keep the new name');
    need((await c.see(LIBRARY)).picked === picked, 'Esc in the field dropped the picked room too');
  } },
  'row.empty': { also: ['row.delete'], run: async (c) => {
    const was = (await c.see(LIBRARY)).names[2];
    await c.u.dblclick(NAME);
    await c.until(LIBRARY, (s) => s.field === was, 'a double click on a name opened no field with it');
    await c.u.press('Backspace');
    await c.hold(100);   // the stage's own look at the emptied field
    await c.u.press('Enter');
    await nameIs(c, was, 'an emptied name did not keep the old one');
  } },
  'row.delete': { run: async (c) => {
    const was = await c.see(LIBRARY);
    await c.u.dblclick(NAME);
    await c.until(LIBRARY, (s) => s.field === was.names[2], 'a double click on a name opened no field with it');
    await c.u.press('Delete');
    await c.hold(200);
    const now = await c.see(LIBRARY);
    need(now.field === '', 'Delete did not erase the text picked in the field: ' + JSON.stringify(now.field));
    need(now.rooms === was.rooms && now.names.length === was.names.length, 'Delete in the field deleted a room or a row');
  } },
};

// One value changed in values.css's one place, and all that must follow it, over every view of the catalog at once: the buttons'
// radius (a round button and a link have a shape of their own), the interface's font (a note's or a page's words included).
const FOLLOWS = {
  'token.radius': { token: '--rad-control', to: '11px', read: 'borderTopLeftRadius', what: '.ui-btn:not(.round, .link), .ui-tool:not(.chev), .ui-rail > .rail-ind, .ui-well:not(.dense) > .ui-well-item' },
  'token.font': { token: '--t-face', to: 'Followed, sans-serif', read: 'fontFamily', what: 'body *' },
};
async function follow(id, { win, session }) {
  const { token, to, read, what } = FOLLOWS[id];
  await win.loadFile(CATALOG, { query: { all: '', rule: id } });
  const r = await session.evaluate(`(() => {
    document.documentElement.style.setProperty(${JSON.stringify(token)}, ${JSON.stringify(to)});
    const says = (e) => e.matches('input:not([type=range]), textarea, select') || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const all = [...document.querySelectorAll(${JSON.stringify(what)})].filter((e) => ${read === 'fontFamily' ? "!/^(?:SCRIPT|STYLE|TITLE)$/.test(e.tagName) && !e.closest('svg') && says(e)" : 'true'});
    const stay = all.filter((e) => getComputedStyle(e).${read} !== ${JSON.stringify(to)});
    return { n: all.length, stay: [...new Set(stay.map((e) => e.tagName.toLowerCase() + [...e.classList].map((c) => '.' + c).join('') + ' ' + getComputedStyle(e).${read}))] };
  })()`);
  need(r.n > 100, 'only ' + r.n + ' of them on the catalog');
  need(!r.stay.length, token + ' changed, and ' + r.stay.length + ' kinds of ' + r.n + ' did not follow: ' + r.stay.slice(0, 8).join('; '));
}

// One rule on a page loaded afresh. Answers why it failed, or nothing.
async function perform(id, { win, session, thrown }) {
  const { user } = require('./rig/user');
  const [key] = Object.entries(CAT_BEHAVIOUR).find(([, p]) => p.id === id.split('.')[0]);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (read, ok, why, ms = 3000) => {
    for (const end = Date.now() + ms; ;) {
      const s = await read();
      if (ok(s)) return s;
      if (Date.now() > end) throw new Error(why);
      await wait(40);
    }
  };
  thrown.length = 0;
  // A query of its own: the same address with another hash would not load again.
  await win.loadFile(CATALOG, { query: { rule: id }, hash: 'i-' + key.replace(/[^\w-]+/g, '-') });
  const stage = await until(async () => win.webContents.mainFrame.frames.find((f) => /stage\.html/.test(f.url)), Boolean, 'the page has no live example');
  const inStage = (code) => stage.executeJavaScript(code);
  await until(() => inStage("document.readyState === 'complete' && !document.getAnimations().length"), Boolean, 'the live example never came to rest');
  const ticks = () => session.evaluate("[...document.querySelectorAll('.rl.done')].map((r) => r.dataset.rule)");
  need(!(await ticks()).length, 'a rule has its tick before anything was done');
  // The hands work in the stage's own coordinates; its frame's place is added on the way to the page.
  const u = user({ evaluate: inStage, send: async (method, params) => {
    if (method !== 'Input.dispatchMouseEvent') return session.send(method, params);
    const at = await session.evaluate("(() => { const r = document.querySelector('.bh-stage > iframe').getBoundingClientRect(); return { x: r.left, y: r.top }; })()");
    return session.send(method, { ...params, x: params.x + at.x, y: params.y + at.y });
  } });
  const see = (what) => inStage(what), rule = PERFORM[id];
  await rule.run({ u, see, until: (what, ok, why) => until(() => see(what), ok, why), hold: wait });
  const want = [id, ...(rule.also || [])].sort();
  await until(ticks, (t) => t.includes(id), 'it happened, and the rule has no tick');
  await wait(400);
  const got = (await ticks()).sort();
  need(same(got, want), 'ticked: ' + got.join(', ') + '; only ' + want.join(', ') + ' was done');
  need(!thrown.length, 'the page logged an error: ' + thrown[0]);
}

async function check(page, only) {
  // ⚠ A HIDDEN WINDOW STANDS 1px WIDE UNTIL ITS SIZE CHANGES. An emulated size lays the page out right, but the wheel is
  // still aimed by the window's own, so it scrolls the catalog in place of the example.
  await page.win.loadURL('about:blank');
  page.win.setContentSize(WIDTH, 901);
  need(await page.session.evaluate('new Promise((r) => { const at = () => (innerWidth === ' + WIDTH + ' ? r(true) : setTimeout(at, 40)); setTimeout(() => r(false), 5000); at(); })'), 'the hidden window never took its size');
  const faults = [], ids = Object.values(CAT_BEHAVIOUR).flatMap((p) => p.rules.map((r) => p.id + '.' + r.id)).concat(Object.keys(FOLLOWS)).filter((id) => !only.length || only.includes(id));
  for (const id of ids) {
    try { await (FOLLOWS[id] ? follow : perform)(id, page); } catch (e) { faults.push(id + ': ' + String(e.message).split('\n')[0]); }
  }
  return { clean: ids.length > 0 && !faults.length, text: 'behaviour-check: ' + ids.length + ' rules performed, ' + faults.length + ' failed\n' + faults.map((f) => '  ' + f + '\n').join('') };
}

if (process.versions.electron) {
  const only = process.argv[process.argv.length - 1].split(',').filter((a) => PERFORM[a] || FOLLOWS[a]);
  inElectron(__filename, WIDTH, (page) => check(page, only));
} else if (require.main === module) {
  const wrong = process.argv.slice(2).filter((a) => !PERFORM[a] && !FOLLOWS[a]);
  if (wrong.length) { console.error('behaviour-check: no such rule: ' + wrong.join(', ')); process.exit(3); }
  relaunch(__filename, process.argv.slice(2).join(',') || 'all');
}

module.exports = { PERFORM };
