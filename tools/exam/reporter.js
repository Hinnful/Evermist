'use strict';

// reporter.js - a `node --test` reporter for the exam: one JSON line for each test, a suite left out.

const path = require('path');

module.exports = async function* examReporter(source) {
  for await (const { type, data } of source) {
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (!data.file || (data.details && data.details.type === 'suite')) continue;
    const file = path.relative(process.cwd(), data.file).split(path.sep).join('/');
    // A file that did not load, or broke off, comes as one failed test under the file's own name.
    const crashed = path.resolve(data.name) === path.resolve(data.file);
    yield JSON.stringify({ kind: 'test', file, name: data.name, crashed, red: type === 'test:fail' && data.todo === undefined }) + '\n';
  }
};
