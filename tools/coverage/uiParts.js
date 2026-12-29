'use strict';
// uiParts.js — the builders of the design system for a test: plain scripts that share one scope, so both run as one body.
// uiIcon is whatever the test puts on `global`.
const fs = require('fs');
const path = require('path');

const src = ['components.js', 'controls.js', 'pageParts.js'].map((f) => fs.readFileSync(path.join(__dirname, '../../src/ui', f), 'utf8')).join('\n');
const names = [...src.matchAll(/^(?:function|const) (ui\w+)/gm)].map((m) => m[1]);
module.exports = require('vm').runInThisContext('(function () {' + src + '\nreturn { ' + names.join(', ') + ' }; })()', { filename: 'uiParts' });
