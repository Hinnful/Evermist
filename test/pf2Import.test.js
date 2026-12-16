'use strict';

// Pathfinder 2e creatures into the bestiary (BACKLOG 360): which reader a book or a page goes through, and what a
// Pathfinder record keeps on load and shows where a D&D monster shows its numbers. Every creature is invented.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { statBlocksOfBook, statBlocksOfPage } = require('../src/combat/statBlockBook.js');
const { combatInitMod, combatCleanBlock, combatSnapshot } = require('../src/combat/combatPlan.js');
const { bsRank, bsCr, bsSize, bsType, bsAlign, bsSave, bsSorted, bsMatches, bsNoFilter } = require('../src/combat/bestiaryPlan.js');

const PF2 = `MOSS WARDEN CREATURE 4
UNCOMMON LARGE PLANT
Perception +11; low-light vision
Languages Sylvan
Skills Athletics +12, Stealth +9
Str +5, Dex +1, Con +4, Int -2, Wis +3, Cha +0
AC 20; Fort +13, Ref +8, Will +11
HP 70; Weaknesses fire 5
Speed 20 feet
Melee [one-action] vine +14 (reach 10 feet), Damage 2d8+7 bludgeoning

GLOOM SPRITE CREATURE 1
TINY FEY
Perception +6; darkvision
Languages Common
Skills Stealth +7
Str -2, Dex +4, Con +0, Int +1, Wis +2, Cha +3
AC 16; Fort +3, Ref +9, Will +6
HP 18
Speed 10 feet, fly 40 feet
Melee [one-action] needle +9 (agile, finesse), Damage 1d4 piercing`;

const DND = `Gravel Imp
Small Fiend, Neutral Evil
Armor Class 13
Hit Points 10 (3d6)
Speed 20 ft., fly 40 ft.
STR DEX CON INT WIS CHA
6 (-2) 16 (+3) 10 (+0) 8 (-1) 10 (+0) 8 (-1)
Senses darkvision 60 ft.
Languages Infernal
Challenge 1/2 (100 XP)
Actions
Claw. Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 5 (1d4 + 3) slashing damage.`;

describe('statBlocksOfBook', () => {
  it('reads a book with Pathfinder boxes as Pathfinder 2e, each creature stamped and clean', () => {
    const r = statBlocksOfBook('', PF2);
    assert.equal(r.system, 'pf2');
    assert.deepEqual(r.blocks.map(b => [b.name, b.level, b.system, r.why(b)]), [['Moss Warden', 4, 'pf2', ''], ['Gloom Sprite', 1, 'pf2', '']]);
  });
  it('reads a book with no Pathfinder boxes as D&D 5e', () => {
    const r = statBlocksOfBook(DND, '');
    assert.equal(r.system, 'dnd');
    assert.deepEqual(r.blocks.map(b => [b.name, b.system, r.why(b)]), [['Gravel Imp', undefined, '']]);
  });
  it('takes only the Pathfinder creatures from a book that holds both, since the D&D reader misreads a Pathfinder page', () => {
    const r = statBlocksOfBook(DND, PF2);
    assert.deepEqual([r.system, r.blocks.map(b => b.name)], ['pf2', ['Moss Warden', 'Gloom Sprite']]);
  });
  it('names why a cut Pathfinder creature is left out, and the reason is no field of the saved record', () => {
    const r = statBlocksOfBook('', PF2.split('\n').filter(l => !/^HP 70/.test(l)).join('\n'));
    const warden = r.blocks.find(b => b.name === 'Moss Warden');
    assert.equal(r.why(warden), 'no AC or HP');
    assert.equal('unclean' in combatSnapshot(warden), false);
  });
});

describe('statBlocksOfPage', () => {
  const AON = `<html><body><h1 class="title">Ash Crawler<span>Creature 2</span></h1>
<span class="traitsize"><a>Small</a></span><span class="trait"><a>Animal</a></span><br />
<b>Perception</b> +8; darkvision<br /><b>Skills</b> Stealth +7<br />
<b>Str</b> +2, <b>Dex</b> +3, <b>Con</b> +1, <b>Int</b> -4, <b>Wis</b> +1, <b>Cha</b> -2<hr />
<b>AC</b> 18; <b>Fort</b> +7, <b>Ref</b> +9, <b>Will</b> +5<br /><b>HP</b> 30<hr />
<b>Speed</b> 25 feet<br /><span class="hanging-indent"><b>Melee</b> <span class='action'>[one-action]</span> mandibles +10 [<a>+5/+0</a>], <b>Damage</b> 1d8+4 piercing</span>
<div class="monster-family"><h2>All Monsters in "Crawler"</h2></div></body></html>`;
  it('reads an Archives of Nethys creature page as Pathfinder 2e', () => {
    const r = statBlocksOfPage(AON);
    assert.deepEqual([r.system, r.blocks.length, r.blocks[0].name, r.blocks[0].level, r.why(r.blocks[0])], ['pf2', 1, 'Ash Crawler', 2, '']);
  });
  it('reads a pf2.ru creature page as Pathfinder 2e, in Russian', () => {
    const r = statBlocksOfPage(`<html><body><div id="item-content-ru"><h1 class="h1-header">Пепельный ползун <span class="sr-only" lang="en">Ash Crawler</span>
<span class="item-type">Существо 2</span></h1><div class="item-traits"><span class="item-trait trait-size">Маленький</span> <span class="item-trait "><a>Животное</a></span></div>
<div class="item-output"><b>Внимание:</b> +8; ночное зрение.<br><b>Навыки:</b> Скрытность +7.<br>
<b>Сил</b> +2, <b>Лвк</b> +3, <b>Вын</b> +1, <b>Инт</b> -4, <b>Мдр</b> +1, <b>Хар</b> -2.<hr>
<b>КБ:</b> 18; <b>Стойкость:</b> +7, <b>Реакция:</b> +9, <b>Воля:</b> +5.<br><b>ПЗ:</b> 30.<hr><b>Скорость:</b> 25 футов.
<span class="x"><b>В ближнем бою</b> <span aria-label="Single Action">1</span>: жвалы +10, <b>урон:</b> 1d8+4 колющий.</span>
</div></div><div id="item-content-en"><h1>Ash Crawler <span>Creature 2</span></h1></div></body></html>`);
    assert.deepEqual([r.system, r.blocks[0].name, r.blocks[0].level, r.blocks[0].ac, r.blocks[0].hp, r.why(r.blocks[0])], ['pf2', 'Пепельный ползун', 2, '18', '30', '']);
  });
  it('reads any other monster page as D&D 5e', () => {
    const r = statBlocksOfPage('<html><head><title>Gravel Imp</title></head><body><h2>Gravel Imp</h2><div>Small Fiend, Neutral Evil</div><div>Armor Class 13</div>'
      + '<div>Hit Points 10 (3d6)</div><div>Challenge 1/2 (100 XP)</div><h3>Actions</h3><p>Claw. Melee Weapon Attack: +5 to hit. Hit: 5 (1d4 + 3) slashing damage.</p></body></html>');
    assert.deepEqual([r.system, r.blocks[0].name, r.blocks[0].system], ['dnd', 'Gravel Imp', undefined]);
  });
  it('finds nothing on a page with no creature', () => assert.equal(statBlocksOfPage('<h1>Spells</h1><p>Fireball</p>'), null));
});

describe('a Pathfinder record in the bestiary and the fight table', () => {
  const [warden] = statBlocksOfBook('', PF2).blocks;
  it('rolls initiative on Perception, not on a Dexterity score', () => {
    assert.equal(combatInitMod(warden), '+11');
    assert.equal(combatInitMod(Object.assign({}, warden, { perception: '7 (+9 to find traps)' })), '+7');
  });
  it('keeps its saves, modifiers and level through the clean a backup, a sync and an export file go through', () => {
    const c = combatCleanBlock(JSON.parse(JSON.stringify(warden)));
    assert.deepEqual([c.saves, c.abil, c.level, c.system, c.traits], [warden.saves, warden.abil, 4, 'pf2', ['Plant']]);
    assert.deepEqual(c.secs.Offense[0].bonus, '+14');
  });
  it('files under its own level, size, type and alignment, and has no D&D challenge rating or save', () => {
    assert.deepEqual([bsRank(warden), bsCr(warden), bsSize(warden), bsType(warden), bsAlign(warden)], ['4', '—', 'Large', 'Plant', '—']);
    assert.equal(bsAlign(Object.assign({}, warden, { alignment: 'CE' })), 'Chaotic evil');
    assert.deepEqual(bsSave(warden, 1), { value: '', listed: false });
  });
  it('sorts and filters by level where a D&D monster goes by challenge rating', () => {
    const [, sprite] = statBlocksOfBook('', PF2).blocks;
    assert.deepEqual(bsSorted([warden, sprite], 'cr', 1).map(b => b.name), ['Gloom Sprite', 'Moss Warden']);
    assert.equal(bsMatches(warden, Object.assign(bsNoFilter(), { cr: ['3', '5'] })), true);
    assert.equal(bsMatches(sprite, Object.assign(bsNoFilter(), { cr: ['3', '5'] })), false);
  });
});
