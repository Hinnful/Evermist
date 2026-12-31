'use strict';
// boardThings.js — what lies on a board (board.js): a region's plate and its hand of cards, a map as a framed print and as a diamond from
// afar, a road's line and plate, the flag. Each keeps its element from one drawing to the next, by its kind and id, so what moves glides
// and what is pressed stays. Places are in the board's own units; `on`: picked, `open`: it is the one open now, `dim`: a search passed it by.

const _boardPlate = (cls, o) => uiPlateHtml({ cls, ...o, attrs: { 'data-no-i18n': true, ...(o && o.attrs) } });
const _boardMade = (html, kind, id) => { const el = _uiNode(html); el.dataset.kind = kind; el.dataset.id = id; return el; };
const _boardVar = (el, name, v) => el.style.setProperty(name, v + 'px');
const _boardMark = (el, f) => { el.classList.toggle('sel', !!f.on); el.classList.toggle('dim', !!f.dim); };

// A road is a casing, a dashed line on it, and a wide line under both ends of the pointer, since a thin one is hard to press.
function _boardWayMake(svg, id) {
  const [casing, line, hit] = ['board-way-case', 'board-way', 'board-way-hit'].map(cls => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('class', cls);
    p.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(p);
    return p;
  });
  hit.dataset.kind = 'way';
  hit.dataset.id = id;
  return { casing, line, hit, remove() { for (const p of [casing, line, hit]) p.remove(); } };
}

const _BOARD_STAR = '<div class="board-flag-stand"><div class="board-flag-shadow"></div><div class="board-flag-star" data-kind="flag"><svg width="36" height="44" viewBox="0 0 36 44">'
  + '<path class="ground" d="M18 2 L21.5 15.5 L34 19 L21.5 22.5 L18 36 L14.5 22.5 L2 19 L14.5 15.5Z" stroke-width="1.6" stroke-linejoin="round"/>'
  + '<path class="line" d="M18 9 L18 29 M8 19 L28 19" stroke-width="1.1" opacity=".7"/>'
  + '<circle class="core" cx="18" cy="19" r="3.2"/><circle class="line" cx="18" cy="19" r="8.5" stroke-width="1" opacity=".55"/></svg></div></div>';

function _boardThings(root, layers, mist) {
  const held = { area: new Map(), line: new Map(), way: new Map(), map: new Map(), pin: new Map() };   // id → its element, or a road's three lines
  let typed = null;         // the words being typed over, which no drawing touches
  let lit = null, hands = new Map(), flag = null;

  const get = (kind, id) => held[kind].get(id) || null;
  const words = (el, text) => { if (el !== typed && el.textContent !== text) el.textContent = text; };
  // Every one of a kind as `list` has it, made where it is new and taken off where it is gone.
  function all(kind, list, make, put) {
    const mine = held[kind], live = new Set();
    for (const f of list) {
      let el = mine.get(f.id);
      if (!el) mine.set(f.id, el = make(f));
      live.add(f.id);
      put(el, f);
    }
    for (const [id, el] of mine) if (!live.has(id)) { el.remove(); mine.delete(id); }
  }
  const made = (kind, html) => f => { const el = _boardMade(html, kind, f.id); layers[kind].appendChild(el); return el; };
  const card = (el, f) => {
    words(el.children[1], f.letter || '');
    words(el.lastChild, f.words);
    el.classList.toggle('cur', !!f.open);
    _boardMark(el, f);
  };
  const cardHtml = (cls, far) => uiMapCardHtml({ far, cls, pic: {}, name: { attrs: { 'data-no-i18n': true } } });
  const makeArea = made('area', _boardPlate('board-area', { count: '' })), makeMap = made('map', cardHtml('board-map')), makePin = made('pin', cardHtml('board-pin', true));
  const makeName = made('way', _boardPlate('board-way-name'));

  const flagAt = (x, y) => { if (!flag) return; flag.style.left = x + 'px'; flag.style.top = y + 'px'; mist.hole({ x, y }); };

  return {
    // The whole of what lies there. areas: { id, words, count }. ways: { id, line (an svg path), x, y, words }, its name in the middle of (x, y).
    // maps: { id, x, y (its top left), picture, words, letter }. pins: { id, x, y, words, letter, bare }, `bare` a diamond with no name.
    draw({ areas, ways, maps, pins }) {
      all('area', areas, makeArea, (el, f) => { _boardMark(el, f); words(el.firstChild, f.words); words(el.lastChild, f.count ? String(f.count) : ''); });
      all('line', ways, f => _boardWayMake(layers.line, f.id), (l, f) => {
        for (const p of [l.casing, l.line, l.hit]) p.setAttribute('d', f.line);
        l.line.classList.toggle('sel', !!f.on);
      });
      all('way', ways, makeName, (el, f) => { _boardVar(el, '--mx', f.x); _boardVar(el, '--my', f.y); _boardMark(el, f); words(el, f.words); });
      all('map', maps, makeMap, (el, f) => {
        el.firstChild.style.backgroundImage = f.picture ? 'url("' + f.picture + '")' : '';
        if (!el.classList.contains('dragging')) { _boardVar(el, '--px', f.x); _boardVar(el, '--py', f.y); }
        card(el, f);
      });
      all('pin', pins, makePin, (el, f) => { _boardVar(el, '--mx', f.x); _boardVar(el, '--my', f.y); card(el, f); el.classList.toggle('bare', !!f.bare); });
    },

    // A region's plate laid for the zoom: its left edge and its middle, and the width it may take. `off`: the region has no room for it.
    plateAt(id, { off, x, y, w }) {
      const el = get('area', id);
      if (!el) return;
      el.classList.toggle('off', off);
      if (x === undefined) return;
      _boardVar(el, '--hx', x);
      _boardVar(el, '--hy', y);
      el.style.setProperty('--hw', w);
    },

    // The hands of cards, one a region: { id, x, y, scale, dim, away, cards }, a card { id, words, picture, left (px), turn (degrees), up (px) } or,
    // for the maps it has no room for, { more: how many }. ⚠ `cards` is the same list while it holds the same: a hand is built again on a new one.
    hands(list) {
      const live = new Map();
      for (const f of list) {
        const was = hands.get(f.id), el = was ? was.el : _uiNode('<div class="board-hand"></div>');
        if (!was) layers.hand.appendChild(el);
        if (!was || was.cards !== f.cards) el.replaceChildren(...f.cards.map(c => _boardHandCard(c, f.id)));
        _boardVar(el, '--gx', f.x);
        _boardVar(el, '--gy', f.y);
        el.style.setProperty('--gs', f.scale);
        el.classList.toggle('dim', !!f.dim);
        el.classList.toggle('away', !!f.away);
        live.set(f.id, { el, cards: f.cards });
      }
      for (const [id, h] of hands) if (!live.has(id)) h.el.remove();
      hands = live;
    },

    // A print carried by the hand to (x, y), its top left, over everything; land() puts it down.
    carry(id, x, y) { const el = get('map', id); if (!el) return; el.classList.add('dragging'); _boardVar(el, '--px', x); _boardVar(el, '--py', y); },
    land(id) { const el = get('map', id); if (el) el.classList.remove('dragging'); },
    // The one a drop would land on, lit; none without a kind.
    light(kind, id) {
      const el = kind ? get(kind, id) : null;
      if (el === lit) return;
      if (lit) lit.classList.remove('drop');
      if (el) el.classList.add('drop');
      lit = el;
    },
    // Where one stands on the screen, or null while it is not drawn.
    boxOf(kind, id) { const el = get(kind, id), b = el && kit.box(new _KitPlace(() => el)); return b && b.width ? b : null; },

    // Its name typed over where it stands, all of it picked; done(text, was).
    rename(kind, id, done) {
      uiFieldSettle(root);
      const el = get(kind, id), at = kind === 'area' ? el.firstChild : kind === 'way' ? el : el.lastChild, was = at.textContent;
      if (kind === 'area') el.classList.add('editing');
      typed = at;
      uiEditHere(at, was, text => {
        typed = null;
        if (kind === 'area') el.classList.remove('editing');
        at.textContent = was;
        done(text, was);
      });
    },
    typing: () => !!typed,

    // The flag: { x, y, on }, or none. It floats over its spot at one size on the screen, and the mist is thin round it.
    flag(f) {
      if (!f) { if (flag) flag.remove(); flag = null; mist.hole(null); return; }
      if (!flag) layers.flag.appendChild(flag = _uiNode('<div class="board-flag">' + _BOARD_STAR + '</div>'));
      flag.classList.toggle('sel', !!f.on);
      flagAt(f.x, f.y);
    },
    flagAt,
    flagHeld(on) { if (flag) flag.classList.toggle('drag', on); },
  };
}

// A card of a hand: its picture and, under the pointer, its name; the last says how many more there are.
function _boardHandCard(c, of) {
  const el = _boardMade(c.more ? uiPrintHtml({ kind: 'more', label: '+' + c.more }) : uiPrintHtml({}), 'hand', c.id || '');
  el.dataset.of = of;
  if (!c.id) delete el.dataset.id;
  el.style.setProperty('--l', c.left + 'px');
  el.style.setProperty('--r', c.turn + 'deg');
  el.style.setProperty('--ty', -c.up + 'px');
  if (c.picture) el.style.backgroundImage = 'url("' + c.picture + '")';
  if (!c.more) el.appendChild(_uiNode(_boardPlate('', { tag: 'span', label: c.words })));
  return el;
}
