'use strict';
// pagesPair.js — two pages of the app side by side, each whole in a frame of its own, sharing one width: the DM's two maps, with a line
// between them to drag, and the players' two, with a chasm between them (tv/chasm.js).

const PAIR_LEAST = 0.15;   // neither page is narrower than this share of the row

// o: { pages: [[at, address], [at, address]], line: { name, moved(share), done() } the line dragged between them, shut: { title, act(at) } a close over
// each, chasm: true for the players' two, loaded() both are up }. It comes after everything on the page.
// Answers { page(at), pick(at, or null), share(n) the first one's part of the width, set when it is given and else as it lies now, gone() }.
kit.pair = (name, o) => {
  const row = _kitHost(`<div${_uiAttrs({ id: name, class: 'ui-pair' + (o.chasm ? ' apart' : '') })}></div>`), cols = [];
  let up = 0, share = 0.5;
  const put = () => {
    if (o.chasm) row.style.setProperty('--chasm', _tvChasmWidth() + 'px');
    cols[0].style.flex = share + ' 1 0';
    cols[1].style.flex = 1 - share + ' 1 0';
  };
  const now = () => { const w = row.getBoundingClientRect().width; return w > 0 ? cols[0].getBoundingClientRect().width / w : 0; };
  // ⚠ The frames are covered while the line is dragged: a move over a frame belongs to its own document, and the drag would die where
  // the pointer crosses into one.
  const pull = e => {
    if (e.button !== 0) return;
    const x0 = e.clientX;
    row.classList.add('dragging');
    fwEdge(e.currentTarget, e, dx => {
      const r = row.getBoundingClientRect();
      if (r.width > 0) o.line.moved((x0 + dx - r.left) / r.width);
    }, () => { row.classList.remove('dragging'); o.line.done(); });
  };
  for (const [at, address] of o.pages) {
    if (cols.length && o.line) {
      const line = row.appendChild(_uiNode(uiEdgeHtml({ kind: 'split', id: o.line.name })));
      line.addEventListener('mousedown', pull);
    }
    const attrs = { 'data-at': at }, col = _uiNode(o.chasm ? `<div${_uiAttrs({ class: 'pair-one', ...attrs })}></div>` : uiPicHtml({ kind: 'pick', cls: 'pair-one', attrs })), frame = document.createElement('iframe');
    frame.className = 'pair-page';
    frame.addEventListener('load', () => { if (++up === 2 && o.loaded) o.loaded(); });
    frame.src = address;
    col.append(frame);
    if (o.shut) col.append(uiButton({ kind: 'icon', over: true, icon: 'x', title: o.shut.title, cls: 'peek pair-shut', onClick: () => o.shut.act(at) }));
    cols.push(row.appendChild(col));
  }
  put();
  if (o.chasm) {
    _tvChasm(row, () => share);
    window.addEventListener('resize', put);
  }
  const of = at => cols.find(c => c.dataset.at === at);
  return Object.freeze({
    page: at => new _KitPage(() => of(at).querySelector('.pair-page').contentWindow),
    pick(at) { for (const c of cols) c.classList.toggle('on', c.dataset.at === at); },
    share(n) { if (n !== undefined) { share = Math.max(PAIR_LEAST, Math.min(1 - PAIR_LEAST, n)); put(); } return now(); },
    gone() { row.remove(); },
  });
};
