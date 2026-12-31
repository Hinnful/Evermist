'use strict';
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

function _cbDamageSeg(p) {
  const tone = CB_DAMAGE_LOOK[p.type];
  return { kind: 'dmg', label: p.dmg, tone, icon: tone && 'dmg' + p.type[0].toUpperCase() + p.type.slice(1) };
}

// A Multiattack is one frame; a several-pill alternative gets its own, so "or" never splits it.
function _cbGroup(a) {
  const alt = pills => pills.length === 1 ? cbAttackPill(pills[0]) : kit.pills(pills.map(cbAttackPill));
  return kit.pills(a.alts ? a.alts.map(alt) : a.opts.map(cbAttackPill), { or: (a.alts || a.or) && t('or'), times: a.x, swap: a.swap && _cbSwapText(a.swap), title: `${a.n}. ${a.t}` });
}

function _cbSwapText(sw) {
  const to = sw.to.join(` ${t('or')} `);
  return sw.of ? t('{of} attack for {to}', { of: sw.of, to }) : t('{of} for {to}', { of: sw.k === 'any' ? t('any') : sw.k, to });
}

const _cbPillName = n => n.replace(/\s*\([^)]*\)/g, '').trim() || n;

// A Pathfinder strike (pf2Strikes.js): the three bonuses in one lifted segment, «+12/7/2», the plus only on the first
// and a negative keeping its sign; the lower two lighter; then its damage and the effect at the end.
const _cbPf2Pill = a => kit.pill({ title: a.t, parts: [{ label: _cbPillName(a.n) }, { kind: 'lift', marks: a.hits.map((h, i) => (i ? h.replace(/^\+/, '') : h)) },
  ...a.parts.map(_cbDamageSeg), ...a.effects.map(e => ({ kind: 'warn', label: e }))] });

function cbAttackPill(a) {
  if (a.group) return _cbGroup(a);
  if (a.pf2) return _cbPf2Pill(a);
  if (a.fallback) return kit.pill({ dashed: true, title: a.t, parts: [{ icon: 'info', label: _cbPillName(a.n) }] });
  return kit.pill({ title: `${a.n}. ${a.t}`, parts: [a.ba && { kind: 'mute', label: t('Bonus') }, { label: _cbPillName(a.n), times: a.x },
    a.rc && { kind: 'recharge', label: a.rc }, { kind: 'lift', label: a.hit }, ...a.parts.map(_cbDamageSeg),
    a.grab && { kind: 'warn', label: t('Grappled DC {dc}', { dc: a.grab }) }].filter(Boolean) });
}
