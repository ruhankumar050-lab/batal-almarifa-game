# بطل المعرفة 4.0 — source tree

Single-file HTML game, split into editable sources. `index.html` is a build
artifact: `node build.js` inlines everything back into the one self-contained
file the Android app (WebView) and the Botkeep site load.

The rebuild is byte-for-byte identical to the original single file, so this
tree is a faithful source, not a rewrite.

## Provenance

| item | value |
|---|---|
| original single file | `batal-v3.html`, 93,041,758 bytes |
| original sha256 | `d31cad521dfa975bfcfd0343d621246b5e2f0fd7dc2a135c57bdfe42513510bd` |
| gzip of original | md5 `03ccc67ae7c86b972c449545b5e747d2` |
| title | بطل المعرفة 4.0 — بنك أسئلة موسّع وأصوات أبطال محسّنة |
| questions | 4,481 |

## Layout

```
index.html                  built single file (generated, do not edit by hand)
build.js                    inliner: source tree -> index.html
split.py                    one-off splitter used to create this tree (kept for reference)
verify.py                   checks the tree against the original file
src/index.template.html     the document shell; @@INCLUDE / @@RAW / @@JSON tokens mark where content goes
css/                        the five <style> blocks, in load order
js/                         the 32 <script> blocks, in load order (numbered prefixes = document order)
vendor/three-r160.js        bundled three.js r160
data/questions.js           the v3-question-data payload (window.V3_QUESTION_DATA = {...})
assets/models/*.glb         30 character models (from batal-glbd-* blocks)
assets/maps/*.glb           3 arenas (from batal-map-* blocks)
assets/audio/*.mp3          245 audio data URIs + win.mp3 + 9 voice clips in audio/voice/
assets/images/*             71 image data URIs (jpg/png/webp/avif)
assets/manifest.json        every asset: path, mime, bytes, sha256, original id/key
```

## Editing

Edit files under `js/`, `css/`, `data/`, `src/index.template.html`. Asset
references in code are plain relative paths (`assets/audio/001.mp3`); the build
turns each one back into its original inline `data:` URI, because the shipped
file must stay single-file. Add a new asset by dropping the file in `assets/`
and referencing its path the same way, plus a manifest entry if it needs
inlining as a data URI.

Then rebuild:

```
node build.js            # writes index.html
node build.js --check batal-v3.html   # optional: diff against a reference build
python3 verify.py        # asset/question parity against the original
```

## Notes from the split

- Four audio payloads were empty in the original (`data:audio/mpeg;base64,`
  with nothing after it); they are kept as 0-byte files so the rebuild stays exact.
- `window.__ENTRY_B64` / `window.__CALL_B64` voice clips were raw base64 inside
  the script blocks; they are now files under `assets/audio/voice/` and the build
  re-inlines the base64 (no `data:` prefix), exactly as the original.
- `data/questions.js` is `window.V3_QUESTION_DATA = <the original JSON>;` — the
  build extracts the JSON payload verbatim for the `v3-question-data` script tag.
- Asset files are numbered in document order; `assets/manifest.json` maps each
  one back to the original asset id or key (e.g. `audio/dialogue/clips/alparslan-01.mp3`,
  `batal-glbd-goku`, `goku`).
