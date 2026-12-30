Batal Al-Marifa 4.0 — white loading screen build (2026-12-30)

Source: dist/batal-almarifa-4.0-2026-12-30.html from commit 4273e0e (preview branch).
Only CSS was changed. Two rules:

1) #boot-splash (loading screen) — background changed to solid #ffffff, text color to #16224a,
   progress bar track to rgba(0,0,0,.10), bar fill gradient darkened, logo glow replaced with a soft navy shadow,
   name color #f5c542 -> #a97a00, percentage opacity 1.
2) .bm-skip (the "تخطي ✕" button of the welcome dialog) — was transparent with white text, invisible on a white
   background; now a dark chip rgba(10,16,36,.72) with white text and a light border, visible on white and on navy.

Nothing else changed: no markup, no JS, no assets, no game logic.
