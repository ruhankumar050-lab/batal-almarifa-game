#!/usr/bin/env node
/* Inlines the source tree back into the single self-contained index.html
   that the Android app (WebView) and the Botkeep site load.
   Usage: node build.js [--check path/to/reference.html] */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8'));
const tpl = fs.readFileSync(path.join(ROOT, 'src/index.template.html'), 'utf8');

const rd = p => fs.readFileSync(path.join(ROOT, p));
const b64 = p => rd(p).toString('base64');

let out = tpl;
let nRaw = 0, nInc = 0, nJson = 0, nPath = 0;

// 1. @@JSON:data/questions.js@@ -> the raw JSON payload that the game JSON.parse()s
out = out.replace(/@@JSON:([^@]+)@@/g, (m, p) => {
  const src = rd(p).toString('utf8');
  const hit = src.match(/^window\.V3_QUESTION_DATA = ([\s\S]*);\n$/);
  if (!hit) throw new Error('cannot extract question payload from ' + p);
  nJson++; return hit[1];
});

// 2. @@RAW:asset@@ -> raw base64 body of a <script type="text/plain"> block
out = out.replace(/@@RAW:([^@]+)@@/g, (m, p) => { nRaw++; return b64(p); });

// 3. @@INCLUDE:file@@ -> file contents (js / css)
out = out.replace(/@@INCLUDE:([^@]+)@@/g, (m, p) => { nInc++; return rd(p).toString('utf8'); });

// 4. asset path references in code -> data URIs
const inline = manifest.assets.filter(a => a.inline).sort((a, b) => b.path.length - a.path.length);
for (const a of inline) {
  const parts = out.split(a.path);
  if (parts.length > 1) {
    nPath += parts.length - 1;
    const repl = a.inline === 'base64' ? b64(a.path) : 'data:' + a.mime + ';base64,' + b64(a.path);
    out = parts.join(repl);
  }
}

const dest = path.join(ROOT, 'index.html');
fs.writeFileSync(dest, out, 'utf8');
const buf = fs.readFileSync(dest);
const sha = crypto.createHash('sha256').update(buf).digest('hex');

// --- self check ---
const qSrc = rd('data/questions.js').toString('utf8');
const qJson = JSON.parse(qSrc.replace(/^window\.V3_QUESTION_DATA = /, '').replace(/;\n$/, ''));
const ids = {
  glbModels: (out.match(/id="batal-glbd-/g) || []).length,
  glbMaps: (out.match(/id="batal-map-/g) || []).length,
  audioKeys: (out.match(/window\.BATAL_AUDIO_ASSETS\s*=/g) || []).length,
  sprites: (out.match(/window\.__SPR\[/g) || []).length,
  dataUris: (out.match(/data:[a-z]+\/[a-z0-9.+-]+;base64,/g) || []).length,
};
console.log(JSON.stringify({
  wrote: 'index.html', bytes: buf.length, sha256: sha,
  inlined: { json: nJson, rawAssets: nRaw, includes: nInc, assetPathRefs: nPath },
  questions: qJson.questions.length, questionIds: Object.keys(qJson.questions.reduce((o, q) => (o[q.id || q.q] = 1, o), {})).length,
  ids,
}, null, 1));

const checkIdx = process.argv.indexOf('--check');
if (checkIdx > 0) {
  const ref = fs.readFileSync(process.argv[checkIdx + 1]);
  const same = ref.equals(buf);
  console.log('reference bytes', ref.length, 'identical:', same);
  if (!same) {
    const a = ref.toString('utf8'), b = out;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    console.log('first difference at char', i, JSON.stringify(a.slice(i - 80, i + 120)), '!=', JSON.stringify(b.slice(i - 80, i + 120)));
    process.exitCode = 1;
  }
}
