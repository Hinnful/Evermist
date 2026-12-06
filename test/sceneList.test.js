'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { escHtml } = require('../src/scenes/sceneList.js');

describe('escHtml', () => {
  test('escapes & < > " all at once', () => {
    assert.equal(escHtml('a & b < c > d "e"'), 'a &amp; b &lt; c &gt; d &quot;e&quot;');
  });

  test('& is escaped first — no double-escaping of &lt;', () => {
    // if < were processed before &, '<' → '&lt;' then '&' → '&amp;lt;' (wrong)
    assert.equal(escHtml('<'), '&lt;');
    assert.equal(escHtml('&lt;'), '&amp;lt;');
  });



});
