'use strict';
// pdfExtract.js — a PDF's text, pulled out in a UTILITY PROCESS.
//
// A campaign module is an untrusted file and pdf.js is a large parser, so it runs here rather than
// in main.js: forked for the one job, killed the moment it answers, with no Electron APIs. Honest
// limit — this is still a Node process, so `fs` exists.
//
// NO <script src> tag; nothing here is browser code. Dependency-free apart from pdfLayout.js, so it
// forks cleanly from inside app.asar.

const path = require('path');
const url = require('url');
const { plDocumentLines, plDocumentBlockText, plDocumentBoxText } = require('./pdfLayout.js');
const { statBlockHeadAt } = require('../combat/statBlockBook.js');
const { pf2LevelRun } = require('../combat/pf2Book.js');
const { _sbSection } = require('../combat/statBlockParse.js');
const { articlesOfBook } = require('./bookArticles.js');

let _pdfjs = null;

// ⚠ pdf.js is loaded by EXPLICIT REAL PATH, handed in by main.js. The packaged app dies without
// both parts: pdfjs-dist is unpacked because ESM resolves through real filesystem paths, and
// workerSrc must be set or pdf.js guesses a worker name that is not shipped. Dev hides both.
function pdfjsFileUrl(buildDir, name) {
  return url.pathToFileURL(path.join(buildDir, name)).href;
}

async function loadPdfjs(buildDir) {
  if (!_pdfjs) {
    // Dynamic import: this file is CommonJS and pdfjs-dist ships ESM only.
    _pdfjs = await import(pdfjsFileUrl(buildDir, 'pdf.min.mjs'));
    _pdfjs.GlobalWorkerOptions.workerSrc = pdfjsFileUrl(buildDir, 'pdf.worker.min.mjs');
  }
  return _pdfjs;
}

// The real names of the page's fonts, which say what is bold: pdf.js knows them only once the page's drawing is read, so
// only a page with a font not met yet has it read.
async function _fontNames(page, items, fonts) {
  if (items.every(i => i.f in fonts)) return;
  try { await page.getOperatorList(); } catch (_) { /* a page that does not draw still has its text */ }
  for (const { f } of items) {
    if (f in fonts) continue;
    try { fonts[f] = page.commonObjs.get(f).name || ''; } catch (_) { fonts[f] = ''; }
  }
}

// The book's articles; a fault in reading them leaves the rooms, monsters and spells as they are.
function _articles(pages, fonts) {
  try { return articlesOfBook(pages, fonts); } catch (err) { console.error('Reading the articles failed:', err); return []; }
}

// Exported so a BUILT tree can be exercised without an Electron host, which is the only
// way to check the packaged pdfjs paths.
async function extractPdfText(bytes, buildDir) {
  const pdfjs = await loadPdfjs(buildDir);

  // cMaps and standard fonts deliberately not configured: verified that Cyrillic decodes
  // from the embedded ToUnicode maps alone, so those 2.3MB stay out of the installer.
  const doc = await pdfjs.getDocument({
    data: bytes,
    isEvalSupported: false,        // no dynamic code from an untrusted file
    useSystemFonts: false,         // text extraction needs no font substitution
  }).promise;

  try {
    const pages = [], fonts = {};
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      try {
        const content = await page.getTextContent();
        const view = page.getViewport({ scale: 1 });
        // Only these six fields cross into the pure layer, which is what keeps pdfLayout.js free of
        // any pdf.js shape. transform[4]/[5] are the run's x/y; its type size is the height of [2]/[3].
        const items = content.items
          .filter(it => it && typeof it.str === 'string')
          .map(it => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0, f: it.fontName,
            s: Math.round(Math.hypot(it.transform[2], it.transform[3]) * 10) / 10 }));
        await _fontNames(page, items, fonts);
        pages.push({ width: view.width, height: view.height, items });
      } finally {
        // Without this, every page's operator list is held until the document is
        // destroyed — a few hundred MB of garbage on a 16MB module.
        page.cleanup();
      }
    }
    const { text, sizes } = plDocumentLines(pages);
    // boxText holds a Pathfinder book's boxed stat blocks, and is empty for any other book.
    return { ok: true, text, sizes, articles: _articles(pages, fonts), blockText: plDocumentBlockText(pages, statBlockHeadAt, _sbSection),
      boxText: plDocumentBoxText(pages, pf2LevelRun), pages: doc.numPages };
  } finally {
    await doc.destroy();
  }
}

// Absent when this file is merely required (the build check above), which is why the
// export is the real entry point and this is a thin shell over it.
if (process.parentPort) {
  process.parentPort.on('message', async (e) => {
    const d = (e && e.data) || {};
    let res;
    try {
      const bytes = d.path ? new Uint8Array(require('fs').readFileSync(d.path)) : d.bytes;
      res = await extractPdfText(bytes, d.buildDir);
    } catch (err) {
      res = { ok: false, error: String((err && err.message) || err) };
    }
    process.parentPort.postMessage(res);
  });
}

module.exports = { extractPdfText };
