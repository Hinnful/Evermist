'use strict';

// Pathfinder 2e hazards (BACKLOG 364): read from pasted text, an Archives of Nethys page, a pf2.ru page and a book's
// box; what a hazard does in a fight; its record kept through every save path. Every hazard here is invented.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { pf2FromLines, pf2FromPage, pf2Unclean } = require('../src/combat/pf2Parse.js');
const { pf2HazardInit, pf2StealthRead } = require('../src/combat/pf2Hazard.js');
const { pf2BlocksInText } = require('../src/combat/pf2Book.js');
const { plDocumentBoxText } = require('../src/content/pdfLayout.js');
const { pf2LevelRun } = require('../src/combat/pf2Book.js');
const { pf2Types, pf2OtherTraits } = require('../src/combat/pf2Traits.js');
const { pf2Strikes } = require('../src/combat/pf2Strikes.js');
const { pf2RowXp } = require('../src/combat/difficultyPlan.js');
const { combatInitMod, combatCleanBlock, combatCleanRow } = require('../src/combat/combatPlan.js');
const { bsExportFile, bsReadFile, bsOptions, bsNoFilter } = require('../src/combat/bestiaryPlan.js');
const { combatMerge } = require('../src/combat/fightPlan.js');
const { pf2EditValue, pf2EditSet } = require('../src/combat/pf2EditPlan.js');

const SIMPLE = `GLASS TRIPWIRE HAZARD 3
UNCOMMON MECHANICAL TRAP
Stealth DC 21 (trained)
Description A thin glass wire is strung across the hall at ankle
height.
Disable DC 19 Thievery (trained) to cut the wire without breaking it
AC 19; Fort +10, Ref +6
Hardness 7; HP 28 (BT 14); Immunities critical hits, object immunities, precision damage
Shatter [reaction] Trigger A creature walks into the wire; Effect Shards burst out
and every creature in the hall is struck.
Melee glass shard +14 (deadly d8), Damage 2d8+3 slashing; no multiple attack penalty
Reset The trap resets after 10 minutes.`;

const COMPLEX = `WHIRLING ROD HAZARD 5
COMPLEX MECHANICAL TRAP
Stealth +12 (expert) or DC 24 to notice the panel
Description A bronze rod rises from the floor and spins.
Disable DC 22 Thievery (expert) twice on the rod
AC 22; Fort +13, Ref +11
Rod Hardness 12; Rod HP 50 (BT 25); Panel Hardness 4; Panel HP 16 (BT 8)
Rise [reaction] Trigger A creature steps on the plate; Effect The rod rises and rolls initiative.
Routine (2 actions) The rod uses each action to make a rod Strike against every adjacent creature. This trap doesn’t take a multiple attack penalty.
Speed 15 feet
Melee [one-action] rod +15, Damage 2d8+6 bludgeoning
Reset The trap resets after 1 hour.`;

const HAUNT = `WEEPING STAIR HAZARD 2
HAUNT
Stealth DC 18 (trained) to hear the weeping
Description Sobbing rises from the third step.
Disable DC 16 Religion (trained) to calm the spirit
Sorrow [reaction] (emotion, mental) Trigger A living creature steps on the stair; Effect The creature must attempt a DC 18 Will save.
Success The creature is unaffected.
Failure The creature is frightened 1.`;

const read = s => pf2FromLines(s.split('\n'));

describe('a pasted hazard', () => {
  it('reads a simple trap: stealth and its note, disable, defences, hardness, broken threshold, reset', () => {
    const b = read(SIMPLE);
    assert.deepEqual([b.kind, b.name, b.level, b.complex, b.rarity, b.traits], ['hazard', 'Glass Tripwire', 3, false, 'uncommon', ['Mechanical', 'Trap']]);
    assert.deepEqual([b.stealth, b.stealthNote, b.lore, b.disable], ['DC 21', 'trained', 'A thin glass wire is strung across the hall at ankle height.',
      'DC 19 Thievery (trained) to cut the wire without breaking it']);
    assert.deepEqual([b.ac, b.saves, b.hardness, b.hp, b.bt, b.immune], ['19', 'Fort +10, Ref +6', '7', '28', '14', 'critical hits, object immunities, precision damage']);
    assert.equal(b.reset, 'The trap resets after 10 minutes.');
    assert.equal(pf2Unclean(b), '');
  });
  it('reads a complex trap: its routine with the action count, speed, and the second part kept as a line', () => {
    const b = read(COMPLEX);
    assert.deepEqual([b.complex, b.traits, b.stealth, b.stealthNote], [true, ['Mechanical', 'Trap'], '+12', 'expert; or DC 24 to notice the panel']);
    assert.deepEqual([b.hardness, b.hp, b.bt, b.hp2, b.speed], ['12', '50 (rod)', '25', 'Panel Hardness 4; Panel HP 16 (BT 8)', '15 feet']);
    const rt = b.secs.Offense.find(e => e.kind === 'routine');
    assert.deepEqual([rt.cost, rt.t.slice(0, 12)], ['2', 'The rod uses']);
    assert.deepEqual(b.secs.Offense.map(e => e.kind || e.n), ['Rise', 'routine', 'melee']);
    assert.equal(pf2Unclean(b), '');
  });
  it('reads a haunt with no AC or HP, its outcomes kept inside the reaction', () => {
    const b = read(HAUNT);
    assert.deepEqual([b.traits, b.ac, b.hp, b.saves], [['Haunt'], '', '', '']);
    assert.deepEqual(b.secs.Offense.map(e => [e.n, e.cost, e.traits]), [['Sorrow', 'reaction', ['emotion', 'mental']]]);
    assert.match(b.secs.Offense[0].t, /Failure The creature is frightened 1\.$/);
    assert.equal(pf2Unclean(b), '');
  });
  it('refuses a hazard with no Stealth or no Disable', () => {
    assert.equal(pf2Unclean(read(HAUNT.replace(/Stealth.*\n/, ''))), 'no Stealth');
    assert.equal(pf2Unclean(read(HAUNT.replace(/Disable.*\n/, ''))), 'no Disable');
  });
});

describe('a hazard that takes no multiple attack penalty', () => {
  const lines = ['no multiple attack penalty', 'This trap doesn\'t take a multiple attack penalty.', 'This trap doesn’t take a multiple attack penalty.',
    'Ловушка атакует без штрафа за множественные атаки.', 'Ловушка не применяет штраф за множественные атаки.'];
  for (const say of lines) {
    it(`reads "${say}"`, () => {
      const b = read(COMPLEX.replace('This trap doesn’t take a multiple attack penalty.', say));
      assert.equal(b.noMap, true);
    });
  }
  it('shows its strike with one bonus and no segment saying so', () => {
    const [shard] = pf2Strikes(read(SIMPLE));
    assert.deepEqual([shard.hits, shard.effects], [['+14'], []]);
    assert.deepEqual(pf2Strikes(read(COMPLEX.replace(/ This trap doesn’t[^.]*\./, '')))[0].hits, ['+15', '+10', '+5']);
  });
});

describe('a hazard in a fight', () => {
  it('rolls Stealth for initiative when complex, a DC less 10 when only a DC is printed; a simple one rolls none', () => {
    assert.equal(combatInitMod(read(COMPLEX)), '+12');
    assert.equal(combatInitMod(Object.assign(read(COMPLEX), { stealth: 'DC 24' })), '+14');
    assert.equal(pf2HazardInit(Object.assign(read(COMPLEX), { stealth: 'СЛ +23' })), '+13');
    assert.equal(combatInitMod(read(SIMPLE)), '');
  });
  it('keeps the printed stealth and reads its note', () => {
    assert.deepEqual(pf2StealthRead('30 (or 0 if the trapdoor is broken) or detect magic'), { stealth: '30', note: 'or 0 if the trapdoor is broken; or detect magic' });
    assert.deepEqual(pf2StealthRead('СЛ 23 (экспертный).'), { stealth: 'СЛ 23', note: 'экспертный' });
  });
  it('counts a complex hazard as a creature of its level, a simple one by its own row', () => {
    const xp = (b, party) => pf2RowXp({ sb: b }, party);
    assert.deepEqual([xp(read(COMPLEX), 5), xp(read(COMPLEX), 3)], [40, 80]);
    const six = Object.assign(read(SIMPLE), { level: 6 });
    assert.deepEqual([-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(d => xp(six, 6 - d)), [2, 3, 4, 6, 8, 12, 16, 24, 32, 32]);
    assert.equal(xp(read(SIMPLE), 8), 0);
  });
});

describe('a hazard in the Type filter', () => {
  it('files a hazard under its kind, Other hazard when it has none, never Other', () => {
    assert.deepEqual([pf2Types(read(SIMPLE)), pf2Types(read(HAUNT)), pf2Types(Object.assign(read(HAUNT), { traits: ['Magical'] }))], [['Trap'], ['Haunt'], ['Other hazard']]);
    assert.deepEqual(pf2Types({ kind: 'hazard', traits: ['Видение'] }), ['Haunt']);
    assert.deepEqual(pf2OtherTraits(read(SIMPLE)), ['Mechanical']);
    assert.deepEqual(pf2Types({ system: 'pf2', traits: ['Призрак'] }), ['Other']);
  });
  it('lists the hazard kinds after the creature types', () => {
    const f = bsNoFilter('pf2');
    const list = [read(SIMPLE), read(HAUNT), { system: 'pf2', name: 'Zombie', traits: ['Undead'] }, { system: 'pf2', name: 'Bear', traits: ['Animal'] }];
    assert.deepEqual(bsOptions(list, f, 'type').map(o => [o.value, !!o.after]), [['Animal', false], ['Undead', false], ['Haunt', true], ['Trap', true]]);
  });
});

describe('a hazard record kept', () => {
  const b = Object.assign(read(COMPLEX), { id: 'h1', uid: 'u1', source: 'Book' });
  it('survives the bestiary cleaner and an export round trip with every field', () => {
    assert.deepEqual(combatCleanBlock(b), Object.assign({ cr: '', notes: '' }, b));
    const [back] = bsReadFile(bsExportFile([b]));
    for (const k of ['kind', 'complex', 'stealth', 'stealthNote', 'disable', 'lore', 'hardness', 'bt', 'hp2', 'reset', 'noMap', 'secs']) assert.deepEqual(back[k], b[k], k);
  });
  it('survives a fight row\'s clean and a backup merged into an empty library', () => {
    assert.equal(combatCleanRow({ id: 1, name: 'Rod', sb: b }).sb.stealth, '+12');
    const merged = combatMerge({ blocks: {}, fights: [] }, { blocks: { h1: b }, fights: [] }, () => 'f1', 1000, 'pf2');
    const got = Object.values(merged.blocks)[0];
    for (const k of ['kind', 'complex', 'stealth', 'disable', 'bt', 'reset', 'noMap']) assert.deepEqual(got[k], b[k], k);
  });
});

describe('a hazard edited', () => {
  it('toggles Complex from the tags line and writes the new values back', () => {
    const b = read(SIMPLE);
    assert.equal(pf2EditValue(b, 'traits'), 'Uncommon, Mechanical, Trap');
    assert.deepEqual(pf2EditSet(b, 'traits', 'Complex, Uncommon, Mechanical, Trap'), { field: 'traits' });
    assert.deepEqual([b.complex, b.traits, pf2EditValue(b, 'traits')], [true, ['Mechanical', 'Trap'], 'Complex, Uncommon, Mechanical, Trap']);
    assert.deepEqual(pf2EditSet(b, 'traits', 'Сложная, Uncommon, Mechanical, Trap'), null);
    pf2EditSet(b, 'traits', 'Uncommon, Trap');
    assert.deepEqual([b.complex, b.traits], [false, ['Trap']]);
    pf2EditSet(b, 'saves.will', '+9');
    assert.equal(b.saves, 'Fort +10, Ref +6, Will +9');
    pf2EditSet(b, 'hp.n', '30');
    assert.equal(b.hp, '30');
  });
});

// An Archives of Nethys hazard page, as the site prints one.
const AON = `<html><body><h1 class="title"><a href="Hazards.aspx?ID=9">Glass Tripwire</a><span style="margin-left:auto">Hazard 3</span></h1>
<span class="trait"><a>Uncommon</a></span><span class="trait"><a>Mechanical</a></span><span class="trait"><a>Trap</a></span><br />
<b>Source</b> <a><i>Some Book pg. 2</i></a><br /><b>Stealth</b> DC 21 (trained)<br /><b>Description</b> A thin glass wire.<hr />
<b>Disable</b> DC 19 Thievery (trained) to cut the wire<hr /><b>AC</b> 19; <b>Fort</b> +10, <b>Ref</b> +6<br />
<b>Hardness</b> 7; <b>HP</b> 28 (BT 14); <b>Immunities</b> critical hits<hr />
<span class="hanging-indent"><b>Shatter</b> <span class='action' title='Reaction'>[reaction]</span> <b>Trigger</b> A creature walks into the wire; <b>Effect</b> Shards burst out.</span><br />
<span class="hanging-indent"><b>Melee</b> glass shard +14 [<a>+9/+4</a>] (deadly d8), <b>Damage</b> 2d8+3 slashing</span><br /><b>Reset</b> The trap resets after 10 minutes.
<h2 class="title">Hazards in this book</h2></body></html>`;

// A pf2.ru hazard page, in the markup the site prints.
const RU = `<html><body><div id="item-content-ru"><h1 class="h1-header">Стеклянная растяжка <span class="sr-only" lang="en">Glass Tripwire</span>
<span class="item-type">Опасность –1</span></h1><div class="item-traits"><span class="item-trait "><a>Сложный</a></span> <span class="item-trait "><a>Механический</a></span> <span class="item-trait "><a>Ловушка</a></span></div>
<div class="item-output"><b>Источник:</b> <a>Книга</a>.<br><b>Сложность:</b> сложная.<br><b>Скрытность:</b> +11 (изученный).<br>
<b>Описание:</b> тонкая стеклянная нить.<hr><b>Обезвреживание:</b> СЛ 19 Воровство (изученный), чтобы перерезать нить.<br>
<b>КБ:</b> 19, <b>Стойкость:</b> +10, <b>Реакция:</b> +6.<br><b>Твёрдость:</b> 7, <b>ПЗ:</b> 28 (ПП 14). <b>Невосприимчивость:</b> критические удары.
<span class="in-box-ability"><b>Разлёт осколков</b> <span aria-label="Reaction" class="action-icon">5</span>; <b>Условие:</b> существо задевает нить; <b>Эффект:</b> осколки разлетаются.</span>
<b>Алгоритм:</b> (1 действие) нить бьёт каждое существо рядом без штрафа за множественные атаки.<br>
<span class="x"><b>В ближнем бою</b> <span aria-label="Single Action">1</span>: осколок +14, <b>урон:</b> 2d8+3 рубящий.</span>
<hr><b>Перезарядка:</b> 10 минут.</div></div><div id="item-content-en"><h1 class="h1-header">Glass Tripwire</h1></div></body></html>`;

describe('a hazard page', () => {
  it('reads an Archives of Nethys hazard', () => {
    const b = pf2FromPage(AON);
    assert.deepEqual([b.kind, b.name, b.level, b.rarity, b.traits, b.stealth, b.disable], ['hazard', 'Glass Tripwire', 3, 'uncommon', ['Mechanical', 'Trap'],
      'DC 21', 'DC 19 Thievery (trained) to cut the wire']);
    assert.deepEqual([b.ac, b.saves, b.hardness, b.hp, b.bt, b.reset], ['19', 'Fort +10, Ref +6', '7', '28', '14', 'The trap resets after 10 minutes.']);
    assert.deepEqual(b.secs.Offense.map(e => [e.kind || '', e.n, e.bonus || '']), [['', 'Shatter', ''], ['melee', 'glass shard', '+14']]);
    assert.equal(pf2Unclean(b), '');
  });
  it('reads a pf2.ru hazard: its Russian labels, Complex dropped from the traits, the routine and the reset', () => {
    const b = pf2FromPage(RU);
    assert.deepEqual([b.kind, b.name, b.level, b.complex, b.traits], ['hazard', 'Стеклянная растяжка', -1, true, ['Механический', 'Ловушка']]);
    assert.deepEqual([b.stealth, b.stealthNote, b.lore, b.disable], ['+11', 'изученный', 'тонкая стеклянная нить.', 'СЛ 19 Воровство (изученный), чтобы перерезать нить.']);
    assert.deepEqual([b.ac, b.saves, b.hardness, b.hp, b.bt, b.immune, b.reset], ['19', 'Fort +10, Ref +6', '7', '28', '14', 'критические удары', '10 минут.']);
    assert.deepEqual(b.secs.Offense.map(e => [e.kind || '', e.n, e.cost]), [['', 'Разлёт осколков', 'reaction'], ['routine', 'Routine', '1'], ['melee', 'осколок', '1']]);
    assert.equal(b.noMap, true);
    assert.equal(pf2Unclean(b), '');
  });
});

// A book's boxed hazard as the PDF reader lays it out: font, lead font and text; \u0003 where a label ends.
const box = rows => rows.map(([f, l, t]) => `${f}\u0001${l}\u0001${t}`).join('\n');
const BOOK = [
  box([['H', 'H', 'ROTTING BRIDGE HAZARD 2'], ['H', 'H', 'ENVIRONMENTAL'], ['B|L', 'L', 'Stealth\u0003 DC 18 (trained)'],
    ['B|L', 'L', 'Description\u0003 A rope bridge, half its planks rotten.'], ['B|L', 'L', 'Disable\u0003 DC 16 Crafting (trained) to brace the'],
    ['B', 'B', 'planks'], ['B|L', 'L', 'AC\u0003 14; Fort +8, Ref +2'], ['L|B', 'L', 'Hardness\u0003 3; HP 20 (BT 10)'],
    ['B|L|I', 'L', 'Give Way\u0003 [reaction] Trigger A creature crosses; Effect It falls.'], ['R', 'R', 'Bridges like this one span the gorge.']]),
  box([['H', 'H', 'CHILLING WHISPER HAZARD 1'], ['H', 'H', 'HAUNT'], ['B|L', 'L', 'Stealth\u0003 DC 17 (trained)'],
    ['B|L', 'L', 'Description\u0003 A whisper follows the party.'], ['B|L', 'L', 'Disable\u0003 DC 15 Religion to quiet it'],
    ['B|L|I', 'L', 'Whisper\u0003 [reaction] (auditory) Trigger A creature enters; Effect Cold'], ['B', 'B', 'creeps in.'],
    ['H', 'H', 'SILENT BELL HAZARD 4'], ['H', 'H', 'MAGICAL TRAP']]),
].join('\n\n');

describe('a hazard in a book', () => {
  const found = pf2BlocksInText(BOOK);
  it('finds each boxed hazard, a haunt with no AC or HP included, each ending at the box\'s own fonts or the next head', () => {
    assert.deepEqual(found.map(b => [b.name, b.level, b.unclean]), [['Rotting Bridge', 2, ''], ['Chilling Whisper', 1, '']]);
    assert.deepEqual([found[0].disable, found[0].hp, found[0].bt, found[0].traits], ['DC 16 Crafting (trained) to brace the planks', '20', '10', ['Environmental']]);
    assert.equal(found[1].secs.Offense[0].t, 'Trigger A creature enters; Effect Cold creeps in.');
  });
  it('lays out two heads level in two columns as two boxes', () => {
    const r = (str, x, y, w, f) => ({ str, x, y, w, f });
    const page = { width: 600, items: [
      r('POISONED LATCH', 40, 700, 70, 'H'), r('HAZARD 1', 230, 700, 40, 'H'), r('SPIKED FLOOR', 310, 700, 60, 'H'), r('HAZARD 4', 500, 700, 40, 'H'),
      r('MECHANICAL TRAP', 40, 688, 70, 'H'), r('MAGICAL TRAP', 310, 688, 60, 'H'),
      r('Stealth', 40, 676, 30, 'L'), r('DC 17 (trained)', 74, 676, 60, 'B'), r('Stealth', 310, 676, 30, 'L'), r('DC 22 (expert)', 344, 676, 60, 'B')] };
    const heads = plDocumentBoxText([page], pf2LevelRun).split('\n\n').map(b => b.split('\n')[0].split('\u0001').pop());
    assert.deepEqual(heads, ['POISONED LATCH HAZARD 1', 'SPIKED FLOOR HAZARD 4']);
  });
});

describe('Claude replacing a hazard\'s stat block', () => {
  const { mcpReplacedEntry } = require('../src/mcp/mcpCombatPlan.js');
  it('keeps it a hazard, takes the new description and keeps the DM\'s notes', () => {
    const old = Object.assign(read(SIMPLE), { id: 'h1', uid: 'u1', source: 'Book', notes: 'by the gate' });
    const next = read(SIMPLE.replace('A thin glass wire is strung across the hall at ankle\nheight.', 'A copper wire glints.'));
    const { entry } = mcpReplacedEntry({ h1: old }, old, next);
    assert.deepEqual([entry.kind, entry.system, entry.lore, entry.notes, entry.uid], ['hazard', 'pf2', 'A copper wire glints.', 'by the gate', 'u1']);
  });
});
