#!/usr/bin/env python3
"""Independent verification: original single file <-> split source tree."""
import re, os, json, base64, hashlib, collections
SRC='/downloads/batal-v3.html'; ROOT='/workspace/batal-almarifa'
s=open(SRC,encoding='utf-8').read()
man=json.load(open(os.path.join(ROOT,'assets/manifest.json')))

# --- expected side: recompute from the original, independently of split.py
exp=collections.Counter(); expbytes=collections.Counter()
for m in re.finditer(r'data:([a-z]+/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]*)',s):
    k='audio' if m.group(1)=='audio/mpeg' else 'images'
    exp[k]+=1; expbytes[k]+=len(base64.b64decode(m.group(2) or ''))
for m in re.finditer(r'<script type="text/plain" id="batal-glbd-[^"]+">([A-Za-z0-9+/=]*)</script>',s):
    exp['models']+=1; expbytes['models']+=len(base64.b64decode(m.group(1)))
for m in re.finditer(r'<script type="text/plain" id="batal-map-[^"]+">([A-Za-z0-9+/=]*)</script>',s):
    exp['maps']+=1; expbytes['maps']+=len(base64.b64decode(m.group(1)))
for m in re.finditer(r'<script type="text/plain" id="batal-win-audio">([A-Za-z0-9+/=]*)</script>',s):
    exp['audio']+=1; expbytes['audio']+=len(base64.b64decode(m.group(1)))
for m in re.finditer(r'window\.__(?:ENTRY|CALL)_B64\["[^"]+"\]="([A-Za-z0-9+/=]{1000,})"',s):
    exp['audio']+=1; expbytes['audio']+=len(base64.b64decode(m.group(1)))

# --- actual side: files on disk
act=collections.Counter(); actbytes=collections.Counter()
for r,_,fs in os.walk(os.path.join(ROOT,'assets')):
    for f in fs:
        if f=='manifest.json': continue
        rel=os.path.relpath(os.path.join(r,f),ROOT)
        k=rel.split('/')[1]
        k={'models':'models','maps':'maps','audio':'audio','images':'images'}.get(k)
        if not k: continue
        act[k]+=1; actbytes[k]+=os.path.getsize(os.path.join(r,f))

print('category   original(count/bytes)      tree(count/bytes)      match')
ok=True
for k in ('models','maps','images','audio'):
    good = exp[k]==act[k] and expbytes[k]==actbytes[k]
    ok &= good
    print(f'{k:<10} {exp[k]:>4} / {expbytes[k]:>10}   {act[k]:>4} / {actbytes[k]:>10}   {"OK" if good else "MISMATCH"}')
print('TOTAL bytes original', sum(expbytes.values()), 'tree', sum(actbytes.values()))

# --- every asset id in the original resolves to a file
ids={'models':re.findall(r'id="batal-glbd-([^"]+)"',s),'maps':re.findall(r'id="batal-map-([^"]+)"',s)}
missing=[]
for k,lst in ids.items():
    for n in lst:
        p=os.path.join(ROOT,'assets',k,n+'.glb')
        if not os.path.exists(p): missing.append(p)
if not os.path.exists(os.path.join(ROOT,'assets/audio/win.mp3')): missing.append('assets/audio/win.mp3')
print('model/map/win ids:',len(ids['models']),len(ids['maps']),1,'missing files:',missing)

# --- audio asset keys and sprite ids must survive in the source tree
js=open(os.path.join(ROOT,'js/050-audio-assets.js'),encoding='utf-8').read()+open(os.path.join(ROOT,'js/055-audio-assets-extra.js'),encoding='utf-8').read()
keys=re.findall(r'"((?:audio/)[^"]+\.mp3)":"(assets/audio/[^"]+)"',js)
bad=[(k,v) for k,v in keys if not os.path.exists(os.path.join(ROOT,v))]
print('audio asset keys in tree:',len(keys),'with missing file:',len(bad))
orig_keys=set(re.findall(r'"((?:audio/)[^"]+\.mp3)":"data:audio/mpeg;base64,',s))
print('audio keys original:',len(orig_keys),'keys preserved:',len(orig_keys & set(k for k,_ in keys)))

up=open(os.path.join(ROOT,'js/140-upgrades.js'),encoding='utf-8').read()
spr=re.findall(r'window\.__SPR\["([^"]+)"\]=\{a:"(assets/images/[^"]+)"',up)
print('sprite ids:',len(spr),'missing files:',sum(1 for _,v in spr if not os.path.exists(os.path.join(ROOT,v))))
orig_spr=set(re.findall(r'window\.__SPR\["([^"]+)"\]=\{a:"data:image/',s))
print('sprite ids original:',len(orig_spr),'preserved:',len(orig_spr & set(k for k,_ in spr)))

# --- questions
orig_json=s[s.index('id="v3-question-data"')+len('id="v3-question-data"'):]
orig_json=orig_json[orig_json.index('>')+1:]
orig_json=orig_json[:orig_json.index('</script>')]
qo=json.loads(orig_json)
qt=json.loads(open(os.path.join(ROOT,'data/questions.js'),encoding='utf-8').read().replace('window.V3_QUESTION_DATA = ','',1).rsplit(';',1)[0])
print('questions original',len(qo['questions']),'tree',len(qt['questions']),
      'same ids', [q.get('id') for q in qo['questions']]==[q.get('id') for q in qt['questions']])
print('image assets map original',len(qo.get('assets',{})),'tree',len(qt.get('assets',{})))
print('ALL OK' if ok and not missing and not bad else 'PROBLEMS')
