#!/usr/bin/env node
/* Builds the game from src/index.template.html.
 *
 *   node build.js                 inline build  -> index.html  (the shippable single file)
 *   node build.js --linked        linked build  -> index.html, assets served as files
 *   node build.js --out DIR/f.html
 *
 * The inline build inlines every asset as a data: URI, so the result is the one
 * self-contained file the Android app and Botkeep load.
 * The linked build keeps models/maps/audio/images/questions as relative files
 * (assets/..., data/questions.js) so a static host can serve them lazily.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const argv = process.argv.slice(2);
const LINKED = argv.includes('--linked');
const outIdx = argv.indexOf('--out');
const OUT = outIdx >= 0 ? path.resolve(ROOT, argv[outIdx + 1]) : path.join(ROOT, 'index.html');

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8'));
let out = fs.readFileSync(path.join(ROOT, 'src/index.template.html'), 'utf8');
const rd = p => fs.readFileSync(path.join(ROOT, p));
const b64 = p => rd(p).toString('base64');
let nRaw = 0, nInc = 0, nJson = 0, nPath = 0;

if (LINKED) {
  // 1. question bank -> external script; the empty node keeps the id alive
  const qRe = /<script([^>]*\bid="v3-question-data"[^>]*)>@@JSON:[^@]+@@<\/script>/;
  // the bank is now a <!--DEFER:data/questions.js--> block (loaded after first paint);
  // only an old-style template still needs the eager external script here.
  if (qRe.test(out)) out = out.replace(qRe, (m, attrs) => `<script${attrs}></script>`);

  // 2. big binary blocks -> empty elements that name their file
  let nRawLinked = 0;
  out = out.replace(/<script([^>]*\bid="(batal-(?:glbd|map)-[^"]+|batal-win-audio)")>@@RAW:([^@]+)@@<\/script>/g,
    (m, attrs, id, p) => { nRawLinked++; return `<script${attrs} data-src="${p}"></script>`; });
  if (nRawLinked !== 34) throw new Error('expected 34 linked asset blocks, rewrote ' + nRawLinked);
}

// 3. @@JSON / @@RAW tokens (inline build)
out = out.replace(/@@JSON:([^@]+)@@/g, (m, p) => {
  const src = rd(p).toString('utf8');
  const hit = src.match(/^window\.V3_QUESTION_DATA = ([\s\S]*);\n$/);
  if (!hit) throw new Error('cannot extract question payload from ' + p);
  nJson++; return hit[1];
});
out = out.replace(/@@RAW:([^@]+)@@/g, (m, p) => { nRaw++; return b64(p); });

// 3a. <!--DEFER-INLINE:file--> -> only the standalone (inline) build carries it
out = out.replace(/<!--DEFER-INLINE:([^>]+)-->/g, (m, p) => {
  if (LINKED) return '';
  return '<script>' + rd(p.trim()).toString('utf8') + '</script>';
});

// 3b. <!--DEFER:file--> -> linked build: external <script data-defer> loaded on demand; inline build: inlined
let nDefer = 0;
out = out.replace(/<!--DEFER:([^>]+)-->/g, (m, p) => {
  nDefer++;
  if (LINKED) return `<script data-defer="${p.trim()}" data-defer-size="${rd(p.trim()).length}"></script>`;
  return '<script>' + rd(p.trim()).toString('utf8') + '</script>';
});

// 4. @@INCLUDE:file@@ -> js / css contents (both modes)
out = out.replace(/@@INCLUDE:([^@]+)@@/g, (m, p) => { nInc++; return rd(p).toString('utf8'); });

// 5. asset references
const inline = manifest.assets.filter(a => a.inline).sort((a, b) => b.path.length - a.path.length);
for (const a of inline) {
  if (LINKED && (a.inline === 'datauri' || a.inline === true)) continue;   // linked build keeps the relative path
  const parts = out.split(a.path);
  if (parts.length > 1) {
    nPath += parts.length - 1;
    const repl = a.inline === 'base64' ? b64(a.path) : 'data:' + a.mime + ';base64,' + b64(a.path);
    out = parts.join(repl);
  }
}

// 6. linked build: lazy loader for the data-src blocks (sync XHR on first use, cached)
if (LINKED) {
  const shim = `<script id="linked-asset-loader">
(function(){
  'use strict';
  var cache={};
  function fetchB64(url){
    try{
      var x=new XMLHttpRequest(); x.open('GET',url,false);
      x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(null);
      if(x.status!==200&&x.status!==0){console.warn('asset http',x.status,url);return '';}
      var t=x.responseText,n=t.length,out='',chunk=[];
      for(var i=0;i<n;i++){chunk.push(t.charCodeAt(i)&255);if(chunk.length===8192){out+=String.fromCharCode.apply(null,chunk);chunk=[];}}
      if(chunk.length)out+=String.fromCharCode.apply(null,chunk);
      return btoa(out);
    }catch(e){console.warn('asset fetch failed',url,e);return '';}
  }
  function attach(el){
    if(!el||el.__linked||!el.getAttribute)return;
    var src=el.getAttribute('data-src'); if(!src)return; el.__linked=1;
    try{Object.defineProperty(el,'textContent',{configurable:true,get:function(){if(!(src in cache))cache[src]=fetchB64(src);return cache[src];}});}catch(e){}
  }
  window.__warmGLB=function(url){
    if(url in cache) return Promise.resolve(true);
    return fetch(url).then(function(r){ if(!r.ok) throw new Error(r.status+' '+url); return r.arrayBuffer(); })
      .then(function(b){ var u8=new Uint8Array(b), out='', chunk=[];
        for(var i=0;i<u8.length;i++){ chunk.push(u8[i]); if(chunk.length===8192){ out+=String.fromCharCode.apply(null,chunk); chunk=[]; } }
        if(chunk.length) out+=String.fromCharCode.apply(null,chunk);
        cache[url]=btoa(out); return true; })
      .catch(function(e){ console.warn('warm failed',url,e); return false; });
  };
  function scan(){var l=document.querySelectorAll('script[data-src]');for(var i=0;i<l.length;i++)attach(l[i]);}
  scan(); if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);
})();
</script>`;
  if (!out.includes('</body>')) throw new Error('no </body> to anchor the linked loader');
  out = out.replace('</body>', shim + '\n</body>');
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out, 'utf8');
const buf = fs.readFileSync(OUT);
const sha = crypto.createHash('sha256').update(buf).digest('hex');

const qSrc = rd('data/questions.js').toString('utf8');
const qJson = JSON.parse(qSrc.replace(/^window\.V3_QUESTION_DATA = /, '').replace(/;\n$/, ''));
console.log(JSON.stringify({
  mode: LINKED ? 'linked' : 'inline',
  wrote: path.relative(ROOT, OUT), bytes: buf.length, sha256: sha,
  inlined: { json: nJson, rawAssets: nRaw, includes: nInc, assetPathRefs: nPath, deferred: nDefer },
  questions: qJson.questions.length,
  ids: {
    glbModels: (out.match(/id="batal-glbd-/g) || []).length,
    glbMaps: (out.match(/id="batal-map-/g) || []).length,
    sprites: (out.match(/window\.__SPR\[/g) || []).length,
    dataUris: (out.match(/data:[a-z]+\/[a-z0-9.+-]+;base64,/g) || []).length,
    assetFiles: (out.match(/assets\/(?:models|maps|audio|images)\//g) || []).length,
  },
}, null, 1));

const checkIdx = argv.indexOf('--check');
if (checkIdx >= 0) {
  const ref = fs.readFileSync(argv[checkIdx + 1]);
  console.log('reference bytes', ref.length, 'identical:', ref.equals(buf));
  if (!ref.equals(buf)) process.exitCode = 1;
}
