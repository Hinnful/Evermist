// combatStatBlock.js — typing into a stat block. bestiaryPage.js draws the page with each value typeable, on an entry
// and on a fight row's copy, which reaches the bestiary only through Save to Bestiary. combatTracker.js owns saving.

const CB_SECTIONS = ['Traits', 'Actions', 'Bonus actions', 'Reactions', 'Legendary actions', 'Mythic actions', 'Lair actions'];
const CB_ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

// An empty creature of `system`: a Pathfinder one in the reader's shape, with what the D&D blank adds round it.
function _cbBlank(id, name, system) {
  return gsClean(system) === GS_PF2 ? Object.assign(pf2Blank(), { id, name, source: '', notes: '' }) : gsStamp(combatBlankBlock(id, name), system);
}

// A new monster belongs to the game system picked in Settings.
function cbNewBlock(name) {
  const id = combatNextBlockId(cbState.blocks);
  cbState.blocks[id] = Object.assign(_cbBlank(id, name, gameSystemNow()), { uid: combatMintUid() });
  return cbState.blocks[id];
}

// A row typed by hand gets an empty copy of its own, for this fight only, in the open fight's system.
function cbRowBlock(row) {
  if (!row.sb) row.sb = combatSnapshot(_cbBlank('', combatBaseName(row.name), gameSystemOfOpenFight()));
  return row.sb;
}

// The values Enter breaks a line in; any other ends on it.
const CB_LINES = /^(?:lore|text|higher|.*\.t)$/;

// A value typed in place (uiEditHtml), `path` in the record, in a box of the page's own class when it has one. 'long'
// lights the whole paragraph it runs on through.
function _cbEd(path, val, ph, cls, tag = 'span') {
  const long = cls === 'long', ed = uiEditHtml({ value: val, ph: ph ? t(ph) : '', long, one: long && !CB_LINES.test(path), attrs: { 'data-p': path } });
  return cls && !long ? `<${tag} class="${cls}">${ed}</${tag}>` : ed;
}

// The page's typing and its add and remove buttons, wherever it sits. `ed.block()` is what it edits,
// `ed.edited(field)` hears every change, and `ed.redraw()` draws the page again after one.
// AC and max HP take no letters: such a number is not saved, and the value goes back as it is left.
const _cbBadBig = el => /^=?(?:ac|hp)\.n$/.test(el.dataset.p || '') && /\p{L}/u.test(el.textContent);

function cbWireEditor(el, ed) {
  el.addEventListener('input', e => {
    const p = e.target.dataset.p, b = ed.block();
    // A value a Pathfinder page derives is pf2Edit.js's.
    if (!p || !b || p[0] === '=' || _cbBadBig(e.target)) return;
    const parts = p.split('.');
    // Emptied, the browser leaves a <br> behind, and the dim placeholder shows only on a value with nothing in it.
    if (!e.target.textContent && e.target.firstChild && !e.target.querySelector('[contenteditable="false"], .em-bk')) e.target.replaceChildren();
    // AC and HP are a number and a note on the page and one line in the record.
    if (parts[0] === 'ac' || parts[0] === 'hp') {
      const v = s => { const f = el.querySelector(`[data-p="${parts[0]}.${s}"]`); return f ? f.textContent : ''; };
      b[parts[0]] = combatJoinBig(v('n'), v('note'));
    } else {
      let o = b;
      for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
      // ⚠ Enter at the end of a pre-wrap value makes Chromium add one more newline to hold the new line open.
      o[parts[parts.length - 1]] = (e.target.dataset.em !== undefined ? emEdValue(e.target) : e.target.textContent).replace(/\n$/, '');
    }
    // An emptied Table line is no line of the DM's own, so the pills come back.
    if (p === 'quick' && !b.quick.trim()) delete b.quick;
    if (parts[0] === 'abil' && gsOf(b) !== GS_PF2) bpAbilSync(el, b, parts[1]);
    ed.edited(parts[0]);
    cbSaveSoon();
  });
  // A line emptied and left goes, once the focus has landed wherever it was going.
  el.addEventListener('focusout', e => {
    if (e.target.dataset && _cbBadBig(e.target) && ed.block()) e.target.textContent = combatFirstNum(ed.block()[e.target.dataset.p.replace(/^=|\.n$/g, '')]);
    const line = e.target.closest && e.target.closest('[data-line]'), b = ed.block();
    if (!line || !b || e.target.textContent.trim()) return;
    bpAddedLines.delete(line.dataset.line);
    uiAfterPress(() => { if (ed.block() === b) bpLinesRedraw(el, b); });
  });
  el.addEventListener('click', e => {
    const tg = e.target, b = ed.block();
    if (!b) return;
    const secEl = tg.closest('[data-sec]'), sec = secEl && secEl.dataset.sec;
    const changed = () => { ed.edited('secs'); cbSave(); ed.redraw(); };
    if (tg.closest('[data-delsec]')) { delete b.secs[sec]; return changed(); }
    const del = tg.closest('[data-delentry]');
    if (del) { b.secs[sec].splice(+del.dataset.delentry, 1); return changed(); }
    if (tg.closest('[data-addentry]')) {
      b.secs[sec].push({ n: '', t: '' });
      changed();
      const names = el.querySelectorAll(`[data-sec="${sec}"] [data-p$=".n"]`);
      names[names.length - 1].focus();
      return;
    }
    const addsec = tg.closest('[data-addsec]');
    if (addsec) {
      const open = CB_SECTIONS.filter(s => !b.secs[s]);
      if (!open.length) return;
      cbMenu(open.map(s => ({ label: s, run: () => {
        b.secs[s] = [{ n: '', t: '' }];
        changed();
        const f = el.querySelector(`[data-p="secs.${s}.0.n"]`);
        if (f) { bpUnfold(f); f.focus(); }
      } })), () => addsec);
      return;
    }
    const addline = tg.closest('[data-addline]');
    if (addline) {
      cbMenu(BP_EDIT_LINES.filter(([k]) => !el.querySelector(`[data-line="${k}"]`)).map(([k, label]) => ({ label, run: () => {
        bpAddedLines.add(k);
        bpLinesRedraw(el, b, k);
      } })), () => el.querySelector('[data-addline]'));
    }
  });
  pf2EditWire(el, ed);
  emWire(el, ed);
  emDragWire(el, ed);
}
