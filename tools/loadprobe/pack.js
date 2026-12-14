'use strict';
// pack.js — the zip the DM sends to friends: the probe, its two starters and a copy of the rig's CDP client. Node
// built-ins only. Names are stored as UTF-8 (flag bit 11), which Windows' own unzip reads, so Замер.cmd keeps its name.
//
//   node tools/loadprobe/pack.js [out.zip]     (default: Evermist-zamer.zip in the OS temp folder)

const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { crc32 } = require('./images');

const DIR = 'Evermist-zamer/';
const FILES = [
  ['Замер.cmd', path.join(__dirname, 'Замер.cmd')],
  ['zamer.sh', path.join(__dirname, 'zamer.sh')],
  ['probe.js', path.join(__dirname, 'probe.js')],
  ['steps.js', path.join(__dirname, 'steps.js')],
  ['sample.js', path.join(__dirname, 'sample.js')],
  ['report.js', path.join(__dirname, 'report.js')],
  ['images.js', path.join(__dirname, 'images.js')],
  ['cdp.js', path.join(__dirname, '..', 'rig', 'cdp.js')],
];

function zip(entries) {
  const locals = [], central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const { name, data, exec } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const comp = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8);
    head.writeUInt16LE(dosTime, 10); head.writeUInt16LE(dosDate, 12); head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(comp.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(nameBuf.length, 26);
    locals.push(head, nameBuf, comp);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(0x0314, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(8, 10); cen.writeUInt16LE(dosTime, 12); cen.writeUInt16LE(dosDate, 14); cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(((exec ? 0o100755 : 0o100644) << 16) >>> 0, 38); cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const cenBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cenBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cenBuf, end]);
}

const out = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'Evermist-zamer.zip'));
const entries = FILES.map(([name, src]) => {
  let data = fs.readFileSync(src);
  // The .cmd runs under cmd.exe, which wants CRLF line ends.
  if (name.endsWith('.cmd')) data = Buffer.from(data.toString('utf8').replace(/\r?\n/g, '\r\n'), 'utf8');
  return { name: DIR + name, data, exec: name.endsWith('.sh') };
});
fs.writeFileSync(out, zip(entries));
console.log('wrote ' + out + ' (' + entries.length + ' files)');
