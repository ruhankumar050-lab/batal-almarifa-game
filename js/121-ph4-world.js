/* ===== بطل المعرفة 4.0 — وضع 3D القصصي (الجزء ب: العالم، الإدخال، الكاميرا، الأعداء، الأسئلة) ===== */
(function () {
  'use strict';
  const T = window.THREE; const PH4 = window.PH4; if (!T || !PH4) return;
  const V3 = T.Vector3, { clamp, lerp, sstep } = PH4.util, PI = Math.PI;
  const $ = (s, r) => (r || document).querySelector(s);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------- خرائط ---------------- */
  PH4.MAPS = PH4.MAPS || {};
  PH4.MAPS.stadium = {
    id: 'stadium', n: 'استاد المعرفة', ico: '🏟', sky: ['#0d1b3a', '#c0652d', '#f2b46b'], fog: '#c58a5a', fogD: [60, 190],
    bounds: { x0: -56, x1: 56, z0: -37, z1: 37 }, ground: 0.12, wallTop: 12, hero0: [-40, 0, -26], ceil: 26, entry: [0, -45], walk: 25, camR: 62, camH: 24,
    story: { villain: 'joker', vname: 'الجوكر', place: 'الملعب', title: 'ليلة النهائي', mood: 'dusk', boss: 'gun', cap1: 'نهائي دوري المدارس… والملعب كله يهتف للمعرفة ⚽', cap2: 'لكن ضيفًا غير مدعوّ يقتحم الملعب من النفق… 🃏', cap3: 'الجوكر: هاهاها! الملعب كله لي الآن!', cap4: 'وهنا يظهر بطلنا… حان وقت المواجهة!', bossIn: 'الجوكر يعود إلى الملعب… واجهه!', win: 'عاد الأمان إلى الملعب وهتفت الجماهير باسمك!', goon: { shirt: '#6a2c91', mask: '#f4f4f4', hair: '#2e8b3a' } }
  };
  PH4.MAPS.geonosis = { id: 'geonosis', n: 'ساحة جيونوسيس', ico: '🏜', sky: ['#3a1a12', '#a8552b', '#e8a46a'], fog: '#b36b44', fogD: [80, 380], scale: 0.002, off: [-5, -2, 10], bounds: { x0: -30, x1: 30, z0: -35, z1: 35 }, ground: 0.05, wallTop: 10, hero0: [0, 0, 28], ceil: 30, entry: [0, -32], walk: 20, camR: 34, camH: 20, story: { villain: 'venom', vname: 'فينوم', place: 'الساحة', title: 'ساحة الرمال', mood: 'dusk', boss: 'melee', cap1: 'ساحة جيونوسيس الصحراوية… حيث تُقام أعظم النزالات.', cap2: 'لكن ظلًّا أسود يزحف إلى الساحة من البوابة… 🕸', cap3: 'فينوم: نحن فينوم… وهذه الساحة صارت ملكنا!', cap4: 'وهنا يظهر بطلنا… حان وقت المواجهة!', bossIn: 'فينوم يخرج من الظلال… واجهه!', win: 'تحرّرت الساحة من قبضة فينوم!', goon: { shirt: '#1d1d28', mask: '#14141c', hair: '#14141c' } } };
  PH4.MAPS.arena = { id: 'arena', n: 'ساحة المعارك القديمة', ico: '⚔', sky: ['#1c2a44', '#6f7fa0', '#cfd8e8'], fog: '#8fa0bb', fogD: [40, 140], off: [0, 7, 0], bounds: { x0: -12, x1: 12, z0: -12, z1: 12 }, ground: 0.05, wallTop: 7, hero0: [0, 0, 9.5], ceil: 18, entry: [0, -10.5], walk: 9, camR: 17, camH: 11, story: { villain: 'goblin', vname: 'جرين جوبلين', place: 'الحلبة', title: 'حلبة الأبطال', mood: 'day', boss: 'melee', cap1: 'حلبة المعارك القديمة… الرمال تحفظ أسماء الأبطال.', cap2: 'ضحكة مجنونة تتردد… جرين جوبلين يهبط إلى الحلبة 🎃', cap3: 'جرين جوبلين: هاهاها! الحلبة ملكي، فمن يجرؤ؟', cap4: 'وهنا يظهر بطلنا… حان وقت المواجهة!', bossIn: 'جرين جوبلين يعود للحلبة… واجهه!', win: 'عادت الحلبة لأهلها وهتف الجميع باسمك!', goon: { shirt: '#2f5a2a', mask: '#cfe39a', hair: '#2b4a1e' } } };

  /* ---------------- الصوت (توليف WebAudio بلا ملفات) ---------------- */
  const AU = { ctx: null, on: true, crowd: null };
  function auInit() { if (AU.ctx) { try { if (AU.ctx.state === 'suspended') AU.ctx.resume(); } catch (e) { } return; } try { const C = window.AudioContext || window.webkitAudioContext; AU.ctx = new C(); AU.master = AU.ctx.createGain(); AU.master.gain.value = .8; AU.master.connect(AU.ctx.destination);
    const len = AU.ctx.sampleRate * 2, buf = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate), d = buf.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } AU.noise = buf; } catch (e) { AU.ctx = null; } }
  function auCrowd(mode) {
    if (!AU.ctx) return; if (!AU.crowd) { const c = AU.ctx, s = c.createBufferSource(); s.buffer = AU.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .7; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(AU.master); s.start(); AU.crowd = { s, f, g }; }
    const c = AU.crowd, t = AU.ctx.currentTime, tg = { cheer: [.34, 800], panic: [.3, 1700], quiet: [.05, 500], off: [0, 500] }[mode] || [0, 500];
    c.g.gain.cancelScheduledValues(t); c.g.gain.linearRampToValueAtTime(AU.on ? tg[0] : 0, t + .6); c.f.frequency.linearRampToValueAtTime(tg[1], t + .6);
  }
  /* ===== v8: ربط وضع 3D بمكتبة الأصوات المسجّلة (Sfx) =====
     السبب الجذري لغياب الأصوات سابقًا: لم يكن أي سطر في وضع 3D يستدعي Sfx؛ كان يستخدم توليفًا آليًا فقط.
     الآن كل حدث يمرّ على المكتبة المسجّلة أولًا، ولا يعود للتوليف الآلي إلا حيث لا يوجد ملف مسجّل (الخطوات/القفز/الهبوط). */
  const LIB = () => { try { return (typeof Sfx !== 'undefined' && Sfx && typeof Sfx.play === 'function') ? Sfx : null; } catch (e) { return null; } };
  const LIBMAP = { hit: ['punch', .95], punch: ['punch', .95], kick: ['punch', 1.05], whoosh: ['whoosh', .8], shot: ['gun', .85], boom: ['hitMassive', 1], ok: ['correct', .9], bad: ['wrong', .9], tick: ['click', .5], en: ['success', .7], beam: ['laser', .9], slash: ['sword', .9], metal: ['metal', .9], uihit: ['hit', .9], jump: ['jump', .6], land: ['land', .8] };
  AU.stats = AU.stats || { lib: 0, synth: 0, voice: 0, byName: {} };
  function libPlay(kind, hero) {
    const L = LIB(); if (!L || !AU.on) return false;
    const m = LIBMAP[kind]; if (!m) return false;
    try {
      let name = m[0];
      if (kind === 'boom' && hero === 'hulk') name = 'hulkHeavy';
      L.play(name, m[1]); AU.stats.lib++; AU.stats.byName[name] = (AU.stats.byName[name] || 0) + 1; return true;
    } catch (e) { return false; }
  }
  /* أصوات الشخصيات: صوت البطل/الزعيم/الجندي من المكتبة (voice) */
  function auVoice(kind, event, gain) {
    const L = LIB(); try { if (AU.ctx && AU.ctx.state === 'suspended') AU.ctx.resume(); } catch (e) { } if (!L || !AU.on || !kind || typeof L.voice !== 'function') return false;
    try { L.voice(kind, event, { gain: gain || 1 }); AU.stats.voice++; AU.stats.byName['voice:' + kind + ':' + event] = (AU.stats.byName['voice:' + kind + ':' + event] || 0) + 1; return true; } catch (e) { return false; }
  }
  const STEPKIND = { hulk: 'hulkStep' };
  const WEBH = { spider: 1, black: 1, venom: 1 }, ENERGY = { superman: 1, ironman: 1, goku: 1, vegeta: 1, doom: 1, thor: 1, thanos: 1 };
  /* صوت الشبكة: «ثويب» — هسهسة سريعة بتنزل من حادّة لناعمة */
  function webSound() {
    const c = AU.ctx, t = c.currentTime;
    for (const [at, f0, f1, vol, dur] of [[0, 6500, 1800, .5, .13], [.07, 3800, 900, .3, .2]]) {
      const s = c.createBufferSource(); s.buffer = AU.noise; const h = c.createBiquadFilter(); h.type = 'bandpass'; h.Q.value = 5; h.frequency.setValueAtTime(f0, t + at); h.frequency.exponentialRampToValueAtTime(f1, t + at + dur);
      const w = c.createBiquadFilter(); w.type = 'highpass'; w.frequency.value = 900; const g = c.createGain(); g.gain.setValueAtTime(.001, t + at); g.gain.exponentialRampToValueAtTime(vol * 2.4, t + at + .015); g.gain.exponentialRampToValueAtTime(.001, t + at + dur);
      s.connect(h); h.connect(w); w.connect(g); g.connect(AU.master); s.start(t + at, Math.random()); s.stop(t + at + dur + .02);
    }
    AU.stats.synth++;
  }
  function auBurst(kind, ctxInfo) {
    if (!AU.on) return;
    if (kind === 'shot' && WEBH[ctxInfo]) kind = 'web'; else if (kind === 'shot' && ENERGY[ctxInfo]) kind = 'beam';
    if (kind === 'web') { if (AU.ctx) webSound(); else libPlay('whoosh', ctxInfo); return; }
    if (kind === 'kibeam') libPlay('beam', ctxInfo);
    if (kind === 'thunder' || kind === 'kicharge') { const L = LIB(); if (L && L.fx) L.fx(kind === 'thunder' ? 'thunder' : 'charge'); }
    if (kind === 'step' && ctxInfo && STEPKIND[ctxInfo]) { const L = LIB(); if (L) { try { L.play(STEPKIND[ctxInfo], .55); AU.stats.lib++; return; } catch (e) { } } }
    if (libPlay(kind, ctxInfo)) return;
    if (!AU.ctx) return; AU.stats.synth++; const c = AU.ctx, t = c.currentTime;
    if (kind === 'step') { const s = c.createBufferSource(); s.buffer = AU.noise; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = c.createGain(); g.gain.setValueAtTime(.11, t); g.gain.exponentialRampToValueAtTime(.001, t + .09); s.connect(f); f.connect(g); g.connect(AU.master); s.start(t, Math.random(), .1); return; }
    if (kind === 'shot' || kind === 'hit' || kind === 'boom') { const s = c.createBufferSource(); s.buffer = AU.noise; const f = c.createBiquadFilter(); f.type = kind === 'shot' ? 'highpass' : 'lowpass'; f.frequency.value = kind === 'shot' ? 700 : (kind === 'boom' ? 320 : 500); const g = c.createGain(); g.gain.setValueAtTime(kind === 'shot' ? .9 : (kind === 'boom' ? .95 : .7), t); g.gain.exponentialRampToValueAtTime(.001, t + (kind === 'shot' ? .22 : (kind === 'boom' ? .6 : .35))); s.connect(f); f.connect(g); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + .65); return; }
    if (kind === 'kibeam' || kind === 'kicharge') {
      const dur = kind === 'kibeam' ? 1.9 : .75, m = c.createGain(); m.gain.setValueAtTime(.0001, t); m.gain.exponentialRampToValueAtTime(kind === 'kibeam' ? .34 : .22, t + (kind === 'kibeam' ? .08 : dur * .85)); m.gain.setValueAtTime(kind === 'kibeam' ? .34 : .22, t + dur * .8); m.gain.exponentialRampToValueAtTime(.001, t + dur); m.connect(AU.master);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(kind === 'kibeam' ? 500 : 400, t); lp.frequency.exponentialRampToValueAtTime(kind === 'kibeam' ? 3800 : 5200, t + dur * .6); lp.connect(m);
      const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.setValueAtTime(kind === 'kibeam' ? 95 : 180, t); o1.frequency.exponentialRampToValueAtTime(kind === 'kibeam' ? 130 : 1100, t + dur * .9); o1.connect(lp); o1.start(t); o1.stop(t + dur);
      const o2 = c.createOscillator(), o2g = c.createGain(); o2.type = 'square'; o2.frequency.setValueAtTime(kind === 'kibeam' ? 190 : 360, t); o2.frequency.exponentialRampToValueAtTime(kind === 'kibeam' ? 262 : 2200, t + dur * .9); o2g.gain.value = .35; o2.connect(o2g); o2g.connect(lp); o2.start(t); o2.stop(t + dur);
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 38; lg.gain.value = 14; lfo.connect(lg); lg.connect(o1.frequency); lfo.start(t); lfo.stop(t + dur);
      const n = c.createBufferSource(); n.buffer = AU.noise; n.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = kind === 'kibeam' ? 2400 : 3600; bp.Q.value = .8; const ng = c.createGain(); ng.gain.value = kind === 'kibeam' ? .5 : .25; n.connect(bp); bp.connect(ng); ng.connect(m); n.start(t); n.stop(t + dur);
      return;
    }
    if (kind === 'thunder') {
      /* رعد حقيقي: كراكة عالية قصيرة + هدير منخفض طويل + نغمة تحت-باس */
      const dur = 1.9;
      const crack = c.createBufferSource(); crack.buffer = AU.noise;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1100;
      const cg = c.createGain(); cg.gain.setValueAtTime(.55, t); cg.gain.exponentialRampToValueAtTime(.001, t + .30);
      crack.connect(hp); hp.connect(cg); cg.connect(AU.master); crack.start(t, Math.random()); crack.stop(t + .32);
      const rum = c.createBufferSource(); rum.buffer = AU.noise; rum.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(950, t); lp.frequency.exponentialRampToValueAtTime(140, t + dur);
      const rg = c.createGain(); rg.gain.setValueAtTime(.0001, t); rg.gain.exponentialRampToValueAtTime(.8, t + .06); rg.gain.exponentialRampToValueAtTime(.001, t + dur);
      rum.connect(lp); lp.connect(rg); rg.connect(AU.master); rum.start(t); rum.stop(t + dur);
      const sub = c.createOscillator(), sg = c.createGain(); sub.type = 'sine';
      sub.frequency.setValueAtTime(72, t); sub.frequency.exponentialRampToValueAtTime(30, t + dur * .8);
      sg.gain.setValueAtTime(.5, t); sg.gain.exponentialRampToValueAtTime(.001, t + dur * .85);
      sub.connect(sg); sg.connect(AU.master); sub.start(t); sub.stop(t + dur * .9);
      return;
    }
    const o = c.createOscillator(), g = c.createGain();
    const P = { ok: ['sine', 660, 990], bad: ['sawtooth', 160, 90], tick: ['sine', 440, 520], jump: ['sine', 500, 780], land: ['sine', 230, 140], whoosh: ['triangle', 700, 280], en: ['sine', 880, 1320] }[kind] || ['sine', 440, 520];
    o.type = P[0]; o.frequency.setValueAtTime(P[1], t); o.frequency.linearRampToValueAtTime(P[2], t + .18);
    g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .3);
    o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + .32);
  }  PH4.audio = AU; PH4._auVoice = auVoice; PH4.libReady = () => !!LIB();

  /* ---------------- حالة اللعب ---------------- */
  let S = null;   /* الجلسة الحالية */
  PH4.session = () => S;
  const KEYS = Object.create(null);
  const CSS = `
#ph4{position:fixed;inset:0;z-index:9000;background:#05070d;color:#fff;font-family:inherit;direction:rtl;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
#ph4 canvas.ph4c{position:absolute;inset:0;width:100%;height:100%;display:block}
.ph4-hud{position:absolute;pointer-events:none;inset:0}
.ph4-top{position:absolute;top:8px;inset-inline:8px;display:flex;gap:10px;align-items:flex-start;justify-content:space-between}
.ph4-card{pointer-events:auto;background:linear-gradient(160deg,rgba(14,20,40,.82),rgba(26,18,52,.74));border:1px solid rgba(160,190,255,.28);border-radius:16px;padding:8px 12px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 6px 24px rgba(0,0,0,.35)}
.ph4-hp{min-width:170px}.ph4-hp b{font-size:14px}.ph4-bar{height:9px;border-radius:9px;background:rgba(255,255,255,.14);overflow:hidden;margin-top:5px}.ph4-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#3ee08f,#8cf56b);transition:width .25s}
.ph4-bar.enemy i{background:linear-gradient(90deg,#ff5d6c,#ffb454)}
.ph4-obj{flex:1;text-align:center;max-width:420px;margin-inline:auto;font-size:14px;line-height:1.5}.ph4-obj small{display:block;opacity:.8}
.ph4-btns{display:flex;gap:6px;pointer-events:auto}.ph4-b{min-width:44px;min-height:44px;border-radius:14px;border:1px solid rgba(160,190,255,.35);background:rgba(14,20,40,.78);color:#fff;font:inherit;font-size:15px;font-weight:800;cursor:pointer;padding:0 10px;transition:transform .12s,background .2s,box-shadow .2s}
.ph4-b:hover{background:rgba(60,80,160,.8);box-shadow:0 0 14px rgba(120,160,255,.5)}.ph4-b:active{transform:scale(.93)}
body:has(#ph4q[style*="block"]) #ph4mini{display:none}
#ph4mini{position:absolute;top:60px;inset-inline-end:10px;width:120px;height:84px;border-radius:12px;border:1px solid rgba(160,190,255,.35);background:rgba(8,14,28,.7)}
#ph4q{position:absolute;top:64px;left:50%;transform:translateX(-50%);width:min(660px,calc(100vw - 20px));pointer-events:auto;display:none}
#ph4q .ph4-card{padding:10px 14px}#ph4q h3{margin:0 0 8px;font-size:clamp(15px,2.4vw,19px);line-height:1.55}
.ph4-tm{height:8px;border-radius:8px;background:rgba(255,255,255,.15);overflow:hidden;margin-bottom:8px}.ph4-tm i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#6aa8ff,#ffd166)}.ph4-tm.late i{background:linear-gradient(90deg,#ff7a5c,#ff3d5c)}
.ph4-opts{display:grid;grid-template-columns:1fr 1fr;gap:7px}.ph4-o{min-height:46px;text-align:start;padding:7px 11px;border-radius:12px;border:1px solid rgba(160,190,255,.3);background:rgba(30,44,90,.75);color:#fff;font:inherit;font-size:clamp(13px,2vw,16px);cursor:pointer;transition:transform .12s,border-color .2s,background .2s}
.ph4-o:hover{border-color:#ffd166;background:rgba(70,60,20,.7)}.ph4-o:active{transform:scale(.98)}.ph4-o.ok{background:rgba(30,120,70,.85);border-color:#7be0a0}.ph4-o.no{background:rgba(140,30,50,.85);border-color:#ff7a7a}.ph4-o:disabled{cursor:default}
.ph4-ex{margin-top:8px;font-size:13px;line-height:1.6;color:#d6e0ff}
@media (max-width:760px){.ph4-opts{grid-template-columns:1fr}#ph4q{top:56px}.ph4-o{min-height:40px;padding:5px 9px}#ph4 .ph4-obj small{display:none}.ph4-hp{min-width:120px}}
@media (max-height:520px){#ph4q{top:50px}.ph4-opts{grid-template-columns:1fr 1fr}.ph4-o{min-height:36px}#ph4q h3{margin-bottom:4px}}
#ph4cap{position:absolute;bottom:14%;left:50%;transform:translateX(-50%);width:max-content;max-width:min(760px,92vw);text-align:center;font-size:clamp(17px,3vw,26px);font-weight:800;text-shadow:0 2px 10px #000,0 0 18px #000;opacity:0;transition:opacity .4s;pointer-events:none;line-height:1.6}
#ph4cap.on{opacity:1}
#ph4skip{position:absolute;bottom:14px;inset-inline-end:14px;display:none;pointer-events:auto}
.ph4-flash{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(transparent 40%,rgba(255,40,60,.65))}
.ph4-tc{position:absolute;inset:0;pointer-events:none;display:none}
.ph4-js{position:absolute;bottom:22px;inset-inline-end:22px;width:128px;height:128px;border-radius:50%;background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.25);pointer-events:auto}.ph4-js i{position:absolute;width:54px;height:54px;border-radius:50%;background:rgba(160,190,255,.55);left:37px;top:37px}
.ph4-ab{position:absolute;pointer-events:auto;width:60px;height:60px;border-radius:50%;border:2px solid rgba(160,190,255,.5);background:rgba(14,20,40,.7);color:#fff;font:inherit;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;flex-direction:column;line-height:1.2}
#ph4end{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(4,6,14,.82);pointer-events:auto;padding:12px;overflow:auto}
#ph4end .ph4-card{max-width:560px;width:100%;padding:20px;text-align:center}#ph4end h2{margin:0 0 10px;font-size:26px}#ph4end p{line-height:1.8;margin:6px 0}#ph4end .ph4-row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}
.ph4-gbtn{min-height:46px;padding:0 18px;border-radius:14px;border:0;background:linear-gradient(135deg,#ffd166,#ff9f5b);color:#201400;font:inherit;font-weight:900;cursor:pointer}
.ph4-enbar{height:9px;border-radius:9px;background:rgba(255,255,255,.14);overflow:hidden;margin-top:4px}.ph4-enbar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#36c5ff,#7d7bff);transition:width .25s}
.ph4-enT{font-size:11px;color:#8fd8ff;display:block;margin-top:2px}
#ph4boss{position:absolute;top:auto;bottom:118px;left:50%;transform:translateX(-50%);width:min(560px,92vw);display:none;pointer-events:none;text-align:center}
#ph4boss b{font-size:14px;color:#ffb0b0;text-shadow:0 1px 4px #000}
#ph4boss .ph4-bar{height:12px;margin-top:3px}
#ph4keys{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);font-size:11.5px;opacity:.8;pointer-events:none;background:rgba(8,12,26,.62);padding:4px 12px;border-radius:10px;white-space:nowrap}
@media (pointer:coarse){#ph4keys{display:none}}
#ph4floats{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.ph4-float{position:absolute;top:36%;left:50%;transform:translate(-50%,0);font-weight:900;font-size:23px;animation:ph4float 1.15s ease forwards;text-shadow:0 2px 6px #000}
.ph4-float.energy{color:#7fe0ff}.ph4-float.dmg{color:#ffd166}.ph4-float.miss{color:#9dff9d}.ph4-float.info{color:#cdd6ff}
@keyframes ph4float{0%{opacity:0;margin-top:26px}15%{opacity:1}100%{opacity:0;margin-top:-70px}}
.ph4-ab.locked{opacity:.4;filter:grayscale(.85)}
.ph4-ab .cdov{position:absolute;bottom:2px;font-size:10.5px;color:#ffd166}
.ph4-ab.deny{animation:ph4deny .35s}
@keyframes ph4deny{0%,100%{transform:translateX(0)}25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}
.ph4-ab.ult{width:74px;height:74px;border-color:#ffd166;background:radial-gradient(circle at 40% 35%,rgba(140,70,10,.92),rgba(22,16,32,.9))}
.ph4-bpx,.ph4-bkx,.ph4-bdg{position:absolute;pointer-events:auto;width:60px;height:60px;border-radius:50%;border:2px solid rgba(160,190,255,.5);background:rgba(14,20,40,.7);color:#fff;font:inherit;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;flex-direction:column;line-height:1.2}
.ph4-bpx{bottom:20px;inset-inline-start:92px}.ph4-bkx{bottom:98px;inset-inline-start:92px}.ph4-bdg{bottom:176px;inset-inline-start:92px}.ph4-bmd{bottom:20px;inset-inline-start:168px;border-color:#ffd166}.ph4-bult{bottom:104px;inset-inline-start:166px}.ph4-bhv{bottom:176px;inset-inline-start:168px;border-color:#ff8a5b;background:rgba(52,22,14,.72)}
.ph4-bs2{bottom:20px;inset-inline-start:244px;border-color:#7fe3ff}.ph4-bs3{bottom:98px;inset-inline-start:244px;border-color:#7fe3ff}.ph4-bs2.locked,.ph4-bs3.locked{opacity:.38;filter:grayscale(.9)}.ph4-bs2 .cdov,.ph4-bs3 .cdov{position:absolute;bottom:2px;font-size:10px;color:#ffd166;font-weight:900}.ph4-bs2.cd,.ph4-bs3.cd{opacity:.55}
@media (max-width:520px) and (orientation:portrait){.ph4-bs2{bottom:176px}.ph4-bs3{bottom:252px}}
@media (max-width:380px){.ph4-bs2{width:52px;height:52px;inset-inline-start:216px}.ph4-bs3{width:52px;height:52px;inset-inline-start:216px;bottom:92px}}
@media (max-width:380px){.ph4-bpx{width:52px;height:52px;inset-inline-start:84px}.ph4-bkx{width:52px;height:52px;inset-inline-start:84px;bottom:92px}.ph4-bdg{width:52px;height:52px;inset-inline-start:84px;bottom:164px}.ph4-bmd{width:52px;height:52px;inset-inline-start:150px}.ph4-bult{width:62px;height:62px;inset-inline-start:148px;bottom:96px}.ph4-bhv{width:52px;height:52px;inset-inline-start:150px;bottom:176px}}
/* ===== v8: شريط الطاقة المستقل + زر الشحن + حالات الأزرار ===== */
#ph4energy{position:absolute;bottom:42px;left:50%;transform:translateX(-50%);width:min(460px,72vw);pointer-events:none;z-index:4}
@media (max-width:1200px){#ph4energy{width:max(180px,min(300px,calc(100vw - 640px)))}}
@media (pointer:coarse){#ph4energy{bottom:10px;width:min(300px,36vw)}}
@media (pointer:coarse) and (orientation:landscape){#ph4energy{width:min(210px,25vw)}}
@media (pointer:coarse) and (orientation:portrait){#ph4energy{bottom:auto;top:150px;width:min(420px,calc(100vw - 28px))}#ph4energy .en-charge{min-height:34px;font-size:13px}body:has(#ph4q[style*="block"]) #ph4energy{top:auto;bottom:236px}#ph4skip{bottom:auto!important;top:150px!important;inset-inline-start:auto!important;inset-inline-end:10px!important}}
#ph4energy .en-card{pointer-events:auto;padding:6px 10px;border-radius:16px;background:linear-gradient(160deg,rgba(8,16,40,.9),rgba(22,14,52,.86));border:1px solid rgba(110,190,255,.55);box-shadow:0 6px 22px rgba(0,0,0,.45)}
#ph4energy .en-row{display:flex;align-items:center;gap:8px}
#ph4energy .en-lab{font-weight:900;color:#8fd8ff;font-size:13px;white-space:nowrap}
#ph4energy .en-track{position:relative;flex:1;height:22px;border-radius:12px;background:rgba(2,6,20,.92);border:2px solid #4ea8ff;overflow:hidden;box-shadow:inset 0 0 8px rgba(0,0,0,.7)}
#ph4energy .en-track i{position:absolute;top:0;bottom:0;inset-inline-start:0;width:0%;background:linear-gradient(90deg,#36c5ff,#7d7bff,#c77dff);transition:width .35s ease}
#ph4energy .en-track i.gain{animation:ph4engain .9s ease}
@keyframes ph4engain{0%{filter:brightness(2.4) saturate(1.6)}100%{filter:none}}
#ph4energy .en-tick{position:absolute;top:0;bottom:0;width:2px;background:rgba(255,255,255,.6)}
#ph4energy .en-pct{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;color:#fff;text-shadow:0 1px 3px #000,0 0 6px #000}
#ph4energy .en-marks{position:relative;height:15px;margin-top:2px;font-size:10.5px;color:#b9c8f0}
#ph4energy .en-marks span{position:absolute;transform:translateX(50%);white-space:nowrap}
#ph4energy .en-charge{min-height:40px;margin-top:5px;width:100%;border-radius:12px;border:0;background:linear-gradient(135deg,#36c5ff,#7d7bff);color:#06102a;font:inherit;font-weight:900;font-size:14px;cursor:pointer}
#ph4energy .en-charge:active{transform:scale(.97)}
#ph4energy .en-charge.pulse{animation:ph4pulse 1s infinite}
@keyframes ph4pulse{0%,100%{box-shadow:0 0 0 0 rgba(125,123,255,.7)}50%{box-shadow:0 0 0 9px rgba(125,123,255,0)}}
.ph4-bpx.locked,.ph4-bkx.locked,.ph4-bdg.locked{opacity:.38;filter:grayscale(.9)}
.ph4-bpx .cdov,.ph4-bkx .cdov,.ph4-bdg .cdov{position:absolute;bottom:2px;font-size:10px;color:#ffd166;font-weight:900}
.ph4-bpx.cd,.ph4-bkx.cd,.ph4-bdg.cd,.ph4-ab.cd{opacity:.55}.ph4-ab span:not(.cdov){font-size:10px;line-height:1.05;max-width:56px;text-align:center}.ph4-tc button .cdov{position:static!important;line-height:1;margin-top:1px}@media (orientation:portrait){#ph4mini{top:182px;width:96px;height:68px}}
.ph4-bult.ready{box-shadow:0 0 0 3px rgba(255,209,102,.8),0 0 22px rgba(255,170,60,.8)}
/* ===== combat-feel: زر الصدّ + طاقة مصغّرة أثناء اللعب + رقم صحة العدو الكبير ===== */
#ph4guard{position:absolute;pointer-events:auto;width:60px;height:60px;border-radius:50%;border:2px solid rgba(120,220,255,.75);background:radial-gradient(circle at 40% 35%,rgba(20,70,110,.92),rgba(10,18,34,.9));color:#fff;font:inherit;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;flex-direction:column;line-height:1.2;bottom:176px;inset-inline-start:168px}
#ph4guard.on{border-color:#7fe3ff;box-shadow:0 0 0 3px rgba(127,227,255,.35),0 0 18px rgba(80,190,255,.6)}
#ph4guard.locked{opacity:.38;filter:grayscale(.9)}
#ph4guard .cdov{position:absolute;bottom:2px;font-size:10px;color:#ffd166;font-weight:900}
@media (max-width:380px){#ph4guard{width:52px;height:52px;bottom:164px;inset-inline-start:150px}}
#ph4energy.compact{width:min(300px,42vw);bottom:24px;opacity:.92}
#ph4energy.compact .en-card{padding:3px 8px;border-radius:12px}
#ph4energy.compact .en-track{height:12px;border-width:1px}
#ph4energy.compact .en-lab{font-size:11px}
#ph4energy.compact .en-pct{font-size:10.5px}
#ph4energy.compact .en-marks,#ph4energy.compact .en-charge{display:none}
#ph4energy.compact.low{width:min(340px,58vw)}
#ph4energy.compact.low .en-charge{display:block;min-height:30px;font-size:12px}
#ph4foehp{position:absolute;left:0;top:0;transform:translate(-50%,-100%);display:none;pointer-events:none;text-align:center;text-shadow:0 2px 8px #000,0 0 14px #000;z-index:5}
#ph4foehp b{display:block;font-size:clamp(30px,5.2vw,52px);font-weight:900;line-height:1;color:#fff;letter-spacing:-1px}
#ph4foehp b.hurt{color:#ff6b6b}
#ph4foehp small{display:block;font-size:11px;font-weight:800;color:#ffd166;margin-top:2px}
#ph4foehp .bar{width:104px;height:5px;margin:5px auto 0;border-radius:5px;background:rgba(0,0,0,.55);overflow:hidden;border:1px solid rgba(255,255,255,.35)}
#ph4foehp .bar i{display:block;height:100%;background:linear-gradient(90deg,#ff5d6c,#ffb454);transition:width .18s}
#ph4foehp .down{font-size:12px;font-weight:900;color:#7fe3ff}
/* ===== ترتيب أزرار اللمس على الهاتف: لا تتقاطع مع العصا ولا مع زر التخطي ===== */
@media (pointer:coarse) and (orientation:portrait){
  .ph4-top{flex-wrap:wrap;gap:6px}
  .ph4-hp{min-width:118px;flex:1 1 auto}
  .ph4-obj{order:3;flex:1 1 100%;max-width:none;font-size:12.5px}
  .ph4-btns{flex:0 0 auto}
  #ph4skip{bottom:auto!important;top:84px!important;inset-inline-end:8px!important;inset-inline-start:auto!important;font-size:12px;padding:6px 10px}
  .ph4-bpx,.ph4-bkx,.ph4-bdg,#ph4guard,.ph4-bs2,.ph4-bs3,.ph4-bult{width:52px!important;height:52px!important;font-size:11px!important}
  .ph4-bpx{bottom:14px!important;inset-inline-start:64px!important}
  .ph4-bkx{bottom:72px!important;inset-inline-start:64px!important}
  .ph4-bdg{bottom:130px!important;inset-inline-start:64px!important}
  .ph4-bmd{bottom:14px!important;inset-inline-start:120px!important}
  .ph4-bult{bottom:72px!important;inset-inline-start:120px!important}
  .ph4-bhv{bottom:130px!important;inset-inline-start:120px!important}
  #ph4guard{bottom:130px!important;inset-inline-start:120px!important}
  .ph4-bs2{bottom:14px!important;inset-inline-start:176px!important}
  .ph4-bs3{bottom:72px!important;inset-inline-start:176px!important}
  #ph4energy.compact{width:min(230px,52vw)!important}
}
body.ph4-on{overflow:hidden}
`;
  function injectCSS() { if (document.getElementById('ph4-css')) return; const s = document.createElement('style'); s.id = 'ph4-css'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------------- بناء المشهد ---------------- */
  function skyTexture(cols) {
    /* سماء متدرّجة حقيقية: قمة داكنة ← منتصف ← شريط أفق دافئ ← ما تحت الأفق، مع توهّج شمس قرب الأفق */
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 512);
    /* الشريط المرئي فوق خط الأفق هو الصفوف ~٢٠٠–٢٥٦ من ٥١٢، فيجب أن يقع التدرّج داخل هذا النطاق ليُرى فعلًا */
    g.addColorStop(0, cols[0]); g.addColorStop(.38, cols[0]); g.addColorStop(.465, cols[1]);
    g.addColorStop(.5, cols[2]); g.addColorStop(.56, cols[2]); g.addColorStop(.70, cols[1]); g.addColorStop(1, cols[0]);
    x.fillStyle = g; x.fillRect(0, 0, 256, 512);
    const sg = x.createRadialGradient(150, 232, 4, 150, 232, 130);
    sg.addColorStop(0, 'rgba(255,246,224,.95)'); sg.addColorStop(.35, 'rgba(255,214,150,.42)'); sg.addColorStop(1, 'rgba(255,190,120,0)');
    x.fillStyle = sg; x.fillRect(0, 0, 256, 512);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  async function loadMapGLB(id) {
    const f = PH4.files['map_' + id]; let buf = f || null;
    if (!buf) { const e = document.getElementById('batal-map-' + id); if (e) buf = Uint8Array.from(atob(e.textContent), c => c.charCodeAt(0)).buffer; }
    if (!buf) throw new Error('map ' + id + ' missing');
    return PH4.parseGLB(buf);
  }
  function setupLights(sc, mood) {
    sc.add(new T.HemisphereLight(mood === 'day' ? '#dfeaff' : '#ffd9b0', mood === 'day' ? '#6b7183' : '#5c5f70', mood === 'day' ? 1.7 : 1.45));
    const d = new T.DirectionalLight(mood === 'day' ? '#ffffff' : '#ffc890', mood === 'day' ? 2.1 : 1.8); d.position.set(-50, 70, 30); sc.add(d);
    const f = new T.DirectionalLight('#7aa0ff', .7); f.position.set(40, 30, -40); sc.add(f);
    /* إضاءة تعبئة تتبع الكاميرا: الشخصية لا تظهر سوداء مهما كان اتجاه الشمس */
    const fill = new T.DirectionalLight('#eaf2ff', 1.5); fill.position.set(0, 6, 0);
    const tgt = new T.Object3D(); sc.add(tgt); fill.target = tgt; sc.add(fill);
    sc.userData.fill = fill; sc.userData.fillTarget = tgt;
  }

  /* الجماهير: مجسّمات صغيرة موزّعة على المقاعد الحقيقية للاستاد */
  function buildCrowd(S, group, n) {
    let seats = null; group.traverse(o => { if (o.isMesh && o.material && /WOOD|SEAT/i.test(o.material.name || '')) seats = o; });
    const pts = []; if (seats) {
      const pos = seats.geometry.attributes.position, nor = seats.geometry.attributes.normal, mw = seats.matrixWorld, v = new V3(), grid = new Set();
      for (let i = 0; i < pos.count; i += 1) {
        if (nor && nor.getY(i) < .6) continue; v.fromBufferAttribute(pos, i).applyMatrix4(mw); if (v.y < .5) continue;
        const key = Math.round(v.x / .55) + '_' + Math.round(v.z / .55) + '_' + Math.round(v.y / .5); if (grid.has(key)) continue; grid.add(key); pts.push(v.clone());
      }
    }
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const N = Math.min(n, pts.length); const body = new T.CylinderGeometry(.2, .24, .55, 6); body.translate(0, .38, 0); const head = new T.SphereGeometry(.14, 6, 5); head.translate(0, .8, 0);
    const mB = new T.InstancedMesh(body, new T.MeshLambertMaterial({ color: '#ffffff' }), N), mH = new T.InstancedMesh(head, new T.MeshLambertMaterial({ color: '#ffffff' }), N);
    const cols = ['#d94242', '#2f63d6', '#f2c230', '#fafafa', '#3aa655', '#8e4bd1', '#e8793a', '#2a2a30'], skins = ['#e0b08a', '#c68a62', '#8d5a3c', '#f0c8a6'], c = new T.Color();
    const P = [];
    for (let i = 0; i < N; i++) { const p = pts[i]; c.set(cols[i % cols.length]); mB.setColorAt(i, c); c.set(skins[(i * 7) % skins.length]); mH.setColorAt(i, c); P.push({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-p.x * .35, -p.z) + rnd(-.3, .3), ph: rnd(0, 6.28), st: 0, fx: 0, fz: 0, k: 1, hide: Math.random() < .5 }); }
    mB.frustumCulled = mH.frustumCulled = false; S.scene.add(mB, mH);
    S.crowd = { mB, mH, P, mode: 'cheer', t: 0, acc: 0 };
    updateCrowd(S, 0, true);
  }
  const _o = new T.Object3D();
  function updateCrowd(S, dt, force) {
    const C = S.crowd; if (!C) return; C.acc += dt; if (!force && C.acc < .05) return; const step = C.acc; C.acc = 0; C.t += step;
    if (C.mode === 'sit' && C._stat === 'sit') return; C._stat = C.mode === 'sit' ? 'sit' : null;   /* الجمهور الجالس ثابت: لا إعادة حساب ولا رفع للـGPU */
    for (let i = 0; i < C.P.length; i++) {
      const p = C.P[i]; let y = p.y, sc = 1, sy = 1, rx = 0;
      if (C.mode === 'cheer') { const w = Math.abs(Math.sin(C.t * (3 + (i % 5) * .5) + p.ph)); y += w * .22; rx = 0; }
      else if (C.mode === 'sit') { sy = .6; y -= .06; }
      else if (C.mode === 'stand') { const dl = ((Math.abs(p.x) * .03 + Math.abs(p.z) * .02) % 1) * 1.1; const k = Math.min(1, Math.max(0, (C.t - (C.standT || 0) - dl) / .5)); const ks = k * k * (3 - 2 * k); sy = .6 + .4 * ks; y += (ks - 1) * .06 + ks * Math.abs(Math.sin(C.t * (4 + (i % 5) * .6) + p.ph)) * .16; }
      else if (C.mode === 'panic') {
        if (p.st === 0) { p.st = p.hide ? 1 : 2; p.fx = Math.sign(p.x) * rnd(.5, 1); p.fz = Math.sign(p.z) * rnd(.5, 1); p.k = 1; }
        if (p.st === 1) { sy = .55; y -= .05; } else { p.x += p.fx * step * 1.4; p.z += p.fz * step * 1.4; p.k = Math.max(0, p.k - step * .35); sc = p.k; y += Math.abs(Math.sin(C.t * 9 + p.ph)) * .12; }
      }
      _o.position.set(p.x, y, p.z); _o.rotation.set(rx, p.yaw, 0); _o.scale.set(sc, sc * sy, sc); _o.updateMatrix(); C.mB.setMatrixAt(i, _o.matrix); C.mH.setMatrixAt(i, _o.matrix);
    }
    C.mB.instanceMatrix.needsUpdate = true; C.mH.instanceMatrix.needsUpdate = true;
  }
  function crowdMode(S, m) { if (S.crowd) { S.crowd.mode = m; if (m === 'stand') S.crowd.standT = S.crowd.t; } auCrowd(m === 'panic' ? 'panic' : 'cheer'); }

  /* ===== كورة حديثة: باترن 32 لوح (12 خماسي + 20 سداسي) مرسوم على قماش 1024x512 + مادة بلمعة ===== */
  let _ballMat = null;
  function ballTexture() {
    const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.fillStyle = '#f6f7f4'; x.fillRect(0, 0, W, H);
    /* اتجاهات رؤوس الأيكوساهيدرون = مراكز الألواح السوداء */
    const T0 = (1 + Math.sqrt(5)) / 2, raw = [];
    for (const [a, b] of [[1, T0], [-1, T0], [1, -T0], [-1, -T0]]) raw.push([0, a, b], [a, b, 0], [b, 0, a]);
    const V = raw.map(v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; });
    const basis = V.map(v => {
      let t1 = [v[1] * 0 - v[2] * 1, v[2] * 0 - v[0] * 0, v[0] * 1 - v[1] * 0];   /* cross(v, up) */
      if (Math.hypot(t1[0], t1[1], t1[2]) < 1e-4) t1 = [1, 0, 0];
      const l1 = Math.hypot(t1[0], t1[1], t1[2]); t1 = [t1[0] / l1, t1[1] / l1, t1[2] / l1];
      const t2 = [v[1] * t1[2] - v[2] * t1[1], v[2] * t1[0] - v[0] * t1[2], v[0] * t1[1] - v[1] * t1[0]];
      return [t1, t2];
    });
    const R = .345, img = x.getImageData(0, 0, W, H), d = img.data;
    for (let py = 0; py < H; py++) {
      const th = (py + .5) / H * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let px = 0; px < W; px++) {
        const ph = (px + .5) / W * Math.PI * 2;
        const dx = st * Math.cos(ph), dy = ct, dz = st * Math.sin(ph);
        let col = null;
        for (let i = 0; i < 12; i++) {
          const v = V[i], dot = dx * v[0] + dy * v[1] + dz * v[2];
          if (dot < .93) continue;
          const ang = Math.acos(Math.min(1, dot)), b = basis[i];
          const az = Math.atan2(dx * b[1][0] + dy * b[1][1] + dz * b[1][2], dx * b[0][0] + dy * b[0][1] + dz * b[0][2]);
          const rr = R * (1 + .075 * Math.cos(5 * az));           /* شكل خماسي مش دايرة */
          if (ang < rr) { col = [26, 28, 30]; break; }
          if (ang < rr + .012) { col = [150, 152, 150]; break; }   /* خط اللحام */
        }
        const o = (py * W + px) * 4;
        if (col) { d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; }
        else {
          /* جلد خفيف الحبيبات بدل أبيض مسطح */
          const g = ((px * 37 + py * 91) % 7) - 3;
          d[o] = 244 + g; d[o + 1] = 245 + g; d[o + 2] = 242 + g;
        }
        d[o + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    const tx = new T.CanvasTexture(cv);
    try { tx.colorSpace = T.SRGBColorSpace; } catch (e) { }
    try { tx.anisotropy = 8; } catch (e) { }
    return tx;
  }
  function ballMaterial() {
    if (_ballMat) return _ballMat;
    const tx = ballTexture();
    const opt = { map: tx, roughness: .34, metalness: .04, envMapIntensity: 1.1 };
    _ballMat = T.MeshPhysicalMaterial ? new T.MeshPhysicalMaterial(Object.assign({ clearcoat: 1, clearcoatRoughness: .22, sheen: .25 }, opt)) : new T.MeshStandardMaterial(opt);
    return _ballMat;
  }
  PH4.ballTexture = ballTexture;

  /* لاعبو الكرة والكرة */
  function buildMatch(S) {
    const mk = (shirt, pants) => PH4.makePuppet({ h: 1.78, shirt, pants, hair: '#2b1b10', skin: ['#e0b08a', '#c68a62', '#8d5a3c'][Math.floor(Math.random() * 3)] });
    S.players = []; for (let i = 0; i < 12; i++) { const P = mk(i < 6 ? '#d93a3a' : '#2f6fe0', '#f5f5f5'); P.holder.position.set(rnd(-30, 30), 0.12, rnd(-18, 18)); P.yaw = rnd(0, 6.28); P.v = new V3(); P.tx = rnd(-30, 30); P.tz = rnd(-18, 18); S.scene.add(P.holder); S.players.push(P); }
    S.ball = new T.Mesh(new T.SphereGeometry(.22, 48, 32), ballMaterial()); S.ball.position.set(0, S.ground + .22, 0); S.ball.userData.vx = 0; S.ball.userData.vz = 0; S.scene.add(S.ball);
    /* ظل ناعم تحت الكورة — يثبتها على الأرض بدل ما تبان طايرة */
    const bs = new T.Mesh(new T.CircleGeometry(.24, 24), new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .3, depthWrite: false }));
    bs.rotation.x = -PI / 2; bs.position.set(0, S.ground + .012, 0); S.scene.add(bs); S.ballShadow = bs;
    S.matchOn = true;
  }
  function updateMatch(S, dt) {
    if (!S.players) return; const b = S.ball, B = S.map.bounds;
    for (const P of S.players) {
      if (P.fled) { const d = P.fleeTo; const dx = d.x - P.holder.position.x, dz = d.z - P.holder.position.z, L = Math.hypot(dx, dz); if (L > .6) { const sp = 6.5; P.holder.position.x += dx / L * sp * dt; P.holder.position.z += dz / L * sp * dt; P.yaw = Math.atan2(dx, dz); P.p.spd = 1.2; P.p.act = 'flee'; P.p.actT = 1; P.p.cheer = 0; } else { P.holder.visible = false; } }
      else {
        const dx = (S.matchOn ? b.position.x : P.tx) - P.holder.position.x, dz = (S.matchOn ? b.position.z : P.tz) - P.holder.position.z, L = Math.hypot(dx, dz) || 1; const sp = S.matchOn ? 5.2 : 0;
        if (L > 1.2) { P.holder.position.x += dx / L * sp * dt; P.holder.position.z += dz / L * sp * dt; P.yaw = Math.atan2(dx, dz); P.p.spd = sp ? .9 : 0; } else { P.p.spd = .2; if (S.matchOn && Math.random() < dt * 2) { b.userData.vx = rnd(-7, 7); b.userData.vz = rnd(-5, 5); } }
        P.p.cheer = 0;
      }
      P.holder.position.x = clamp(P.holder.position.x, B.x0 + 3, B.x1 - 3); P.holder.position.z = clamp(P.holder.position.z, B.z0 + 2, B.z1 - 2);
      P.holder.rotation.y = P.yaw; P.p.ph += dt * (6 + 5 * P.p.spd); PH4.applyPose(P);
    }
    if (S.matchOn) { b.userData.vx *= (1 - dt * 1.4); b.userData.vz *= (1 - dt * 1.4); b.position.x = clamp(b.position.x + b.userData.vx * dt, B.x0 + 2, B.x1 - 2); b.position.z = clamp(b.position.z + b.userData.vz * dt, B.z0 + 2, B.z1 - 2); b.rotation.x += b.userData.vz * dt * 2; b.rotation.z -= b.userData.vx * dt * 2; }
    if (S.ballShadow) { const bs = S.ballShadow, h = Math.max(0, b.position.y - (S.ground + .22)); bs.position.set(b.position.x, S.ground + .012, b.position.z); bs.material.opacity = clamp(.32 - h * .25, .06, .32); bs.scale.setScalar(clamp(1 - h * .5, .55, 1)); }
  }
  PH4._buildCrowd = buildCrowd; PH4._buildMatch = buildMatch; PH4._updateCrowd = updateCrowd; PH4._updateMatch = updateMatch; PH4._crowdMode = crowdMode;
  PH4._css = injectCSS; PH4._loadMapGLB = loadMapGLB; PH4._setupLights = setupLights; PH4._skyTexture = skyTexture; PH4._esc = esc; PH4._rnd = rnd; PH4._auInit = auInit; PH4._auCrowd = auCrowd; PH4._auBurst = auBurst; PH4._KEYS = KEYS; PH4._setS = s => { S = s; };
})();
