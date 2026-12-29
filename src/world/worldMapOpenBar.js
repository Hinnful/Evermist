'use strict';
// worldMapOpenBar.js — the bar over the one picked map: Open, and More for the map's menu. It follows the picked print
// and hides while the camera or a drag is moving things, zoomed out to places, and while searching.

let _wmBar = null;

function worldMapOpenBarInit() {
  _wmBar = _uiNode(uiToolsHtml({ id: 'wm-bar', kind: ['over', 'above', 'dense'], attrs: { 'data-no-i18n': true }, html:
    uiButtonHtml({ kind: 'primary', icon: uiIcon('open', 14), label: t('Open'), title: t('Open'), cls: 'wm-bar-open' }) +
    uiButtonHtml({ kind: 'icon', icon: 'more', title: t('More'), cls: 'wm-bar-more' }) }));
  _wmBar.addEventListener('mousedown', e => e.stopPropagation());
  _wmBar.querySelector('.wm-bar-open').addEventListener('click', () => {
    const id = worldMapPicked()[0];
    if (id) worldMapOpenScene(id);
  });
  // The menu hangs from the button that opened it.
  _wmBar.querySelector('.wm-bar-more').addEventListener('click', e => {
    const card = _wmPickedCard();
    if (!card) return;
    const btn = e.currentTarget;
    worldMapMenuOpen({ target: card, clientX: btn.getBoundingClientRect().left, clientY: _wmBar.getBoundingClientRect().bottom + 10, preventDefault() {}, stopPropagation() {} }, () => btn);
  });
  _wm.appendChild(_wmBar);
}

// The print of the one picked scene, or null.
function _wmPickedCard() {
  const picked = worldMapPicked();
  return picked.length === 1 ? _wmEls.get('c' + picked[0]) || null : null;
}

function worldMapOpenBarPlace() {
  if (!_wmBar) return;
  const card = worldMapOpen ? _wmPickedCard() : null;
  const show = !!card && !_wmAnim && !(_wmDrag && _wmDrag.moved) && !_wm.classList.contains('places') &&
               !document.body.classList.contains('searching');
  _wmBar.classList.toggle('on', show);
  if (!show) return;
  const r = card.getBoundingClientRect(), w = _wm.getBoundingClientRect(), b = _wmBar.getBoundingClientRect();
  const z = parseFloat(getComputedStyle(_wmBar).zoom) || 1, cx = r.left + r.width / 2;
  // Centred over the card, slid along the edge to stay 8px inside what the rail leaves visible; it never drops under the card.
  const p = placePlan({ left: cx, top: r.top, right: cx, bottom: r.top }, { width: b.width, height: b.height },
    { left: w.left, top: w.top, right: Math.min(w.right, dockFreeRight()), bottom: w.bottom }, { side: 'above', gap: 10, align: 'center' });
  _wmBar.style.left = (p.left + b.width / 2 - w.left) / z + 'px';
  _wmBar.style.top = Math.max(_wmBar.offsetHeight + 8 / z, (r.top - w.top - 10) / z) + 'px';
}

// The things laid over the layer that follow what it shows: the bar over the picked map. They
// move with a flight, a drag and the prints' own glide, so they are placed every frame while the layer is up.
let _wmFollowing = false;
function worldMapFollow() {
  if (_wmFollowing) return;
  _wmFollowing = true;
  const step = () => {
    if (!worldMapOpen) { _wmFollowing = false; return; }
    worldMapOpenBarPlace();
    hintsCuesSync();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
