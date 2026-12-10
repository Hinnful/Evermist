'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { mcpMusicFind, mcpMusicOne, mcpMusicGroupName, mcpMusicPick, mcpMusicResume } = require('../src/mcp/mcpMusicPlan.js');

const tracks = [
  { name: 'Tavern Song [abcdefghijk].m4a', display: 'Tavern Song' },
  { name: 'Tavern Brawl.mp3', display: 'Tavern Brawl' },
  { name: 'Дракон.mp3', display: 'Дракон' },
];
const entries = n => Array.from({ length: n }, (_, i) => ({ id: 'id' + i, title: 'Song ' + i }));

describe('mcpMusicFind', () => {
  it('prefers the exact shown name over a part of one', () => {
    assert.deepEqual(mcpMusicFind(tracks, 'tavern song').map(t => t.display), ['Tavern Song']);
  });
  it('finds by the file name and ignores case in Cyrillic', () => {
    assert.equal(mcpMusicFind(tracks, 'Tavern Brawl.MP3').length, 1);
    assert.equal(mcpMusicFind(tracks, 'ДРАКОН').length, 1);
  });
  it('falls back to a part of the name and finds nothing for empty text', () => {
    assert.equal(mcpMusicFind(tracks, 'tavern').length, 2);
    assert.deepEqual(mcpMusicFind(tracks, '  '), []);
  });
});

describe('mcpMusicOne', () => {
  it('answers one track, none or an ambiguity with the names', () => {
    assert.equal(mcpMusicOne(tracks, 'drak').error.startsWith('No track'), true);
    assert.equal(mcpMusicOne(tracks, 'Дракон').track.name, 'Дракон.mp3');
    assert.match(mcpMusicOne(tracks, 'tavern').error, /More than one.*Tavern Song.*Tavern Brawl/);
  });
  it('refuses two tracks the DM gave the same name, naming both by file', () => {
    const two = [{ name: 'a.mp3', display: 'Битва' }, { name: 'b.mp3', display: 'Битва' }];
    assert.match(mcpMusicOne(two, 'Битва').error, /"Битва" \(file a\.mp3\), "Битва" \(file b\.mp3\)/);
    assert.equal(mcpMusicOne(two, 'b.mp3').track.name, 'b.mp3');
  });
});

describe('mcpMusicGroupName', () => {
  it('matches a group ignoring case and spacing', () => {
    assert.equal(mcpMusicGroupName(['Combat', 'Inn'], '  combat '), 'Combat');
    assert.equal(mcpMusicGroupName(['Combat'], 'Travel'), null);
  });
});

describe('mcpMusicPick', () => {
  it('narrows by title, then applies the limit to what was picked', () => {
    assert.deepEqual(mcpMusicPick(entries(30), ['song 3', 'Song 12']).entries.map(e => e.id), ['id3', 'id12']);
    assert.equal(mcpMusicPick(entries(30), Array.from({ length: 21 }, (_, i) => 'Song ' + i)).error.includes('at most 20'), true);
  });
  it('refuses a title the playlist lacks and an empty list', () => {
    assert.match(mcpMusicPick(entries(3), ['Nope']).error, /"Nope"/);
    assert.ok(mcpMusicPick([]).error);
  });
});


describe('mcpMusicResume', () => {
  const saved = { at: 1000, current: 'id1', entries: entries(15).slice(1) };
  it('owes every track not yet started after a reload, leaving the one main still fetches and the ones that landed', () => {
    assert.deepEqual(mcpMusicResume(saved, { id2: true }, 2000).map(e => e.id), entries(15).slice(3).map(e => e.id));
  });
  it('drops a job saved too long ago, and owes nothing without one', () => {
    assert.deepEqual(mcpMusicResume(saved, {}, 1000 + 31 * 60000), []);
    assert.deepEqual(mcpMusicResume(null, {}, 0), []);
  });
});
