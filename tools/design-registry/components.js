'use strict';

// components.js — docs/design-system/components.json as code: what the tests know a component by. The
// catalog's page reads the same file by itself (tools/catalog/names.js).

const fs = require('fs');
const path = require('path');

const FILE = 'docs/design-system/components.json';
const readComponents = () => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', FILE), 'utf8'));

module.exports = { readComponents };
