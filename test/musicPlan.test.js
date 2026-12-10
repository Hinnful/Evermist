'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  parseMusicUrl,
  videoIdFromFileName,
  fadeLevel,
  ytdlpOutdated,
  uniqueMusicName,
  musicQueueMore,
  musicFailedTitles,
} = require('../src/ui/musicPlan');

describe('parseMusicUrl', () => {

  // The case that decides the feature: a link copied while a playlist is open carries both ids,
  // and taking the playlist downloads a hundred tracks nobody asked for.
  it('prefers the video when a link carries both a video and a list', () => {
    const r = parseMusicUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLFgquLnL59alW3xmYiWRaoz0oM3H17Lth');
    assert.equal(r.mode, 'video');
    assert.equal(r.videoId, 'dQw4w9WgXcQ');
    assert.equal(r.playlistId, 'PLFgquLnL59alW3xmYiWRaoz0oM3H17Lth');
  });

  it('reads the short, shorts, live and embed forms', () => {
    assert.equal(parseMusicUrl('https://youtu.be/dQw4w9WgXcQ').videoId, 'dQw4w9WgXcQ');
    assert.equal(parseMusicUrl('https://youtu.be/dQw4w9WgXcQ?list=PLFgquLnL59alW3xmYiWRaoz0oM3H17Lth').mode, 'video');
    assert.equal(parseMusicUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ').videoId, 'dQw4w9WgXcQ');
    assert.equal(parseMusicUrl('https://www.youtube.com/live/dQw4w9WgXcQ').videoId, 'dQw4w9WgXcQ');
    assert.equal(parseMusicUrl('https://www.youtube.com/embed/dQw4w9WgXcQ').videoId, 'dQw4w9WgXcQ');
  });

  // yt-dlp handles a long list of other sites, and none of them needs an id parsed out.
  it('passes a non-YouTube link through verbatim', () => {
    const url = 'https://fabomusic.bandcamp.com/track/into-the-mists';
    const r = parseMusicUrl(url);
    assert.equal(r.mode, 'video');
    assert.equal(r.videoId, null);
    assert.equal(r.url, url);
  });

  it('refuses anything that is not a usable link', () => {
    for (const bad of ['', '   ', 'not a url', 'dQw4w9WgXcQ', 'ftp://youtube.com/watch?v=dQw4w9WgXcQ',
                       'https://www.youtube.com/', null, undefined, 42, {}]) {
      assert.equal(parseMusicUrl(bad).mode, null, JSON.stringify(bad) + ' should not parse');
    }
  });

});

describe('videoIdFromFileName', () => {

  it('reads an id out of a title that itself holds brackets', () => {
    assert.equal(videoIdFromFileName('Into the Mists [1 Hour Loop] [dQw4w9WgXcQ].webm'), 'dQw4w9WgXcQ');
  });

});

describe('fadeLevel', () => {

  // Two linear ramps dip audibly in the middle, because power goes as the square of amplitude.
  it('holds constant power across a crossfade', () => {
    for (let i = 0; i <= 20; i++) {
      const p = i / 20;
      const a = fadeLevel(p), b = fadeLevel(1 - p);
      assert.ok(Math.abs(a * a + b * b - 1) < 1e-9, 'power dips at phase ' + p);
    }
  });

  it('clamps a phase from outside the range', () => {
    assert.equal(fadeLevel(-3), 0);
    assert.ok(Math.abs(fadeLevel(9) - 1) < 1e-9);
    assert.equal(fadeLevel(NaN), 0);
  });
});

describe('ytdlpOutdated', () => {

  it('offers an update only when the release is newer', () => {
    assert.equal(ytdlpOutdated('2026.08.19', '2026.09.01'), true);
    assert.equal(ytdlpOutdated('2026.08.19', '2026.08.19'), false);
    assert.equal(ytdlpOutdated('2026.09.01', '2026.08.19'), false);
  });

  it('handles a point release', () => {
    assert.equal(ytdlpOutdated('2026.08.19', '2026.08.19.1'), true);
    assert.equal(ytdlpOutdated('2026.08.19.1', '2026.08.19'), false);
  });

  // A button offering an update nobody can trust is worse than no button.
});

describe('uniqueMusicName', () => {
  it('numbers a taken name before the extension', () => {
    assert.equal(uniqueMusicName('Tavern.mp3', ['Tavern.mp3']), 'Tavern (2).mp3');
  });
  it('skips numbers already taken, and matches case-insensitively', () => {
    assert.equal(uniqueMusicName('Tavern.mp3', ['tavern.MP3', 'Tavern (2).mp3']), 'Tavern (3).mp3');
  });
});

describe('a link pasted while a download runs', () => {
  it('queues only the tracks not in the library and not listed yet', () => {
    const listed = [{ id: 'a' }, { id: 'b' }];
    const found = [{ id: 'b' }, { id: 'c' }, { id: 'd', have: true }, { id: 'c' }, { id: 'e' }];
    assert.deepEqual(musicQueueMore(listed, found).map(e => e.id), ['c', 'e']);
  });
  it('reports the failed tracks of both batches by name', () => {
    const first = [{ id: 'a', title: 'Rain', failed: true }, { id: 'b', title: 'Wind', done: true }];
    const second = musicQueueMore(first, [{ id: 'c', title: '' }]);
    second[0].failed = true;
    assert.deepEqual(musicFailedTitles(first.concat(second)), ['Rain', 'c']);
  });
});
