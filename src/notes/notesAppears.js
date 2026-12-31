'use strict';
// notesAppears.js — where the notes name a thing: the rows that end every note, in the Notes window and on a page of the Bestiary or the
// Reference (kit/note.js draws them), and where a pressed one goes.

// `ref()` answers what the stored links to it carry (mentionIndex.js), `self` is the note the list ends.
function notesNamedIn(ref, self) {
  let list = [];
  return {
    stamp: () => mxRev() + '|' + (searchReading() ? 1 : 0),
    rows: () => (list = mxAppearsIn(ref(), self)).map(r => ({ key: r.key, name: r.name, meta: t(r.word) + (r.where ? ', ' + r.where : '') })),
    reading: () => searchReading(),
    open: i => neOpen(list[i].key, list[i].target),
  };
}
