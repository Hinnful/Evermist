'use strict';

// Pathfinder 2e stat blocks into creature records (BACKLOG 360). Every creature here is invented; the layouts copy
// the free adventures' pasted text and an Archives of Nethys page.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { pf2FromLines, pf2FromPage, pf2Unclean } = require('../src/combat/pf2Parse.js');

// Pasted from a PDF: each printed line on its own line, wraps included.
const PASTED = `BRAMBLE HOUND CREATURE 3
UNCOMMON MEDIUM BEAST PLANT
Perception +9; low-light vision, scent (imprecise) 30 feet
Languages Sylvan (can't speak any language)
Skills Athletics +10, Stealth +8 (+10 in forests)
Str +4, Dex +2, Con +3, Int –3, Wis +1, Cha –1
Items thorn collar
Rooted Calm The hound can stand still for days.
AC 19; Fort +11, Ref +9, Will +7; +1 status to all saves vs. poison
HP 48; Immunities poison; Weaknesses fire 5; Resistances
piercing 3
Thorn Shield [reaction] Trigger A creature hits the hound with a melee Strike;
Effect The hound bristles, and the creature takes 1d6 piercing damage.
Speed 35 feet, climb 15 feet
Melee [one-action] jaws +12 (agile, finesse), Damage 1d10+4 piercing plus
1d4 bleed
Ranged [one-action] thorn +10 (range increment 30 feet), Damage 1d6+2 piercing
Primal Innate Spells DC 19, attack +11; 2nd (2 slots) entangling flora, speak
with plants; Cantrips (2nd) tangle vine
Rituals DC 19; plant growth
Briar Burst [one-action] to [three-actions] (plant, primal) The hound sheds thorns in a
burst equal to 5 feet per action spent.`;

describe('pf2FromLines on a pasted block', () => {
  const b = pf2FromLines(PASTED.split('\n'));
  it('reads the head, the traits and the edition', () => {
    assert.deepEqual([b.system, b.edition, b.name, b.level, b.rarity, b.size, b.traits], ['pf2', 'remaster', 'Bramble Hound', 3, 'uncommon', 'medium', ['Beast', 'Plant']]);
  });
  it('reads the fields above the defenses', () => {
    assert.deepEqual([b.perception, b.senses, b.languages, b.skills, b.items], ['+9', 'low-light vision, scent (imprecise) 30 feet',
      "Sylvan (can't speak any language)", 'Skills Athletics +10, Stealth +8 (+10 in forests)'.slice(7), 'thorn collar']);
    assert.deepEqual(b.abil, ['+4', '+2', '+3', '-3', '+1', '-1']);
  });
  it('reads the defenses, a wrapped resistance included', () => {
    assert.deepEqual([b.ac, b.saves, b.hp, b.immune, b.vuln, b.resist], ['19',
      'Fort +11, Ref +9, Will +7; +1 status to all saves vs. poison', '48', 'poison', 'fire 5', 'piercing 3']);
  });
  it('keeps every ability in the part of the block it was printed in', () => {
    assert.deepEqual(b.secs.Top.map(e => e.n), ['Rooted Calm']);
    assert.deepEqual(b.secs.Defense.map(e => [e.n, e.cost]), [['Thorn Shield', 'reaction']]);
    assert.match(b.secs.Defense[0].t, /^Trigger .* Effect The hound bristles/);
    assert.deepEqual(b.secs.Offense.map(e => e.kind || e.n), ['melee', 'ranged', 'spells', 'spells', 'Briar Burst']);
  });
  it('reads a Strike with its wrapped damage', () => {
    const [jaws, thorn] = b.secs.Offense;
    assert.deepEqual([jaws.n, jaws.cost, jaws.bonus, jaws.traits, jaws.damage], ['jaws', '1', '+12', ['agile', 'finesse'], '1d10+4 piercing plus 1d4 bleed']);
    assert.deepEqual([thorn.n, thorn.traits, thorn.damage], ['thorn', ['range increment 30 feet'], '1d6+2 piercing']);
  });
  it('reads spells by rank with their slots, and rituals with none', () => {
    const [spells, rituals] = b.secs.Offense.slice(2);
    assert.deepEqual([spells.n, spells.dc, spells.attack], ['Primal Innate Spells', '19', '+11']);
    assert.deepEqual(spells.ranks, [{ rank: '2nd', slots: '2', spells: ['entangling flora', 'speak with plants'] },
      { rank: 'Cantrips (2nd)', slots: '', spells: ['tangle vine'] }]);
    assert.deepEqual(rituals.ranks, [{ rank: '', slots: '', spells: ['plant growth'] }]);
  });
  it('reads an action cost given as a range, and the traits after it', () => {
    const burst = b.secs.Offense[4];
    assert.deepEqual([burst.cost, burst.traits], ['1-3', ['plant', 'primal']]);
    assert.match(burst.t, /^The hound sheds thorns .* per action spent\.$/);
  });
  it('reads clean', () => assert.equal(pf2Unclean(b), ''));
});

describe('pf2FromLines on a legacy block', () => {
  it('tags a creature with an alignment as legacy', () => {
    const b = pf2FromLines(['MIRE IMP CREATURE -1', 'RARE CE TINY FIEND', 'Perception +4; darkvision', 'Str –2, Dex +3, Con +0, Int +0, Wis +1, Cha +1',
      'AC 15; Fort +3, Ref +7, Will +4', 'HP 8', 'Speed 15 feet, fly 30 feet', 'Melee [one-action] claw +7 (agile, finesse); Damage 1d4–2 slashing']);
    assert.deepEqual([b.name, b.level, b.edition, b.alignment, b.rarity, b.size], ['Mire Imp', -1, 'legacy', 'CE', 'rare', 'tiny']);
    assert.equal(b.secs.Offense[0].damage, '1d4-2 slashing');
    assert.equal(pf2Unclean(b), '');
  });
});

describe('pf2FromLines from a book box with fonts', () => {
  // "font\u0001lead\u0001text"; \u0003 ends the label font. F9 heads, F6 labels, F5 text.
  const L = (font, lead, text) => `${font}\u0001${lead}\u0001${text}`;
  const lines = [L('F9', 'F9', 'SALT WISP CREATURE 2'), L('F9', 'F9', 'SMALL ELEMENTAL WATER'),
    L('F5|F6', 'F6', 'Perception\u0003 +8; darkvision'), L('F5|F6', 'F6', 'Str\u0003 –5, Dex +4, Con +1, Int –2, Wis +2, Cha +0'),
    L('F5|F6', 'F6', 'AC\u0003 18; Fort +6, Ref +10, Will +7'), L('F5|F6', 'F6', 'HP\u0003 30'),
    L('F6', 'F6', 'Brine Body'), L('F5|F6', 'F6', 'Speed\u0003 fly 30 feet'),
    L('F5|F6', 'F6', 'Sting\u0003 [one-action] The wisp stings a creature it can see within'),
    L('F5', 'F5', '5 feet, dealing 1d6 cold damage.')];
  const b = pf2FromLines(lines);
  it('takes a name printed alone as an ability with no text', () => assert.deepEqual(b.secs.Defense, [{ n: 'Brine Body', cost: '', traits: [], t: '' }]));
  it('joins a wrapped line to its ability by font', () => {
    assert.deepEqual(b.secs.Offense.map(e => [e.n, e.cost, e.t]), [['Sting', '1', 'The wisp stings a creature it can see within 5 feet, dealing 1d6 cold damage.']]);
  });
});

describe('pf2Unclean', () => {
  const base = () => pf2FromLines(PASTED.split('\n'));
  it('refuses a block missing a save', () => {
    const b = base();
    b.saves = 'Fort +11, Will +7';
    assert.equal(pf2Unclean(b), 'saving throws');
  });
  it('refuses a block with text fused across a column', () => {
    const b = base();
    b.secs.Top[0].t += ' shadowsWALKING IN FAITH';
    assert.equal(pf2Unclean(b), 'page text inside it');
  });
  it('refuses a Strike it could not read', () => {
    const b = base();
    b.secs.Offense[0].bonus = undefined;
    assert.equal(pf2Unclean(b), 'a Strike not read');
  });
});

// The shape of an Archives of Nethys creature page, with an invented creature.
const PAGE = `<html><head><title>Fen Lurker - Monsters</title></head><body><nav>Home Creatures</nav>
<h1 class="title">Fen Lurker</h1>A lurker of the fens.<h1 class="title monster-statblock-name"><a href="x">Fen Lurker</a><span style="margin-left:auto">Creature 5</span></h1>
<h3 class="title legacy-content-warning">Legacy Content</h3><span class="traitalignment"><a>NE</a></span><span>&nbsp;</span><span class="traitsize"><a>Large</a></span><span>&nbsp;</span><span class="trait"><a>Amphibious</a></span><span>&nbsp;</span><span class="trait"><a>Beast</a></span><br />
<b>Source</b> <a><i>Some Book pg. 1</i></a><br /><b><u><a>Recall Knowledge</a></u></b> DC 22 &bull; Beast (<u><a>Arcana</a></u>)<br />
<b>Perception</b> +12; darkvision<br /><b>Languages</b> <a><u>Aklo</a></u><br /><b>Skills</b> <a><u>Athletics</a></u> +14, <a><u>Stealth</a></u> +12<br />
<b>Str</b> +5, <b>Dex</b> +2, <b>Con</b> +4, <b>Int</b> -2, <b>Wis</b> +3, <b>Cha</b> -1<hr />
<b>AC</b> 22; <b>Fort</b> +14, <b>Ref</b> +10, <b>Will</b> +12<br /><b>HP</b> 90; <b>Resistances</b> cold 5<br />
<span class="hanging-indent"><b><a>Reactive Strike</a> <span class='action' title='Reaction'>[reaction]</span></b> </span><hr />
<b>Speed</b> 20 feet, swim 40 feet<br /><span class="hanging-indent"><b>Melee</b> <span class='action'>[one-action]</span> jaws +15 [<a><u>+10/+5</u></a>] (<a><u>reach 10 feet</a></u>), <b>Damage</b> 2d8+7 piercing plus Grab</span><b>Divine Innate Spells</b> DC 21; <b>3rd</b> <i><a>fog</a></i><br />
<span class="hanging-indent"><b>Drag Under</b> <span class='action'>[two-actions]</span> The lurker swims down with a creature it has grabbed.</span>
<div class="monster-family"><h2 class="title">All Monsters in "Lurker"</h2><table><tr><td>Fen Lurker</td><td>5</td></tr></table></div></body></html>`;

describe('pf2FromPage on an Archives of Nethys page', () => {
  const b = pf2FromPage(PAGE);
  it('reads the block from its level heading, and tags its edition', () => {
    assert.deepEqual([b.name, b.level, b.edition, b.alignment, b.size, b.traits], ['Fen Lurker', 5, 'legacy', 'NE', 'large', ['Amphibious', 'Beast']]);
    assert.equal(b.meta, '');
  });
  it('drops the multiple attack penalty the page prints after a bonus', () => {
    const jaws = b.secs.Offense[0];
    assert.deepEqual([jaws.n, jaws.bonus, jaws.traits, jaws.damage], ['jaws', '+15', ['reach 10 feet'], '2d8+7 piercing plus Grab']);
  });
  it('takes a reaction whose glyph sits inside its bold name', () => {
    assert.deepEqual(b.secs.Defense, [{ n: 'Reactive Strike', cost: 'reaction', traits: [], t: '' }]);
  });
  it('splits a spell list that follows a Strike with no break between', () => {
    assert.deepEqual(b.secs.Offense.map(e => e.kind || e.n), ['melee', 'spells', 'Drag Under']);
    assert.deepEqual(b.secs.Offense[1].ranks, [{ rank: '3rd', slots: '', spells: ['fog'] }]);
  });
  it('reads clean, and stops before the family list', () => {
    assert.equal(pf2Unclean(b), '');
    assert.equal(b.secs.Offense[2].t, 'The lurker swims down with a creature it has grabbed.');
  });
  it('finds nothing on a page with no creature', () => assert.equal(pf2FromPage('<h1>Spells</h1>'), null));
  // A unique creature has no family list: its block runs on into the lore sidebar and the site's menu.
  it('stops before a lore sidebar, the spell button and the footer on a page with no family list', () => {
    const tail = PAGE.replace(/<div class="monster-family">[\s\S]*$/, '<div class="creature-spellbook-wrapper"><a><span>Load Spell'
      + ' Descriptions</span></a></div><h3 class="title"><img alt="Sidebar"> Fen Lore</h3>Lurkers nest in reeds.</div>'
      + '<div class="footer" id="footer">Skills Companions Familiars</div><div class="modern-menu">Feats</div></body></html>');
    const u = pf2FromPage(tail);
    assert.equal(pf2Unclean(u), '');
    assert.equal(u.secs.Offense[2].t, 'The lurker swims down with a creature it has grabbed.');
  });
});

// The shape of a pf2.ru creature page, with an invented creature: the Russian block, then the English one.
const RU_PAGE = `<html><body><div id="item-content-ru">
<h1 class="h1-header">
  Болотный ловчий
  <span class="sr-only" lang="en">Fen Lurker</span>
  <span class="item-type">Существо 5</span>
</h1>
<div class="item-traits" id="1-traits-ru"><span class="item-trait trait-size">Крупный</span>
 <span class="item-trait "><a href="/traits/beast">Чудовище</a></span> <span class="item-trait "><a>Необычный</a></span></div>
<div class="item-output">
<b>Источник:</b> <a>Книга</a>.<br>
<b>Вспомнить информацию</b> СЛ 22 • Чудовище (Мистицизм).<br>
<b>Внимание:</b> +12; <span class="rhombus-wrap"><span class="rhombus"></span>
  <a>ночное зрение</a></span>.<br>
<b>Навыки:</b> Атлетика +14,
  Скрытность +12.<br>
<b>Сил</b> +5, <b>Лвк</b> +2, <b>Вын</b> +4, <b>Инт</b> -2, <b>Мдр</b> +3, <b>Хар</b> -1.
<hr>
<b>КБ:</b> 22; <b>Стойкость:</b> +14, <b>Реакция:</b> +10, <b>Воля:</b> +12.<br>
<b>ПЗ:</b> 90. <b>Уязвимости:</b> огонь 5.
<span class="x"><b>Внеочередная атака</b> <span aria-label="Reaction" role="img">5</span>.</span>
<hr>
<b>Скорость:</b> 20 футов, плавание 40 футов.
<span class="x"><b>В ближнем бою</b> <span aria-label="Single Action">1</span>: челюсти +15 [+10/+5] ( досягаемость 10 футов), <b>урон:</b> 2d8+7 колющий и Хватка.</span>
<span class="x"><b>Врождённые сакральные заклинания</b> (СЛ 21, атака +13): <b>3 круг</b> — туман; <b>1 круг</b> — свет. <b>Фокусы:</b> <b>(3 круг)</b> знание пути.</span>
<span class="x"><b>Утащить на дно</b> <span aria-label="Two Actions">2</span> ( вода): ловчий уходит под воду с существом в захвате.</span>
<h3>Логово</h3>Текст про логово.
</div></div>
<div id="item-content-en"><h1>Fen Lurker <span>Creature 5</span></h1><b>Perception</b> +12</div></body></html>`;

describe('pf2FromPage on a pf2.ru page', () => {
  const b = pf2FromPage(RU_PAGE);
  it('reads the Russian block, its size and rarity kept under the English keys', () => {
    assert.deepEqual([b.name, b.level, b.edition, b.size, b.rarity, b.traits], ['Болотный ловчий', 5, 'remaster', 'large', 'uncommon', ['Чудовище']]);
  });
  it('reads the fields under their Russian labels, the page\'s own line breaks ignored', () => {
    assert.deepEqual([b.perception, b.senses, b.skills, b.abil], ['+12', 'ночное зрение', 'Атлетика +14, Скрытность +12', ['+5', '+2', '+4', '-2', '+3', '-1']]);
    assert.deepEqual([b.ac, b.saves, b.hp, b.vuln, b.speed], ['22', 'Fort +14, Ref +10, Will +12', '90', 'огонь 5', '20 футов, плавание 40 футов']);
  });
  it('reads Strikes, glyphs and abilities, and stops before the lair', () => {
    assert.deepEqual(b.secs.Defense, [{ n: 'Внеочередная атака', cost: 'reaction', traits: [], t: '' }]);
    const [jaws, , drag] = b.secs.Offense;
    assert.deepEqual([jaws.n, jaws.bonus, jaws.traits, jaws.damage], ['челюсти', '+15', ['досягаемость 10 футов'], '2d8+7 колющий и Хватка']);
    assert.deepEqual([drag.n, drag.cost, drag.traits, drag.t], ['Утащить на дно', '2', ['вода'], 'ловчий уходит под воду с существом в захвате.']);
    assert.equal(b.secs.Offense.length, 3);
  });
  it('reads a Russian spell list by its ranks', () => {
    const spells = b.secs.Offense[1];
    assert.deepEqual([spells.n, spells.dc, spells.attack], ['Врождённые сакральные заклинания', '21', '+13']);
    assert.deepEqual(spells.ranks.map(r => [r.rank, r.spells]), [['3 круг', ['туман']], ['1 круг', ['свет']], ['Фокусы (3 круг)', ['знание пути']]]);
  });
  it('reads clean', () => assert.equal(pf2Unclean(b), ''));
});
