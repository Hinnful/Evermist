// attackPills.js — the fight table's Attacks cell as pills: a glyph and a colour per damage type.

// Each damage type's colour; its glyph is the icons.js key dmg<Type>.
const CB_DAMAGE_LOOK = {
  slashing: '#8faac8',
  piercing: '#a8dccf',
  bludgeoning: '#e3dfd7',
  acid: '#ffe01a',
  cold: '#7fd0f0',
  fire: '#ff8a4c',
  force: '#ec787d',
  lightning: '#5b9bff',
  necrotic: '#45c4b0',
  poison: '#62c462',
  psychic: '#f07ac8',
  radiant: '#f2d46b',
  thunder: '#b089f2',
};
const CB_WEAPON_TYPES = ['slashing', 'piercing', 'bludgeoning'];

function _cbDamageSeg(p) {
  const look = CB_DAMAGE_LOOK[p.type];
  if (!look) return uiThingHtml({ kind: 'dmg', label: p.dmg });
  return uiThingHtml({ kind: 'dmg', cls: CB_WEAPON_TYPES.includes(p.type) ? 'weapon' : '', icon: uiIcon('dmg' + p.type[0].toUpperCase() + p.type.slice(1), 12),
    label: p.dmg, attrs: { style: '--c:' + look } });
}

// A Multiattack is one frame; a several-pill alternative gets its own, so "or" never splits it.
const CB_OR = '<span class="gor">' + t('or') + '</span>';
function _cbGroup(a) {
  const alt = pills => pills.length === 1 ? cbAttackPill(pills[0]) : `<span class="cb-grp">${pills.map(cbAttackPill).join('')}</span>`;
  return `<span class="cb-grp" title="${_cbEsc(`${a.n}. ${a.t}`)}">${a.x ? `<span class="gx">${a.x}×</span>` : ''}${
    a.alts ? a.alts.map(alt).join(CB_OR) : a.opts.map(cbAttackPill).join(a.or ? CB_OR : '')}${
    a.swap ? `<span class="gsw">${uiIcon('swap', 12)}${_cbSwapText(a.swap)}</span>` : ''}</span>`;
}

function _cbSwapText(sw) {
  const to = sw.to.map(_cbEsc).join(` ${t('or')} `);
  return sw.of ? t('{of} attack for {to}', { of: _cbEsc(sw.of), to }) : t('{of} for {to}', { of: sw.k === 'any' ? t('any') : sw.k, to });
}

const _cbPillName = n => n.replace(/\s*\([^)]*\)/g, '').trim() || n;

// A Pathfinder strike (pf2Strikes.js): the three bonuses in one lifted segment, «+12/7/2», the plus only on the first
// and a negative keeping its sign; the lower two lighter; then its damage and the effect at the end.
function _cbPf2Pill(a) {
  const hits = a.hits.map((h, i) => i ? `<span class="lo">${_cbEsc(h.replace(/^\+/, ''))}</span>` : `<span>${_cbEsc(h)}</span>`).join(uiIcon('slash', 12));
  return uiPillHtml([{ cls: 'pn', label: _cbPillName(a.n) }, { kind: 'lift', cls: 'ph pf', inner: hits }, ...a.parts.map(_cbDamageSeg),
    ...a.effects.map(e => ({ kind: 'warn', cls: 'pg', label: e }))], { wrap: true, cls: 'cb-pill', title: a.t });
}

function cbAttackPill(a) {
  if (a.group) return _cbGroup(a);
  if (a.pf2) return _cbPf2Pill(a);
  if (a.fallback) return uiPillHtml([{ cls: 'pn', icon: uiIcon('info', 12), label: _cbPillName(a.n) }], { fb: true, cls: 'cb-pill', title: a.t });
  return uiPillHtml([a.ba && { kind: 'mute', cls: 'pb', label: t('Bonus') },
    { cls: 'pn', inner: (a.x ? `<span class="px">${a.x}×</span>` : '') + `<span>${_cbEsc(_cbPillName(a.n))}</span>` },
    a.rc && { kind: 'recharge', label: a.rc }, { kind: 'lift', cls: 'ph', label: a.hit }, ...a.parts.map(_cbDamageSeg),
    a.grab && { kind: 'warn', cls: 'pg', label: t('Grappled DC {dc}', { dc: a.grab }) }], { wrap: true, cls: 'cb-pill', title: `${a.n}. ${a.t}` });
}
