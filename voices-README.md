# Batal Almaarifa — hero voice set (partial)

Generated 2027-01-01. **12 of 23 heroes complete, 9 slots each (108 clips).**
The remaining 11 heroes are coming; this branch will be updated in place.

## Layout
```
voices/<hero>/<slot>.mp3     24 kHz mono mp3, 32 kbps
voices-manifest.json         voice, size, sha256 and exact spoken text per clip
```

## Slots (every hero gets all nine)
| slot | when it plays |
|---|---|
| `ready` | round start greeting |
| `attack1` `attack2` `attack3` | three different strike lines, rotated |
| `special` | special move |
| `challenge` | challenge / block / guard |
| `pain` | light hit |
| `defeat` | hero loses the round |
| `victory` | round win; always ends with the house line |

## Heroes in this commit
batman · black · doom · goblin · goku · hulk · ironman · spider · superman · thor · vegeta · venom

## Still missing
thanos · joker · flash · salah · qutuz · baybars · mehmed · osman · alparslan · tariq · tashfin

## Integration notes
- Load lazily per hero (`voices/<hero>/`), not all at once: a full hero is ~9 files / ~350 KB.
- `voices-manifest.json` carries the exact text of every clip, so the in-game subtitle/caption can be generated from it.
- Levels are normalized to about -18 LUFS (spread under 1.2 dB), peaks under -1 dBTP. No further gain staging needed.
- Do **not** inline these as base64 into the game HTML: the page is already ~53 MB and takes minutes to load. Keep them as separate files fetched on demand.
