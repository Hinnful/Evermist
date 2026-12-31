'use strict';
// The one function every name passes through on its way into markup (components.js _uiEsc).
const { it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/kit/components.js'), 'utf8'), page);
const esc = vm.runInContext('_uiEsc', page);

it('a name stays text in an element and in an attribute of either quote', () => {
  assert.equal(esc(`<img src="x" onerror='y'> & co`), '&lt;img src=&quot;x&quot; onerror=&#39;y&#39;&gt; &amp; co');
  assert.equal(esc('&lt;'), '&amp;lt;');
});

it('a value that is not there is empty, and a zero is a zero', () => {
  assert.deepEqual([esc(undefined), esc(null), esc(0)], ['', '', '0']);
});
