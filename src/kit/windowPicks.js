'use strict';
// windowPicks.js — what is picked in a window of settings: a value on a button as wide as the window, the players' screen three ways
// round, a number typed at the line's end; and rows to press in a small box.

const TURN_TILE = [102, 57], TURN_TILE_SIDE = [107, 60], TURN_TILE_SHARP = 2;   // the picture on a tile, w by h, and its px to one of the page

Object.assign(kit, {
  // What is picked now, `meta` after it; its press opens the list of the rest (kit.menu's `asWide`).
  pressPicked: o => _kn(uiButtonHtml({ cls: 'picked', html: _kh(o.label), noI18n: !!o.own, chevron: true, attrs: _ka(o, { 'data-no-i18n': false }) })
    .replace('<span class="ui-chev"', m => (o.meta ? `<span class="mt">${_uiEsc(o.meta)}</span>` : '') + m)),
  // Rows to press, close under one another, and the words over a small box's text.
  plates: x => _kbox('plates', x),
  boxTitle: x => _kn(uiSectionHtml({ html: _kh(x) })),
  // A field at the line's right end, and the words after it.
  endField: (o, words) => _kbox('end-field', [kit.type(o), kit.note(words)]),

  // The players' screen with its map turned each way, one picked. o: { name, turns: [degrees], on, sideways: the one who looks sits at its side;
  // act hears which }. Its pictures are drawn by turnTilesDraw, after each drawing of what holds them.
  turnTiles: o => _kbox('turn-tiles' + (o.sideways ? ' side' : ''), o.turns.map((turn, i) => _kn(uiTileHtml({ tag: 'button', on: i === o.on, html: `<canvas data-own data-turn="${turn}"></canvas>` })
    .replace('<button', () => '<button' + _uiAttrs(_ka({ act: o.act, at: i }))))), { id: o.name }),
  // map: { picture, mask, base: the fog's colour, w, h } or null; `seat`: the turn of the one who looks, so a side chair sees the screen the way
  // it stands in the room.
  turnTilesDraw(name, map, seat) {
    const row = _kitEl(name);
    if (!row) return;
    const [w, h] = row.classList.contains('side') ? TURN_TILE_SIDE : TURN_TILE;
    for (const el of row.querySelectorAll('canvas')) {
      const c = el.getContext('2d'), turn = +el.dataset.turn, side = turn % 180 !== 0;
      el.width = w * TURN_TILE_SHARP;
      el.height = h * TURN_TILE_SHARP;
      el.style.rotate = seat + 'deg';
      if (!map) continue;
      const k = Math.min((side ? el.height : el.width) / map.w, (side ? el.width : el.height) / map.h), mw = Math.max(1, Math.round(map.w * k)), mh = Math.max(1, Math.round(map.h * k));
      c.translate(el.width / 2, el.height / 2);
      c.rotate(turn * Math.PI / 180);
      c.drawImage(map.picture, -mw / 2, -mh / 2, mw, mh);
      if (!map.mask || !map.mask.width) continue;
      const fog = _mapDrawOn(_mapCanvas(mw, mh));
      fog.c.drawImage(map.mask, 0, 0, mw, mh);
      fog.c.globalCompositeOperation = 'source-in';
      fog.c.fillStyle = map.base;
      fog.c.fillRect(0, 0, mw, mh);
      c.globalAlpha = 0.95;
      c.drawImage(fog.el, -mw / 2, -mh / 2);
    }
  },
});
