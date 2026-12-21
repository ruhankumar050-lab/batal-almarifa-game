#!/usr/bin/env python3
"""Split the single-file build (batal-v3.html) into a developable source tree."""
import re, os, json, base64, hashlib, collections

SRC = '/downloads/batal-v3.html'
OUT = '/workspace/batal-almarifa'
s = open(SRC, encoding='utf-8').read()

assert s.count('</script>') == len(re.findall(r'<script[^>]*>', s)), 'script close mismatch'
assert s.count('</style>') == len(re.findall(r'<style[^>]*>', s)), 'style close mismatch'

BLOCK_RE = re.compile(r'<(style|script)([^>]*)>(.*?)</\1>', re.S)
blocks = []
for m in BLOCK_RE.finditer(s):
    blocks.append(dict(start=m.start(), end=m.end(), tag=m.group(1), attrs=m.group(2),
                       bs=m.start(3), be=m.end(3), body=m.group(3)))

def bid(b):
    m = re.search(r'id="([^"]+)"', b['attrs'])
    return m.group(1) if m else ''

assets = []          # manifest rows
by_path = {}
counters = collections.Counter()

def save_asset(relpath, raw_b64, mime, source, orig_ref=None, inline='datauri'):
    relpath = relpath
    full = os.path.join(OUT, relpath)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    clean = re.sub(r'\s+', '', raw_b64)
    data = base64.b64decode(clean) if clean else b''
    # round-trip check: canonical re-encode must equal original text
    rt = base64.b64encode(data).decode()
    if rt != clean:
        raise SystemExit('non-canonical base64 at %s (%d vs %d)' % (relpath, len(rt), len(clean)))
    with open(full, 'wb') as f:
        f.write(data)
    row = dict(path=relpath, mime=mime, bytes=len(data), sha256=hashlib.sha256(data).hexdigest(),
               source=source, inline=inline)
    if orig_ref:
        row['original_ref'] = orig_ref
    assets.append(row)
    by_path[relpath] = row
    return relpath

# ---- pass 1: data: URIs -------------------------------------------------
DATA_RE = re.compile(r'data:([a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]*)')
EXT = {'audio/mpeg': 'mp3', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif'}
KIND = {'audio/mpeg': 'audio', 'image/jpeg': 'images', 'image/png': 'images', 'image/webp': 'images', 'image/avif': 'images'}

data_uris = []   # (abs_start, abs_end, path)
for m in DATA_RE.finditer(s):
    mime, b64 = m.group(1), m.group(2)
    if mime not in EXT:
        raise SystemExit('unknown mime %s' % mime)
    if KIND[mime] == 'audio':
        counters['audio'] += 1
        rel = 'assets/audio/%03d.%s' % (counters['audio'], EXT[mime])
    else:
        counters['images'] += 1
        rel = 'assets/images/%03d.%s' % (counters['images'], EXT[mime])
    # try to recover the asset key/id this data URI belongs to
    pre = s[max(0, m.start() - 220):m.start()]
    ref = None
    mm = re.search(r'''["']([^"']{1,120})["']\s*:\s*$''', pre)
    if mm:
        ref = mm.group(1)
    else:
        mm = re.search(r'''\["([^"]{1,120})"\]\s*=\s*["']?$''', pre)
        if mm:
            ref = mm.group(1)
    save_asset(rel, b64, mime, 'data-uri', ref, inline=True)
    data_uris.append((m.start(), m.end(), rel))

# ---- pass 2: raw base64 voice blobs in __ENTRY_B64 / __CALL_B64 --------
VOICE_RE = re.compile(r'(window\.__(?:ENTRY|CALL)_B64(?:\["([^"]+)"\]|\.[A-Za-z_]\w*)\s*=\s*)"([A-Za-z0-9+/=]{1000,})"')
voice_reps = []  # (abs_start, abs_end, path)
for b in blocks:
    if not re.match(r'(batal-entry-|batal-call-)', bid(b)):
        continue
    tag = 'entry' if bid(b).startswith('batal-entry-') else 'call'
    for m in VOICE_RE.finditer(b['body']):
        name = m.group(2) or tag
        rel = 'assets/audio/voice/%s-%s.mp3' % (name, tag)
        save_asset(rel, m.group(3), 'audio/mpeg', 'script:' + bid(b), name, inline='base64')
        voice_reps.append((b['bs'] + m.start(3), b['bs'] + m.end(3), rel))

# ---- name maps ---------------------------------------------------------
JS_NAMES = {
 '': None,
}
def js_name(b):
    i = bid(b)
    return JS_NAMES.get(i)

JS_NAMES = {
 'batal-embedded-audio': 'js/050-audio-assets.js',
 'batal-extra-audio': 'js/055-audio-assets-extra.js',
 'batal-audio-runtime': 'js/060-audio-bank.js',
 'batal-audio-integration': 'js/065-audio-integration.js',
 'kg33-play-ui-js': 'js/070-play-ui.js',
 'three-r160': 'vendor/three-r160.js',
 'batal-hulk-lib': 'js/080-hulk-model-lib.js',
 'batal-entry-mehmed': 'js/090-voice-entry-mehmed.js',
 'batal-call-salah': 'js/091-voice-call-salah.js',
 'batal-call-qutuz': 'js/092-voice-call-qutuz.js',
 'batal-call-baybars': 'js/093-voice-call-baybars.js',
 'batal-call-tashfin': 'js/094-voice-call-tashfin.js',
 'batal-call-tariq': 'js/095-voice-call-tariq.js',
 'batal-call-mehmed': 'js/096-voice-call-mehmed.js',
 'batal-call-osman': 'js/097-voice-call-osman.js',
 'batal-call-alparslan': 'js/098-voice-call-alparslan.js',
 'batal-r3d': 'js/100-r3d-engine.js',
 'batal-fx-phase3': 'js/110-fx-quality.js',
 'ph3-a': 'js/030-phase3-abilities-xp.js',
 'ph3-b': 'js/040-phase3-modes-bosses.js',
 'ph4-a': 'js/120-ph4-clips.js',
 'ph4-b': 'js/121-ph4-world.js',
 'ph4-c': 'js/122-ph4-session.js',
 'ph4-d': 'js/123-ph4-menu-bridge.js',
 'ph4-e': 'js/124-ph4-arena.js',
 'v5-net': 'js/130-net.js',
 'v5-upgrades': 'js/140-upgrades.js',
 'v5-online': 'js/150-online.js',
 'v7-final': 'js/160-final.js',
}
CSS_NAMES = {'': None}
# ordered assignment for unnamed blocks
unnamed_js = {110974: 'js/010-question-bank.js', 7356360: 'js/020-question-data-loader.js', 13483810: 'js/085-glb-loader.js'}
unnamed_css = {461: 'css/010-base.css'}
named_css = {'v3-style': 'css/020-v3-core.css', 'v5-royal': 'css/030-v5-royal.css',
             'kg33-play-ui': 'css/040-play-ui.css', 'v7-final-css': 'css/050-final.css'}

# ---- build template + source files ------------------------------------
pieces = []
prev = 0
summary = []
for b in blocks:
    i = bid(b)
    typ = re.search(r'type="([^"]+)"', b['attrs'])
    typ = typ.group(1) if typ else 'text/javascript'
    token = None
    if b['tag'] == 'style':
        rel = named_css.get(i) or unnamed_css.get(b['start'])
        if not rel:
            raise SystemExit('unmapped style %r at %d' % (i, b['start']))
        os.makedirs(os.path.join(OUT, os.path.dirname(rel)), exist_ok=True)
        open(os.path.join(OUT, rel), 'w', encoding='utf-8').write(b['body'])
        token = '@@INCLUDE:%s@@' % rel
        summary.append((rel, len(b['body']), 'css'))
    elif typ == 'text/plain':
        rel = None
        if i == 'batal-win-audio':
            rel = 'assets/audio/win.mp3'
        elif i.startswith('batal-glbd-'):
            rel = 'assets/models/%s.glb' % i[len('batal-glbd-'):]
        elif i.startswith('batal-map-'):
            rel = 'assets/maps/%s.glb' % i[len('batal-map-'):]
        if not rel:
            raise SystemExit('unmapped text/plain %r' % i)
        save_asset(rel, b['body'], 'model/gltf-binary' if rel.endswith('.glb') else 'audio/mpeg',
                   'script:' + i, i, inline=False)
        token = '@@RAW:%s@@' % rel
        summary.append((rel, len(b['body']), 'asset'))
    elif i == 'v3-question-data':
        inner = []
        for st, en, rel in data_uris:
            if b['bs'] <= st < b['be']:
                inner.append((st, en, rel))
        body = b['body']
        for st, en, rel in sorted(inner, reverse=True):
            body = body[:st - b['bs']] + rel + body[en - b['bs']:]
        rel = 'data/questions.js'
        os.makedirs(os.path.join(OUT, 'data'), exist_ok=True)
        open(os.path.join(OUT, rel), 'w', encoding='utf-8').write('window.V3_QUESTION_DATA = ' + body + ';\n')
        token = '@@JSON:%s@@' % rel
        summary.append((rel, len(body), 'json'))
    else:
        rel = JS_NAMES.get(i) or unnamed_js.get(b['start'])
        if not rel:
            raise SystemExit('unmapped script %r at %d' % (i, b['start']))
        body = b['body']
        reps = [(st, en, p) for st, en, p in data_uris if b['bs'] <= st < b['be']]
        reps += [(st, en, p) for st, en, p in voice_reps if b['bs'] <= st < b['be']]
        for st, en, p in sorted(reps, reverse=True):
            body = body[:st - b['bs']] + p + body[en - b['bs']:]
        os.makedirs(os.path.join(OUT, os.path.dirname(rel)), exist_ok=True)
        open(os.path.join(OUT, rel), 'w', encoding='utf-8').write(body)
        token = '@@INCLUDE:%s@@' % rel
        summary.append((rel, len(body), 'js'))
    pieces.append(s[prev:b['bs']])
    pieces.append(token)
    prev = b['be']
pieces.append(s[prev:])
template = ''.join(pieces)

os.makedirs(os.path.join(OUT, 'src'), exist_ok=True)
open(os.path.join(OUT, 'src/index.template.html'), 'w', encoding='utf-8').write(template)

manifest = dict(
    source='batal-v3.html',
    source_bytes=len(s.encode('utf-8')),
    source_sha256=hashlib.sha256(s.encode('utf-8')).hexdigest(),
    title='بطل المعرفة 4.0',
    counts=dict(assets=len(assets),
                audio=sum(1 for a in assets if a['path'].startswith('assets/audio/')),
                models=sum(1 for a in assets if a['path'].startswith('assets/models/')),
                maps=sum(1 for a in assets if a['path'].startswith('assets/maps/')),
                images=sum(1 for a in assets if a['path'].startswith('assets/images/')),
                js=sum(1 for r, n, k in summary if k == 'js'),
                css=sum(1 for r, n, k in summary if k == 'css')),
    total_asset_bytes=sum(a['bytes'] for a in assets),
    assets=assets,
    files=[dict(path=r, source_chars=n, kind=k) for r, n, k in summary],
)
open(os.path.join(OUT, 'assets/manifest.json'), 'w', encoding='utf-8').write(json.dumps(manifest, ensure_ascii=False, indent=1))
print('template chars', len(template))
print(json.dumps(manifest['counts'], indent=1))
print('asset bytes total', manifest['total_asset_bytes'])
