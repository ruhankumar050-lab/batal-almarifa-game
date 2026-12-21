
/* ============ جودة الرسومات التلقائية + تحميل النماذج عند الحاجة ============
   - 4 درجات: منخفض / متوسط / عالي / فائق، أو «تلقائي» يقيس الإطارات ويضبط الدرجة.
   - النماذج ثلاثية الأبعاد تُفكّ عند الحاجة فقط وتُحرَّر من الذاكرة بعد انتهاء استخدامها. */
(function () {
  'use strict';
  const LS = 'batal-q-mode', LSL = 'batal-q-last';
  const NAMES = ['منخفض', 'متوسط', 'عالي', 'فائق'];
  const TIERS = [
    /* res: مضاعف دقة الرسم، dpr: سقف كثافة البكسل، sh: حجم خريطة الظل (0 = بدون)، envSh: ظلال المباني/الزينة، pl: أقصى عدد أضواء نقطية، fx: كثافة المؤثرات، aa: تنعيم الحواف (يُطبَّق عند التشغيل) */
    { res: .5, dpr: 1, sh: 0, envSh: false, pl: 0, fx: .3, aa: false, minSize: 80 },
    { res: .8, dpr: 1.25, sh: 1024, envSh: false, pl: 1, fx: .65, aa: false, minSize: 18 },
    { res: 1, dpr: 1.5, sh: 2048, envSh: true, pl: 3, fx: 1, aa: true, minSize: 0 },
    { res: 1, dpr: 2, sh: 4096, envSh: true, pl: 99, fx: 1, aa: true, minSize: 0 }
  ];
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { } return null; }
  function guess() {
    const ua = navigator.userAgent || '', mobile = /Android|iPhone|iPad|Mobile/i.test(ua);
    const mem = navigator.deviceMemory || (mobile ? 3 : 8), cores = navigator.hardwareConcurrency || (mobile ? 4 : 8);
    let soft = false;
    try { const c = document.createElement('canvas'), gl = c.getContext('webgl'), e = gl && gl.getExtension('WEBGL_debug_renderer_info'); const r = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; soft = /swiftshader|llvmpipe|software|basic render/i.test(r); const lose = gl && gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); } catch (e) { }
    Q.soft = soft;
    if (soft || mem <= 2 || cores <= 2) return 0;
    if (mobile || mem <= 4 || cores <= 4) return 1;
    return 2;
  }
  const Q = { mode: ls(LS) || 'auto', tier: 1, base: 1, soft: false };
  if (!/^(auto|0|1|2|3)$/.test(Q.mode)) Q.mode = 'auto';
  const last = parseInt(ls(LSL), 10);
  Q.tier = Q.mode === 'auto' ? (last >= 0 && last <= 3 ? last : guess()) : parseInt(Q.mode, 10);
  Q.hist = [];
  window.BATAL_Q0 = { aa: TIERS[Q.tier].aa };           /* يُقرأ عند إنشاء الرسّام */
  window.BQ = Q;
  Q.label = () => (Q.mode === 'auto' ? 'تلقائي: ' : '') + NAMES[Q.tier];
  Q.fx = () => TIERS[Q.tier].fx;
  Q.params = () => TIERS[Q.tier];

  let scene = null, key = null, rendererRef = null, applied = -1, envSig = '', lastApply = 0;
  const roots = () => { const s = new Set(); try { for (const r of R3D.rigs.values()) if (r.root) s.add(r.root); } catch (e) { } return s; };
  function underRig(n, rs) { for (let o = n; o; o = o.parent) if (rs.has(o)) return true; return false; }

  function applyScene(force) {
    if (!scene || !R3D.renderer) return;
    const P = TIERS[Q.tier];
    R3D.qRes = P.res; R3D.qDprCap = P.dpr;
    R3D._w = -1;                                         /* يُعاد ضبط حجم الرسم في الإطار القادم */
    if (!key) scene.traverse(n => { if (!key && n.isDirectionalLight && n.castShadow) key = n; });
    if (key) {
      if (P.sh === 0) key.castShadow = false;
      else {
        const was = key.castShadow; key.castShadow = true;
        if (key.shadow.mapSize.x !== P.sh) { key.shadow.mapSize.set(P.sh, P.sh); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
        if (!was) { /* إعادة تفعيل الظل تتطلّب إعادة بناء البرامج */ }
      }
    }
    const rs = roots(); let pl = 0;
    let envG = null, best = 0;                           /* مجموعة البيئة = أكبر مجموعة في المشهد */
    for (const c of scene.children) if (c.isGroup && c.children.length > best && !rs.has(c)) { best = c.children.length; envG = c; }
    if (envG) envG.traverse(n => {
      if (!n.isMesh) return;
      if (n.userData.qsz == null) { try { const bb = new THREE.Box3().setFromObject(n), v = bb.getSize(new THREE.Vector3()); n.userData.qsz = Math.max(v.x, v.y, v.z); } catch (e) { n.userData.qsz = 999; } }
      const hide = n.userData.qsz < P.minSize;
      if (hide) { if (n.userData.qvis == null) n.userData.qvis = n.visible; n.visible = false; }
      else if (n.userData.qvis != null) { n.visible = n.userData.qvis; n.userData.qvis = null; }
    });
    scene.traverse(n => {
      if (n.isPointLight) { n.visible = pl < P.pl; if (n.visible) pl++; }
      else if (n.isMesh && !underRig(n, rs)) {
        if (n.userData.qcs == null) n.userData.qcs = n.castShadow;
        n.castShadow = P.envSh ? n.userData.qcs : false;
      }
    });
    applied = Q.tier; lastApply = performance.now();
  }
  Q.apply = function () { applyScene(true); };
  Q.dbg = () => { let cs = 0, meshes = 0, pl = 0, plv = 0; if (scene) scene.traverse(n => { if (n.isMesh) { meshes++; if (n.castShadow) cs++; } if (n.isPointLight) { pl++; if (n.visible) plv++; } }); return { hasScene: !!scene, hasKey: !!key, keyCast: key && key.castShadow, keyMap: key && key.shadow.mapSize.x, meshes, castMeshes: cs, pl, plv, applied }; };

  /* ربط مع حلقة الرسم الأصلية */
  function install() {
    if (!window.R3D || !R3D.glb) return setTimeout(install, 300);
    const pre = R3D.preRender;
    R3D.preRender = function (cam, sc, dt) {
      scene = sc;
      const sig = (sc.children.length) + '|' + R3D.envKey;
      if (applied !== Q.tier || (sig !== envSig && performance.now() - lastApply > 1000)) { envSig = sig; applyScene(); }
      if (pre) return pre.apply(this, arguments);
    };
    R3D.qHidePending = function (a, rig) {      /* لا تُظهر البديل الإجرائي بينما يُحمَّل المجسّم الحقيقي */
      const k = a.kind || (a.spec && a.spec.key), HG = R3D.glb;
      if (!HG.started[k] || HG.models[k] || HG.failed[k] || rig instanceof R3D.GlbRig) return false;
      rig._pt = rig._pt || performance.now();
      return performance.now() - rig._pt < 6000;
    };
    setInterval(sweep, 4000);
    /* نظام التخفيف القديم يعمل في وضع 2D فقط؛ في 3D نتولّى الضبط نحن حتى لا يتضاعف التخفيض */
    try { const KG = window.KnowledgeGame, QQ = KG && KG.Quality; if (QQ && !QQ._bq) { QQ._bq = 1; const t = QQ.tick; QQ.tick = function () { if (window.R3D && R3D.on && R3D.active3d) this.slow = 0; return t.apply(this, arguments); }; } } catch (e) { }
  }

  /* ===== تحرير النماذج غير المستخدمة ===== */
  const lastUse = {};
  function sweep() {
    const HG = R3D.glb, now = performance.now(), live = {};
    try {
      /* حلقة الرسم لا تعمل خارج شاشة اللعب فلا تُنظّف المجسّمات؛ ننظّفها هنا */
      for (const [a, r] of R3D.rigs) if (now - r.lastSeen > 8000) { try { r.dispose(); } catch (e) { } R3D.rigs.delete(a); }
      for (const r of R3D.rigs.values()) if (r instanceof R3D.GlbRig) live[r.kind] = true;
    } catch (e) { return; }
    for (const k of Object.keys(HG.models)) {
      if (live[k] || lastUse[k] == null) { lastUse[k] = now; continue; }
      if (now - lastUse[k] < 20000) continue;
      dropModel(k); delete lastUse[k];
      Q.released = (Q.released || 0) + 1;
    }
  }

  /* تغيّر الدرجة عبر الحد الأدنى يستلزم نسخة مجسّم مختلفة (خفيفة/عادية): نُسقط المحمَّل ليُعاد تحميله */
  function swapLod() {
    try {
      const HG = R3D.glb; if (!HG || !HG.lo) return;
      for (const k of Object.keys(HG.models)) if (!!HG.lo[k] !== (Q.tier <= 0)) { dropModel(k); }
    } catch (e) { }
  }
  function dropModel(k) {
    const HG = R3D.glb, M = HG.models[k]; if (!M) return; delete HG.models[k]; HG.started[k] = false;
    try {
      M.tpl.traverse(n => {
        if (n.geometry) n.geometry.dispose();
        if (n.skeleton) n.skeleton.dispose();
        const ms = n.material ? (Array.isArray(n.material) ? n.material : [n.material]) : [];
        for (const m of ms) { for (const p in m) { const v = m[p]; if (v && v.isTexture) v.dispose(); } m.dispose(); }
      });
    } catch (e) { }
  }

  /* ===== الضبط التلقائي ===== */
  let acc = 0, cnt = 0, lastT = 0, low = 0, high = 0, lastChange = performance.now(), lastDown = 0;
  const blockedUp = {}; let weak = 0;
  function toast(t) {
    try {
      let e = document.getElementById('bq-toast'); if (!e) { e = document.createElement('div'); e.id = 'bq-toast'; e.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99998;background:rgba(10,14,28,.88);color:#cfe3ff;font:600 13px system-ui;padding:6px 14px;border-radius:14px;pointer-events:none;transition:opacity .4s;direction:rtl'; document.body.appendChild(e); }
      e.textContent = t; e.style.opacity = 1; clearTimeout(e._t); e._t = setTimeout(() => { e.style.opacity = 0; }, 2600);
    } catch (e) { }
  }
  function setTier(t, why) {
    t = Math.max(0, Math.min(3, t)); if (t === Q.tier) return;
    Q.hist.push([Math.round(performance.now()), Q.tier, t, why]); if (Q.hist.length > 20) Q.hist.shift();
    Q.tier = t; lastChange = performance.now(); acc = cnt = low = high = 0;
    ls(LSL, String(t)); applyScene(true);
    swapLod();
    if (Q.mode === 'auto') toast('الجرافيكس (تلقائي): ' + NAMES[t]);
  }
  function fall2d(fps) {
    try {
      if (!(window.R3D && R3D.on)) return;
      Q.hist.push([Math.round(performance.now()), 0, -1, '2d fps ' + Math.round(fps)]); Q.fallback2d = true;
      R3D.setOn(false); ls(LSL, '0');
      toast('الجهاز لا يتحمّل العرض ثلاثي الأبعاد — تم التحويل إلى 2D لسلاسة أعلى. يمكنك العودة إلى 3D من الإعدادات (نمط العرض)');
    } catch (e) { }
  }
  Q.setMode = function (m) {
    Q.mode = String(m); if (!/^(auto|0|1|2|3)$/.test(Q.mode)) Q.mode = 'auto'; ls(LS, Q.mode);
    if (Q.mode === 'auto') { setTier(Q.tier, 'auto'); lastChange = performance.now(); }
    else { const t = parseInt(Q.mode, 10); if (t === Q.tier) applyScene(true); else setTier(t, 'manual'); }
    if (TIERS[Q.tier].aa !== window.BATAL_Q0.aa) toast('تنعيم الحواف يتغيّر بعد إعادة تحميل اللعبة');
  };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = now - lastT; lastT = now;
    if (Q.mode !== 'auto' || document.hidden) { acc = cnt = 0; return; }
    if (!(window.R3D && R3D.ok && R3D.on && R3D.active3d && R3D.rigs && R3D.rigs.size)) { acc = cnt = low = high = 0; return; }
    if (dt <= 0 || dt > 2000) { acc = cnt = 0; return; }   /* غياب طويل (تبديل تبويب) لا يُحتسب */
    { const HG = R3D.glb; for (const k in HG.started) if (HG.started[k] && !HG.models[k] && !HG.failed[k]) { acc = cnt = 0; return; } }   /* لا نحكم أثناء تحميل نموذج */
    if (now - lastChange < 2500) return;                  /* انتظر استقرار الدرجة الجديدة */
    acc += dt; cnt++;
    if (acc >= 1000) {
      const fps = cnt * 1000 / acc; Q.fps = fps; acc = cnt = 0;
      if (fps < 50) { low++; high = 0; } else if (fps >= 57) { high++; low = 0; } else { low = Math.max(0, low - 1); high = Math.max(0, high - 1); }
      if (Q.tier === 0) { if (fps < 28) { weak++; } else weak = 0; if (weak >= 8) { weak = 0; fall2d(fps); return; } } else weak = 0;
      if (low >= 3 && Q.tier > 0) { blockedUp[Q.tier] = now; lastDown = now; setTier(Q.tier - 1, 'fps ' + Math.round(fps)); }
      else if (high >= 12 && Q.tier < 3 && now - lastDown > 30000 && !(blockedUp[Q.tier + 1] && now - blockedUp[Q.tier + 1] < 120000)) { setTier(Q.tier + 1, 'fps ' + Math.round(fps)); }
    }
  }
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); });

  /* ===== واجهة الإعدادات ===== */
  Q.ctrlHTML = function () {
    const opts = [['auto', 'تلقائي (موصى به)'], ['0', 'منخفض'], ['1', 'متوسط'], ['2', 'عالي'], ['3', 'فائق']];
    return '<label>جودة الرسومات <select data-bq="mode">' + opts.map(o => '<option value="' + o[0] + '"' + (Q.mode === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>';
  };
  document.addEventListener('change', e => { const t = e.target; if (t && t.getAttribute && t.getAttribute('data-bq') === 'mode') Q.setMode(t.value); }, true);
  /* كمبيوتر بلا تسريع رسوميات (يعمل بالبرمجيات): ابدأ بـ2D واشرح كيف يُفعَّل التسريع */
  if (Q.soft && ls('batal_render_mode_33') == null) {
    ls('batal_render_mode_33', '2d');
    window.addEventListener('load', () => setTimeout(() => {
      try {
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;inset:auto 12px 12px 12px;z-index:99997;background:#101a33;color:#e8f0ff;border:1px solid #ffd166;border-radius:14px;padding:12px 14px;font:600 14px/1.7 system-ui;direction:rtl;max-width:520px;margin:auto';
        d.innerHTML = '⚠️ المتصفح يرسم بالبرمجيات (بدون كرت الشاشة) فاللعبة تعمل بوضع 2D الخفيف.<br>لتشغيل 3D بسلاسة: افتح إعدادات Edge ← النظام والأداء ← فعّل «استخدام تسريع الرسوميات عند توفره» ثم أعد تشغيل المتصفح.<br><button style="margin-top:6px;padding:4px 14px;border-radius:10px;border:0;background:#ffd166;font:700 13px system-ui">حسنًا</button>';
        d.querySelector('button').onclick = () => d.remove(); document.body.appendChild(d);
      } catch (e) { }
    }, 2500));
  }
  /* بعد تحميل كل الوحدات حتى لا تستبدل وحدة لاحقة نقطة الربط */
  if (document.readyState === 'complete') setTimeout(install, 100); else window.addEventListener('load', () => setTimeout(install, 100));
})();

/* ===================================================================
   نظام الإصابات المستمرة (المرحلة الثالثة) — يعمل في 2D و3D بنفس الشيفرة
   - الجروح تُحفظ على «مقطع» من هيكل الشخصية (رأس/جذع/ذراع/ساق) وتُرسم
     عبر worldPoint فتتبع الجسم أثناء الحركة والسقوط والدوران.
   - الدم رسومي كرتوني؛ اللون: أحمر | بنفسجي | بدون (من الإعدادات).
   =================================================================== */
(function () {
  "use strict";
  if (window.WFX) return;
  const PI = Math.PI, TAU = PI * 2;
  const WFX = window.WFX = { ver: '3.4-phase3', wmap: new WeakMap(), parts: [], stains: [], projById: Object.create(null), projOrder: [], stats: { wounds: 0, parts: 0 }, now: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clampf = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerpf = (a, b, t) => a + (b - a) * t;

  /* ---------- الألوان ---------- */
  const P_RED = { m: '#a80f1a', hi: '#d9313b', dk: '#5c0810', dry: '#3f070d' };
  const P_PURPLE = { m: '#7b32c4', hi: '#b070f0', dk: '#3d1670', dry: '#2a0f4d' };
  const P_VENOM = { m: '#3a1f78', hi: '#6d4cb8', dk: '#170a38', dry: '#10062a' };
  const P_DKP = { m: '#47208a', hi: '#7a4bc4', dk: '#1d0b40', dry: '#140730' };
  const P_GREEN = { m: '#1d6a1c', hi: '#52b03c', dk: '#0a3309', dry: '#072607' };
  WFX.mode = function () { try { const s = Settings.get(); return (s && s.blood) || 'red'; } catch (e) { return 'red'; } };
  WFX.pal = function (b) {
    const mode = WFX.mode(); if (mode === 'off') return null;
    const k = b && b.kind;
    if (k === 'hulk') return P_GREEN;
    if (k === 'venom') return P_VENOM;
    if (k === 'thanos' || k === 'joker') return P_DKP;
    if (mode === 'purple') return P_PURPLE;
    return P_RED;
  };

  /* ---------- مقاطع الجسم ---------- */
  const SEGS = ['head', 'torso', 'upF', 'foreF', 'upB', 'foreB', 'thighF', 'shinF', 'thighB', 'shinB'];
  function segGeom(a, J, seg) {
    const P = a.spec.prop, L = a.spec.lw || { up: 18, fore: 15, thigh: 23, shin: 16 };
    switch (seg) {
      case 'head': return { A: { x: J.head.x, y: J.head.y }, B: { x: J.head.x, y: J.head.y - 1 }, w: P.headR * .62, head: true };
      case 'torso': return { A: J.hip, B: J.chest, w: P.chestW * .26 };
      case 'upF': return { A: J.shF, B: { x: J.armF.jx, y: J.armF.jy }, w: (L.up || 18) * .42 };
      case 'foreF': return { A: { x: J.armF.jx, y: J.armF.jy }, B: { x: J.armF.ex, y: J.armF.ey }, w: (L.fore || 15) * .42 };
      case 'upB': return { A: J.shB, B: { x: J.armB.jx, y: J.armB.jy }, w: (L.up || 18) * .42 };
      case 'foreB': return { A: { x: J.armB.jx, y: J.armB.jy }, B: { x: J.armB.ex, y: J.armB.ey }, w: (L.fore || 15) * .42 };
      case 'thighF': return { A: J.hpF, B: { x: J.legF.jx, y: J.legF.jy }, w: (L.thigh || 23) * .42 };
      case 'shinF': return { A: { x: J.legF.jx, y: J.legF.jy }, B: { x: J.legF.ex, y: J.legF.ey }, w: (L.shin || 16) * .42 };
      case 'thighB': return { A: J.hpB, B: { x: J.legB.jx, y: J.legB.jy }, w: (L.thigh || 23) * .42 };
      default: return { A: { x: J.legB.jx, y: J.legB.jy }, B: { x: J.legB.ex, y: J.legB.ey }, w: (L.shin || 16) * .42 };
    }
  }
  /* نقطة محلية + اتجاه المقطع بالإحداثيات العالمية */
  function woundWorld(a, J, w) {
    const g = segGeom(a, J, w.seg);
    let dx = g.B.x - g.A.x, dy = g.B.y - g.A.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    let nx = -dy, ny = dx; if (nx < 0) { nx = -nx; ny = -ny; }          /* العمود نحو الأمام */
    const lx = g.A.x + (g.B.x - g.A.x) * w.u + nx * g.w * w.v + (w.lx || 0), ly = g.A.y + (g.B.y - g.A.y) * w.u + ny * g.w * w.v + (w.ly || 0);
    const p = worldPoint(a, { x: lx, y: ly });
    const p2 = worldPoint(a, { x: lx + dx * 10, y: ly + dy * 10 });
    return { x: p.x, y: p.y, ang: Math.atan2(p2.y - p.y, p2.x - p.x), g: g };
  }
  WFX.woundWorld = woundWorld;

  /* ---------- تخزين الجروح لكل شخصية ---------- */
  function store(a) { let s = WFX.wmap.get(a); if (!s) { s = { list: [], lastHp: a.hp, hits: 0, seed: Math.random() * 1000 }; WFX.wmap.set(a, s); } return s; }
  WFX.store = store;
  WFX.clear = function (a) { const s = WFX.wmap.get(a); if (s) { s.list.length = 0; } };
  const CAP = 30, CAP_STUCK = 8;
  function addWound(a, w) {
    const s = store(a);
    w.t0 = WFX.now; w.id = ++WFX.stats.wounds;
    /* لا تتكدس الجروح فوق بعضها: ازح الجديد إن اقترب من جرح موجود في نفس المقطع */
    for (let tries = 0; tries < 5; tries++) {
      const near = s.list.some(o => o.seg === w.seg && Math.abs(o.u - w.u) < .1 && Math.abs(o.v - w.v) < .35 && !o.stuck === !w.stuck);
      if (!near) break; w.u = clampf(w.u + rnd(-.3, .3), .08, .92); w.v = clampf(w.v + rnd(-.5, .5), -.8, .8);
    }
    s.list.push(w);
    const stuck = s.list.filter(o => o.stuck);
    if (stuck.length > CAP_STUCK) { const old = stuck[0]; s.list.splice(s.list.indexOf(old), 1); }
    while (s.list.length > CAP) { const i = s.list.findIndex(o => !o.stuck && !o.major); s.list.splice(i < 0 ? 0 : i, 1); }
    return w;
  }
  WFX.add = addWound;

  /* ---------- جسيمات الدم والشرر والدخان ---------- */
  function part(o) { if (WFX.parts.length > 260) WFX.parts.shift(); o.t = 0; WFX.parts.push(o); return o; }
  WFX.spray = function (x, y, dirX, n, pal, o) {
    if (!pal) return; o = o || {};
    n = Math.min(n, 26); const sp = o.speed || 260;
    for (let i = 0; i < n; i++) {
      const ang = Math.atan2(rnd(-.9, .4), dirX >= 0 ? 1 : -1) + rnd(-.55, .55);
      const v = rnd(.35, 1) * sp;
      part({ k: 'drop', x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: Math.cos(ang) * v * (o.wide ? 1.3 : 1), vy: Math.sin(ang) * v - 40, g: 1250, life: rnd(.45, 1.1), size: rnd(1.6, 3.8) * (o.sz || 1), col: Math.random() < .3 ? pal.hi : pal.m, dk: pal.dk, gy: o.gy });
    }
  };
  WFX.smoke = function (x, y, n, o) {
    o = o || {};
    for (let i = 0; i < n; i++) part({ k: 'smoke', x: x + rnd(-3, 3), y: y, vx: rnd(-12, 12), vy: rnd(-46, -20), g: -8, life: rnd(.7, 1.4), size: rnd(4, 8) * (o.sz || 1), col: o.col || '#3b3f48' });
  };
  WFX.sparks = function (x, y, n, col, o) {
    o = o || {};
    for (let i = 0; i < n; i++) { const a2 = rnd(0, TAU), v = rnd(80, 300) * (o.sp || 1); part({ k: 'spark', x: x, y: y, vx: Math.cos(a2) * v, vy: Math.sin(a2) * v - 60, g: 900, life: rnd(.18, .45), size: rnd(1.2, 2.6), col: col || '#ffd27a' }); }
  };
  function stain(x, y, r, pal) {
    if (!pal) return;
    if (WFX.stains.length > 90) WFX.stains.shift();
    WFX.stains.push({ x: x, y: y, r: r, col: pal.dk, col2: pal.m, t: 0, rot: rnd(0, PI) });
  }
  WFX.stain = stain;
  WFX.updateParts = function (dt) {
    WFX.now += dt;
    const P = WFX.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt;
      if (p.t >= p.life) { P.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'mask') { p.rot = (p.rot || 0) + (p.vr || 0) * dt; if (p.y >= p.gy && p.vy > 0) { p.y = p.gy; p.vy = -p.vy * .3; p.vx *= .5; p.vr *= .4; if (Math.abs(p.vy) < 40) { p.vy = 0; p.g = 0; p.vx = 0; p.vr = 0; } } continue; }
      if (p.k === 'drop' && p.gy != null && p.y >= p.gy && p.vy > 0) {
        if (p.pal !== null) stain(p.x, p.gy + rnd(-2, 3), p.size * rnd(1.6, 2.6), p.pal || P_RED_REF(p));
        P.splice(i, 1); continue;
      }
    }
    for (const s of WFX.stains) s.t += dt;
    /* آثار الدم على الأرض تبهت ببطء شديد جدًا */
    if (WFX.stains.length > 70) WFX.stains.splice(0, WFX.stains.length - 70);
  };
  function P_RED_REF(p) { for (const q of [P_RED, P_PURPLE, P_VENOM, P_DKP, P_GREEN]) if (p.dk === q.dk) return q; return P_RED; }

  WFX.drawParts = function (ctx) {
    const P = WFX.parts; if (!P.length) return;
    ctx.save();
    for (let i = 0; i < P.length; i++) {
      const p = P[i], k = p.t / p.life;
      if (p.k === 'drop') {
        ctx.globalAlpha = .96 * (1 - k * .35);
        const sp = Math.hypot(p.vx, p.vy) || 1, len = Math.min(p.size * 2.4, sp * .018), r = p.size;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
        const gg = ctx.createRadialGradient(-r * .35, -r * .35, r * .1, 0, 0, r * 1.5 + len * .3); gg.addColorStop(0, p.col); gg.addColorStop(.55, p.col); gg.addColorStop(1, p.dk || '#200');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(0, 0, r + len * .3, r, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(-r * .3, -r * .38, r * .32, r * .2, -.4, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (p.k === 'smoke') {
        ctx.globalAlpha = (1 - k) * .34; ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + k * 1.6), 0, TAU); ctx.fill();
      } else if (p.k === 'spark') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = p.col; ctx.lineWidth = p.size; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .025, p.y - p.vy * .025); ctx.stroke();
      } else if (p.k === 'mask') {
        ctx.globalAlpha = Math.min(1, (p.life - p.t) / 3); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
        const r = p.size; ctx.fillStyle = p.col; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.1, 0, Math.PI * .1, Math.PI * 1.9); ctx.lineTo(r * .2, r * .2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = p.lens || '#fff'; ctx.beginPath(); ctx.ellipse(r * .25, -r * .2, r * .3, r * .17, .3, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.k === 'chunk') {
        ctx.globalAlpha = 1 - k * k; ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((p.rot || 0) + p.t * (p.vr || 0));
        ctx.fillRect(-p.size, -p.size * .7, p.size * 2, p.size * 1.4); ctx.restore();
      }
    }
    ctx.restore();
  };
  WFX.drawStains = function (ctx) {
    const S = WFX.stains; if (!S.length) return;
    ctx.save();
    for (let i = 0; i < S.length; i++) {
      const s = S[i], grow = Math.min(1, s.t / .6), fade = clampf(1 - (s.t - 40) / 60, .35, 1);
      ctx.globalAlpha = .82 * fade;
      const pg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * grow); pg.addColorStop(0, s.col2); pg.addColorStop(.7, s.col2); pg.addColorStop(1, s.col);
      ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * grow, s.r * grow * .32, s.rot * .1, 0, TAU); ctx.fill();
      ctx.globalAlpha = .55 * fade; ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.ellipse(s.x + s.r * .12, s.y, s.r * grow * .6, s.r * grow * .18, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = .38 * fade; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(s.x - s.r * .25 * grow, s.y - s.r * .06 * grow, s.r * grow * .22, s.r * grow * .045, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  };

  /* ---------- رسم الجروح ---------- */
  const clothCol = (a) => (a.spec && a.spec.pal && a.spec.pal.suit) || '#444';
  function drip(ctx, w, pal, u, now) {
    if (!pal || !w.bleed) return;
    const age = now - w.t0, grow = Math.min(1, age / (3 + w.bleed * 6));
    const len = Math.min(34 * u, (10 + w.bleed * 40) * grow * u * (w.dl || 1));
    if (len < 1.5) return;
    const fresh = age < (6 + w.bleed * 18);
    ctx.save();
    const lw = (1.8 + w.bleed * 1.6) * u, ex = (w.dx || 0) * len * .12;
    const dg = ctx.createLinearGradient(-lw, 0, lw, 0); dg.addColorStop(0, pal.dk); dg.addColorStop(.35, fresh ? pal.hi : pal.m); dg.addColorStop(1, pal.dk);
    ctx.strokeStyle = fresh ? dg : pal.dry; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, len); ctx.stroke();
    const br = (1.5 + w.bleed * 1.3) * u, bg = ctx.createRadialGradient(ex - br * .3, len - br * .3, br * .1, ex, len, br * 1.4); bg.addColorStop(0, fresh ? pal.hi : pal.m); bg.addColorStop(1, pal.dk);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(ex, len, br, 0, TAU); ctx.fill();
    if (fresh) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(ex - br * .35, len - br * .4, br * .28, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function ring(ctx, r, c1, c2) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, c1); g.addColorStop(.62, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  }
  function drawOne(ctx, a, J, w, pal, u, now) {
    const q = woundWorld(a, J, w);
    const age = now - w.t0;
    ctx.save(); ctx.translate(q.x, q.y);
    if (w.seg === 'head' && WFX.face3dOn && WFX.face3dOn(a)) { ctx.restore(); return; }
    if (WFX.mesh3d && WFX.mesh3d(a) && (w.kind === 'hole' || w.kind === 'bullet' || w.kind === 'burn')) { if (w.kind === 'bullet') drip(ctx, w, pal, u, now); ctx.restore(); return; }
    const al = a.alpha != null ? a.alpha : 1; if (al < 1) ctx.globalAlpha = al;
    switch (w.kind) {
      case 'bullet': {
        const r = 2.3 * u * (w.sz || 1);
        if (pal) { ctx.fillStyle = pal.m; ctx.beginPath(); ctx.arc(0, 0, r * 2, 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = 'rgba(40,40,46,.7)'; ctx.beginPath(); ctx.arc(0, 0, r * 1.8, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#0b0809'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        if (w.metal) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.arc(0, 0, r * 1.7, -2.6, -.6); ctx.stroke(); }
        drip(ctx, w, pal, u, now); break;
      }
      case 'rip': case 'brk': {
        const ang = q.ang + (w.rot || 0); ctx.rotate(ang);
        const L = (w.len || 24) * u * Math.min(1, .5 + age * 6), H = (w.h || 11) * u * Math.min(1, .5 + age * 6);
        const sd = (i) => { const x = Math.sin((w.id || 1) * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
        const N = 11, pts = [];
        for (let i = 0; i < N; i++) { const t = i / N * TAU, rr = .62 + sd(i) * .5; pts.push([Math.cos(t) * L * .5 * rr * (i % 2 ? 1 : 1.12), Math.sin(t) * H * .5 * rr * (i % 2 ? .85 : 1.15)]); }
        const poly = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < N; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };
        if (w.kind === 'rip') {
          const skin = (a.spec && (a.spec.skin || (a.spec.pal && a.spec.pal.skin))) || '#d9a681';
          poly(); ctx.fillStyle = skin; ctx.fill();
          ctx.save(); poly(); ctx.clip();
          const g = ctx.createLinearGradient(0, -H * .5, 0, H * .5); g.addColorStop(0, 'rgba(60,20,20,.5)'); g.addColorStop(.5, 'rgba(60,20,20,0)'); g.addColorStop(1, 'rgba(60,20,20,.35)');
          ctx.fillStyle = g; ctx.fillRect(-L, -H, L * 2, H * 2);
          if (pal) { for (let i = 0; i < 3; i++) { const yy = (i - 1) * H * .26; ctx.strokeStyle = pal.m; ctx.lineWidth = 1.5 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-L * .42, yy + sd(20 + i) * 3 * u); ctx.quadraticCurveTo(0, yy + 2.5 * u, L * .42, yy - sd(30 + i) * 3 * u); ctx.stroke(); ctx.strokeStyle = pal.dk; ctx.lineWidth = .6 * u; ctx.stroke(); } }
          ctx.restore();
          ctx.lineJoin = 'round'; poly(); ctx.strokeStyle = 'rgba(15,8,10,.8)'; ctx.lineWidth = 1.1 * u; ctx.stroke();
          const cc = (a.spec && a.spec.pal && a.spec.pal.suitLo) || '#222', ch = (a.spec && a.spec.pal && a.spec.pal.suitHi) || '#888';
          for (let i = 0; i < N; i += 2) { const p0 = pts[i], p1 = pts[(i + 1) % N], mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, ox = mx * 1.35 + (sd(40 + i) - .5) * 3 * u, oy = my * 1.5 + (sd(50 + i) - .5) * 3 * u; ctx.fillStyle = cc; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(ox, oy); ctx.lineTo(p1[0], p1[1]); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ch; ctx.lineWidth = .5 * u; ctx.stroke(); }
        } else {
          poly(); ctx.fillStyle = '#10131a'; ctx.fill();
          ctx.save(); poly(); ctx.clip();
          if (pal) { for (let i = 0; i < 2; i++) { const yy = (i - .5) * H * .4; ctx.strokeStyle = pal.m; ctx.lineWidth = 1.6 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-L * .4, yy); ctx.quadraticCurveTo(0, yy + 3 * u, L * .4, yy - 2 * u); ctx.stroke(); } }
          ctx.restore();
          ctx.lineJoin = 'miter'; poly(); ctx.strokeStyle = 'rgba(205,212,225,.8)'; ctx.lineWidth = 1.0 * u; ctx.stroke();
          ctx.strokeStyle = 'rgba(215,222,235,.38)'; ctx.lineWidth = .6 * u;
          for (let i = 0; i < 3; i++) { const p0 = pts[(i * 3) % N], k = 1.2 + sd(60 + i) * .5; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p0[0] * k, p0[1] * k + (sd(70 + i) - .5) * 4 * u); ctx.stroke(); }
          ctx.fillStyle = (a.spec && a.spec.pal && a.spec.pal.suitLo) || '#522'; ctx.strokeStyle = 'rgba(210,216,228,.7)'; ctx.lineWidth = .6 * u;
          for (let i = 1; i < N; i += 3) { const p0 = pts[i], p1 = pts[(i + 1) % N]; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p0[0] * 1.5 + 2 * u, p0[1] * 1.7); ctx.lineTo(p1[0], p1[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        }
        ctx.rotate(-ang); drip(ctx, w, pal, u, now); break;
      }
      case 'scuff': {
        ctx.rotate(q.ang + (w.rot || 0));
        const n = w.n || 5, len = (w.len || 26) * u, metal = !!(a.spec && a.spec.metal);
        for (let i = 0; i < n; i++) {
          const sd = Math.sin((w.id || 1) * 9.13 + i * 31.7) * 9999, f = sd - Math.floor(sd), oy = (f - .5) * 11 * u, ox = (f * 7 - 3) * u, L = len * (.4 + f * .7);
          ctx.lineCap = 'round';
          ctx.strokeStyle = metal ? 'rgba(235,240,250,.6)' : 'rgba(0,0,0,.38)'; ctx.lineWidth = .9 * u; ctx.beginPath(); ctx.moveTo(ox - L / 2, oy); ctx.lineTo(ox + L / 2, oy + (f - .5) * 3 * u); ctx.stroke();
          if (metal) { ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = .5 * u; ctx.beginPath(); ctx.moveTo(ox - L / 2, oy + 1.2 * u); ctx.lineTo(ox + L / 2, oy + 1.2 * u + (f - .5) * 3 * u); ctx.stroke(); }
          else if (pal && w.blood && i === 1) { ctx.strokeStyle = pal.m; ctx.lineWidth = .9 * u; ctx.beginPath(); ctx.moveTo(ox - L / 2, oy + 2 * u); ctx.lineTo(ox + L / 2, oy + 2 * u); ctx.stroke(); }
        }
        break;
      }
      case 'scratch': case 'claw': {
        ctx.rotate(q.ang + (w.rot || 0));
        const n = w.n || 1, len = (w.len || 24) * u, gap = 4.2 * u;
        for (let i = 0; i < n; i++) {
          const oy = (i - (n - 1) / 2) * gap, ox = (i % 2) * 2 * u;
          if (pal) { ctx.strokeStyle = pal.m; ctx.lineWidth = (w.thin ? .95 : 2.1) * u; } else { ctx.strokeStyle = 'rgba(30,25,25,.75)'; ctx.lineWidth = (w.thin ? .8 : 1.8) * u; }
          ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-len / 2 + ox, oy); ctx.quadraticCurveTo(0, oy + 2.5 * u, len / 2 + ox, oy - 1 * u); ctx.stroke();
          ctx.strokeStyle = pal ? pal.dk : 'rgba(0,0,0,.6)'; ctx.lineWidth = (w.thin ? .35 : .8) * u; ctx.stroke();
        }
        ctx.rotate(-(q.ang + (w.rot || 0)));
        drip(ctx, w, pal, u, now); break;
      }
      case 'slash': {
        ctx.rotate(q.ang + (w.rot || 0.5));
        const len = (w.len || 44) * u, wd = (w.wd || 3.4) * u;
        /* تمزق في القماش: حواف مسننة تظهر لونًا أفتح */
        ctx.fillStyle = 'rgba(8,6,8,.55)'; ctx.beginPath(); ctx.moveTo(-len / 2, 0);
        for (let i = 0; i <= 8; i++) { const x = -len / 2 + len * i / 8; ctx.lineTo(x, -wd * (1 - Math.abs(i - 4) / 4) - (i % 2) * 1.2 * u); }
        for (let i = 8; i >= 0; i--) { const x = -len / 2 + len * i / 8; ctx.lineTo(x, wd * (1 - Math.abs(i - 4) / 4) + (i % 2) * 1.2 * u); }
        ctx.closePath(); ctx.fill();
        if (pal) { ctx.strokeStyle = pal.m; ctx.lineWidth = 2.4 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-len / 2 + 2 * u, 0); ctx.quadraticCurveTo(0, 1.6 * u, len / 2 - 2 * u, 0); ctx.stroke(); }
        ctx.rotate(-(q.ang + (w.rot || .5)));
        drip(ctx, w, pal, u, now); break;
      }
      case 'pierce': {
        const r = (w.r || 4.6) * u;
        if (pal) { const g = ctx.createRadialGradient(0, 0, r * .3, 0, 0, r * 2.6); g.addColorStop(0, pal.dk); g.addColorStop(.5, pal.m); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2.6, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#080506'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.25, q.ang, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = .8 * u; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 1.4, q.ang, 0, TAU); ctx.stroke();
        drip(ctx, w, pal, u, now); break;
      }
      case 'hole': {
        const r = (w.r || 10) * u * Math.min(1, .35 + age * 3);
        /* هالة محروقة ثم فجوة داكنة بحافة جمرية خفيفة */
        const g = ctx.createRadialGradient(0, 0, r * .5, 0, 0, r * 1.9); g.addColorStop(0, 'rgba(20,12,10,.9)'); g.addColorStop(.55, 'rgba(48,26,18,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#050304'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.08, .3, 0, TAU); ctx.fill();
        const glow = Math.max(0, 1 - age / 7) * (.7 + .3 * Math.sin(now * 17 + w.id));
        if (glow > .02) { ctx.strokeStyle = 'rgba(255,140,40,' + (.8 * glow) + ')'; ctx.lineWidth = 1.8 * u; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.02, r * 1.1, .3, 0, TAU); ctx.stroke(); }
        if (w.flame && age < 9) { ctx.fillStyle = 'rgba(255,170,60,' + (.55 * (1 - age / 9)) + ')'; const fh = (5 + 3 * Math.sin(now * 23 + w.id)) * u; ctx.beginPath(); ctx.moveTo(-r * .35, -r * .5); ctx.quadraticCurveTo(0, -r * .5 - fh * 1.6, r * .35, -r * .5); ctx.closePath(); ctx.fill(); }
        if (pal && w.bleed) { ctx.save(); drip(ctx, w, pal, u, now); ctx.restore(); }
        break;
      }
      case 'burn': {
        const r = (w.r || 9) * u;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(10,6,6,.85)'); g.addColorStop(.6, 'rgba(34,22,18,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
        const glow = Math.max(0, 1 - age / 3.2); if (glow > .02) { ctx.fillStyle = 'rgba(255,120,30,' + (.5 * glow) + ')'; ctx.beginPath(); ctx.arc(0, 0, r * .55, 0, TAU); ctx.fill(); }
        break;
      }
      case 'bruise': {
        const r = (w.r || 11) * u;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(92,44,130,.62)'); g.addColorStop(.6, 'rgba(70,40,110,.38)'); g.addColorStop(1, 'rgba(60,30,90,0)');
        ctx.fillStyle = g; ctx.rotate(q.ang); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * .85, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(190,150,110,.18)'; ctx.beginPath(); ctx.ellipse(r * .1, -r * .1, r * .6, r * .35, 0, 0, TAU); ctx.fill();
        break;
      }
      case 'tear': {
        ctx.rotate(q.ang + (w.rot || .3));
        const len = (w.len || 20) * u;
        ctx.fillStyle = 'rgba(14,10,12,.7)'; ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(-len * .1, -3 * u); ctx.lineTo(len * .1, 1 * u); ctx.lineTo(len / 2, -2 * u); ctx.lineTo(len * .15, 3 * u); ctx.lineTo(-len * .2, 2 * u); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(235,225,205,.5)'; ctx.lineWidth = .8 * u; ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(-len * .1, -3 * u); ctx.lineTo(len * .1, 1 * u); ctx.lineTo(len / 2, -2 * u); ctx.stroke();
        break;
      }
      case 'web': {
        const r = (w.r || 13) * u;
        ctx.strokeStyle = 'rgba(245,250,255,.85)'; ctx.lineWidth = 1.1 * u;
        for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + (w.rot || 0); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r); ctx.stroke(); }
        for (let k = 1; k <= 3; k++) { ctx.beginPath(); for (let i = 0; i <= 7; i++) { const t = i / 7 * TAU + (w.rot || 0), rr = r * k / 3 * (1 - .12 * (i % 2)); i ? ctx.lineTo(Math.cos(t) * rr, Math.sin(t) * rr) : ctx.moveTo(Math.cos(t) * rr, Math.sin(t) * rr); } ctx.closePath(); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(0, 0, 2.2 * u, 0, TAU); ctx.fill();
        break;
      }
      case 'dent': {
        const r = (w.r || 8) * u;
        ctx.rotate(q.ang);
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .8, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .8, 0, 3.4, 5.9); ctx.stroke();
        break;
      }
      case 'arrow': case 'star': case 'knife': case 'batarang': case 'lance': case 'card': {
        stuckDraw(ctx, a, w, q, u, now, age); break;
      }
    }
    ctx.restore();
  }
  /* المقذوفات المثبتة: بارزة من الجسم عند نقطة الإصابة وتتبعه */
  function stuckDraw(ctx, a, w, q, u, now, age) {
    const f = a.facing || 1;
    let dx = (w.ox || 0) * f, dy = w.oy || 0;                        /* اتجاه الخروج من الجسم (عالميًا) */
    const settle = Math.max(0, 1 - age / .35); const wob = Math.sin(age * 55) * .09 * settle;
    const ang = Math.atan2(dy, dx) + wob;
    ctx.rotate(ang);
    if (w.kind === 'arrow') {
      const L = 36 * u * (w.sz || 1);
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 2.1 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(L, 0); ctx.stroke();
      ctx.strokeStyle = '#b8864e'; ctx.lineWidth = .7 * u; ctx.beginPath(); ctx.moveTo(1, -.5 * u); ctx.lineTo(L, -.5 * u); ctx.stroke();
      ctx.fillStyle = w.fl || '#f3efe4';
      for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(L - 10 * u, 0); ctx.lineTo(L + 2 * u, s * 4.2 * u); ctx.lineTo(L - 2 * u, s * 1.2 * u); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#c2352d'; ctx.beginPath(); ctx.moveTo(L - 6 * u, 0); ctx.lineTo(L, 3 * u); ctx.lineTo(L - 3 * u, 0); ctx.lineTo(L, -3 * u); ctx.closePath(); ctx.fill();
    } else if (w.kind === 'lance') {
      const L = 56 * u;
      ctx.strokeStyle = '#6d4520'; ctx.lineWidth = 3.2 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(L, 0); ctx.stroke();
      ctx.fillStyle = '#b9c4d2'; ctx.beginPath(); ctx.moveTo(L, -3.4 * u); ctx.lineTo(L + 9 * u, 0); ctx.lineTo(L, 3.4 * u); ctx.closePath(); ctx.fill();
    } else if (w.kind === 'star') {
      ctx.fillStyle = '#c9d0da'; ctx.strokeStyle = '#2a2f38'; ctx.lineWidth = .9 * u;
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3.2 * u : 8.5 * u, t = i * PI / 4; i ? ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r) : ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, 0, 1.6 * u, 0, TAU); ctx.fill();
    } else if (w.kind === 'card') {
      ctx.fillStyle = '#f7f3ea'; ctx.strokeStyle = '#2a2230'; ctx.lineWidth = .8 * u;
      ctx.beginPath(); ctx.rect(0, -6 * u, 11 * u, 12 * u); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c4162f'; ctx.beginPath(); ctx.moveTo(6 * u, -2.6 * u); ctx.lineTo(8.6 * u, 0); ctx.lineTo(6 * u, 2.8 * u); ctx.lineTo(3.4 * u, 0); ctx.closePath(); ctx.fill();
    } else if (w.kind === 'batarang') {
      ctx.fillStyle = '#20252e'; ctx.strokeStyle = '#8b94a3'; ctx.lineWidth = .8 * u;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6 * u, -9 * u); ctx.lineTo(11 * u, -3 * u); ctx.lineTo(14 * u, 0); ctx.lineTo(11 * u, 3 * u); ctx.lineTo(6 * u, 9 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else { /* خنجر */
      const L = 22 * u;
      ctx.fillStyle = '#4a2b17'; ctx.fillRect(6 * u, -2.4 * u, 14 * u, 4.8 * u);
      ctx.fillStyle = '#cfa349'; ctx.fillRect(4.4 * u, -5.4 * u, 2.4 * u, 10.8 * u);
      ctx.fillStyle = '#d6dde8'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5 * u, -3 * u); ctx.lineTo(5 * u, 3 * u); ctx.closePath(); ctx.fill();
    }
    ctx.rotate(-ang);
    /* بقعة صغيرة حول نقطة الدخول */
    const pal = WFX.pal(a); if (pal && w.kind !== 'star') { ctx.fillStyle = pal.m; ctx.globalAlpha = (ctx.globalAlpha || 1) * .8; ctx.beginPath(); ctx.arc(0, 0, 3 * u, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  }

  /* يُستدعى لكل شخصية عند رسمها: الجروح فوق الجسم */
  WFX.drawActor = function (ctx, a) {
    const s = WFX.wmap.get(a); if (!s || !s.list.length) return;
    let J; try { J = joints(a.spec, a.pose); } catch (e) { return; }
    const pal = WFX.pal(a), u = (a.scale || 1) * Math.max(.7, (a.spec.prop.chestW || 55) / 55) * (a.spec.worldScale ? 1 : 1);
    const now = WFX.now;
    const STUCK = { arrow: 1, star: 1, knife: 1, batarang: 1, lance: 1, card: 1 };
    let clipOk = false, m = null, bx = 0, by = 0, bw = 0, bh = 0;
    try {
      if (typeof drawActor === 'function' && ctx.getTransform && !a._ghost && (a.alpha == null || a.alpha > .02)) {
        m = ctx.getTransform(); const cv = ctx.canvas, sc = a.scale || 1;
        const xs = [a.x - 190 * sc, a.x + 190 * sc], ys = [a.y - (a.hover || 0) - 340 * sc, a.y + 60 * sc];
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const X of xs) for (const Y of ys) { const dx = m.a * X + m.c * Y + m.e, dy = m.b * X + m.d * Y + m.f; x0 = Math.min(x0, dx); x1 = Math.max(x1, dx); y0 = Math.min(y0, dy); y1 = Math.max(y1, dy); }
        bx = Math.max(0, Math.floor(x0)); by = Math.max(0, Math.floor(y0)); bw = Math.min(cv.width, Math.ceil(x1)) - bx; bh = Math.min(cv.height, Math.ceil(y1)) - by;
        if (bw > 8 && bh > 8) {
          if (!WFX._off || WFX._off.width !== cv.width || WFX._off.height !== cv.height) { WFX._off = document.createElement('canvas'); WFX._sil = document.createElement('canvas'); WFX._off.width = WFX._sil.width = cv.width; WFX._off.height = WFX._sil.height = cv.height; }
          clipOk = true;
        }
      }
    } catch (e) { clipOk = false; }
    if (!clipOk) { for (let i = 0; i < s.list.length; i++) { try { drawOne(ctx, a, J, s.list[i], pal, u, now); } catch (e) { s.list.splice(i--, 1); } } return; }
    const oc = WFX._off.getContext('2d'), sc2 = WFX._sil.getContext('2d');
    oc.setTransform(1, 0, 0, 1, 0, 0); oc.clearRect(bx, by, bw, bh); oc.globalCompositeOperation = 'source-over'; oc.globalAlpha = 1; oc.setTransform(m);
    for (let i = 0; i < s.list.length; i++) { if (STUCK[s.list[i].kind]) continue; try { drawOne(oc, a, J, s.list[i], pal, u, now); } catch (e) { s.list.splice(i--, 1); } }
    if (a._maskOff && WFX.drawFace && !(WFX.face3dOn && WFX.face3dOn(a))) { try { WFX.drawFace(oc, a, J, pal, u); } catch (e) { } }
    /* قصّ الجروح على شكل الجسم: لا شيء يخرج عن الجسم */
    sc2.setTransform(1, 0, 0, 1, 0, 0); sc2.clearRect(bx, by, bw, bh); sc2.globalCompositeOperation = 'source-over'; sc2.globalAlpha = 1; sc2.setTransform(m);
    try { drawActor(sc2, a); } catch (e) { }
    sc2.setTransform(1, 0, 0, 1, 0, 0); sc2.globalCompositeOperation = 'source-in'; sc2.fillStyle = '#000'; sc2.fillRect(bx, by, bw, bh); sc2.globalCompositeOperation = 'source-over';
    const dil = 3; for (const o of [[dil, 0], [-dil, 0], [0, dil], [0, -dil]]) sc2.drawImage(WFX._sil, bx, by, bw, bh, bx + o[0], by + o[1], bw, bh);
    oc.setTransform(1, 0, 0, 1, 0, 0); oc.globalCompositeOperation = 'destination-in'; oc.drawImage(WFX._sil, bx, by, bw, bh, bx, by, bw, bh); oc.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(WFX._off, bx, by, bw, bh, bx, by, bw, bh); ctx.restore();
    for (let i = 0; i < s.list.length; i++) { if (!STUCK[s.list[i].kind]) continue; try { drawOne(ctx, a, J, s.list[i], pal, u, now); } catch (e) { s.list.splice(i--, 1); } }
  };
  /* دخان وجمر خفيف يستمر من الفجوات والحروق */
  WFX.emitAmbient = function (dt) {
    if (WFX._amb == null) WFX._amb = 0; WFX._amb -= dt; if (WFX._amb > 0) return; WFX._amb = .16;
    const acts = (typeof Arena !== 'undefined' && Arena.active && Arena.actors) ? Arena.actors : [Game.hero, Game.enemy];
    for (const a of acts) {
      if (!a) continue; const s = WFX.wmap.get(a); if (!s || !s.list.length) continue;
      let J; try { J = joints(a.spec, a.pose); } catch (e) { continue; }
      for (const w of s.list) {
        const age = WFX.now - w.t0;
        if (w.kind === 'brk' && age < 30 && Math.random() < .1) { const q2 = woundWorld(a, J, w); WFX.sparks(q2.x, q2.y, 2, '#ffd27a', { sp: .6 }); }
        if ((w.kind === 'hole' && age < 14) || (w.kind === 'burn' && age < 4 && w.smoke)) {
          if (Math.random() < (w.kind === 'hole' ? .6 : .35)) { const q = woundWorld(a, J, w); WFX.smoke(q.x, q.y - 2, 1, { sz: (a.scale || 1) * .8, col: age < 5 ? '#4a4e58' : '#6b707c' }); }
        }
        if (w.bleed && WFX.pal(a) && Math.random() < .12 * w.bleed && age < 5 + w.bleed * 14) {
          const q = woundWorld(a, J, w); const len = (14 + w.bleed * 62) * Math.min(1, age / (3 + w.bleed * 6)) * (a.scale || 1);
          part({ k: 'drop', x: q.x, y: q.y + len, vx: rnd(-6, 6), vy: 20, g: 1100, life: 1.2, size: rnd(1.6, 2.6), col: WFX.pal(a).m, gy: a.ground != null ? a.ground : a.y, pal: WFX.pal(a) });
        }
      }
    }
  };
})();

/* ===================================================================
   ربط نظام الجروح بالقتال: تصنيف الضربة → موضع على الجسم → جرح مستمر
   =================================================================== */
(function () {
  "use strict";
  const W = window.WFX; if (!W || W._hooked) return; W._hooked = true;
  const rnd = (a, b) => a + Math.random() * (b - a), PI = Math.PI;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  /* ---- سجل المقذوفات: لمعرفة نوع ما أصاب الهدف وزاويته ---- */
  const _sp = Proj.spawn;
  Proj.spawn = function (o) {
    const p = _sp.apply(this, arguments);
    try { if (p && p.impactId) { W.projById[p.impactId] = p; W.projOrder.push(p.impactId); if (W.projOrder.length > 90) delete W.projById[W.projOrder.shift()]; } } catch (e) { }
    return p;
  };

  /* ---- تصنيف الإصابة ---- */
  const HIST = { salah: 'sword', qutuz: 'sword', tariq: 'sword', baybars: 'spear', tashfin: 'spear', osman: 'axe', alparslan: 'bow', mehmed: 'mace' };
  function classify(a, b, t, e, proj) {
    const atk = t.atk || {}, ak = String(atk.key || ''), ult = !!atk.ultimate, k = a.kind;
    const ty = String(e.type || ''), pt = proj ? String(proj.type || '') : '';
    const pw = Number.isFinite(e.power) ? e.power : .5;
    const heavy = pw >= 1.2 || ult;
    if (k === 'pistol' || k === 'rifle') return { kind: 'bullet', sz: k === 'rifle' ? 1.1 : 1, bleed: .45 };
    if (k === 'knife') return { kind: 'scratch', n: 1, len: 22, bleed: .35 };
    if (pt === 'arrow') return { kind: 'arrow', bleed: .5 };
    if (k === 'joker') { if (pt === 'paper' || /card/i.test(ak)) return { kind: 'card', bleed: .4 }; if (pt === 'tracer' || /gun/i.test(ak)) return { kind: 'bullet', sz: 1, bleed: .5 }; if (/acid|explosive|teeth|jackBox/i.test(ak)) return { kind: 'burn', r: 12, smoke: true, bleed: 0 }; if (/knife|blade|smoke/i.test(ak)) return { kind: 'slash', len: 34, bleed: .6 }; }
    if (pt === 'star' || /star|shuriken/i.test(ak)) return { kind: 'star', bleed: .4 };
    if (pt === 'batarang' || (k === 'batman' && /batarang/i.test(ak))) return { kind: 'batarang', bleed: .35 };
    if (pt === 'lance' || pt === 'spear') return { kind: 'lance', bleed: .6 };
    if (pt === 'web' || pt === 'webdark' || (/web/i.test(ak) && (k === 'spider' || k === 'black') && !/kick|Swing|Zip/i.test(ak))) return { kind: 'web' };
    if (pt === 'bomb' || k === 'goblin') return { kind: 'burn', r: 13, smoke: true, bleed: 0, tear: true };
    const hist = HIST[k];
    if (k === 'mehmed') return { kind: 'shatter', r: heavy ? 21 : 16, cracks: heavy ? 8 : 6, bleed: .45, deep: true };
    if (hist) {
      const sfx = ak.replace(new RegExp('^' + k), '');
      if (hist === 'bow') { if (/Throw|Grapple|KickCombo/.test(sfx)) return { kind: 'bruise', r: 12 }; return { kind: 'arrow', bleed: .5 }; }
      if (/Throw|Grapple|SpinKick|ShieldJuggle/.test(sfx)) return { kind: 'bruise', r: 12 };
      if (hist === 'mace') {
        if (ult || /Special|Ranged/.test(sfx)) return { kind: 'hole', r: ult || /Special/.test(sfx) ? 18 : 14, cannon: true, bleed: .6 };
        return { kind: 'bruise', r: heavy ? 15 : 11, dent: true, bleed: heavy ? .25 : 0 };
      }
      if (/Ranged/.test(sfx)) return hist === 'spear' ? { kind: 'lance', bleed: .6 } : { kind: 'knife', bleed: .5 };
      if (hist === 'axe') return { kind: 'slash', len: heavy || /Heavy|Special|Aerial/.test(sfx) ? 54 : 40, wd: 4.4, bleed: heavy ? .9 : .6, deep: true };
      if (ult) return { kind: 'pierce', bleed: .95, deep: true };
      if (/Heavy|Critical|Special|Aerial|Lance|Thrust|Pull/.test(sfx)) return { kind: 'pierce', bleed: .9, deep: true, spear: hist === 'spear' };
      if (hist === 'spear') return { kind: 'pierce', bleed: .55, light: true, spear: true };
      return { kind: 'slash', len: 38, bleed: .55 };
    }
    switch (k) {
      case 'superman': if (ult || /heat/i.test(ak)) return { kind: 'hole', r: ult ? 16 : 13, laser: true, bleed: 0, flame: true }; if (/freeze/i.test(ak)) return { kind: 'bruise', r: 12, frost: true }; return { kind: 'bruise', r: heavy ? 14 : 10 };
      case 'thor': if (ult) return { kind: 'hole', r: 15, bolt: true, bleed: 0, flame: true }; if (/lightning|storm/i.test(ak)) return { kind: 'scratch', n: 2, len: 30, bleed: .35, burn: true }; return { kind: 'bruise', r: 13, dent: true };
      case 'thanos': if (/sword/i.test(ak)) return { kind: 'slash', len: 56, wd: 4.6, bleed: .95, deep: true }; if (/snap/i.test(ak)) return { kind: 'burn', r: 13, smoke: true }; if (/moon/i.test(ak)) return { kind: 'bruise', r: 18, dent: true, bleed: .3 }; if (/power|convergence/.test(ak)) return { kind: 'hole', r: 13, laser: true, bleed: 0 }; if (/space|reality|mind|time|soul/.test(ak)) return { kind: 'burn', r: 11, smoke: true }; return { kind: 'bruise', r: 14, dent: true, bleed: .2 };
      case 'ironman': if (/unibeam/.test(ak)) return { kind: 'hole', r: 11, laser: true, bleed: 0 }; if (/armoredPunch|flightRam/.test(ak)) return { kind: 'bruise', r: 12, dent: true }; return { kind: 'burn', r: 10, smoke: true };
      case 'hulk': if (/rockThrow/.test(ak) || ult) return { kind: 'claw', n: 3, len: 34, bleed: .6, tear: true, lip: true, organized: true }; return { kind: 'bruise', r: heavy ? 16 : 12, tear: !!heavy, bleed: heavy ? .25 : 0, lip: heavy };
      case 'venom': if (/bite/i.test(ak)) return { kind: 'pierce', bleed: .8, light: true, deep: true }; if (/lash|cross|coil|claw|barrage|spike/i.test(ak)) return { kind: 'claw', n: 3, len: 30, bleed: .6, ooze: true }; return { kind: 'bruise', r: 13, bleed: .25 };
      case 'spider': case 'black': if (/dark|shot/i.test(ak)) return { kind: 'scratch', n: 2, len: 26, bleed: .35 }; if (ult) return { kind: 'web' }; return { kind: 'bruise', r: heavy ? 12 : 9 };
      case 'captain': return { kind: 'bruise', r: 11, dent: true };
      case 'batman': return { kind: 'bruise', r: 10 };
      case 'doom': if (/blast/.test(ak)) return { kind: 'burn', r: 11, smoke: true }; return { kind: 'bruise', r: 13, dent: true };
      case 'flash': if (/lightning/.test(ak)) return { kind: 'burn', r: 9, smoke: false }; return { kind: 'bruise', r: 10 };
      case 'joker': return { kind: 'scratch', n: 2, len: 22, bleed: .4 };
      case 'magneto': return { kind: 'scratch', n: 1, len: 20, bleed: .3 };
    }
    return pw >= 1.1 ? { kind: 'bruise', r: 12 } : { kind: 'scratch', n: 1, len: 18, bleed: .3 };
  }
  W.classify = classify;

  /* ---- اختيار موضع الإصابة على الجسم ---- */
  function pickZone(a, b, t, e, proj, c) {
    const P = b.spec.prop, ak = String((t.atk && t.atk.key) || '') + ' ' + String((t.atk && t.atk.name) || '');
    const front = (!proj) ? 1 : ((proj.vx * (b.facing || 1)) < 0 ? 1 : -1);   /* الرصاصة القادمة من الأمام */
    const H = (P.hip + P.torso + P.neck + P.headR * 2) * (b.scale || 1);
    let seg, u = rnd(.25, .8), v = front * rnd(.2, .7);
    if (proj && Number.isFinite(proj.y)) {
      const fr = (b.y - (b.hover || 0) - proj.y) / H;
      if (fr > .86) { seg = 'head'; u = .5; v = front * rnd(.2, .8); }
      else if (fr > .5) { seg = Math.random() < .22 ? pick(['upF', 'upB']) : 'torso'; u = seg === 'torso' ? .45 + (fr - .5) * 1.1 : rnd(.25, .7); }
      else if (fr > .3) { seg = Math.random() < .3 ? 'torso' : pick(['thighF', 'thighB']); u = seg === 'torso' ? rnd(.1, .4) : rnd(.25, .8); }
      else { seg = pick(['shinF', 'shinB']); u = rnd(.2, .8); }
    } else {
      if (/uppercut|head|crown/i.test(ak)) { if (Math.random() < .6) { seg = 'head'; u = .5; } }
      else if (/lowKick|sweep|roll|knee|low/i.test(ak)) { seg = pick(['thighF', 'thighB', 'shinF', 'shinB']); u = rnd(.3, .8); }
      else if (/kick|dash|flightDash/i.test(ak) && Math.random() < .5) { seg = pick(['torso', 'thighF', 'upF']); }
      if (!seg) {
        const r = Math.random();
        if (c.kind === 'hole' || c.kind === 'pierce') { seg = 'torso'; u = rnd(.3, .75); }
        else if (r < .5) { seg = 'torso'; u = rnd(.25, .85); }
        else if (r < .62) { seg = 'head'; u = .5; }
        else if (r < .82) { seg = pick(['upF', 'foreF', 'upB', 'foreB']); u = rnd(.2, .8); }
        else { seg = pick(['thighF', 'shinF', 'thighB', 'shinB']); u = rnd(.2, .8); }
      }
    }
    if (c.kind === 'hole' || c.kind === 'pierce') { if (seg !== 'torso' && seg !== 'head') { seg = 'torso'; u = rnd(.3, .75); } }
    if (seg === 'head') { u = .5; }
    return { seg: seg, u: u, v: v, front: front };
  }

  /* ---- إنشاء الجرح عند كل إصابة فعلية ---- */
  /* تهشّم الجسم: شروخ + شظايا تتطاير بقوة عند موضع ضربة بلطة السلطان */
  function shatterFx(b, q, out, pw, sc, pal) {
    try {
      const cols = ['#fff1c4', '#e9d9a8', '#cfd6e0', (b.spec && b.spec.skin) || '#d9ab84', (pal && (pal.suit || pal.skin)) || '#7a1428', '#3a2a22'];
      const n = Math.round(22 + pw * 10);
      for (let i = 0; i < n; i++) {
        const sp = rnd(160, 760) * (.75 + pw * .3);
        Fx.spawn('shard', q.x + rnd(-6, 6), q.y + rnd(-6, 6), { vx: out * sp * rnd(.45, 1) + rnd(-170, 170), vy: rnd(-640, -40), life: rnd(.55, 1.25), size: rnd(2.4, 7.5) * sc, col: cols[i % cols.length], rot: rnd(0, 6.2), vr: rnd(-16, 16), grav: 1500, drag: .2, layer: 1 });
      }
      Fx.spawn('shock', q.x, q.y, { life: .36, size: 82 * sc, col: 'rgba(255,226,150,.75)', layer: 1 });
      Fx.spawn('glow', q.x, q.y, { life: .3, size: 120 * sc, col: '#ffe08a', layer: 1 });
      try { Cam.shakeBy(9 + pw * 8); Cam.flashBy(.09, '#ffe9b0'); } catch (er) { }
    } catch (er) { }
  }
  function onHit(t, e, dmg) {
    const a = t.attacker, b = t.target; if (!a || !b || !b.spec) return;
    if (b._noWound) return;
    const proj = e.impactId && W.projById[e.impactId];
    try { if (W.onHitExtra) W.onHitExtra(t, e, a, b, Number.isFinite(e.power) ? e.power : .5); } catch (er) { }
    const c = classify(a, b, t, e, proj); if (!c) return;
    const pal = W.pal(b), pw = Number.isFinite(e.power) ? e.power : .5;
    const st = W.store(b); st.hits++; st.lastHp = b.hp;
    const z = pickZone(a, b, t, e, proj, c);
    const dirX = Math.sign(b.x - a.x) || a.facing || 1;
    const metalBody = !!(b.spec.metal) && z.seg !== 'head';
    const sc = b.scale || 1, gy = b.ground != null ? b.ground : b.y;
    const mk = (kind, o) => W.add(b, Object.assign({ kind: kind, seg: z.seg, u: z.u, v: z.v, bleed: 0 }, o));
    const bleed = (metalBody && !c.deep) ? 0 : (c.bleed || 0) * (b.hp <= 0 ? 1 : 1);
    let w = null;
    switch (c.kind) {
      case 'bullet': w = mk('bullet', { sz: c.sz, bleed: bleed, dx: rnd(-1, 1), metal: metalBody }); break;
      case 'scratch': case 'claw': w = mk(c.kind, { n: Math.min(2, c.n || 1), len: Math.min(c.len || 20, 26) * .62, u: .3 + (z.u == null ? .5 : Math.max(0, Math.min(1, z.u))) * .4, v: .3 + (z.v == null ? .5 : Math.max(0, Math.min(1, z.v))) * .4, bleed: bleed * .6, rot: c.organized ? .5 : rnd(-.7, .7), dx: rnd(-1, 1) }); break;
      case 'slash': w = mk('slash', { len: Math.min(c.len || 30, 34) * .7, u: .3 + Math.max(0, Math.min(1, z.u == null ? .5 : z.u)) * .4, wd: c.wd, bleed: bleed, rot: rnd(-.9, .9), dx: rnd(-1, 1), major: !!c.deep }); break;
      case 'pierce': {
        w = mk('pierce', { r: c.light ? 3.6 : 5.2, bleed: bleed, v: -dirX * .7, dx: rnd(-1, 1), major: true, entry: true });
        mk('pierce', { r: c.light ? 3.4 : 5.0, bleed: bleed * .9, v: dirX * .7, u: w.u, dx: rnd(-1, 1), major: true, exit: true });
        break;
      }
      case 'hole': {
        w = mk('hole', { r: c.r, bleed: pal && !c.laser ? (c.bleed || 0) : 0, flame: !!c.flame, v: z.front * .5, major: true });
        break;
      }
      case 'shatter': {
        w = mk('hole', { r: c.r, bleed: bleed * .6, v: z.front * .5, major: true });
        const nC = c.cracks || 6;
        for (let ci = 0; ci < nC; ci++) mk('scratch', { n: 1, len: rnd(16, 34), u: clampU((z.u == null ? .5 : z.u) + rnd(-.2, .2)), v: (z.v == null ? 0 : z.v) + rnd(-.3, .3), bleed: 0, rot: ci / nC * 6.283 + rnd(-.3, .3), dx: rnd(-1, 1) });
        mk('dent', { r: c.r * .85, u: z.u, v: z.v });
        break;
      }
      case 'burn': w = mk('burn', { r: c.r, smoke: !!c.smoke }); break;
      case 'bruise': w = mk('bruise', { r: c.r }); if (c.dent || metalBody) mk('dent', { r: (c.r || 10) * .6, u: z.u, v: z.v }); break;
      case 'web': w = mk('web', { r: rnd(11, 16), rot: rnd(0, 6) }); break;
      case 'arrow': case 'star': case 'knife': case 'batarang': case 'lance': case 'card': {
        let ox = 1, oy = -.3;
        if (proj && (proj.vx || proj.vy)) { const L = Math.hypot(proj.vx, proj.vy) || 1; ox = -proj.vx / L * (b.facing || 1); oy = -proj.vy / L; }
        else { ox = -dirX * (b.facing || 1) * 1; oy = rnd(-.5, .1); }
        w = mk(c.kind, { stuck: true, ox: ox, oy: oy, bleed: bleed, dx: rnd(-1, 1), sz: rnd(.9, 1.1), v: z.front * rnd(.2, .5) });
        break;
      }
    }
    if (c.tear) mk('tear', { len: rnd(16, 26), rot: rnd(-.8, .8), u: clampU(z.u + rnd(-.2, .2)), v: z.v });
    if (c.lip && pal) { W.add(b, { kind: 'bullet', seg: 'head', u: .5, v: 0, lx: 7, ly: 5, sz: .55, bleed: .5, dx: .2, tiny: true }); }
    if (!w) return;
    /* رذاذ الدم/الشرر عند نقطة الإصابة */
    let J; try { J = joints(b.spec, b.pose); } catch (er) { return; }
    const q = W.woundWorld(b, J, w);
    const out = (c.kind === 'pierce' || c.kind === 'hole') ? -dirX : dirX;     /* الخروج يكون عكس الضربة */
    const big = c.deep || c.kind === 'hole' || pw > 1.2;
    if (c.kind === 'shatter') shatterFx(b, q, dirX, pw, sc, pal);
    if (pal && c.kind !== 'web' && c.kind !== 'burn' && !(c.laser && !c.deep) && !(metalBody && !c.deep)) {
      W.spray(q.x, q.y, out, Math.round((c.kind === 'bullet' ? 5 : c.kind === 'arrow' || c.kind === 'star' ? 6 : 8) + pw * 6 + (big ? 8 : 0)), pal, { speed: 180 + pw * 160, gy: gy, wide: big, sz: sc });
      if (c.kind === 'pierce') W.spray(q.x, q.y, -out, 10, pal, { speed: 260, gy: gy, sz: sc });
    }
    if (metalBody || c.kind === 'burn' || c.laser || c.bolt || c.cannon || c.kind === 'hole') W.sparks(q.x, q.y, 6 + Math.round(pw * 4), c.bolt ? '#bfe4ff' : '#ffd27a');
    if (c.kind === 'hole' || c.smoke) W.smoke(q.x, q.y, 4, { sz: sc });
    if (c.kind === 'pierce') W.addFx(b, { k: 'tip', t0: W.now, life: .7, seg: z.seg, u: w.u, dir: dirX, spear: !!c.spear });
    /* ضحايا عاديون: ركبة ثم سقوط على البطن عند الفجوات */
    if (c.kind === 'hole' && (b.hp <= 0 || b.defeated) && !b.hero && !b.boss) { /* التنفيذ في Reaction.kill عبر العلم */ }
  }
  function clampU(u) { return u < .08 ? .08 : u > .92 ? .92 : u; }

  /* مؤثرات عابرة (طرف سيف يخترق الجسم ...) */
  W.fx = [];
  W.addFx = function (a, o) { o.a = a; W.fx.push(o); if (W.fx.length > 30) W.fx.shift(); };
  function drawFx(ctx, a) {
    if (!W.fx.length) return;
    const now = W.now; let J = null;
    for (const f of W.fx) {
      if (f.a !== a) continue; const age = now - f.t0; if (age > f.life) continue;
      if (!J) { try { J = joints(a.spec, a.pose); } catch (e) { return; } }
      if (f.k === 'tip') {
        const sc = (a.scale || 1), d = f.dir || 1;
        const E = W.woundWorld(a, J, { seg: f.seg, u: f.u, v: -d * .7 }), X = W.woundWorld(a, J, { seg: f.seg, u: f.u, v: d * .7 });
        const k = age / f.life; let t;                                    /* 0 = خارج الجسم، 1 = الطرف بعد الظهر */
        if (k < .25) t = k / .25; else if (k < .62) t = 1; else t = 1 - (k - .62) / .38;
        const ex = X.x + d * 26 * sc, ey = X.y;                            /* طرف النصل بعد الخروج */
        const sx = E.x - d * 74 * sc, sy = E.y - 3 * sc;                    /* نقطة خلف نقطة الدخول (جهة المهاجم) */
        const tipx = sx + (ex - sx) * t, tipy = sy + (ey - sy) * t;
        const bx = Math.atan2(tipy - sy, tipx - sx);
        ctx.save(); ctx.globalAlpha = Math.min(1, 1.4 - k * .6);
        const bw = f.spear ? 3.2 * sc : 4.6 * sc;
        /* النصل */
        const g = ctx.createLinearGradient(0, -bw, 0, bw); g.addColorStop(0, '#fbfdff'); g.addColorStop(.5, '#aab6c6'); g.addColorStop(1, '#5b6676');
        ctx.translate(sx, sy); ctx.rotate(bx); const L = Math.hypot(tipx - sx, tipy - sy);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -bw); ctx.lineTo(L - bw * 2.2, -bw); ctx.lineTo(L, 0); ctx.lineTo(L - bw * 2.2, bw); ctx.lineTo(0, bw); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(20,24,32,.8)'; ctx.lineWidth = .8; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(4, -bw * .25); ctx.lineTo(L - bw * 2.4, -bw * .25); ctx.stroke();
        /* الجزء داخل الجسم مغطّى بالدم */
        const pal = W.pal(a); if (pal) { const inside = Math.max(0, Math.min(L, L - Math.hypot(E.x - sx, E.y - sy))); const a0 = Math.hypot(E.x - sx, E.y - sy); if (L > a0) { ctx.fillStyle = pal.m; ctx.globalAlpha *= .85; ctx.fillRect(a0, -bw * .9, L - a0 - bw * 1.6, bw * 1.8); } }
        ctx.restore();
        /* بقع الدم حول الدخول والخروج */
        if (pal) { for (const P0 of [E, X]) { ctx.save(); ctx.globalAlpha = Math.min(1, k * 4) * (1 - Math.max(0, k - .75) * 2); const gr = ctx.createRadialGradient(P0.x, P0.y, 1, P0.x, P0.y, 15 * sc); gr.addColorStop(0, pal.dk); gr.addColorStop(.55, pal.m); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(P0.x, P0.y, 15 * sc, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } }
        if (!f.sprayed && t >= 1) { f.sprayed = 1; if (pal) { W.spray(X.x, X.y, d, 14, pal, { speed: 300, gy: a.ground, wide: true, sz: sc }); W.spray(E.x, E.y, -d, 6, pal, { speed: 180, gy: a.ground, sz: sc }); } }
      }
    }
    for (let i = W.fx.length - 1; i >= 0; i--) if (now - W.fx[i].t0 > W.fx[i].life + .2) W.fx.splice(i, 1);
  }

  /* ---- Combat.hit: التقاط كل إصابة فعلية ---- */
  const _hit = Combat.hit;
  Combat.hit = function (t, e) {
    const b = t && t.target;
    let holeKill = false;
    try { if (b && e && e.impactId && !(t.hits && t.hits.has(e.impactId))) { const pr = e.impactId && W.projById[e.impactId]; const cc = classify(t.attacker, b, t, e, pr); holeKill = !!(cc && cc.kind === 'hole'); } } catch (er) { }
    b && (b._holeKill = holeKill);
    const dmg = _hit.apply(this, arguments);
    if (b) { if (holeKill && dmg > 0 && b.hp > 0 && !b.defeated) { b._pain = { t: 0, dur: 1.7 }; b.poseT = P('crouch', { headT: .45 }); b.rate = 10; } b._holeKill = false; }
    try { if (dmg > 0 && b) onHit(t, e, dmg); } catch (er) { if (window.console) console.warn('WFX.onHit', er); }
    return dmg;
  };

  /* ---- ضحية عادية تُصاب بفجوة: ركبة → سقوط على البطن ---- */
  const _kill = Reaction.kill;
  Reaction.kill = function (a, o) {
    const hole = !!a._holeKill && !a.defeated && !(HUM_BOSSES && HUM_BOSSES[a.kind] && !a.hero);
    const r = _kill.apply(this, arguments);
    if (hole) { a._kneel = { t: 0, stage: -1 }; a.poseT = P('guard', { headT: .55, torso: .1 }); a.rate = 9; try { Sfx.voice(a.kind, 'pain', {}); } catch (e) { } }
    try { if (W.maybeFinisher) W.maybeFinisher(a); } catch (e) { }
    return r;
  };
  W.updateKneel = function (dt) {
    const acts = (typeof Arena !== 'undefined' && Arena.active && Arena.actors) ? Arena.actors.concat([]) : [Game.hero, Game.enemy];
    if (typeof Game !== 'undefined' && Game.roster && Game.roster.members) { /* فريق: لا شيء إضافي */ }
    for (const a of acts) {
      if (a && a._pain) { a._pain.t += dt; if (a._pain.t > a._pain.dur || a.defeated) a._pain = null; else if (a.state === 'idle' || a.state === 'ready') { a.poseT = P('crouch', { headT: .45 }); a.rate = 10; } }
      if (!a || !a._kneel) continue;
      const k = a._kneel; k.t += dt;
      if (k.stage === -1 && k.t > .95) { k.stage = 0; a.poseT = P('crouch'); a.rate = 9; }
      else if (k.stage === 0 && k.t > 1.5) { k.stage = 1; a.poseT = P('knock'); a.rate = 14; }
      else if (k.stage === 1 && k.t > 1.95) { k.stage = 2; a.poseT = P('down', { rot: 1.36, hipY: 50 }); a.rate = 11; a._kneel = null; Fx.spawn('shock', a.x, a.ground, { life: .4, size: 30, col: 'rgba(255,255,255,.4)', layer: 0 }); }
    }
  };

  /* ---- رسم: الجروح فوق الجسم ---- */
  const _daw = window.drawActorWorld;
  window.drawActorWorld = function (ctx, a) {
    const r = _daw.apply(this, arguments);
    try { if (a && a.spec) { W.drawActor(ctx, a); drawFx(ctx, a); } } catch (e) { }
    return r;
  };
  /* وضع 3D: R3D يتجاوز drawActorWorld ويستدعي submit؛ نرسم الجروح فوق المجسم من هنا */
  if (window.R3D && typeof R3D.submit === 'function') {
    const _sub = R3D.submit;
    R3D.submit = function (a) {
      const r = _sub.apply(this, arguments);
      try {
        if (a && a.spec && Render && Render.ctx) {
          const C = Render.ctx, am = (W.CAM && W.CAM.active && W.CAM.base && W.CAM.actorMat) ? W.CAM.actorMat(a) : null;
          if (am) { C.save(); C.setTransform(W.CAM.base); C.transform(am[0], am[1], am[2], am[3], am[4], am[5]); }
          try { W.drawActor(C, a); drawFx(C, a); } finally { if (am) C.restore(); }
        }
      } catch (e) { }
      return r;
    };
  }
  /* طبقات الأرضية والجسيمات */
  const _fxDraw = Fx.draw;
  Fx.draw = function (ctx, layer) {
    const r = _fxDraw.apply(this, arguments);
    try { if (layer === 0) W.drawStains(ctx); else W.drawParts(ctx); } catch (e) { }
    return r;
  };
  const _fxUpd = Fx.update;
  Fx.update = function (dt) {
    const r = _fxUpd.apply(this, arguments);
    try { W.updateParts(dt); W.emitAmbient(dt); W.updateKneel(dt); if (W.onFrame) W.onFrame(dt); } catch (e) { }
    return r;
  };

  /* ---- تنظيف الجروح عند الشفاء الكامل/جولة جديدة ---- */
  const _reset = Reaction.reset;
  Reaction.reset = function (a) { try { if (a && a.hp != null && a.maxHp && a.hp >= a.maxHp) W.clear(a); } catch (e) { } return _reset.apply(this, arguments); };
  const _ge = Game.startLevel;
  Game.startLevel = function () { try { W.stains.length = 0; W.parts.length = 0; W.fx.length = 0; } catch (e) { } return _ge.apply(this, arguments); };
})();

/* ===== تمزّق الهدوم / كسر الدرع / الإرهاق ===== */
(function () {
  'use strict';
  const W = window.WFX; if (!W || W.__dmg) return; W.__dmg = true;
  const NAKED = { hulk: 1, venom: 1, thanos: 1, joker: 0, goblin: 0 };
  const SEGS = [['torso', .5], ['torso', .3], ['torso', .72], ['upF', .5], ['upB', .5], ['thighF', .5], ['thighB', .5], ['foreF', .5], ['shinF', .5]];
  function addDamage(a, strong) {
    if (!a || !a.spec || a.spec.noRip) return;
    const k = a.kind, metal = !!a.spec.metal;
    if (NAKED[k]) { /* جلد عارٍ: خدوش نازفة فقط */
      const sg = SEGS[Math.floor(Math.random() * 5)];
      W.add(a, { kind: 'claw', seg: sg[0], u: sg[1], v: rnd(-.4, .4), n: 3, len: 26, bleed: .5, rot: rnd(-.5, .5), dx: rnd(-1, 1) }); return;
    }
    const sg = SEGS[Math.floor(Math.random() * SEGS.length)];
    const big = strong ? 1.35 : 1;
    W.add(a, { kind: metal ? 'brk' : 'rip', seg: sg[0], u: sg[1] + rnd(-.1, .1), v: rnd(-.45, .45), len: rnd(14, 22) * big, h: rnd(8, 12) * big, rot: rnd(-.8, .8), bleed: metal ? .25 : .45, dx: rnd(-1, 1), major: true });
    try {
      const J = joints(a.spec, a.pose), w = W.store(a).list[W.store(a).list.length - 1], q = W.woundWorld(a, J, w), pal = W.pal(a), gy = a.ground != null ? a.ground : a.y;
      if (metal) { W.sparks(q.x, q.y, 10, '#ffd27a'); Fx.burst(q.x, q.y, 6, { col: (a.spec.pal && a.spec.pal.suit) || '#aaa', spd0: 80, spd1: 260, life: .6, grav: 700, layer: 1 }); }
      else { if (pal) W.spray(q.x, q.y, a.facing || 1, 5, pal, { speed: 150, gy: gy, sz: a.scale || 1 }); Fx.burst(q.x, q.y, 5, { col: (a.spec.pal && a.spec.pal.suit) || '#aaa', spd0: 50, spd1: 180, life: .5, grav: 500, layer: 1 }); }
    } catch (e) { }
  }
  W.addDamage = addDamage;

  /* تراكم الضرر حسب الصحة وعدد الضربات */
  const TH = [.82, .62, .42, .24];
  function frame(dt) {
    const acts = (typeof Arena !== 'undefined' && Arena.active && Arena.actors) ? Arena.actors : [Game.hero, Game.enemy];
    for (const a of acts) {
      if (!a || !a.spec || !(a.maxHp > 0)) continue;
      const st = W.store(a), f = a.hp / a.maxHp;
      if (f > .97 && st.list.length === 0) { st.lv = 0; st.ripAt = 3; st.hits0 = st.hits || 0; a._exh = false; }
      st.lv = st.lv || 0; if (st.ripAt == null) st.ripAt = (st.hits || 0) + 3;
      while (st.lv < TH.length && f < TH[st.lv]) { st.lv++; addDamage(a, st.lv >= 3); }
      if (W.onFace) W.onFace(a, st, f);
      if (st.hits !== st._sh) { if (st._sh != null && W.onScuff && (st.hits - st._sh) > 0) { W.onScuff(a); } st._sh = st.hits; }
      if ((st.hits || 0) >= st.ripAt) { st.ripAt = (st.hits || 0) + 3; addDamage(a, false); }
      /* إرهاق عند الإصابة الشديدة */
      const ex = f < .3 && a.hp > 0 && !a.defeated;
      if (ex !== !!a._exh) { a._exh = ex; }
      if (a._exh && a.state === 'idle') {
        a._exhT = (a._exhT || 0) - dt;
        if (a._exhT <= 0) {
          a._exhT = rnd(.9, 1.5);
          try {
            const J = joints(a.spec, a.pose), hx = J.head.x, hy = J.head.y;
            W.smoke(hx + (a.facing || 1) * 8, hy + 4, 2, { sz: .5 * (a.scale || 1), col: '#cfd6e0' });
            W.parts.push({ k: 'drop', x: hx - (a.facing || 1) * 5, y: hy - 2, vx: rnd(-20, 20), vy: -30, g: 900, life: .7, size: 1.6, col: 'rgba(200,225,255,.85)', t: 0, pal: null });
          } catch (e) { }
        }
      }
    }
  }
  const _fu = Fx.update;
  Fx.update = function (dt) { const r = _fu.apply(this, arguments); try { frame(dt); } catch (e) { } return r; };

  /* وقفة الإرهاق: انحناء وثقل وتنفّس عميق */
  if (typeof stance === 'function') {
    const _st = stance;
    window.stance = function (a) {
      const o = Object.assign({}, _st(a));
      if (a && a._exh) {
        const br = Math.sin((a.t || 0) * 3.4) * .035;
        o.torso = (o.torso === undefined ? .17 : o.torso) + .22 + br;
        o.hipY = (o.hipY === undefined ? 10 : o.hipY) + 9 + Math.sin((a.t || 0) * 3.4) * 2;
        o.headT = (o.headT || 0) + .22;
      }
      return o;
    };
  }
})();

/* ===== وجه مخدوش + سقوط القناع + بدلة مليئة بالخدوش ===== */
(function () {
  'use strict';
  const W = window.WFX; if (!W || W.__face) return; W.__face = true;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const FACE = {
    spider: { skin: '#dcae8c', hair: '#4b3322' }, black: { skin: '#d8a888', hair: '#17110d' },
    batman: { skin: '#e3bd9d', hair: '#14110f', jaw: true }, ironman: { skin: '#dfb08c', hair: '#2a1d16', goatee: true },
    captain: { skin: '#e8b890', hair: '#c9a24a' }
  };
  W.MASKED = FACE;
  const STY = {
    spider: { hair: 'messy', stub: 0, brow: 1, nose: 1, eye: '#5a3f26', jaw: 0 },
    black: { hair: 'curly', stub: .25, brow: 1.2, nose: 1.1, eye: '#2a1a10', jaw: .1 },
    batman: { hair: 'slick', stub: .8, brow: 1.5, nose: 1.15, eye: '#3d4a58', jaw: .3 },
    ironman: { hair: 'swept', stub: .5, brow: 1.2, nose: 1.05, eye: '#4b301d', jaw: .1, goatee: 1 },
    captain: { hair: 'side', stub: 0, brow: 1, nose: 1, eye: '#3c6ca6', jaw: .2 }
  };
  W.drawFace = function (ctx, a, J, pal, u) {
    const f = FACE[a.kind]; if (!f) return; const S = STY[a.kind] || STY.spider;
    const P = a.spec.prop, R = P.headR * (a.scale || 1) * 1.12, dir = a.facing || 1;
    const hp0 = worldPoint(a, J.head);
    ctx.save(); ctx.translate(hp0.x, hp0.y); ctx.scale(dir * R, R);
    if (a.alpha != null && a.alpha < 1) ctx.globalAlpha = a.alpha;
    const lw = .05, dk = 'rgba(48,24,16,.85)';
    const head = () => { ctx.beginPath(); ctx.moveTo(-.86, -.05); ctx.bezierCurveTo(-.9, -.75, -.35, -1.05, .15, -1.0); ctx.bezierCurveTo(.55, -.95, .74, -.72, .76, -.45);
      ctx.lineTo(.8, -.3); ctx.quadraticCurveTo(.78, -.18, .83, -.08); ctx.quadraticCurveTo(1.0 + .05 * S.nose, .12, 1.0 + .06 * S.nose, .2); ctx.quadraticCurveTo(.98, .3, .84, .29);
      ctx.quadraticCurveTo(.88, .36, .84, .4); ctx.quadraticCurveTo(.9, .45, .84, .5); ctx.quadraticCurveTo(.86, .6, .78, .74); ctx.quadraticCurveTo(.7, .88 + S.jaw * .06, .42, .98 + S.jaw * .06);
      ctx.quadraticCurveTo(0, 1.0 + S.jaw * .06, -.38, .78); ctx.quadraticCurveTo(-.8, .5, -.86, -.05); ctx.closePath(); };
    const sg = ctx.createLinearGradient(-.8, -.9, .9, .9); sg.addColorStop(0, f.skin); sg.addColorStop(.6, f.skin); sg.addColorStop(1, '#a8745a');
    /* الرقبة */
    ctx.fillStyle = '#b98467'; ctx.fillRect(-.45, .55, .62, .7);
    ctx.fillStyle = sg; ctx.strokeStyle = dk; ctx.lineWidth = lw; head(); ctx.fill(); ctx.stroke();
    ctx.save(); head(); ctx.clip();
    /* ظلال: وجنة وخط الفك والصدغ */
    let g = ctx.createRadialGradient(.35, .35, .02, .35, .35, .5); g.addColorStop(0, 'rgba(190,90,80,.25)'); g.addColorStop(1, 'rgba(190,90,80,0)'); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2.2, 2.2);
    g = ctx.createLinearGradient(-.9, 0, .2, 0); g.addColorStop(0, 'rgba(60,30,20,.35)'); g.addColorStop(1, 'rgba(60,30,20,0)'); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2.2, 2.2);
    ctx.strokeStyle = 'rgba(80,40,30,.35)'; ctx.lineWidth = .035; ctx.beginPath(); ctx.moveTo(-.3, .78); ctx.quadraticCurveTo(.3, .75, .78, .58); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(.58, .12); ctx.quadraticCurveTo(.66, .3, .6, .42); ctx.stroke();   /* خط الأنف-الفم */
    /* لحية خفيفة */
    if (S.stub) { ctx.fillStyle = 'rgba(25,18,14,' + (.18 + S.stub * .25) + ')'; ctx.beginPath(); ctx.moveTo(-.4, .3); ctx.quadraticCurveTo(.4, .26, .8, .38); ctx.lineTo(.84, .8); ctx.lineTo(-.2, 1.05); ctx.lineTo(-.6, .6); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    /* الأذن */
    ctx.fillStyle = f.skin; ctx.strokeStyle = dk; ctx.lineWidth = .035; ctx.beginPath(); ctx.ellipse(-.22, .1, .13, .22, .1, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,40,30,.5)'; ctx.beginPath(); ctx.arc(-.22, .1, .06, 0, 5); ctx.stroke();
    /* الشعر */
    ctx.fillStyle = f.hair; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = .03;
    ctx.beginPath(); ctx.moveTo(-.9, .05); ctx.bezierCurveTo(-.98, -.85, -.3, -1.12, .2, -1.07);
    if (S.hair === 'messy') { ctx.lineTo(.5, -1.0); ctx.lineTo(.6, -.82); ctx.lineTo(.42, -.78); ctx.lineTo(.64, -.62); ctx.lineTo(.3, -.7); ctx.lineTo(.1, -.58); ctx.lineTo(-.1, -.7); ctx.lineTo(-.32, -.5); ctx.lineTo(-.5, -.42); ctx.lineTo(-.62, -.1); }
    else if (S.hair === 'curly') { for (let i = 0; i < 6; i++) ctx.arc(.5 - i * .24, -.8 + (i % 2) * .08, .16, 0, 6.3); ctx.lineTo(-.6, -.2); }
    else if (S.hair === 'slick') { ctx.quadraticCurveTo(.7, -1.0, .76, -.5); ctx.quadraticCurveTo(.4, -.72, .05, -.6); ctx.quadraticCurveTo(-.4, -.5, -.6, -.15); }
    else if (S.hair === 'swept') { ctx.quadraticCurveTo(.8, -1.0, .78, -.58); ctx.quadraticCurveTo(.5, -.78, .1, -.7); ctx.quadraticCurveTo(-.3, -.55, -.58, -.2); }
    else { ctx.quadraticCurveTo(.75, -1.0, .72, -.62); ctx.quadraticCurveTo(.3, -.82, -.1, -.66); ctx.quadraticCurveTo(-.45, -.5, -.6, -.2); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-.9, .0); ctx.quadraticCurveTo(-.95, .3, -.55, .5); ctx.lineTo(-.46, .1); ctx.lineTo(-.6, -.1); ctx.closePath(); ctx.fill();
    /* العين والحاجب */
    const ex = .48, ey = -.1, hurt = a._exh ? .04 : 0;
    ctx.fillStyle = '#f7f1e8'; ctx.strokeStyle = dk; ctx.lineWidth = .03; ctx.beginPath(); ctx.moveTo(ex - .17, ey + .02); ctx.quadraticCurveTo(ex - .02, ey - .13 + hurt, ex + .19, ey - .02); ctx.quadraticCurveTo(ex + .02, ey + .09, ex - .17, ey + .02); ctx.fill(); ctx.stroke();
    ctx.fillStyle = S.eye; ctx.beginPath(); ctx.arc(ex + .06, ey - .01, .07, 0, 7); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(ex + .075, ey - .01, .035, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(ex + .04, ey - .04, .02, .02);
    ctx.strokeStyle = f.hair; ctx.lineWidth = .06 * S.brow; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ex - .22, ey - .13); ctx.quadraticCurveTo(ex, ey - .26 - hurt * 2, ex + .26, ey - .15 + hurt * 3); ctx.stroke();
    ctx.fillStyle = 'rgba(120,50,70,.3)'; ctx.beginPath(); ctx.ellipse(ex - .02, ey + .12, .2, .09, 0, 0, 7); ctx.fill();   /* كدمة خفيفة تحت العين */
    /* الفم */
    ctx.strokeStyle = 'rgba(95,40,40,.95)'; ctx.lineWidth = .04; ctx.beginPath(); ctx.moveTo(.4, .47); ctx.quadraticCurveTo(.64, .5 + (a._exh ? .04 : 0), .83, .43); ctx.stroke();
    ctx.fillStyle = 'rgba(170,85,85,.7)'; ctx.beginPath(); ctx.ellipse(.62, .55, .13, .035, 0, 0, 7); ctx.fill();
    if (S.goatee) { ctx.fillStyle = f.hair; ctx.beginPath(); ctx.moveTo(.3, .38); ctx.quadraticCurveTo(.62, .33, .84, .38); ctx.quadraticCurveTo(.8, .46, .62, .44); ctx.quadraticCurveTo(.4, .46, .3, .38); ctx.fill(); ctx.beginPath(); ctx.moveTo(.45, .6); ctx.quadraticCurveTo(.72, .6, .76, .72); ctx.quadraticCurveTo(.66, .96, .48, .92); ctx.quadraticCurveTo(.38, .78, .45, .6); ctx.fill(); }
    if (pal) { ctx.fillStyle = pal.m; ctx.beginPath(); ctx.ellipse(.82, .5, .05, .09, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  };
  function maskOff(a) {
    a._maskOff = true;
    try {
      const J = joints(a.spec, a.pose), gy = a.ground != null ? a.ground : a.y, P = a.spec.prop, R = P.headR * (a.scale || 1), hp0 = worldPoint(a, J.head);
      if (!(window.R3D && R3D.on && R3D.active3d)) W.parts.push({ k: 'mask', x: hp0.x, y: hp0.y, vx: -(a.facing || 1) * rnd(60, 140), vy: -rnd(180, 300), g: 1500, life: 40, size: R * .95, col: (a.spec.pal && a.spec.pal.suit) || '#a22', lens: '#eef', rot: 0, vr: rnd(-6, 6), gy: gy + rnd(-2, 4), t: 0 });
      Sfx.play('metal'); W.sparks(hp0.x, hp0.y, 8, '#ffe2a1');
    } catch (e) { }
  }
  function faceScratch(a, n) {
    for (let i = 0; i < n; i++) W.add(a, { kind: 'scratch', seg: 'head', u: .5, v: rnd(-.7, .7), lx: rnd(-9, 9) * (a.scale || 1), ly: rnd(-9, 10) * (a.scale || 1), n: 1 + (Math.random() < .35 ? 1 : 0), len: rnd(8, 15), thin: true, bleed: .2, dl: .3, rot: rnd(-.9, .9), dx: rnd(-1, 1) });
  }
  W.faceScratch = faceScratch;
  W.onFace = function (a, st, f) {
    if (!a || !a.spec) return;
    if (!st.faceLv) st.faceLv = 0;
    const T = [.62, .45, .3, .18];
    while (st.faceLv < T.length && f < T[st.faceLv]) { st.faceLv++; faceScratch(a, 2); }
    if (FACE[a.kind] && !a._maskOff && f < .38) maskOff(a);
  };
  W.onScuff = function (a) {
    const st = W.store(a), sc = st.list.filter(w => w.kind === 'scuff').length; if (sc >= 8) return;
    const sg = [['torso', .35], ['torso', .6], ['upF', .5], ['upB', .45], ['foreF', .5], ['thighF', .5], ['thighB', .5], ['shinF', .5]][Math.floor(Math.random() * 8)];
    W.add(a, { kind: 'scuff', seg: sg[0], u: sg[1] + rnd(-.15, .15), v: rnd(-.5, .5), n: 3 + Math.floor(Math.random() * 2), len: rnd(12, 20), rot: rnd(-.8, .8), blood: (a.hp / (a.maxHp || 1)) < .6, bleed: 0 });
  };
  /* إعادة التهيئة */
  const _rr = Reaction.reset;
  Reaction.reset = function (a) { try { if (a && a.hp > 0 && a.maxHp && a.hp >= a.maxHp) { a._maskOff = false; const st = W.wmap.get(a); if (st) st.faceLv = 0; } } catch (e) { } return _rr.apply(this, arguments); };
})();

/* ===== لكمة هالك/سوبرمان: قذف الخصم للحائط وأثر الارتطام ===== */
(function () {
  'use strict';
  const W = window.WFX; if (!W || W.__launch) return; W.__launch = true;
  const marks = W.marks = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  function wallFor(b, dir) {
    try {
      if (typeof Arena !== 'undefined' && Arena.active && Arena.ell) { const e = Arena.ell; return { x: e.cx + dir * e.rx * .93, y: b.y - 85 * (b.scale || 1) }; }
    } catch (e) { }
    return { x: dir > 0 ? Layout.arenaMax + 24 : Layout.arenaMin - 24, y: b.y - 90 * (b.scale || 1) };
  }
  W.onHitExtra = function (t, e, a, b, pw) {
    const k = a.kind, key = String((t.atk && t.atk.key) || '');
    if (!(k === 'hulk' || k === 'superman')) return;
    if (!/punch|smash|clap|strike|blow|heavy|power|impact/i.test(key) || pw < .9) return;
    if (b._launch || b.held || b.defeated && b.hp <= 0 && false) return;
    const dir = Math.sign(b.x - a.x) || a.facing || 1, wl = wallFor(b, dir);
    b._launch = { dir: dir, t: 0, wl: wl, pw: pw, x0: b.x, dur: Math.max(.3, Math.min(.55, Math.abs(wl.x - b.x) / 1900)), hit: false, big: k === 'hulk' ? 1.25 : 1 };
    try { Sfx.play('whoosh'); } catch (er) { }
  };
  function impact(b, L) {
    L.hit = true;
    const sc = b.scale || 1;
    marks.push({ x: L.wl.x, y: b.y - 90 * sc, r: (46 + L.pw * 18) * L.big, dir: L.dir, t: 0, seed: Math.random() * 99 });
    if (marks.length > 4) marks.shift();
    try {
      Sfx.play('hitMassive'); Sfx.play('hulkHeavy'); Cam.shakeBy(30); Cam.hitStop = .16;
      dustRing(L.wl.x, b.ground, 120, 26);
      Fx.burst(L.wl.x - L.dir * 8, b.y - 90 * sc, 26, { type: 'shard', col: '#8c8f96', spd0: 120, spd1: 520, life: .9, grav: 900, layer: 1 });
      Fx.spawn('shock', L.wl.x, b.y - 90 * sc, { life: .5, size: 110, col: 'rgba(255,255,255,.55)', layer: 1 });
      const pal = W.pal(b); if (pal) W.spray(L.wl.x - L.dir * 10, b.y - 90 * sc, -L.dir, 14, pal, { speed: 260, gy: b.ground, wide: true, sz: sc });
    } catch (er) { }
    b.poseT = P('down', { rot: 1.2, hipY: 40 }); b.rate = 12;
  }
  const _fu = Fx.update;
  Fx.update = function (dt) {
    const r = _fu.apply(this, arguments);
    try {
      const acts = (typeof Arena !== 'undefined' && Arena.active && Arena.actors) ? Arena.actors : [Game.hero, Game.enemy];
      for (const b of acts) {
        const L = b && b._launch; if (!L) continue;
        L.t += dt;
        if (!L.hit) {
          const k = Math.min(1, L.t / L.dur), e = k * k;
          b.x = L.x0 + (L.wl.x - L.x0 - L.dir * 26) * e; b.jump = -70 * Math.sin(Math.PI * Math.min(1, k * 1.2)); b.velX = b.velY = 0;
          b.poseT = P('knock'); b.rate = 20;
          if (k >= 1) impact(b, L);
        } else if (L.t > L.dur + .9) { b._launch = null; }
        else { b.x = L.wl.x - L.dir * 26; b.jump = Math.max(0, b.jump || 0) * 0 + Math.min(0, (b.jump || 0) + 400 * dt); }
        for (const m of marks) m.t += dt * (m.t === 0 ? 0 : 0);
      }
      for (const m of marks) m.t += dt;
    } catch (er) { }
    return r;
  };
  /* رسم علامة الحائط: شقوق متفرعة + انبعاج + حطام */
  function drawMarks(ctx) {
    for (const m of marks) {
      const g = Math.min(1, m.t / .18), R = m.r * g;
      ctx.save(); ctx.translate(m.x, m.y);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.1); gr.addColorStop(0, 'rgba(8,8,12,.75)'); gr.addColorStop(.55, 'rgba(25,26,32,.5)'); gr.addColorStop(1, 'rgba(25,26,32,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.1, R * 1.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineCap = 'round';
      const n = 11;
      for (let i = 0; i < n; i++) {
        const sd = Math.sin(m.seed * 12.9 + i * 78.2) * 43758.5; const f = sd - Math.floor(sd);
        const ang = i / n * Math.PI * 2 + f * .4, L = R * (.8 + f * 1.1);
        ctx.strokeStyle = 'rgba(10,10,14,.85)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, 0);
        const mx = Math.cos(ang + .12) * L * .5, my = Math.sin(ang + .12) * L * .5;
        ctx.lineTo(mx, my); ctx.lineTo(Math.cos(ang) * L, Math.sin(ang) * L); ctx.stroke();
        ctx.strokeStyle = 'rgba(200,205,215,.4)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(1, 1); ctx.lineTo(mx + 1, my + 1); ctx.lineTo(Math.cos(ang) * L + 1, Math.sin(ang) * L + 1); ctx.stroke();
        if (f > .55) { ctx.strokeStyle = 'rgba(10,10,14,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(ang + .8) * L * .35, my + Math.sin(ang + .8) * L * .35); ctx.stroke(); }
      }
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(0, 0, R * .32, R * .4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  const _fd = Fx.draw;
  Fx.draw = function (ctx, layer) { const r = _fd.apply(this, arguments); try { if (layer === 0 && marks.length) drawMarks(ctx); } catch (e) { } return r; };
  const _sl = Game.startLevel;
  Game.startLevel = function () { marks.length = 0; return _sl.apply(this, arguments); };
})();

/* ===== المرحلة الثالثة — شخصيات قابلة للعب: فينوم، ثانوس، الجوكر + حركات جديدة ===== */
(function () {
  'use strict';
  if (window.__CHARS3) return; window.__CHARS3 = true;
  const W = window.WFX;
  const NAMES = {
    venom: ['المسخ الأسود', 'سيمبايوت شرس • مجسّات ومخالب وانقضاض'],
    thanos: ['الطاغية', 'قوة كونية • أحجار وقفاز وسيف ورمي القمر'],
    joker: ['المهرج', 'مخادع مجنون • دخان وأوراق ومسدس وضحك هستيري']
  };
  /* ---- 1) إضافة الشخصيات الثلاث إلى قائمة الأبطال (فردي + جماعي + Arena) ---- */
  for (const k of ['venom', 'thanos', 'joker']) {
    if (HUM[k] || !HUM_BOSSES[k]) continue;
    const src = HUM_BOSSES[k];
    const s = Object.assign({}, src, { hero: true, name: NAMES[k][0], desc: NAMES[k][1], key: k });
    s.prop = Object.assign({}, src.prop); s.lw = Object.assign({}, src.lw); s.pal = Object.assign({}, src.pal);
    if (k === 'joker') s.worldScale = 1.15;
    HUM[k] = s;
  }

  /* ---- 2) أدوات ---- */
  const handPos = (a) => { const J = a.J || joints(a.spec, a.pose); return { x: a.x + (J.armF.ex + 6) * a.facing * a.scale, y: a.y + J.armF.ey * a.scale }; };
  const clone = (m, name) => { const o = Object.assign({}, m); if (name) o.name = name; return o; };
  const laugh = () => { try { Sfx.play('jokerLaugh'); } catch (e) { } };
  const cloud = (b, n, col) => {
    for (let i = 0; i < n; i++) Fx.spawn('smoke', b.x + rnd(-70, 70), b.ground - rnd(5, 150) * (b.scale || 1) * .8, { life: rnd(1.6, 2.6), size: rnd(48, 92), col: col || '#7d8190', col2: 'rgba(40,40,52,.0)', vx: rnd(-26, 26), vy: rnd(-34, -6), grav: 0, drag: .8, layer: 1, grow: 26 });
  };
  const silhouette = (a, on, secs) => { a.alpha = on ? .38 : 1; a._silUntil = on ? (performance.now() / 1000 + (secs || 3.6)) : 0; };
  const proj = (a, o) => Proj.spawn(o);

  /* ---- 3) حركات الجوكر ---- */
  const J = {};
  J.gag = clone(BOSS_ATTACKS.joker.gag, 'قنبلة الضحك'); J.dash = clone(BOSS_ATTACKS.joker.dash, 'اندفاعة المهرج');

  J.smokeBomb = moveSpec('smokeBomb', 'قنبلة الغاز: ظلّ المهرج بالسيف', 5.4, [1.5, 1.95, 2.4, 2.85, 3.3, 3.75], (a, b, cb) => {
    const hit = (t, pose, w, p, off) => cue(t, pose, () => { contact(a, b, cb, w, p); laugh(); if (window.WFX && WFX.gasSlash) WFX.gasSlash(); Cam.shakeBy(5); try { Sfx.play('hitHeavy'); } catch (e) { } }, [approachX(a, b, off), 0, .1, 'in']);
    return [
      cue(0, 'laugh', () => { laugh(); bossTell(a, 'speed'); }),
      cue(.5, 'fire', () => { const h = handPos(a); Sfx.play('whoosh'); proj(a, { type: 'bomb', x: h.x, y: h.y, vx: 620 * a.facing, vy: -300, g: 900, tx: b.x, ty: b.y - 30, size: 12, vr: 9, life: .8, onHit: () => { Sfx.play('bomb'); } }); }),
      cue(1.0, 'crouch', () => { if (window.WFX && WFX.gasStart) WFX.gasStart(a, b, 3.6); cloud(b, 14); Sfx.play('bomb'); }, [approachX(a, b, 150), 0, .3, 'in']),
      hit(1.5, 'swordDown', .35, .8, 90), hit(1.95, 'heavyPunch', .35, .85, 110), hit(2.4, 'swordDown', .35, .85, 80), hit(2.85, 'heavyPunch', .35, .9, 105), hit(3.3, 'swordDown', .4, .95, 85), hit(3.75, 'heavyPunch', .55, 1.15, 95),
      cue(4.3, 'laugh', () => laugh(), [approachX(a, b, 340), 0, .45, 'out']),
      cue(5.2, 'idle')
    ];
  });
  J.cardFan = moveSpec('cardFan', 'مروحة الأوراق', 2.3, [.75, .95, 1.15], (a, b, cb) => {
    const card = (t, dy) => cue(t, 'fire', () => { const h = handPos(a); Sfx.play('whoosh'); proj(a, { type: 'paper', x: h.x, y: h.y + dy, vx: 1300 * a.facing, vy: 0, tx: b.x, ty: b.y - 60 + dy * 2, size: 12, col: '#f7f3ea', vr: 14, life: .8, onHit: () => { cb(.4, .75, { type: 'card' }); } }); });
    return [cue(0, 'laugh', () => { laugh(); bossTell(a, 'speed'); }), cue(.35, 'wind'), card(.75, -10), card(.95, 0), card(1.15, 10), cue(1.6, 'guard'), cue(2.1, 'idle')];
  });
  J.trickGun = moveSpec('trickGun', 'مسدس الخدعة', 2.5, [.9, 1.15, 1.4], (a, b, cb) => {
    const shot = (t) => cue(t, 'fire', () => { const h = handPos(a); Sfx.play('pistol'); Fx.spawn('glow', h.x, h.y, { life: .1, size: 30, col: '#ffe9a8', layer: 1 }); Cam.shakeBy(3); proj(a, { type: 'tracer', x: h.x, y: h.y, vx: 2600 * a.facing, vy: 0, tx: b.x, ty: b.y - 70, size: 5, col: '#ffe08a', life: .5, onHit: () => { cb(.5, .9, { type: 'bullet' }); } }); });
    return [cue(0, 'laugh', () => laugh()), cue(.45, 'wind'), shot(.9), shot(1.15), shot(1.4), cue(1.9, 'guard'), cue(2.3, 'idle')];
  });
  J.acidFlower = moveSpec('acidFlower', 'زهرة الحمض', 2.0, [.8], (a, b, cb) => [
    cue(0, 'laugh', () => { laugh(); bossTell(a, 'speed'); }),
    cue(.4, 'fire', () => { const h = handPos(a); Sfx.play('gag'); Fx.burst(h.x, h.y, 8, { col: '#9be36a', spd0: 60, spd1: 220, life: .5, grav: 300, layer: 1 }); proj(a, { type: 'gag', x: h.x, y: h.y, vx: 900 * a.facing, vy: -80, tx: b.x, ty: b.y - 90, size: 12, vr: 6, life: .6, onHit: () => { Sfx.play('hitHeavy'); cb(.8, 1.0, { type: 'acid' }); Fx.burst(b.x, b.y - 90, 12, { col: '#9be36a', spd0: 60, spd1: 260, life: .7, grav: 400, layer: 1 }); } }); }),
    cue(1.3, 'guard'), cue(1.8, 'idle')]);
  J.explosiveTeeth = moveSpec('explosiveTeeth', 'الأسنان المتفجّرة', 2.6, [1.5], (a, b, cb) => [
    cue(0, 'laugh', () => { laugh(); bossTell(a, 'heavy'); }),
    cue(.5, 'wind', () => { Sfx.play('tell'); }),
    cue(.9, 'fire', () => { const h = handPos(a); proj(a, { type: 'bomb', x: h.x, y: h.y, vx: 720 * a.facing, vy: -380, g: 1000, tx: b.x, ty: b.y - 30, size: 12, vr: 10, life: 1.0, onHit: () => { Sfx.play('hitMassive'); cb(1, 1.45, { type: 'bomb' }); dustRing(b.x, b.ground, 110, 22); Fx.burst(b.x, b.y - 70, 26, { col: '#ffb347', spd0: 120, spd1: 520, life: .8, grav: 600, layer: 1 }); cloud(b, 10, '#4a4a54'); Cam.shakeBy(18); } }); }),
    cue(1.8, 'guard'), cue(2.3, 'idle')]);
  J.jackBox = moveSpec('jackBox', 'مفاجأة الصندوق', 2.8, [1.4], (a, b, cb) => [
    cue(0, 'laugh', () => { laugh(); bossTell(a, 'heavy'); }),
    cue(.6, 'crouch'),
    cue(1.0, 'fire', () => { const h = handPos(a); Sfx.play('gag'); proj(a, { type: 'bomb', x: h.x, y: h.y, vx: 560 * a.facing, vy: -300, g: 900, tx: b.x, ty: b.y - 30, size: 14, vr: 6, life: 1, onHit: () => { Sfx.play('hitMassive'); cb(1, 1.3, { type: 'bomb' }); for (const c of ['#ff3b6b', '#ffd166', '#6be3ff', '#9be36a', '#c489ff']) Fx.burst(b.x, b.y - 90, 8, { col: c, spd0: 100, spd1: 480, life: 1.1, grav: 500, layer: 1 }); Cam.shakeBy(14); } }); }),
    cue(1.9, 'guard'), cue(2.5, 'idle')]);
  J.hysteria = moveSpec('hysteria', 'الضحكة الهستيرية', 3.0, [.7, 1.05, 1.4, 1.75, 2.1], (a, b, cb) => {
    const h = (t, pose, w) => cue(t, pose, () => { contact(a, b, cb, w, .7); laugh(); Cam.shakeBy(4); }, [approachX(a, b, 85), 0, .1, 'in']);
    return [cue(0, 'laugh', () => { laugh(); bossTell(a, 'speed'); }), cue(.3, 'dash', null, [approachX(a, b, 85), 0, .3, 'in']), h(.7, 'punch', .3), h(1.05, 'heavyPunch', .3), h(1.4, 'punch', .3), h(1.75, 'slam', .35), h(2.1, 'heavyPunch', .5), cue(2.5, 'laugh', () => laugh(), [approachX(a, b, 300), 0, .4, 'out']), cue(2.9, 'idle')];
  });
  J.crowbar = moveSpec('crowbar', 'عصا الحديد', 2.2, [.8, 1.25], (a, b, cb) => [
    cue(0, 'wind', () => bossTell(a, 'speed')), cue(.5, 'dash', null, [approachX(a, b, 110), 0, .28, 'in']),
    cue(.8, 'heavyPunch', () => { contact(a, b, cb, .6, 1.0); Sfx.play('hitHeavy'); }), cue(1.25, 'slam', () => { contact(a, b, cb, .7, 1.1); Sfx.play('hitHeavy'); Cam.shakeBy(10); }),
    cue(1.7, 'guard', null, [approachX(a, b, 330), 0, .4, 'out']), cue(2.1, 'idle')]);
  J.knifeFlick = moveSpec('knifeFlick', 'سكين الجوكر', 2.0, [.8, 1.0], (a, b, cb) => [
    cue(0, 'laugh', () => laugh()),
    cue(.4, 'dash', null, [approachX(a, b, 100), 0, .3, 'in']),
    cue(.8, 'punch', () => { contact(a, b, cb, .5, .9); Sfx.play('hitHeavy'); }), cue(1.0, 'heavyPunch', () => { contact(a, b, cb, .5, 1.0); Sfx.play('hitHeavy'); }),
    cue(1.5, 'guard', null, [approachX(a, b, 300), 0, .4, 'out']), cue(1.9, 'idle')]);

  /* ---- 4) حركات فينوم الإضافية ---- */
  const V = {};
  const vb = BOSS_ATTACKS.venom;
  V.smash = clone(vb.smash, 'تحطيم السيمبايوت'); V.grab = clone(vb.grab, 'قبضة المسخ');
  for (const k of ['lash', 'crossTendrils', 'coil', 'dragSlam', 'organicShield', 'clawLeap']) V[k] = vb[k];
  V.biteLunge = moveSpec('biteLunge', 'عضّة الانقضاض', 2.4, [1.15], (a, b, cb) => [
    cue(0, 'venomStalk', () => bossTell(a, 'heavy')), cue(.35, 'jump', null, [approachX(a, b, 110), -120, .55, 'out']),
    cue(1.15, 'heavyPunch', () => { contact(a, b, cb, 1, 1.35); Sfx.play('hitMassive'); Cam.shakeBy(14); Fx.spawn('shock', b.x, b.y - 100, { life: .3, size: 50, col: 'rgba(200,170,255,.6)', layer: 1 }); }, [approachX(a, b, 100), 0, .22, 'in']),
    cue(1.6, 'guard', null, [approachX(a, b, 320), 0, .45, 'out']), cue(2.2, 'idle')]);
  V.tendrilBarrage = moveSpec('tendrilBarrage', 'وابل المجسّات', 2.8, [.8, 1.15, 1.5], (a, b, cb) => {
    const t = (tm, src) => cue(tm, 'heavyPunch', () => { CineFX.add({ type: 'tendril', a, b, source: src, life: .4, attack: Combat.context }); contact(a, b, cb, .4, .85, { type: 'tendril' }); });
    return [cue(0, 'venomStalk', () => bossTell(a, 'speed')), cue(.5, 'grabReach'), t(.8, 'hand'), t(1.15, 'chest'), t(1.5, 'hand'), cue(2.0, 'guard'), cue(2.5, 'idle')];
  });
  V.groundSpikes = moveSpec('groundSpikes', 'أشواك من الأرض', 2.5, [1.3], (a, b, cb) => [
    cue(0, 'crouch', () => bossTell(a, 'heavy')), cue(.7, 'groundSmash', () => { dustRing(a.x, a.ground, 90, 16); }),
    cue(1.3, 'groundSmash', () => { groundHit(a, b, cb, 1, 1.3, '#2a2f42'); CineFX.add({ type: 'tendril', a, b, source: 'hand', life: .5, attack: Combat.context }); }),
    cue(1.9, 'guard'), cue(2.3, 'idle')]);
  V.symbioteRoar = moveSpec('symbioteRoar', 'زئير السيمبايوت', 2.4, [1.0], (a, b, cb) => [
    cue(0, 'roar', () => { Sfx.play('venomGrowl'); bossTell(a, 'heavy'); }), cue(.8, 'roar', () => { Fx.spawn('ring', a.x, a.y - 90, { life: .6, size: 160, col: '#9a7bd6', layer: 1 }); }),
    cue(1.0, 'slam', () => { contact(a, b, cb, .8, 1.1, { ranged: true, maxRange: 700 }); Cam.shakeBy(14); }), cue(1.6, 'guard'), cue(2.2, 'idle')]);

  /* ---- 5) حركات ثانوس ---- */
  const T = {};
  const tb = BOSS_ATTACKS.thanos;
  T.beam = clone(tb.beam, 'شعاع القفاز'); T.punch = clone(tb.punch, 'لكمة الطاغية'); T.stomp = clone(tb.stomp, 'دوسة الطاغية');
  for (const k of ['power', 'space', 'reality', 'mind', 'time', 'soul', 'convergence']) T[k] = tb[k];
  T.gauntletSmash = moveSpec('gauntletSmash', 'تحطيم القفاز', 2.6, [1.2], (a, b, cb) => [
    cue(0, 'armsUp', () => { Sfx.play('thanosVoice'); bossTell(a, 'heavy'); }), cue(.6, 'armsUp', null, [approachX(a, b, 190), -80, .4, 'out']),
    cue(1.2, 'groundSmash', () => { groundHit(a, b, cb, 1, 1.5, '#d6b253'); Fx.burst(b.x, b.ground - 10, 14, { col: '#ffe2a1', spd0: 100, spd1: 400, life: .6, grav: 500, layer: 1 }); }),
    cue(1.8, 'guard'), cue(2.4, 'idle')]);
  T.swordSlash = moveSpec('swordSlash', 'السيف ذو الحدّين', 2.4, [.9, 1.3], (a, b, cb) => [
    cue(0, 'wind', () => bossTell(a, 'speed')), cue(.45, 'dash', null, [approachX(a, b, 140), 0, .3, 'in']),
    cue(.9, 'swordDown', () => { contact(a, b, cb, .8, 1.2); Sfx.play('hitHeavy'); Cam.shakeBy(10); }), cue(1.3, 'heavyPunch', () => { contact(a, b, cb, .9, 1.3); Sfx.play('hitHeavy'); Cam.shakeBy(12); }),
    cue(1.8, 'guard', null, [approachX(a, b, 360), 0, .45, 'out']), cue(2.3, 'idle')]);
  T.moonThrow = moveSpec('moonThrow', 'رمي القمر', 3.0, [1.7], (a, b, cb) => [
    cue(0, 'armsUp', () => { Sfx.play('thanosVoice'); bossTell(a, 'heavy'); }), cue(.9, 'armsUp'),
    cue(1.3, 'fire', () => { const h = handPos(a); Sfx.play('whoosh'); proj(a, { type: 'rock', x: h.x, y: h.y - 90, vx: 900 * a.facing, vy: -300, g: 900, tx: b.x, ty: b.y - 40, size: 46, vr: 5, life: 1.2, onHit: () => { Sfx.play('hitMassive'); cb(1, 1.6, { type: 'rock' }); dustRing(b.x, b.ground, 150, 30); Cam.shakeBy(24); Game.slowT = .2; } }); }),
    cue(2.2, 'guard'), cue(2.7, 'idle')]);
  T.infinitySnap = moveSpec('infinitySnap', 'فرقعة اللانهاية', 3.4, [2.0], (a, b, cb) => [
    cue(0, 'charge', () => { chargeFX(a, '#ffd166', 1.5); Sfx.play('thanosVoice'); bossTell(a, 'heavy'); }),
    cue(1.0, 'palm', () => { Fx.spawn('glow', a.x + 30 * a.facing, a.y - 120, { life: .8, size: 120, col: '#ffd166', layer: 1 }); }),
    cue(1.85, 'palm', () => { Sfx.play('snap'); Fx.spawn('ring', b.x, b.y - 90, { life: .7, size: 180, col: '#fff2c4', layer: 1 }); }),
    cue(2.0, 'fire', () => { contact(a, b, cb, 1.1, 1.7, { ranged: true, maxRange: 1100 }); Cam.shakeBy(22); Cam.hitStop = .1; Fx.burst(b.x, b.y - 90, 30, { col: '#ffd166', spd0: 80, spd1: 420, life: 1, grav: -40, layer: 1 }); }),
    cue(2.7, 'guard'), cue(3.2, 'idle')]);

  /* ---- 6) التسجيل في ALT_ATTACKS ثم إعادة تهيئة الحركات ---- */
  ALT_ATTACKS.venom = V; ALT_ATTACKS.thanos = T; ALT_ATTACKS.joker = J;
  try { ['venom','thanos','joker'].forEach(k => window.FistMoves && FistMoves.install(k, ALT_ATTACKS[k])); } catch (e) { console.warn('fist install', e); }
  Attacks.init();

  /* ---- 7) القوة الخاصة (ULT) لكل شخصية ---- */
  const ULTS = [
    ['venom', 'venomRage', 'ثورة السيمبايوت', 'مجسّات وطاقة داكنة تلتفّ حول الخصم وتسحقه', 'venomburst', 2.8, 1.1, '#9a6bd6'],
    ['thanos', 'thanosSnap', 'سحق الحجارة الست', 'موجة كونية بكل ألوان الأحجار تحيط بالخصم', 'nova', 3.0, 1.3, '#d6b253'],
    ['joker', 'jokerChaos', 'فوضى الجوكر', 'سرب أوراق لعب ينهال على الخصم وسط ضحك مجنون', 'batarangs', 2.8, 1.1, '#ff3b6b']
  ];
  for (const [kind, key, name, hint, fx, life, tHit, col] of ULTS) {
    defUlt(kind, ultSpec(key, name, hint, life, [tHit], (a, b, cb) => [
      cue(0, 'roar', () => { Ult.shout(name + '!', '#ffe6ad'); Sfx.voice(a.kind, 'roar', {}); Ult.spawn(fx, { a: a, b: b, dir: a.facing, life: life, col: col }); if (kind === 'joker') laugh(); else Sfx.play('special'); Cam.shakeBy(6); }),
      cue(tHit * .55, 'slam', () => { Cam.shakeBy(6); }),
      cue(tHit, 'swordDown', () => { ultContact(a, b, cb, 1, 1.5, { type: fx, color: col }); Ult.burst(b.x, b.ground - 50, 26, { col: col, spd0: 130, spd1: 480, life: .8 }); dustRing(b.x, b.ground, 110, 18); Cam.hitStop = .09; Cam.shakeBy(16); Game.slowT = .3; Sfx.play('hitMassive'); }),
      cue(tHit + 1, 'guard', null)
    ], { realHits: 1, col: col }));
  }

  /* ---- 8) سلامة: استعادة الشفافية بعد قنبلة الدخان ---- */
  const _fu = Fx.update;
  Fx.update = function (dt) {
    const r = _fu.apply(this, arguments);
    try {
      const now = performance.now() / 1000;
      const acts = (typeof Arena !== 'undefined' && Arena.active && Arena.actors) ? Arena.actors : [Game.hero, Game.enemy];
      for (const a of acts) { if (a && a._silUntil && now > a._silUntil) { a._silUntil = 0; if (a.alpha < 1 && a.hp > 0) a.alpha = 1; } }
    } catch (e) { }
    return r;
  };
})();

/* شخصيات الزعماء تصبح قابلة للعب: العفريت الأخضر، الحاكم المدرع (دوم)، البرق المعكوس (فلاش)، الظل، سيد المغناطيس، د. لخبطة */
(function () {
  'use strict';
  if (window.__CHARS4) return; window.__CHARS4 = true;
  const NAMES = {
    goblin: ['العفريت الأخضر', 'مخترع مجنون • قنابل وطائرة وانقضاض'],
    doom: ['الحاكم المدرع', 'درع تقني • مقذوفات طاقة ودرع قوة'],
    flash: ['البرق المعكوس', 'سرعة خارقة • سلاسل ضربات واندفاعات'],
    magneto: ['سيد المغناطيس', 'تحكم بالمعادن • مجال مغناطيسي'],
  };
  const COL = { goblin: '#7bd34f', doom: '#7fe0ff', flash: '#ffd24a', magneto: '#c97bff' };
  const added = [];
  for (const k of Object.keys(NAMES)) {
    if (HUM[k] || !HUM_BOSSES[k] || !BOSS_ATTACKS[k]) continue;
    const src = HUM_BOSSES[k];
    const s = Object.assign({}, src, { hero: true, name: NAMES[k][0], desc: NAMES[k][1], key: k });
    s.prop = Object.assign({}, src.prop); s.lw = Object.assign({}, src.lw); s.pal = Object.assign({}, src.pal);
    HUM[k] = s;
    if (!ALT_ATTACKS[k]) { const pool = {}; for (const [key, m] of Object.entries(BOSS_ATTACKS[k])) pool[key] = Object.assign({}, m); ALT_ATTACKS[k] = pool; }
    try { window.FistMoves && FistMoves.install(k, ALT_ATTACKS[k]); } catch (e) { console.warn('fist install', e); }
    added.push(k);
  }
  try { Attacks.init(); } catch (e) { console.warn('chars4 init', e); }
  for (const k of added) {
    if (ULT[k]) continue; const col = COL[k], name = 'قوة ' + NAMES[k][0];
    defUlt(k, ultSpec('ult_' + k, name, NAMES[k][1], 2.8, [1.5], (a, b, cb) => [
      cue(0, 'roar', () => { Ult.shout(name + '!', '#ffe6ad'); Sfx.voice(a.kind, 'roar', {}); Ult.spawn('nova', { a: a, b: b, dir: a.facing, life: 2.8, col: col }); Sfx.play('special'); Cam.shakeBy(6); }),
      cue(.8, 'slam', () => { Cam.shakeBy(6); }),
      cue(1.5, 'swordDown', () => { ultContact(a, b, cb, 1, 1.5, { type: 'nova', color: col }); Ult.burst(b.x, b.ground - 50, 26, { col: col, spd0: 130, spd1: 480, life: .8 }); dustRing(b.x, b.ground, 110, 18); Cam.hitStop = .09; Cam.shakeBy(16); }),
      cue(2.5, 'guard', null)
    ], { realHits: 1, col: col }));
  }
})();

/* ===== نهايات الشخصيات: هالك يشطر الخصم، فينوم يلتهمه، ثانوس يحوّله إلى غبار ===== */
(function () {
  'use strict';
  const W = window.WFX; if (!W || W.__fin) return; W.__fin = true;
  const F = W.fin = { list: [] };
  const GRAV = 1700;

  function ctxAttack() { const t = (typeof Combat !== 'undefined' && (Combat.active || Combat.context)) || null; return t; }
  function skip(v) { return !v || v._fin || (typeof HUM_BOSSES !== 'undefined' && HUM_BOSSES[v.kind] && !v.hero); }

  W.maybeFinisher = function (v, killerHint) {
    try {
      const t = ctxAttack(); const at = (t && t.attacker) || killerHint; if (!at || !v || at === v || skip(v)) return;
      if (WFX.mode() === 'off') { /* حتى بدون دم تبقى النهايات لكن دون رذاذ */ }
      const k = at.kind;
      if (k === 'hulk') { const key = String((t && t.atk && t.atk.key) || ''); if (/smash|clap|stomp|ragdoll/i.test(key) || (t && t.atk && t.atk.ultimate)) start('bisect', v, at); }
      else if (k === 'venom') start('devour', v, at);
      else if (k === 'thanos') start('dissolve', v, at);
      else if (k === 'spider' || k === 'spiderman') start('cocoon', v, at);
    } catch (e) { if (window.console) console.warn('finisher', e); }
  };

  function start(type, v, at) {
    const f = { type: type, v: v, at: at, t: 0, ghosts: [], done: false };
    v._fin = f; F.list.push(f);
    v.velX = v.velY = 0;
    if (type === 'bisect') beginBisect(f);
    else if (type === 'devour') beginDevour(f);
    else if (type === 'cocoon') beginCocoon(f);
    else beginDissolve(f);
  }

  /* ---------- ١) هالك: شطر الخصم ---------- */
  function beginBisect(f) {
    const v = f.v, pal = W.pal(v), sc = v.scale || 1;
    const dir = Math.sign(v.x - f.at.x) || 1;
    f.cutX = v.x;
    for (const half of [-1, 1]) {
      const g = Object.assign({}, v);
      g.pose = Object.assign({}, v.pose); g.poseT = Object.assign({}, v.poseT || v.pose);
      g._ghost = true; g._half = half; g.alpha = 0; g._wait = 1; g.hover = 0; g.flash = 0;
      g.x = v.x; g.jump = v.jump || 0;
      g.vx = half * (150 + Math.random() * 90) + dir * 60; g.vy = -(520 + Math.random() * 140); g.spin = half * (2.4 + Math.random() * 1.6);
      g.rotA = 0; g.settled = false; g.bounced = 0;
      f.ghosts.push(g);
    }
    v.alpha = 0;
    try { Sfx.play('hitMassive'); Sfx.play('hulkHeavy'); } catch (e) { }
    Cam.shakeBy(24); Cam.hitStop = .14;
    const J = joints(v.spec, v.pose), gy = v.ground != null ? v.ground : v.y;
    if (pal) {
      const hh = (v.spec.prop.hip + v.spec.prop.torso + v.spec.prop.neck + v.spec.prop.headR * 2) * sc;
      for (let i = 0; i < 6; i++) W.spray(v.x, v.y - hh * (.08 + i * .16), i % 2 ? 1 : -1, 8, pal, { speed: 320, gy: gy, wide: true, sz: sc });
    }
    W.sparks(v.x, v.y - 70 * sc, 8, '#ffe2a1');
  }
  function stepBisect(f, dt) {
    const v = f.v; let allDone = true;
    for (const g of f.ghosts) {
      if (g._wait > 0) { g._wait--; if (g._wait === 0) g.alpha = 1; }
      if (!g.settled) {
        g.x += g.vx * dt; g.jump += g.vy * dt; g.vy += GRAV * dt; g.rotA += g.spin * dt;
        if (g.jump >= 0) {
          g.jump = 0; g.bounced++; Fx.spawn('shock', g.x, g.ground, { life: .35, size: 40, col: 'rgba(255,255,255,.35)', layer: 0 });
          try { dustRing(g.x, g.ground, 60, 10); Sfx.play('fall'); } catch (e) { }
          if (g.bounced >= 2 || Math.abs(g.vy) < 260) { g.settled = true; g.vx = g.vy = 0; g.rotA = g.rotA > 0 ? Math.max(g.rotA, 1.4) : Math.min(g.rotA, -1.4); g.rotA = Math.max(-1.45, Math.min(1.45, g.rotA)); }
          else { g.vy = -g.vy * .35; g.vx *= .5; g.spin *= .4; }
        }
        g.x = Math.max(60, Math.min(1220, g.x));
        const pal = W.pal(v); if (pal && Math.random() < .5) W.spray(g.x - g._half * 4, g.y - 40, -g._half, 1, pal, { speed: 120, gy: g.ground, sz: v.scale || 1 });
        allDone = false;
      }
      g.y = g.ground + g.jump;
    }
    if (f.t > 4.2) { f.done = true; }
  }
  /* رسم النصفين في 2D: كل نصف داخل قصّ + ميلان */
  F.draw2D = function (ctx, v, drawFn) {
    const f = v._fin; if (!f || f.type !== 'bisect') return;
    for (const g of f.ghosts) {
      if (g.alpha <= 0) continue;
      const pivY = g.y - ((v.spec.prop.hip || 80) * .6) * (v.scale || 1);
      ctx.save();
      ctx.translate(g.x, pivY); ctx.rotate(g.rotA * .5); ctx.translate(-g.x, -pivY);
      ctx.beginPath();
      const L = 400, H = 700;
      if (g._half < 0) ctx.rect(g.x - L, g.y - H, L, H + 80); else ctx.rect(g.x, g.y - H, L, H + 80);
      ctx.clip();
      drawFn.call(null, ctx, g);
      ctx.restore();
      /* حافة القطع */
      const pal = W.pal(v);
      if (pal) {
        const hh = ((v.spec.prop.hip + v.spec.prop.torso + v.spec.prop.neck + v.spec.prop.headR * 2) * (v.scale || 1));
        ctx.save(); ctx.translate(g.x, pivY); ctx.rotate(g.rotA * .5); ctx.translate(-g.x, -pivY);
        const gr = ctx.createLinearGradient(g.x - 4, 0, g.x + 4, 0); gr.addColorStop(0, pal.dk); gr.addColorStop(.5, pal.m); gr.addColorStop(1, pal.dk);
        ctx.fillStyle = gr; ctx.fillRect(g.x - (g._half > 0 ? 0 : 4), g.y - hh, 4, hh); ctx.restore();
      }
    }
  };

  /* ---------- ٢) فينوم: يلتهم الخصم ---------- */
  function beginDevour(f) {
    const v = f.v, at = f.at; f.x0 = v.x; f.s0 = v.scale || 1; f.j0 = v.jump || 0;
    try { Sfx.play('venomGrowl'); } catch (e) { }
    at.poseT = P('roar'); at.rate = 14;
    for (let i = 0; i < 3; i++) setTimeout(() => { try { CineFX.add({ type: 'tendril', a: at, b: v, source: i % 2 ? 'chest' : 'hand', life: .6 }); } catch (e) { } }, i * 220);
  }
  function bodyH(v) { const P = v.spec.prop; return (P.hip + P.torso + P.neck + P.headR * 2) * (v.scale || 1) * 1.04; }
  const BITES = [[.95, .46], [1.75, .8], [2.55, 1.0]];
  function stepDevour(f, dt) {
    const v = f.v, at = f.at, t = f.t;
    v.velX = v.velY = 0;
    const mouthX = at.x + (at.facing || 1) * 30 * (at.scale || 1), mouthH = ((at.spec.prop.hip + at.spec.prop.torso + at.spec.prop.neck) * (at.scale || 1)) * .98;
    const H = bodyH(v);
    if (t < .75) { const k = t / .75, e = k * k * (3 - 2 * k); v.x = f.x0 + (mouthX - f.x0) * e; v.jump = f.j0 + (((at.ground - v.ground) - mouthH * .35 + H * .5) - f.j0) * e; v.poseT = P('knock'); at.poseT = P('roar'); }
    else { v.x = mouthX; v.poseT = P('knock'); }
    /* القضمات */
    let frac = 0;
    for (let i = 0; i < BITES.length; i++) {
      const b = BITES[i];
      if (t >= b[0]) {
        const k = Math.min(1, (t - b[0]) / .22), prev = i ? BITES[i - 1][1] : 0; frac = prev + (b[1] - prev) * k * k;
        if (!f['b' + i]) { f['b' + i] = 1; f.fountain = { t: 0, n: i }; try { Sfx.play('hitHeavy'); Sfx.voice('venom', 'roar', {}); } catch (e) { } Cam.shakeBy(14 + i * 4); Cam.hitStop = .06; at.poseT = P('slam'); at.rate = 24; }
      } else if (i && t >= BITES[i - 1][0]) { frac = BITES[i - 1][1]; }
    }
    if (t > BITES[0][0] && t < BITES[1][0] - .1 && Math.random() < .08) at.poseT = P('roar');
    f.clipFrac = frac;
    const top = v.y - H; f.cutY = top + frac * H;
    /* نافورة الدم من خط القطع */
    const pal = W.pal(v) || { m: '#5b3a8a', hi: '#8a63c4', dk: '#2a1a46' };
    if (f.fountain) {
      f.fountain.t += dt;
      if (f.fountain.t < 1.0) for (let q = 0; q < 4; q++) W.parts.push({ k: 'drop', x: v.x + rnd(-10, 10), y: f.cutY, vx: rnd(-140, 140) + (at.facing || 1) * -60, vy: -rnd(260, 560), g: 1300, life: rnd(.7, 1.3), size: rnd(2.2, 4.6), col: Math.random() < .35 ? pal.hi : pal.m, dk: pal.dk, gy: v.ground, t: 0 });
    }
    if (frac > 0.02 && frac < 1 && Math.random() < .7) W.parts.push({ k: 'drop', x: v.x + rnd(-12, 12), y: f.cutY + 2, vx: rnd(-20, 20), vy: 30, g: 1100, life: 1.2, size: rnd(1.8, 3.2), col: pal.m, dk: pal.dk, gy: v.ground, t: 0 });
    if (t >= BITES[2][0] + .3 && !f.gulp) { f.gulp = 1; v.alpha = 0; try { Sfx.play('hitHeavy'); } catch (e) { } Cam.shakeBy(10); at.poseT = P('guard'); at.rate = 12; Fx.spawn('shock', mouthX, at.y - mouthH, { life: .4, size: 60, col: 'rgba(160,120,220,.6)', layer: 1 }); }
    if (t > BITES[2][0] + 1.0) { v.alpha = 0; f.done = true; }
  }
  /* حافة القضمة المسننة فوق جسم الضحية */
  F.drawBiteEdge = function (ctx, v) {
    const f = v._fin; if (!f || f.type !== 'devour' || !(f.clipFrac > .02) || f.clipFrac >= 1) return;
    const pal = W.pal(v) || { m: '#5b3a8a', hi: '#8a63c4', dk: '#2a1a46' }, R = (v.spec.prop.chestW || 55) * (v.scale || 1) * .62;
    ctx.save(); const y = f.cutY;
    ctx.beginPath(); ctx.moveTo(v.x - R, y + 6);
    const n = 9; for (let i = 0; i <= n; i++) { const x = v.x - R + (2 * R) * i / n, yy = y + (i % 2 ? -7 : 5) + Math.sin(i * 7.3 + f.t) * 1.5; ctx.lineTo(x, yy); }
    ctx.lineTo(v.x + R, y + 12); ctx.lineTo(v.x - R, y + 12); ctx.closePath();
    const g = ctx.createLinearGradient(0, y - 8, 0, y + 12); g.addColorStop(0, pal.hi); g.addColorStop(.4, pal.m); g.addColorStop(1, pal.dk);
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  };
  function beginDevourFix() { }

  /* ---------- سبايدر مان: شرنقة شبكة ---------- */
  function beginCocoon(f) { f.n = 0; try { Sfx.play('thwip'); } catch (e) { } }
  function stepCocoon(f, dt) {
    const v = f.v; v.velX = v.velY = 0;
    const segs = ['torso', 'upF', 'foreF', 'upB', 'foreB', 'thighF', 'shinF', 'thighB', 'shinB', 'torso', 'head'];
    while (f.n < segs.length && f.t > f.n * .16) {
      const sg = segs[f.n++];
      WFX.add(v, { kind: 'web', seg: sg, u: .5, v: 0, r: sg === 'torso' ? 26 : 17, rot: Math.random() * 6, major: true, ang: 0 });
      WFX.add(v, { kind: 'web', seg: sg, u: .25, v: .2, r: 14, rot: Math.random() * 6, major: true, ang: 0 });
      try { Fx.spawn('glow', v.x + rnd(-30, 30), v.y - rnd(20, 140), { life: .25, size: 22, col: '#ffffff', layer: 1 }); } catch (e) { }
    }
    if (f.t > 2.2) f.done = true;
  }

  /* ---------- ٣) ثانوس: يتحوّل إلى غبار ---------- */
  function beginDissolve(f) {
    const v = f.v; f.s0 = v.scale || 1;
    try { Sfx.play('snap'); } catch (e) { }
    Fx.spawn('glow', f.at.x, f.at.y - 110, { life: .7, size: 140, col: '#ffd166', layer: 1 });
    Cam.hitStop = .08;
  }
  function stepDissolve(f, dt) {
    const v = f.v, t = f.t, D = 2.1;
    v.velX = v.velY = 0;
    const k = Math.min(1, t / D);
    v.alpha = 1 - k * k;
    let J; try { J = joints(v.spec, v.pose); } catch (e) { return; }
    const col = (v.spec.pal && v.spec.pal.suit) || '#888', col2 = '#b9b3a6';
    const pts = [J.head, J.chest, J.hip, { x: J.armF.ex, y: J.armF.ey }, { x: J.armB.ex, y: J.armB.ey }, { x: J.legF.ex, y: J.legF.ey }, { x: J.legB.ex, y: J.legB.ey }];
    const n = Math.round(6 + k * 10);
    for (let i = 0; i < n; i++) {
      const p = pts[Math.floor(Math.random() * pts.length)];
      W.parts.push({ k: 'chunk', x: p.x + rnd(-12, 12), y: p.y + rnd(-14, 14), vx: rnd(30, 140) * (v.facing ? -v.facing : 1) * -1 + rnd(-20, 20), vy: rnd(-90, -20), g: -30, life: rnd(.9, 1.8), size: rnd(2.4, 5.5), col: Math.random() < .5 ? col : col2, rot: rnd(0, 6), vr: rnd(-4, 4), t: 0 });
    }
    if (t > D + .3) { v.alpha = 0; f.done = true; }
  }

  /* ---------- الحلقة العامة ---------- */
  const _fu = Fx.update;
  Fx.update = function (dt) {
    const r = _fu.apply(this, arguments);
    try {
      for (let i = F.list.length - 1; i >= 0; i--) {
        const f = F.list[i]; f.t += dt;
        if (f.type === 'bisect') stepBisect(f, dt); else if (f.type === 'devour') stepDevour(f, dt); else if (f.type === 'cocoon') stepCocoon(f, dt); else stepDissolve(f, dt);
        /* الضحية تبقى مخفية بعد النهاية */
        if (f.type !== 'dissolve' || f.t < 2.4) { if (f.type === 'bisect') f.v.alpha = 0; }
        if (f.done) { if (f.type === 'devour') { f.v.alpha = 0; f.v.scale = f.s0; } if (f.type === 'bisect') { f.hold = (f.hold || 0) + dt; if (f.hold > 5) { F.list.splice(i, 1); } } else if (f.t > 6) F.list.splice(i, 1); }
      }
    } catch (e) { }
    return r;
  };

  /* إعادة التهيئة: عند استعادة الصحة أو بدء مستوى جديد */
  const _rr = Reaction.reset;
  Reaction.reset = function (a) { try { if (a && a._fin && a.hp > 0) { F.list.splice(F.list.indexOf(a._fin), 1); a._fin = null; a.alpha = 1; } } catch (e) { } return _rr.apply(this, arguments); };
  const _sl = Game.startLevel;
  Game.startLevel = function () { F.list.length = 0; return _sl.apply(this, arguments); };

  /* ---------- الرسم في 2D ---------- */
  const _daw = window.drawActorWorld;
  window.drawActorWorld = function (ctx, a) {
    if (a && a._fin && a._fin.type === 'devour' && a._fin.clipFrac > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(-5000, a._fin.cutY, 10000, 5000); ctx.clip();
      const r0 = _daw.apply(this, arguments); ctx.restore(); try { F.drawBiteEdge(ctx, a); } catch (e) { } return r0;
    }
    const r = _daw.apply(this, arguments);
    try { if (a && a._fin && a._fin.type === 'bisect') F.draw2D(ctx, a, (c, g) => { _daw.call(null, c, g); }); } catch (e) { }
    return r;
  };
  /* ---------- الرسم في 3D ---------- */
  if (window.R3D && typeof R3D.submit === 'function') {
    const _sub = R3D.submit;
    R3D.submit = function (a) {
      const r = _sub.apply(this, arguments);
      try { if (a && a._fin && a._fin.type === 'bisect') for (const g of a._fin.ghosts) _sub.call(R3D, g); } catch (e) { }
      try { if (a && a._fin && a._fin.type === 'devour') F.drawBiteEdge(Render.ctx, a); } catch (e) { }
      return r;
    };
    const _rend = R3D.render;
    R3D.render = function () {
      const r = _rend.apply(this, arguments);
      try {
        const T = window.THREE;
        for (const f of F.list) {
          if (f.type === 'devour' && f.clipFrac > 0) {
            const rig = R3D.rigs && R3D.rigs.get(f.v);
            if (rig) {
              if (!f._plane) { f._plane = new T.Plane(new T.Vector3(0, -1, 0), 0); (rig.mats || []).forEach(m => { m.clippingPlanes = [f._plane]; m.side = T.DoubleSide; m.needsUpdate = true; }); }
              const pl = R3D.place(f.v.x, f.cutY, rig.root.position.z); f._plane.constant = pl.y;
            }
            continue;
          }
          if (f.type !== 'bisect') continue;
          for (const g of f.ghosts) {
            const rig = R3D.rigs && R3D.rigs.get(g); if (!rig) continue;
            if (!g._plane) {
              g._plane = new T.Plane(new T.Vector3(g._half, 0, 0), 0);
              rig.root.traverse(o => { if (o.isMesh && o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; const nm = ms.map(m => { const c = m.clone(); c.clippingPlanes = [g._plane]; c.side = T.DoubleSide; c.clipShadows = true; return c; }); o.material = Array.isArray(o.material) ? nm : nm[0]; } });
            }
            g._plane.constant = -g._half * rig.root.position.x;
          }
        }
      } catch (e) { }
      return r;
    };
  }
})();

/* نهايات سينمائية إضافية: سوبرمان (الفضاء)، ثور (عمود البرق)، آيرون مان (شعاع الطاقة)، باتمان (الخفافيش والظلال) */
(function () {
  'use strict';
  const W = window.WFX; if (!W || typeof Reaction === 'undefined') return;
  const X = W.END = { list: [] };
  const skipV = v => !v || v._fin || v._end || (typeof HUM_BOSSES !== 'undefined' && HUM_BOSSES[v.kind] && !v.hero);
  const chunk = (x, y, vx, vy, col, life, size, g) => { try { W.parts.push({ k: 'chunk', x, y, vx, vy, g: g == null ? 300 : g, life, size, col, rot: rnd(0, 6), vr: rnd(-5, 5), t: 0 }); } catch (e) { } };
  function chestOf(v) { return { x: v.x, y: v.y - (v.spec.prop.hip + v.spec.prop.torso * .6) * (v.scale || 1) }; }
  function handOf(a) { try { const J = joints(a.spec, a.pose); return worldPoint(a, { x: J.armF.ex, y: J.armF.ey }); } catch (e) { return { x: a.x + 30 * (a.facing || 1), y: a.y - 100 }; } }
  function headOf(a) { try { const J = joints(a.spec, a.pose); return worldPoint(a, J.head); } catch (e) { return { x: a.x, y: a.y - 160 }; } }

  const _mf = W.maybeFinisher;
  W.maybeFinisher = function (v, hint) {
    const r = _mf.apply(this, arguments);
    try {
      if (skipV(v)) return r;
      const t = (typeof ctxAttack === 'function') ? ctxAttack() : (Combat.active || Combat.context); const at = (t && t.attacker) || hint; if (!at || at === v) return r;
      const type = ({ superman: 'space', thor: 'pillar', ironman: 'blast', batman: 'bats', mehmed: 'cannon', osman: 'charge', tashfin: 'charge', alparslan: 'charge', salah: 'slash', qutuz: 'slash', baybars: 'slash', tariq: 'slash' })[at.kind]; if (!type) return r;
      const f = { type, v, at, t: 0, done: false, ex: false }; if (type === 'cannon') { try { Ult.spawn('cannon', { a: at, b: v, dir: at.facing || 1, life: 2.6, fireT: 1.0 }); } catch (e) { } }
      v._end = f; X.list.push(f); v.velX = v.velY = 0;
      try { Sfx.play(type === 'pillar' ? 'thorLightning' : type === 'space' ? 'laser' : 'whoosh'); } catch (e) { }
    } catch (e) { if (window.console) console.warn('endings', e); }
    return r;
  };

  function hx(f, t) { const at = f.at, v = f.v, d = Math.sign(v.x - at.x) || 1; return v.x - d * 900 + d * Math.max(0, t - .2) * 1250; }
  const FC = k => { const h = (W.HIST_CALLS || {})[k]; return h || { col: '#8c1f24', col2: '#c9a227' }; };
  function step(f, dt) {
    const v = f.v, at = f.at, t = f.t, gy = v.ground != null ? v.ground : v.y; v.velX = v.velY = 0;
    const dir = Math.sign(v.x - at.x) || 1;
    if (f.type === 'space') {
      f.px = v.x; f.py = gy - 640;
      if (t < 1.65) {
        const k = Math.max(0, (t - .15) / 1.5); v.jump = -Math.pow(k, 1.6) * 600; v.y = gy + v.jump; v.x += Math.sin(t * 9) * .6;
        if (t > .2 && Math.random() < .8) try { Fx.spawn('streak', v.x, v.y + 20, { vx: rnd(-20, 20), vy: rnd(120, 260), life: .25, size: 22, col: 'rgba(255,255,255,.7)', layer: 1 }); } catch (e) { }
        if (Math.random() < .5) chunk(v.x + rnd(-14, 14), v.y - 40, rnd(-30, 30), rnd(60, 160), '#ffd0a0', .5, 2.4, 0);
      } else if (!f.ex) {
        f.ex = true; v.alpha = 0; try { Fx.burst(v.x, v.y - 40, 40, { col: '#ffb347', spd0: 120, spd1: 560, grav: 80, life: 1.1, layer: 1 }); Fx.spawn('glow', v.x, v.y - 40, { life: .8, size: 320, col: '#fff2c0', layer: 1 }); Fx.spawn('shock', v.x, v.y - 40, { life: .7, size: 160, col: 'rgba(255,230,160,.8)', layer: 1 }); Sfx.play('hitMassive'); Cam.shakeBy(16); } catch (e) { }
      }
      if (t > 2.6) f.done = true;
    } else if (f.type === 'pillar') {
      if (t > .15 && !f.ex) { f.ex = true; try { Fx.spawn('glow', v.x, v.y - 120, { life: .5, size: 300, col: '#bfe4ff', layer: 1 }); Cam.shakeBy(14); Sfx.play('thorThunder'); v.flash = 1; Fx.burst(v.x, v.y - 100, 34, { col: '#d9efff', type: 'spark', spd0: 150, spd1: 520, grav: 300, life: .5, layer: 1 }); } catch (e) { } }
      if (t > .15 && t < 1.6) { v.flash = Math.max(v.flash || 0, .5 + Math.sin(t * 40) * .3); if (Math.random() < .6) { const c = chestOf(v); chunk(c.x + rnd(-24, 24), c.y + rnd(-60, 70), rnd(-40, 40), rnd(-120, -40), Math.random() < .5 ? '#1c1c1f' : '#ff8a3a', rnd(.6, 1.4), rnd(2, 5), -20); } }
      if (t > 1.1) v.alpha = Math.max(0, 1 - (t - 1.1) / 1.0);
      if (t > 2.3) { v.alpha = 0; f.done = true; }
    } else if (f.type === 'blast') {
      if (t > 1.15 && !f.ex) { f.ex = true; try { const c = chestOf(v); Fx.burst(c.x, c.y, 46, { col: '#ffb347', spd0: 140, spd1: 620, grav: 160, life: 1, layer: 1 }); Fx.spawn('glow', c.x, c.y, { life: .7, size: 340, col: '#ffffff', layer: 1 }); Fx.spawn('shock', c.x, c.y, { life: .6, size: 180, col: 'rgba(160,230,255,.9)', layer: 1 }); Sfx.play('repulsorBlast'); Sfx.play('hitMassive'); Cam.shakeBy(20); } catch (e) { } }
      if (t > 1.15) { const k = Math.min(1, (t - 1.15) / .5); v.x += dir * 340 * dt * (1 - k); v.jump = -Math.sin(k * Math.PI) * 120; v.y = gy + v.jump; v.alpha = Math.max(0, 1 - k); if (Math.random() < .7) chunk(v.x, v.y - 70, rnd(-80, 80), rnd(-140, -20), Math.random() < .5 ? '#ff7a2a' : '#222', rnd(.5, 1.1), rnd(2.5, 5), 200); }
      if (t > 1.9) { v.alpha = 0; f.done = true; }
    } else if (f.type === 'bats') {
      if (t < 1.5) { const c = chestOf(v); if (Math.random() < .9) { const a0 = rnd(0, 6.28); chunk(c.x + Math.cos(a0) * 70, c.y + Math.sin(a0) * 60, -Math.sin(a0) * 160, Math.cos(a0) * 120 - 40, '#0c0c12', rnd(.7, 1.3), rnd(3.5, 6), 0); } if (Math.random() < .5) try { Fx.spawn('glow', c.x + rnd(-60, 60), c.y + rnd(-70, 70), { life: .6, size: 60, col: 'rgba(20,20,30,.6)', layer: 1 }); } catch (e) { } }
      if (!f.ex && t > .05) { f.ex = true; try { Sfx.play('whoosh'); } catch (e) { } }
      if (t > 1.8) f.done = true;
    } else if (f.type === 'cannon') {
      if (t > 1.05 && !f.ex) { f.ex = true; try { Sfx.play('cannon'); Cam.flashBy && Cam.flashBy(.2, '#ffd9a1'); Cam.shakeBy(22); const c = chestOf(v); Fx.burst(c.x, c.y, 44, { col: '#ffb347', spd0: 140, spd1: 600, grav: 200, life: 1, layer: 1 }); Fx.spawn('glow', c.x, c.y, { life: .7, size: 320, col: '#fff2c0', layer: 1 }); Fx.spawn('shock', c.x, c.y, { life: .6, size: 170, col: 'rgba(255,230,160,.9)', layer: 1 }); } catch (e) { } }
      if (t > 1.05) { const k = Math.min(1, (t - 1.05) / .6); v.x += dir * 360 * dt * (1 - k); v.jump = -Math.sin(k * Math.PI) * 140; v.y = gy + v.jump; v.alpha = Math.max(0, 1 - k * 1.1); if (Math.random() < .7) chunk(v.x, v.y - 70, rnd(-90, 90), rnd(-150, -20), Math.random() < .5 ? '#8a7d66' : '#222', rnd(.5, 1.1), rnd(2.5, 5), 220); }
      if (t > 2.0) { v.alpha = 0; f.done = true; }
    } else if (f.type === 'charge') {
      const cx = hx(f, t); const crossed = dir > 0 ? cx >= v.x - 40 : cx <= v.x + 40;
      if (crossed && !f.ex) { f.ex = true; try { Sfx.play('hitMassive'); Cam.shakeBy(18); const c = chestOf(v); Fx.burst(c.x, c.y, 34, { col: '#ffe2a1', type: 'spark', spd0: 140, spd1: 520, grav: 300, life: .6, layer: 1 }); Fx.spawn('shock', c.x, c.y, { life: .5, size: 150, col: 'rgba(255,230,160,.8)', layer: 1 }); v.flash = 1; f.tx = t; } catch (e) { } }
      if (f.ex) { const k = Math.min(1, (t - f.tx) / .7); v.x += dir * 420 * dt * (1 - k); v.jump = -Math.sin(k * Math.PI) * 90; v.y = gy + v.jump; v.alpha = Math.max(0, 1 - Math.max(0, (t - f.tx - .3)) / .6); if (t - f.tx > .95) { v.alpha = 0; f.done = true; } }
      if (t > 3.2) { v.alpha = 0; f.done = true; }
    } else if (f.type === 'slash') {
      if (t > .25 && !f.ex) { f.ex = true; try { Sfx.play('swordHit'); Sfx.play('hitHeavy'); Cam.shakeBy(12); const c = chestOf(v); Fx.burst(c.x, c.y, 30, { col: '#ffffff', type: 'spark', spd0: 160, spd1: 520, grav: 200, life: .5, layer: 1 }); Fx.spawn('glow', c.x, c.y, { life: .5, size: 240, col: '#fff2c0', layer: 1 }); v.flash = 1; } catch (e) { } }
      if (t > .25) { const k = Math.min(1, (t - .25) / .6); v.x += dir * 260 * dt * (1 - k); v.jump = -Math.sin(k * Math.PI) * 70; v.y = gy + v.jump; v.alpha = Math.max(0, 1 - Math.max(0, (t - .85)) / .6); }
      if (t > 1.6) { v.alpha = 0; f.done = true; }
    } else if (f.type === 'claws' || f.type === 'daggers' || f.type === 'drain') {
      const T0 = f.type === 'claws' ? .25 : f.type === 'daggers' ? .9 : 1.0;
      if (f.type === 'drain' && t < 1.9 && Math.random() < .9) { const c = chestOf(v), h = headOf(at); try { Fx.spawn('spark', c.x + rnd(-20, 20), c.y + rnd(-40, 40), { vx: (h.x - c.x) * 1.2, vy: (h.y - c.y) * 1.2, life: .8, size: 3.4, col: '#ff2a3a', layer: 1 }); } catch (e) { } }
      if (t > T0 && !f.ex) { f.ex = true; try { Sfx.play(f.type === 'daggers' ? 'swordHit' : 'hitHeavy'); Cam.shakeBy(12); const c = chestOf(v); Fx.burst(c.x, c.y, 30, { col: f.type === 'claws' ? '#c9b8ff' : f.type === 'daggers' ? '#7dffb0' : '#ff4a5a', type: 'spark', spd0: 140, spd1: 480, grav: 200, life: .6, layer: 1 }); Fx.spawn('glow', c.x, c.y, { life: .5, size: 230, col: f.type === 'daggers' ? '#b5ffd0' : '#ffd0e0', layer: 1 }); v.flash = 1; f.tx = t; } catch (e) { } }
      if (f.ex) { const k = Math.min(1, (t - f.tx) / .7); v.x += dir * 220 * dt * (1 - k); v.jump = -Math.sin(k * Math.PI) * 60; v.y = gy + v.jump; v.alpha = Math.max(0, 1 - Math.max(0, (t - f.tx - .15)) / .6); if (t - f.tx > .9) { v.alpha = 0; f.done = true; } }
      if (t > 3) { v.alpha = 0; f.done = true; }
    }
  }
  const _fu = Fx.update;
  Fx.update = function (dt) { const r = _fu.apply(this, arguments); try { for (let i = X.list.length - 1; i >= 0; i--) { const f = X.list[i]; f.t += dt; step(f, dt); if (f.done && f.t > 6) X.list.splice(i, 1); } } catch (e) { if (!X._e) { X._e = 1; console.warn('endings step', e); } } return r; };
  const _rr = Reaction.reset;
  Reaction.reset = function (a) { try { if (a && a._end && a.hp > 0) { const i = X.list.indexOf(a._end); if (i >= 0) X.list.splice(i, 1); a._end = null; a.alpha = 1; } } catch (e) { } return _rr.apply(this, arguments); };
  const _sl = Game.startLevel; Game.startLevel = function () { X.list.length = 0; return _sl.apply(this, arguments); };

  function bolt(ctx, x0, y0, x1, y1, w, col, seed) {
    const n = 14; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = col; ctx.shadowBlur = 24;
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? '#ffffff' : col; ctx.lineWidth = pass ? w * .45 : w; ctx.beginPath(); ctx.moveTo(x0, y0); for (let i = 1; i < n; i++) { const k = i / n; ctx.lineTo(lerp(x0, x1, k) + Math.sin(seed * 13 + i * 7.1 + pass) * 26 * (1 - k * .3), lerp(y0, y1, k)); } ctx.lineTo(x1, y1); ctx.stroke(); }
    ctx.restore();
  }
  function draw(ctx) {
    for (const f of X.list) {
      const v = f.v, at = f.at, t = f.t, gy = v.ground != null ? v.ground : v.y;
      if (f.type === 'space' && t < 2.5) {
        const a = Math.min(1, t / .5) * (t > 2.0 ? Math.max(0, 1 - (t - 2.0) / .5) : 1), px = f.px != null ? f.px : v.x, py = f.py != null ? f.py : gy - 640, R = 150;
        if (t < 2.05) { ctx.save(); ctx.globalAlpha = a * .9; const g = ctx.createRadialGradient(px - 40, py - 40, 10, px, py, R); g.addColorStop(0, '#9fd0ff'); g.addColorStop(.5, '#3c6fb0'); g.addColorStop(1, '#0b1a38'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, R, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(160,210,255,.5)'; ctx.lineWidth = 6; ctx.stroke(); ctx.restore(); }
        if (t > .6 && t < 1.65) { const h = headOf(at), c = chestOf(v); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ff2038'; ctx.lineWidth = 7; ctx.shadowColor = '#ff2038'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(c.x, c.y); ctx.stroke(); ctx.restore(); }
        if (t > 1.65 && t < 2.1) { const h = headOf(at); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ff2038'; ctx.lineWidth = 9; ctx.shadowColor = '#ff2038'; ctx.shadowBlur = 24; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(px, py); ctx.stroke(); ctx.restore(); }
        if (t > 2.05 && t < 2.5) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const k = (t - 2.05) / .45; ctx.globalAlpha = 1 - k; ctx.fillStyle = '#fff0c0'; ctx.beginPath(); ctx.arc(px, py, R * (1 + k * 1.4), 0, 7); ctx.fill(); ctx.restore(); }
      } else if (f.type === 'pillar' && t > .12 && t < .75) {
        const c = chestOf(v); ctx.save(); ctx.globalAlpha = Math.min(1, (.75 - t) * 3); bolt(ctx, c.x + 40, gy - 1300, c.x, c.y, 16, '#8fd0ff', Math.floor(t * 30)); ctx.restore();
      } else if (f.type === 'blast' && t < 1.25) {
        const h = handOf(at), c = chestOf(v);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (t < .75) { const k = t / .75; const g = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, 14 + 40 * k); g.addColorStop(0, '#ffffff'); g.addColorStop(.4, '#9fe8ff'); g.addColorStop(1, 'rgba(120,200,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, 14 + 40 * k, 0, 7); ctx.fill(); }
        else { const w = 30 * Math.min(1, (t - .75) / .12); ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = w; ctx.shadowColor = '#7fe0ff'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(c.x, c.y); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w * .4; ctx.stroke(); }
        ctx.restore();
      } else if (f.type === 'charge' && t < 2.6) {
        const h = FC(at.kind), dirA = Math.sign(v.x - at.x) || 1, base = hx(f, t), ph = t * 24, s = 1.5 * (at.scale || 1);
        const col = { hide: '#6b4a32', rider: h.col, head: '#e6e0d2', skin: '#c98d5a', steel: '#dbe5f0', tack: h.col2 };
        const rows = [[-dirA * 150, 1.05, 4], [-dirA * 40, 1.1, -6], [-dirA * 260, 1, 8], [-dirA * 360, .95, -2]];
        for (let i = rows.length - 1; i >= 0; i--) { try { Ult.horse(ctx, base + rows[i][0], gy + rows[i][2], s * rows[i][1], dirA, Object.assign({}, col, { hide: i % 2 ? '#3b2a20' : '#7a5a3a' }), ph + i * 1.7, { spear: at.kind !== 'osman' || i % 2 === 0, thrust: true, pennant: true, helm: at.kind !== 'tashfin', banner: i === 2 }); } catch (e) { } }
      } else if (f.type === 'claws' && f.ex && t - f.tx < .5) {
        const c = chestOf(v), k = (t - f.tx) / .5; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#b7a6ff'; ctx.shadowColor = '#8a7bff'; ctx.shadowBlur = 22; ctx.lineCap = 'round'; ctx.lineWidth = 9 * (1 - k * .5);
        for (let j = -1; j <= 1; j++) { const e = Math.min(1, k * 4); ctx.beginPath(); ctx.moveTo(c.x - 90 + j * 30, c.y - 100); ctx.lineTo(c.x - 90 + j * 30 + 180 * e, c.y - 100 + 200 * e); ctx.stroke(); } ctx.restore();
      } else if (f.type === 'daggers' && t < 1.1) {
        const c = chestOf(v), h = headOf(at); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = '#5fe39a'; ctx.shadowBlur = 16;
        for (let j = 0; j < 6; j++) { const u = Math.min(1, Math.max(0, (t - .2 - j * .08) / .5)); if (u <= 0) continue; const x0 = h.x + Math.cos(j * 1.05) * 60, y0 = h.y + Math.sin(j * 1.05) * 50 - 30, x = lerp(x0, c.x, u), y = lerp(y0, c.y, u), a = Math.atan2(c.y - y0, c.x - x0); ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#b5ffd0'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill(); ctx.restore(); }
        ctx.restore();
      } else if (f.type === 'slash' && t > .2 && t < .8) {
        const c = chestOf(v), k = (t - .2) / .6, h = FC(at.kind), col = at.kind === 'salah' ? '#ffd166' : at.kind === 'tariq' ? '#b8f0b0' : at.kind === 'leonardo' ? '#7fb2ff' : at.kind === 'shredder' ? '#dfe7f0' : at.kind === 'baybars' ? '#d9a6ff' : '#ffb0a0';
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.shadowColor = col; ctx.shadowBlur = 26; ctx.lineCap = 'round';
        for (let j = 0; j < 2; j++) { const sg = j ? -1 : 1, e = Math.min(1, k * 3 - j * .5); if (e <= 0) continue; ctx.strokeStyle = col; ctx.lineWidth = 12 * (1 - k * .6); ctx.beginPath(); ctx.moveTo(c.x - 130 * sg, c.y - 110); ctx.lineTo(c.x - 130 * sg + 260 * sg * e, c.y - 110 + 220 * e); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); }
        ctx.restore();
      }
    }
  }
  const _fd = Fx.draw;
  Fx.draw = function (ctx, layer) { const r = _fd.apply(this, arguments); try { if (layer === 1 && X.list.length) draw(ctx); } catch (e) { if (!X._de) { X._de = 1; console.warn('endings draw', e); } } return r; };
})();

/* ===== فجوات وطلقات داخل المجسّم ثلاثي الأبعاد (شيدر على خامة الشخصية) ===== */
(function () {
  'use strict';
  const W = window.WFX; if (!W || W.__mesh) return; W.__mesh = true;
  const NH = 6, ND = 8;
  const HEAD = 'uniform vec4 uHD;\nuniform vec4 uWH[' + NH + '];\nuniform float uWG[' + NH + '];\nuniform vec4 uWD[' + ND + '];\nuniform vec3 uWC[' + ND + '];\nvarying vec3 vWfxP;\n';
  const BODY = `
  if (uHD.w > 0.0 && length(vWfxP - uHD.xyz) < uHD.w) discard;
  for (int i = 0; i < ${NH}; i++) {
    vec4 h = uWH[i];
    if (h.w > 0.0) {
      float d = length(vWfxP.xy - h.xy);
      if (abs(vWfxP.z - h.z) < h.w * 3.0 + 40.0) {
        if (d < h.w) discard;
        float rim = h.w * 1.4;
        if (d < rim) { float t = (d - h.w) / (rim - h.w); diffuseColor.rgb *= mix(0.03, 1.0, t); totalEmissiveRadiance += vec3(1.0, 0.22, 0.02) * uWG[i] * (1.0 - t) * (1.0 - t) * 0.55; }
      }
    }
  }
  if (normal.z > -0.2) {
    for (int i = 0; i < ${ND}; i++) {
      vec4 q = uWD[i];
      if (q.w > 0.0) {
        float d = length(vWfxP.xy - q.xy);
        if (abs(vWfxP.z - q.z) < q.w * 4.0 + 40.0 && d < q.w * 2.6) {
          float ring = smoothstep(q.w * 2.6, q.w * 0.7, d);
          float core = smoothstep(q.w * 0.7, q.w * 0.42, d);
          diffuseColor.rgb = mix(diffuseColor.rgb, uWC[i], ring * 0.92);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), core);
        }
      }
    }
  }
`;
  function ensure(rig) {
    if (rig._wfx) return rig._wfx;
    const T = window.THREE; if (!T) return null;
    const U = {
      uHD: { value: new T.Vector4(0, 0, 0, 0) },
      uWH: { value: Array.from({ length: NH }, () => new T.Vector4(0, 0, 0, 0)) }, uWG: { value: new Array(NH).fill(0) },
      uWD: { value: Array.from({ length: ND }, () => new T.Vector4(0, 0, 0, 0)) }, uWC: { value: Array.from({ length: ND }, () => new T.Vector3(.5, 0, 0)) }
    };
    const patch = (m) => {
      if (!m || m.userData._wfx) return; m.userData._wfx = 1;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = 'varying vec3 vWfxP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWfxP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = HEAD + sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BODY);
      };
      m.customProgramCacheKey = () => 'wfx1';
      m.needsUpdate = true;
    };
    rig.root.traverse(o => { if (o.isMesh && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(patch); });
    rig._wfx = U; return U;
  }
  W.ensureMesh = ensure;
  W.mesh3d = function (a) {
    try { return !!(window.R3D && R3D.on && R3D.active3d && R3D.rigs && R3D.rigs.get(a) && R3D.rigs.get(a)._wfx); } catch (e) { return false; }
  };
  function update() {
    if (!(window.R3D && R3D.on && R3D.rigs)) return;
    for (const [a, rig] of R3D.rigs) {
      if (!a || !a.spec || a._ghost) continue;
      const st = W.wmap.get(a);
      let any = false;
      if (st) for (const w of st.list) if (w.kind === 'hole' || w.kind === 'bullet' || w.kind === 'burn') { any = true; break; }
      if (!any && !rig._wfx && !a._maskOff) continue;
      const U = ensure(rig); if (!U) continue;
      const H = U.uWH.value, D = U.uWD.value, C = U.uWC.value, G = U.uWG.value;
      for (let i = 0; i < NH; i++) { H[i].w = 0; G[i] = 0; } for (let i = 0; i < ND; i++) D[i].w = 0;
      if (!st) continue;
      let J; try { J = joints(a.spec, a.pose); } catch (e) { continue; }
      const z = rig.root.position.z, pal = W.pal(a), now = W.now;
      const u = (a.scale || 1) * Math.max(.7, (a.spec.prop.chestW || 55) / 55);
      let hi = 0, di = 0;
      for (let i = st.list.length - 1; i >= 0; i--) {
        const w = st.list[i];
        if (w.kind !== 'hole' && w.kind !== 'bullet' && w.kind !== 'burn') continue;
        const q = W.woundWorld(a, J, w), pl = R3D.place(q.x, q.y, z), age = now - w.t0;
        if (w.kind === 'hole') {
          if (hi >= NH) continue;
          const r = (w.r || 12) * u * pl.k * Math.min(1, .35 + age * 5);
          H[hi].set(pl.x, pl.y, z, r); G[hi] = w.flame ? Math.max(0, 1 - age / 10) : 0; hi++;
        } else {
          if (di >= ND) continue;
          const r = (w.kind === 'bullet' ? 2.6 * (w.sz || 1) : (w.r || 10) * .45) * u * pl.k;
          D[di].set(pl.x, pl.y, z, r);
          const c = w.kind === 'burn' ? [.05, .04, .04] : (pal && !w.metal ? hex(pal.m) : [.05, .05, .06]);
          C[di].set(c[0], c[1], c[2]); di++;
        }
      }
    }
  }
  function hex(h) { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(v => Math.pow(v, 2.2)); }
  if (window.R3D && typeof R3D.render === 'function') {
    const _r = R3D.render;
    R3D.render = function () { try { update(); } catch (e) { if (!R3D._wfxErr) { R3D._wfxErr = 1; console.warn('WFX mesh3d', e); } } return _r.apply(this, arguments); };
  }
})();

/* ===== وجه ثلاثي الأبعاد حقيقي تحت القناع: يظهر عند سقوط القناع ===== */
(function () {
  'use strict';
  const W = window.WFX; if (!W || W.__f3d) return; W.__f3d = true;
  const T = window.THREE; if (!T) return;
  const LOOK = {
    spider: { skin: '#e3b392', hair: '#4b3121', eye: '#6a4a2c', style: 'short', stub: 0 },
    black: { skin: '#cf9f7c', hair: '#15100c', eye: '#2c1c10', style: 'short', stub: .2 },
    batman: { skin: '#e2baa0', hair: '#110e0d', eye: '#3d4a58', style: 'slick', stub: .75 },
    ironman: { skin: '#e0b28e', hair: '#2a1b13', eye: '#4b301d', style: 'short', stub: .6, goatee: 1 },
    captain: { skin: '#ecbb94', hair: '#c7a047', eye: '#3c6ca6', style: 'side', stub: 0 }
  };
  W.LOOK3D = LOOK;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function rng(seed) { let s = (seed >>> 0) || 7; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const shade = (h, k) => { const c = hexRGB(h).map(v => Math.max(0, Math.min(255, Math.round(v * k)))); return 'rgb(' + c.join(',') + ')'; };

  /* ---------- خامة الجلد (مع الخدوش والكدمات حسب مستوى الضرر) ---------- */
  function paintSkin(cv, look, lvl, seed, bloodCol) {
    const w = cv.width, h = cv.height, c = cv.getContext('2d'), R = rng(seed);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, shade(look.skin, 1.04)); g.addColorStop(.5, look.skin); g.addColorStop(1, shade(look.skin, .86));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { c.fillStyle = 'rgba(' + (R() < .5 ? '90,50,35' : '255,235,220') + ',' + (R() * .06).toFixed(3) + ')'; c.fillRect(R() * w, R() * h, 1 + R() * 1.6, 1 + R() * 1.6); }
    const U = (u) => u * w, V = (v) => (1 - v) * h;
    const blob = (u, v, ru, rv, col) => { const gr = c.createRadialGradient(U(u), V(v), 0, U(u), V(v), ru * w); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(U(u), V(v)); c.scale(1, rv / ru * (w / h)); c.translate(-U(u), -V(v)); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.restore(); };
    blob(.43, .43, .05, .05, 'rgba(225,110,100,.32)'); blob(.57, .43, .05, .05, 'rgba(225,110,100,.32)');            /* وجنتان */
    blob(.44, .56, .04, .025, 'rgba(70,40,60,.35)'); blob(.56, .56, .04, .025, 'rgba(70,40,60,.35)');                  /* ظل محجر العين */
    /* فم وشفاه */
    c.fillStyle = 'rgba(176,86,86,.85)'; c.beginPath(); c.ellipse(U(.5), V(.335), w * .028, h * .018, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(150,70,72,.9)'; c.beginPath(); c.ellipse(U(.5), V(.316), w * .024, h * .014, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(70,25,28,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(U(.472), V(.327)); c.quadraticCurveTo(U(.5), V(.322), U(.528), V(.327)); c.stroke();
    c.strokeStyle = 'rgba(110,60,50,.25)'; c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(U(.5 + s * .03), V(.45)); c.quadraticCurveTo(U(.5 + s * .05), V(.4), U(.5 + s * .045), V(.34)); c.stroke(); }
    /* لحية خفيفة */
    if (look.stub) { for (let i = 0; i < 4200 * look.stub; i++) { const u = .38 + R() * .24, v = .12 + R() * .3; if (v > .3 && Math.abs(u - .5) < .05) continue; c.fillStyle = 'rgba(20,15,12,' + (.12 + R() * .3 * look.stub).toFixed(2) + ')'; c.fillRect(U(u), V(v), 1.3, 1.3); } }
    if (look.goatee) { c.fillStyle = 'rgba(30,20,15,.85)'; for (let i = 0; i < 2600; i++) { const u = .47 + R() * .06, v = .16 + R() * .12; c.fillRect(U(u), V(v), 1.6, 1.6); } c.fillStyle = 'rgba(30,20,15,.8)'; c.beginPath(); c.ellipse(U(.5), V(.385), w * .03, h * .006, 0, 0, 7); c.fill(); }
    /* ضرر */
    const bl = bloodCol || '#a80f1a';
    if (lvl >= 1) { for (let i = 0; i < 4 * lvl; i++) { const u = .36 + R() * .28, v = .22 + R() * .5, L = 18 + R() * 40, a = (R() - .5) * 2.4; c.strokeStyle = bl; c.globalAlpha = .85; c.lineWidth = 1.4; c.beginPath(); c.moveTo(U(u), V(v)); c.quadraticCurveTo(U(u) + Math.cos(a) * L * .5 + 3, V(v) + Math.sin(a) * L * .5, U(u) + Math.cos(a) * L, V(v) + Math.sin(a) * L); c.stroke(); c.strokeStyle = 'rgba(70,0,0,.6)'; c.lineWidth = .6; c.stroke(); c.strokeStyle = 'rgba(255,220,210,.35)'; c.lineWidth = .6; c.translate(1, 1); c.stroke(); c.translate(-1, -1); c.globalAlpha = 1; } }
    if (lvl >= 2) { blob(.565, .56, .045, .035, 'rgba(95,55,120,.6)'); blob(.585, .44, .04, .03, 'rgba(120,70,60,.5)'); }
    if (lvl >= 3) { blob(.435, .54, .04, .03, 'rgba(80,50,110,.55)'); c.strokeStyle = bl; c.lineWidth = 3; c.beginPath(); c.moveTo(U(.58), V(.62)); c.lineTo(U(.585), V(.5)); c.stroke(); c.fillStyle = bl; c.beginPath(); c.ellipse(U(.585), V(.5), 3, 5, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(U(.512), V(.31)); c.lineTo(U(.514), V(.25)); c.lineWidth = 3; c.stroke(); }
    if (lvl >= 4) { blob(.5, .5, .1, .1, 'rgba(120,20,25,.18)'); c.fillStyle = 'rgba(20,0,0,.85)'; c.beginPath(); c.ellipse(U(.45), V(.7), 7, 3, .6, 0, 7); c.fill(); }
    return cv;
  }
  function hairTex(look) {
    const cv = mk(256, 256), c = cv.getContext('2d'); c.fillStyle = look.hair; c.fillRect(0, 0, 256, 256);
    const R = rng(11); for (let i = 0; i < 900; i++) { c.strokeStyle = 'rgba(' + (R() < .5 ? '255,255,255' : '0,0,0') + ',' + (R() * .18).toFixed(2) + ')'; c.lineWidth = 1; c.beginPath(); const x = R() * 256, y = R() * 256; c.moveTo(x, y); c.lineTo(x + (R() - .5) * 10, y + 14 + R() * 18); c.stroke(); }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  function irisTex(col) {
    const cv = mk(128, 128), c = cv.getContext('2d'); const g = c.createRadialGradient(64, 64, 4, 64, 64, 60);
    g.addColorStop(0, '#050505'); g.addColorStop(.28, '#050505'); g.addColorStop(.3, shade(col, 1.5)); g.addColorStop(.8, col); g.addColorStop(1, shade(col, .45));
    c.fillStyle = '#f4f1ec'; c.fillRect(0, 0, 128, 128); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(46, 46, 9, 0, 7); c.fill();
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  }
  /* ---------- هندسة الرأس: كرة مشوّهة (أنف، حاجبان، وجنتان، ذقن) ---------- */
  function headGeo() {
    const g = new T.SphereGeometry(1, 72, 54), p = g.attributes.position, v = new T.Vector3();
    const G = (x, s) => Math.exp(-(x * x) / s);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      let x = v.x * .96, y = v.y * 1.1, z = v.z * .86;
      const fr = Math.max(0, v.x);                                                   /* جهة الوجه */
      x += fr * .2 * G(v.y + .02, .02) * G(v.z, .02);                                /* الأنف */
      x += fr * .05 * G(v.z, .012) * (v.y > -.1 && v.y < .3 ? 1 : 0);                /* جسر الأنف */
      x += fr * .085 * G(v.y - .3, .012) * Math.min(1, Math.abs(v.z) * 4);          /* نتوء الحاجب */
      x -= fr * .07 * G(v.y - .17, .014) * G(Math.abs(v.z) - .33, .02);              /* محجر العين */
      z *= 1 + .06 * G(v.y + .12, .06) * fr;                                         /* عظم الوجنة */
      x += (v.y < -.55 ? .13 * (-v.y - .55) * 2.2 * fr : 0);                         /* الذقن للأمام */
      if (v.y < -.35) z *= .9 + .1 * (1 - Math.min(1, (-v.y - .35) * 1.5));          /* الفك */
      x -= fr * .035 * G(v.y + .38, .008) * G(v.z, .05);                            /* تجويف تحت الشفة */
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); return g;
  }
  const GEO = { head: null };
  function build(look, seed) {
    const g = new T.Group(); GEO.head = GEO.head || headGeo();
    const cv = mk(1024, 512); paintSkin(cv, look, 0, seed);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const skin = new T.MeshStandardMaterial({ map: tex, roughness: .6, metalness: 0, envMapIntensity: .7 });
    const head = new T.Mesh(GEO.head, skin); head.castShadow = true; g.add(head);
    const neck = new T.Mesh(new T.CylinderGeometry(.46, .55, 1.3, 20), skin); neck.position.set(-.05, -1.25, 0); g.add(neck);
    /* العيون */
    const eyes = [], lids = [];
    const ir = irisTex(look.eye);
    for (const s of [-1, 1]) {
      const eg = new T.Group(); eg.position.set(.8, .17, s * .31); eg.rotation.y = s * .22;
      const ball = new T.Mesh(new T.SphereGeometry(.125, 24, 18), new T.MeshStandardMaterial({ map: ir, roughness: .18, metalness: 0 })); ball.rotation.y = Math.PI / 2; ball.scale.set(1, 1, 1);
      ball.rotation.set(0, -Math.PI / 2, 0); eg.add(ball);
      const lid = new T.Mesh(new T.SphereGeometry(.135, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5), skin); lid.rotation.set(0, 0, -Math.PI / 2); lid.rotation.z = -Math.PI / 2 - .18; eg.add(lid); lids.push(lid);
      g.add(eg); eyes.push(eg);
      const brow = new T.Mesh(new T.CapsuleGeometry(.032, .21, 6, 12), new T.MeshStandardMaterial({ color: look.hair, roughness: .85 }));
      brow.position.set(.86, .325, s * .31); brow.rotation.set(s * .06, s * .2, Math.PI / 2 + s * .06); g.add(brow);
    }
    /* أذنان */
    for (const s of [-1, 1]) { const ear = new T.Mesh(new T.SphereGeometry(.2, 16, 12), skin); ear.scale.set(.4, 1, .75); ear.position.set(-.05, -.02, s * .88); g.add(ear); }
    /* شعر */
    const hm = new T.MeshStandardMaterial({ map: hairTex(look), roughness: .85, side: T.DoubleSide });
    const cap = new T.Mesh(new T.SphereGeometry(1.07, 56, 36, 0, Math.PI * 2, 0, look.style === 'side' ? 1.18 : 1.05), hm); cap.scale.set(.99, 1.12, .91); cap.position.y = .02; cap.rotation.x = 0; g.add(cap);
    const back = new T.Mesh(new T.SphereGeometry(1.06, 56, 36, -Math.PI * .56, Math.PI * 1.0, 0, 1.7), hm); back.scale.set(.99, 1.12, .91); g.add(back);
    if (look.style === 'slick') { const top = new T.Mesh(new T.SphereGeometry(1.1, 40, 24, 0, Math.PI * 2, 0, .72), hm); top.scale.set(1.02, 1.15, .93); top.position.y = .08; g.add(top); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    return { g: g, cv: cv, tex: tex, skin: skin, lids: lids, lvl: 0, look: look, seed: seed };
  }
  /* ---------- قطعة القناع الساقطة (مجسّمة) ---------- */
  function buildMask(a) {
    const col = (a.spec.pal && a.spec.pal.suit) || '#a22', m = new T.Group();
    const mat = new T.MeshStandardMaterial({ color: col, roughness: .5, metalness: a.spec.metal ? .6 : .05, side: T.DoubleSide });
    const sh = new T.Mesh(new T.SphereGeometry(1.1, 32, 20, 0, Math.PI * 2, 0, Math.PI * .66), mat); sh.scale.set(1, 1.1, .92); sh.rotation.z = -Math.PI / 2; m.add(sh);
    for (const s of [-1, 1]) { const lens = new T.Mesh(new T.SphereGeometry(.2, 12, 8), new T.MeshStandardMaterial({ color: '#f4f6ff', roughness: .2, emissive: '#aab4d0', emissiveIntensity: .35 })); lens.scale.set(.5, .7, 1.2); lens.position.set(.85, .12, s * .32); m.add(lens); }
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    return m;
  }
  const FACES = new WeakMap();
  const bloodHex = (a) => { const p = W.pal(a); return p ? p.m : '#a80f1a'; };
  function dmgLevel(a) { const f = a.hp / (a.maxHp || 1); return f < .16 ? 4 : f < .26 ? 3 : f < .38 ? 2 : 1; }
  let ha0cache = {};
  function ha0(a, rig) {
    if (rig && rig.ha0 != null) return rig.ha0;
    if (ha0cache[a.kind] != null) return ha0cache[a.kind];
    try { const J0 = joints(a.spec, Object.assign({ gripF: 0, gripB: 0, ox: 0, oy: 0, rot: 0, sqx: 1, sqy: 1, lean2: 0, hipX: 0, armFw: 0, armBw: 0, legFw: 0, legBw: 0 }, POSE.idle())); ha0cache[a.kind] = J0.head.a; } catch (e) { ha0cache[a.kind] = -1.46; }
    return ha0cache[a.kind];
  }
  function update(dt) {
    if (!(window.R3D && R3D.on && R3D.rigs)) return;
    for (const [a, rig] of R3D.rigs) {
      if (!a || !a.spec || a._ghost) continue;
      let F = FACES.get(a);
      const on = !!a._maskOff && !!LOOK[a.kind] && rig.root.visible;
      a._face3dShown = on && !!F && F.g.visible;
      if (!on) { if (F) { F.g.visible = false; if (F.mask) F.mask.visible = false; if (rig._wfx) rig._wfx.uHD.value.w = 0; } if (F && !a._maskOff) { F.maskDone = false; } continue; }
      const scene = rig.root.parent; if (!scene) continue;
      if (!F) { F = { b: build(LOOK[a.kind], Math.floor(Math.random() * 9999) + 1) }; F.g = F.b.g; scene.add(F.g); FACES.set(a, F); }
      if (F.g.parent !== scene) scene.add(F.g);
      F.g.visible = true;
      const U = W.ensureMesh(rig); if (!U) continue;
      let J; try { J = joints(a.spec, a.pose); } catch (e) { continue; }
      const hp = worldPoint(a, J.head), z = rig.root.position.z, pl = R3D.place(hp.x, hp.y, z);
      const R = a.spec.prop.headR * (a.scale || 1) * pl.k;
      U.uHD.value.set(pl.x, pl.y, z, R * 1.5);
      const fr = a.facing || 1, da = J.head.a - ha0(a, rig);
      F.g.position.set(pl.x + fr * R * .02, pl.y, z); F.g.scale.setScalar(R * .98);
      F.g.rotation.order = 'ZYX'; F.g.rotation.set(0, fr > 0 ? -.42 : Math.PI + .42, -da * fr);
      /* مستوى الضرر → إعادة رسم الخامة */
      const lv = dmgLevel(a);
      if (lv !== F.b.lvl) { F.b.lvl = lv; paintSkin(F.b.cv, F.b.look, lv, F.b.seed, bloodHex(a)); F.b.tex.needsUpdate = true; }
      const tired = a._exh || lv >= 3; F.b.lids.forEach(l => { l.rotation.z = -Math.PI / 2 - (tired ? .75 : .2); });
      /* القناع الساقط */
      if (!F.maskDone) {
        F.maskDone = true; F.mask = F.mask || buildMask(a); scene.add(F.mask); F.mask.visible = true;
        F.mp = { x: pl.x, y: pl.y, z: z + R * .6, vx: -fr * R * 7, vy: R * 11, vz: R * 2, rx: 0, rz: 0, vr: (Math.random() - .5) * 9, R: R, gy: 0, still: false, sc: R * 1.05 };
        F.mask.scale.setScalar(F.mp.sc); F.mask.position.set(F.mp.x, F.mp.y, F.mp.z);
      }
      const mp = F.mp; if (mp && F.mask) {
        const gy = R3D.place(hp.x, (a.ground != null ? a.ground : a.y), z).y + mp.R * .5; mp.gy = gy;
        if (!mp.still) {
          mp.vy -= mp.R * 85 * dt; mp.x += mp.vx * dt; mp.y += mp.vy * dt; mp.z += mp.vz * dt; mp.rz += mp.vr * dt;
          if (mp.y <= gy) { mp.y = gy; mp.vy = -mp.vy * .32; mp.vx *= .5; mp.vz *= .5; mp.vr *= .45; if (Math.abs(mp.vy) < mp.R * 2.2) { mp.still = true; mp.vx = mp.vy = mp.vz = 0; } }
        }
        F.mask.position.set(mp.x, mp.y, mp.z); F.mask.rotation.set(Math.PI * .3, 0, mp.rz); F.mask.visible = true;
      }
    }
  }
  W.face3dOn = (a) => !!a._face3dShown;
  if (window.R3D && typeof R3D.render === 'function') {
    const _r = R3D.render; let last = performance.now();
    R3D.render = function () { const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; try { update(dt); } catch (e) { if (!R3D._f3err) { R3D._f3err = 1; console.warn('WFX face3d', e); } } return _r.apply(this, arguments); };
  }
})();

/* ===== قنبلة غاز الجوكر: دخان يغطي الشاشة وظلّان يتقاتلان ===== */
(function () {
  'use strict';
  const W = window.WFX; if (!W || W.__gas) return; W.__gas = true;
  let G = null, off = null, offc = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  W.gasStart = function (a, b, dur) { G = { a: a, b: b, t: 0, dur: dur || 3.4, fade: .7, slashes: [], blobs: Array.from({ length: 16 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: rnd(.18, .38), s: rnd(.02, .06), p: rnd(0, 6) })) }; };
  W.gasSlash = function () { if (!G) return; const b = G.b; G.slashes.push({ t: 0, x: b.x + rnd(-24, 24), y: b.y - rnd(40, 120) * (b.scale || 1), ang: rnd(-1.2, -.3) }); };
  W.gasActive = () => !!G;
  const _fu = Fx.update;
  Fx.update = function (dt) {
    const r = _fu.apply(this, arguments);
    if (G) { G.t += dt; for (const s of G.slashes) s.t += dt; if (G.t > G.dur + G.fade) G = null; }
    return r;
  };
  function env() { if (!G) return 0; const k = G.t; if (k < .35) return k / .35; if (k < G.dur) return 1; return Math.max(0, 1 - (k - G.dur) / G.fade); }
  function silhouette(ctx, a, m) {
    if (!a || !a.spec) return;
    const c2 = off.getContext('2d');
    c2.save(); c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, off.width, off.height); c2.setTransform(m); c2.globalAlpha = 1;
    try { drawActor(c2, a); } catch (e) { }
    c2.setTransform(1, 0, 0, 1, 0, 0); c2.globalCompositeOperation = 'source-in'; c2.fillStyle = '#04050a'; c2.fillRect(0, 0, off.width, off.height); c2.globalCompositeOperation = 'source-over';
    /* سيف الجوكر */
    if (a === G.a) {
      try {
        const J = joints(a.spec, a.pose), h = worldPoint(a, { x: J.armF.ex, y: J.armF.ey }), e0 = worldPoint(a, { x: J.armF.jx, y: J.armF.jy });
        let dx = h.x - e0.x, dy = h.y - e0.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        const bl = 78 * (a.scale || 1); c2.setTransform(m); c2.strokeStyle = '#04050a'; c2.lineCap = 'round';
        c2.lineWidth = 4.2 * (a.scale || 1); c2.beginPath(); c2.moveTo(h.x - dx * 6, h.y - dy * 6); c2.lineTo(h.x + dx * bl, h.y + dy * bl); c2.stroke();
        c2.lineWidth = 3 * (a.scale || 1); c2.beginPath(); c2.moveTo(h.x - dy * 9, h.y + dx * 9); c2.lineTo(h.x + dy * 9, h.y - dx * 9); c2.stroke();
        c2.setTransform(1, 0, 0, 1, 0, 0);
      } catch (e) { }
    }
    c2.restore();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = .96; ctx.drawImage(off, 0, 0); ctx.restore();
  }
  function drawGas(ctx) {
    const e = env(); if (e <= .01) return;
    const cv = ctx.canvas, m = ctx.getTransform();
    if (!off || off.width !== cv.width || off.height !== cv.height) { off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height; }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const Wd = cv.width, Hd = cv.height, t = G.t;
    ctx.globalAlpha = e * .9; ctx.fillStyle = '#6e7a6a'; ctx.fillRect(0, 0, Wd, Hd);
    for (const b of G.blobs) {
      const x = ((b.x + Math.sin(t * b.s * 6 + b.p) * .12) % 1) * Wd, y = ((b.y + Math.cos(t * b.s * 5 + b.p) * .1) % 1) * Hd, r = b.r * Math.max(Wd, Hd);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(150,170,140,.55)'); g.addColorStop(.6, 'rgba(110,130,105,.3)'); g.addColorStop(1, 'rgba(90,105,88,0)');
      ctx.globalAlpha = e; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const vg = ctx.createRadialGradient(Wd / 2, Hd / 2, Hd * .2, Wd / 2, Hd / 2, Hd * .9); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,25,10,.55)');
    ctx.globalAlpha = e; ctx.fillStyle = vg; ctx.fillRect(0, 0, Wd, Hd);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = e;
    silhouette(ctx, G.b, m); silhouette(ctx, G.a, m);
    ctx.restore();
    /* ومضات ضربات السيف */
    ctx.save(); ctx.setTransform(m);
    for (const s of G.slashes) { const k = s.t / .22; if (k > 1) continue; ctx.globalAlpha = (1 - k) * e; ctx.strokeStyle = '#eaf3e6'; ctx.lineWidth = 5 * (1 - k) + 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.x - Math.cos(s.ang) * 70 * k - 20, s.y - Math.sin(s.ang) * 70 * k); ctx.lineTo(s.x + Math.cos(s.ang) * 80 * k + 30, s.y + Math.sin(s.ang) * 80 * k); ctx.stroke(); }
    ctx.restore();
  }
  const _fd = Fx.draw;
  Fx.draw = function (ctx, layer) { const r = _fd.apply(this, arguments); try { if (layer === 1 && G) drawGas(ctx); } catch (e) { if (!W._gerr) { W._gerr = 1; console.warn('WFX gas', e); } } return r; };
})();

/* صخرة/بلاطة ثلاثية الأبعاد حقيقية (هالك/سوبرمان): مجسم Three.js بسمك وشقوق وملمس حجري */
(function () {
  'use strict';
  const T = window.THREE; if (!T || !window.WFX) return;
  const W = window.WFX;
  let tex = null, bump = null;
  function makeTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#8a9096'; g.fillRect(0, 0, 256, 256);
    const im = g.getImageData(0, 0, 256, 256), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 46 + Math.sin((i / 4 % 256) * .09) * 8; d[i] += n; d[i + 1] += n; d[i + 2] += n * 1.05; }
    g.putImageData(im, 0, 0);
    for (let k = 0; k < 90; k++) { g.fillStyle = 'rgba(' + (Math.random() < .5 ? '40,44,50' : '190,196,202') + ',' + (.06 + Math.random() * .12) + ')'; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 26, 3 + Math.random() * 14, Math.random() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(25,28,32,.75)'; g.lineWidth = 1.6;
    for (let k = 0; k < 9; k++) { let x = Math.random() * 256, y = Math.random() * 256; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { x += (Math.random() - .5) * 46; y += (Math.random() - .3) * 36; g.lineTo(x, y); } g.stroke(); }
    tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping;
    bump = new T.CanvasTexture(c); bump.wrapS = bump.wrapT = T.RepeatWrapping;
  }
  function geo(seed) {
    const g = new T.IcosahedronGeometry(1, 3); const p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed * .7) * .16 + Math.sin(v.z * 5.3 + v.x * 2 + seed * 1.3) * .08 + Math.sin(v.x * 9 + v.y * 7 + seed) * .035;
      v.multiplyScalar(1 + n);
      v.x *= 1.05; v.y *= .88; v.z *= .62;
      /* حواف مقطوعة كبلاطة: قصّ الأقطاب لتظهر وجوه مسطحة */
      v.z = Math.max(-.5, Math.min(.5, v.z));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  }
  const pool = new Map(); let lift = null, liftStamp = 0, liftInfo = null, geos = [];
  function mk(col, seed, size) {
    if (!tex) makeTex();
    if (!geos.length) for (let i = 0; i < 3; i++) geos.push(geo(i * 2.3 + 1));
    const m = new T.Mesh(geos[Math.floor(seed) % 3], new T.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 3.2, color: new T.Color(col || '#9aa1a7').multiplyScalar(1.15), roughness: .93, metalness: .02, flatShading: true }));
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; return m;
  }
  function scene3() { try { for (const [, rig] of R3D.rigs) if (rig.root.parent) return rig.root.parent; } catch (e) { } return null; }
  W.rock3dOn = function () { return !!(window.R3D && R3D.on && R3D.active3d); };
  W.rock3dProj = function () { return true; };
  W.rock3dLift = function (x, y, sz, actor, t) {
    if (!W.rock3dOn()) return false;
    liftInfo = { x, y, sz, actor, t }; liftStamp = performance.now(); return true;
  };
  function zOf(a) { try { const r = R3D.rigs.get(a); return r ? r.root.position.z : 0; } catch (e) { return 0; } }
  function update() {
    if (!W.rock3dOn() || typeof Proj === 'undefined') { for (const [, m] of pool) m.visible = false; if (lift) lift.visible = false; return; }
    const sc = scene3(); if (!sc) return;
    const live = new Set();
    for (const p of Proj.list) {
      if (p.type !== 'rock' || p.hit) continue;
      let m = pool.get(p); if (!m) { m = mk(p.col, Math.random() * 3, p.size); pool.set(p, m); sc.add(m); }
      const z = zOf(p.owner), pl = R3D.place(p.x, p.y, z), s = p.size * pl.k * (.92 + .04 * Math.sin(p.t * 18));
      m.visible = true; m.position.set(pl.x, pl.y, z + 6); m.scale.setScalar(s);
      m.rotation.set(p.t * 3.1, p.t * 1.7, -p.spin); live.add(p);
    }
    for (const [p, m] of pool) if (!live.has(p)) { sc.remove(m); m.material.dispose(); pool.delete(p); }
    const on = liftInfo && performance.now() - liftStamp < 90;
    if (on) {
      if (!lift) { lift = mk('#9aa1a7', 1, 100); }
      if (lift.parent !== sc) sc.add(lift);
      const z = zOf(liftInfo.actor), pl = R3D.place(liftInfo.x, liftInfo.y, z), s = liftInfo.sz * pl.k;
      lift.visible = true; lift.position.set(pl.x, pl.y, z - 4); lift.scale.setScalar(s * 1.02);
      lift.rotation.set(-.35, Math.sin(liftInfo.t * 1.3) * .2, Math.sin(liftInfo.t * 2.4) * .04);
    } else if (lift) lift.visible = false;
  }
  W.rock3dUpdate = update;
  if (window.R3D && typeof R3D.render === 'function') {
    const _r = R3D.render;
    R3D.render = function () { try { update(); } catch (e) { if (!R3D._rkErr) { R3D._rkErr = 1; console.warn('rock3d', e); } } return _r.apply(this, arguments); };
  }
})();

/* نظام الدفاع التفاعلي: الخصم يلاحظ الهجوم بعد زمن استجابة، ثم يصد/يتفادى/يفشل — والنتيجة تحدد الضرر والأثر */
(function () {
  'use strict';
  const W = window.WFX; if (!W || typeof Combat === 'undefined') return;
  const D = W.DEF = { now: 0, log: [], stats: { block: 0, partial: 0, break: 0, dodge: 0, late: 0, fail: 0, none: 0 }, on: true };
  /* خصائص كل شخصية: زمن الاستجابة rt، احتمال الصد blk، التفادي dod، الإرهاق sta، النمط cls */
  const SW = { cls: 'sword', rt: .30, blk: .52, dod: .2, sta: 100 };
  const CL = {
    hulk: { cls: 'brute', rt: .36, blk: .48, dod: .04, sta: 140 }, thanos: { cls: 'brute', rt: .34, blk: .5, dod: .06, sta: 140 },
    venom: { cls: 'brute', rt: .3, blk: .44, dod: .18, sta: 125 }, superman: { cls: 'brute', rt: .26, blk: .52, dod: .12, sta: 140 },
    goblin: { cls: 'agile', rt: .3, blk: .25, dod: .4, sta: 90 }, doom: { cls: 'armor', rt: .32, blk: .5, dod: .1, sta: 115 },
    ironman: { cls: 'armor', rt: .27, blk: .46, dod: .22, sta: 105 }, magneto: { cls: 'armor', rt: .3, blk: .44, dod: .12, sta: 105 },
    thor: { cls: 'hammer', rt: .32, blk: .52, dod: .08, sta: 125 },
    spider: { cls: 'agile', rt: .2, blk: .22, dod: .56, sta: 90 }, black: { cls: 'agile', rt: .2, blk: .25, dod: .5, sta: 90 },
    batman: { cls: 'boxer', rt: .24, blk: .52, dod: .3, sta: 105 }, flash: { cls: 'agile', rt: .13, blk: .12, dod: .66, sta: 80 },
    salah: Object.assign({}, SW), qutuz: Object.assign({}, SW, { rt: .32 }), tashfin: Object.assign({}, SW, { rt: .33, blk: .5 }),
    osman: Object.assign({}, SW, { rt: .34 }), mehmed: Object.assign({}, SW, { rt: .36, blk: .46 }), baybars: Object.assign({}, SW, { rt: .34, blk: .46, cls: 'spear' }),
    tariq: Object.assign({}, SW, { rt: .32 }), alparslan: { cls: 'bow', rt: .3, blk: .25, dod: .5, sta: 90 },
    pistol: { cls: 'soldier', rt: .5, blk: .2, dod: .35, sta: 60 }, rifle: { cls: 'soldier', rt: .52, blk: .2, dod: .3, sta: 60 },
    knife: { cls: 'soldier', rt: .44, blk: .35, dod: .3, sta: 60 }
  };
  const SKIP_KEY = /grab|throw|bind|wrap|webPull|webZip|webYank|webRagdoll|ragdoll|snap|convergence|moonThrow|dragSlam|coil|devour|ult_|finisher|cannon|storm|hysteria|rain/i;
  const GROUND_KEY = /stomp|ground|quake|spike|earth|slam|clap|smash|rockThrow|roar|shock/i;
  const BEAM_KEY = /laser|beam|heat|unibeam|ray|lightning|bolt|storm|blast|repulsor|breath|freeze/i;
  W.DEF.addClass = function (k, cls) { const t = { agile: { cls: 'agile', rt: .22, blk: .26, dod: .5, sta: 95 }, sword: { cls: 'sword', rt: .28, blk: .5, dod: .2, sta: 110 }, armor: { cls: 'armor', rt: .3, blk: .46, dod: .15, sta: 105 } }[cls]; if (t) CL[k] = t; };
  function cfg(a) { return a && CL[a.kind]; }
  function inPlay() { return typeof Game !== 'undefined' && Game.state === 'play'; }
  const rnd01 = Math.random;
  const fac = a => (a && a.facing) || 1;

  /* ---------- وضعيات الدفاع ---------- */
  function poseFor(b, act, high) {
    const c = cfg(b) || {};
    switch (act) {
      case 'parry': return P('swordWind', { aF1: 2.85, aF2: -1.0, aB1: 1.9, aB2: -1.7, torso: .1, hipY: 14 });
      case 'hammer': return P('guard', { aF1: 2.3, aF2: -.9, aB1: 1.6, aB2: -2.0, torso: .12 });
      case 'block': return high === false ? P('guard', { hipY: 28, torso: .38, aF1: 1.0, aF2: -1.0, aB1: 1.1, aB2: -1.1 }) : P('guard', { aF1: 2.05, aF2: -2.15, aB1: 2.1, aB2: -2.1, torso: .2, hipY: 14, headT: .12, gripF: .9, gripB: .9 });
      case 'duck': return P('crouch', { hipY: 46, torso: .55, headT: .25 });
      case 'lean': return P('dodge', { rot: .55, torso: -.2, hipY: 4 });
      case 'step': return P('dodge', { rot: .3, torso: .05, hipY: 8 });
      case 'brace': return P('guardBreak', { aF1: 2.0, aF2: -2.0, torso: .2 });
      case 'break': return P('guardBreak');
    }
    return P('guard');
  }
  function actFor(b, kind, key) {
    const c = cfg(b), cl = c.cls;
    if (kind === 'beam') return cl === 'agile' ? 'lean' : (cl === 'hammer' ? 'hammer' : 'brace');
    if (kind === 'ranged') {
      if (cl === 'agile' || cl === 'boxer' || cl === 'bow' || cl === 'soldier') return rnd01() < .5 ? 'duck' : 'step';
      if (cl === 'sword' || cl === 'spear') return 'step';
      if (cl === 'hammer') return 'hammer';
      return 'block';
    }
    const low = /kick|low|sweep/i.test(key);
    if (cl === 'agile') return rnd01() < .62 ? 'lean' : 'block';
    if (cl === 'sword' || cl === 'spear') return rnd01() < .75 ? 'parry' : 'step';
    if (cl === 'hammer') return 'hammer';
    if (cl === 'bow') return rnd01() < .6 ? 'step' : 'block';
    if (cl === 'soldier') return rnd01() < .5 ? 'step' : 'block';
    if (cl === 'boxer' && rnd01() < .3) return 'lean';
    return low ? 'block-low' : 'block';
  }
  function isBlockAct(a) { return /^block|parry|hammer|brace/.test(a); }

  /* ---------- كشف التهديد ---------- */
  function animSpeed(a, t) { try { const an = a.anim; if (an && t && t.elapsed > .03) return Math.max(1, Math.min(3.2, an.t / t.elapsed)); } catch (e) { } return 1; }
  function nextImpactEta(a) {
    try {
      const an = a.anim; if (!an || !an.seq) return null; let best = null; const sp = animSpeed(a, Combat.active);
      for (const c of an.seq) { if (!c || typeof c.fire !== 'function' || !(c.t > an.t + .01)) continue; const e = (c.t - an.t) / sp; if (best == null || e < best) best = e; }
      return best;
    } catch (e) { return null; }
  }
  function eligible(t) {
    if (!t || !Combat.valid(t) || !D.on) return false;
    const a = t.attacker, b = t.target, atk = t.atk || {};
    if (!cfg(b) || b.kind === 'joker' || b.defeated || b.hp <= 0 || b.held || b._fin || b._ghost) return false;
    if (atk.ultimate || /^(web|tendril|hands|grip)$/.test(String(atk.constraint || '')) || t.rig) return false;
    if (SKIP_KEY.test(String(atk.key || ''))) return false;
    return true;
  }
  function scan(dt) {
    const t = Combat.active; if (!t) return;
    const b = t.target, a = t.attacker;
    let df = b && b._def;
    if (df && df.tid !== t.id) df = b._def = null;
    if (!df) {
      if (!eligible(t)) return;
      const atk = t.atk, key = String(atk.key || '') + ' ' + String(atk.name || '');
      let kind = null, pr = null;
      pr = (typeof Proj !== 'undefined') && Proj.list.find(p => p.attack === t && !p.hit && !/web/.test(p.type));
      if (pr) kind = 'ranged';
      else if (typeof CineFX !== 'undefined' && CineFX.items.some(f => f.attack === t && /laser|beam|bolt|storm|breath/i.test(f.type || ''))) kind = 'beam';
      else if (BEAM_KEY.test(key) && Math.abs(a.x - b.x) > 200) kind = 'beam';
      else {
        if (t.elapsed > .04 && !(atk.ranged || (typeof isRangedAttackSpec === 'function' && isRangedAttackSpec(atk)))) kind = 'melee';
      }
      if (!kind) return;
      const c = cfg(b);
      const ground = GROUND_KEY.test(key);
      const st = b.state; if (!(st === 'ready' || st === 'idle')) return;
      const rt = c.rt * (.8 + rnd01() * .5) * (kind === 'melee' ? .42 : kind === 'ranged' ? .75 : .6);
      let eta = .5;
      if (kind === 'ranged' && pr) { eta = Math.max(.05, Math.abs(pr.x - b.x) / Math.max(200, Math.abs(pr.vx || 900))); }
      else if (kind === 'melee' && nextImpactEta(a) != null) { eta = Math.max(.08, nextImpactEta(a)); }
      else if (kind === 'melee') { const d0 = Math.abs(a.x - b.x), g0 = Combat.gap(a, b); eta = Math.max(.1, (atk.hits && atk.hits[0] || .5) - t.elapsed) + ((d0 > g0 + 115 && (Combat.active && (t.kind === 'arena' || t.kind === 'pvp'))) ? Math.min(.95, Math.max(.36, (d0 - g0 - 18) / 760)) : 0); }
      else if (kind === 'beam') eta = Math.max(.2, (atk.hits && atk.hits[0] || .6) - t.elapsed);
      df = b._def = { tid: t.id, t0: D.now, rt: rt, kind: kind, act: 'none', started: false, hold: 0, hits: 0, ground: ground, eta: eta, hitAt: D.now + eta };
      /* هل يحاول؟ الجنود والشخصيات العادية قد لا يتفاعلون */
      const tryP = c.cls === 'soldier' ? .72 : .93;
      if (rnd01() > tryP || ground) { df.act = 'none'; D.stats.none++; return; }
      let act = actFor(b, kind, key);
      let high = true; if (act === 'block-low') { act = 'block'; high = false; }
      df.act = act; df.high = high;
      /* تفادي بالخطوة يحتاج مساحة */
      if (act === 'step' || act === 'lean') {
        const away = Math.sign(b.x - a.x) || 1, room = away > 0 ? (Layout.arenaMax - 40 - b.x) : (b.x - Layout.arenaMin - 40);
        if (room < 55) df.act = act = (act === 'lean' ? 'block' : 'duck');
      }
    }
    if (df.act === 'none' || df.tid !== t.id) return;
    if (df.started && isBlockAct(df.act)) { const e2 = nextImpactEta(a); if (e2 != null && e2 < .7) df.hold = Math.max(df.hold, D.now + .3); }
    if (!df.started) {
      const lead = (df.act === 'step' || df.act === 'lean' || df.act === 'duck') ? .15 : .18;
      const startAt = df.t0 + Math.max(df.rt, df.eta - lead);
      if (D.now >= startAt) startAct(b, a, df);
    }
  }
  function startAct(b, a, df) {
    df.started = true; df.tStart = D.now;
    if (!(b.state === 'ready' || b.state === 'idle')) { df.act = 'none'; return; }
    b.facing = Math.sign(a.x - b.x) || fac(b);
    b.state = 'block';
    b.poseT = poseFor(b, df.act, df.high); b.rate = 26;
    const away = Math.sign(b.x - a.x) || 1;
    if (df.act === 'step') { try { moveTo(b, (b.x - b.homeX) + away * 80, 0, .24, 'out'); Sfx.play('whoosh'); } catch (e) { } }
    else if (df.act === 'lean') { try { moveTo(b, (b.x - b.homeX) + away * 52, 0, .2, 'out'); Sfx.play('whoosh'); } catch (e) { } }
    else if (df.act === 'duck') { try { Sfx.play('whoosh'); } catch (e) { } }
    df.hold = D.now + (df.act === 'step' || df.act === 'lean' || df.act === 'duck' ? .55 : 1.0);
  }

  /* ---------- نتيجة الاصطدام ---------- */
  function resolve(t, e, b, a) {
    const df = b._def; if (!df || df.tid !== t.id) return null;
    const c = cfg(b); if (!c) return null;
    const p = Number.isFinite(e.power) ? e.power : .5;
    df.hits++;
    if (df.act === 'none') return { o: 'none' };
    /* وصل الاصطدام قبل أن يكتمل الدفاع؟ */
    const lead = df.started ? (D.now - df.tStart) : -1;
    if (lead < .05) { D.stats.late++; D.log.push({ o: 'late', who: b.kind, by: a.kind, atk: t.atk && t.atk.key, dmg: -1, tt: +(D.now - df.t0).toFixed(2), eta: +df.eta.toFixed(2), rt: +df.rt.toFixed(2), st: df.started, kind: df.kind }); return { o: 'late' }; }
    const stamina = b._sta == null ? c.sta : b._sta;
    const sf = Math.min(1, .35 + stamina / (c.sta * .8));
    const mass = Reaction.mass ? Reaction.mass(b) : 1;
    const isHero = t.kind === 'enemy' || (Game.mode === 'sp' && b === Game.hero);
    let base = isBlockAct(df.act) ? c.blk : c.dod;
    if (df.kind === 'ranged') base *= .75; if (df.kind === 'beam') base *= .5;
    base *= sf * (isHero ? .7 : 1) * (df.hits > 1 ? .8 : 1);
    if (p >= 1.3) base *= .7;
    const r = rnd01();
    const multi = (t.atk && t.atk.realHits || 1) > 1;
    if (isBlockAct(df.act)) {
      const heavy = p >= (1.1 + mass * .12) || stamina < 14;
      b._sta = Math.max(0, stamina - (7 + p * 16)); b._staT = D.now;
      if (r < base) { if (heavy) { D.stats['break']++; return { o: 'break' }; } D.stats.block++; return { o: 'block' }; }
      if (r < base + .22) { D.stats.partial++; return { o: 'partial' }; }
      D.stats.fail++; D.log.push({ o: 'fail', who: b.kind, by: a.kind, atk: t.atk && t.atk.key, dmg: -1 }); return { o: 'fail' };
    }
    /* تفادي */
    b._sta = Math.max(0, stamina - 5); b._staT = D.now;
    if (r < base) { if (multi) { D.stats.dodge++; return { o: 'dodge' }; } D.stats.partial++; return { o: 'graze' }; }
    if (r < base + .2) { D.stats.partial++; return { o: 'graze' }; }
    D.stats.fail++; D.log.push({ o: 'fail', who: b.kind, by: a.kind, atk: t.atk && t.atk.key, dmg: -1 }); return { o: 'fail' };
  }

  const _hit = Combat.hit;
  Combat.hit = function (t, e) {
    let res = null, b = null, a = null;
    try {
      if (t && e && e.impactId && !e.visual && D.on && inPlay() && !(t.hits && t.hits.has(e.impactId))) { b = t.target; a = t.attacker; if (b && a && eligible(t)) res = resolve(t, e, b, a); }
    } catch (er) { if (window.console) console.warn('DEF resolve', er); }
    if (!res || res.o === 'none' || res.o === 'late' || res.o === 'fail') return _hit.apply(this, arguments);
    const p = Number.isFinite(e.power) ? e.power : .5;
    let dm = 1, pm = 1;
    if (res.o === 'block') { dm = .14; pm = .35; } else if (res.o === 'partial') { dm = .55; pm = .7; } else if (res.o === 'break') { dm = .75; pm = 1; }
    else if (res.o === 'dodge') { dm = 0; pm = .2; } else if (res.o === 'graze') { dm = .4; pm = .5; }
    const e2 = Object.assign({}, e, { damage: (e.damage || 0) * dm, power: p * pm });
    const noWound = res.o === 'block' || res.o === 'dodge' || res.o === 'partial';
    b._noWound = noWound;
    let dmg = 0;
    try { dmg = _hit.call(this, t, e2); } finally { b._noWound = false; }
    try { after(res.o, t, e, b, a, dmg); } catch (er) { if (window.console) console.warn('DEF after', er); }
    return dmg;
  };


  /* ضربة مضادة بصرية بعد الصد الكامل (بلا خصم صحة حتى لا تتأثر نتائج الأسئلة) */
  function counter(b, k) {
    const a = k.a; if (!a || a.defeated) { b._ctr = null; return; }
    const dir = Math.sign(a.x - b.x) || 1, c = cfg(b), melee = c && /sword|armor|hammer|spear/.test(c.cls);
    if (k.ph === 0) {
      k.ph = 1; k.t1 = D.now; b.facing = dir; b.state = 'block'; b.poseT = P(melee ? 'swordDown' : 'heavyPunch'); b.rate = 40;
      try { moveTo(b, (b.x - b.homeX) + dir * 38, 0, .16, 'out'); } catch (er) { }
      const df = b._def; if (df) df.hold = D.now + .5;
    } else if (k.ph === 1 && D.now - k.t1 > .12) {
      k.ph = 2; const px = a.x - dir * 24 * (a.scale || 1), py = a.y - a.spec.prop.hip * (a.scale || 1) * .9;
      try { Fx.burst(px, py, 12, { col: melee ? '#ffe2a1' : '#ffffff', type: 'spark', spd0: 100, spd1: 340, grav: 400, life: .3, layer: 1 }); Fx.spawn('shock', px, py, { life: .22, size: 44, col: 'rgba(255,255,255,.6)', layer: 1 }); Sfx.play(melee ? 'swordHit' : 'hitHeavy'); Fx.spawn('text', b.x, b.y - b.spec.prop.hip * b.scale - 70, { text: 'ردّ!', size: 22, col: '#ffe9a8', life: .6, vy: -40, layer: 1, fade: true }); } catch (er) { }
      a.flash = Math.max(a.flash || 0, .4);
    } else if (k.ph === 2 && D.now - k.t1 > .5) { b._ctr = null; }
  }

  function after(o, t, e, b, a, dmg) {
    const df = b._def; const sy = b.y - b.spec.prop.hip * b.scale * .75, dir = Math.sign(a.x - b.x) || 1;
    const sword = df && /parry/.test(df.act), c = cfg(b);
    if (o === 'block' || o === 'break' || o === 'partial') {
      const px = b.x + dir * 22 * (b.scale || 1);
      Fx.burst(px, sy, o === 'block' ? 9 : 14, { col: sword || c.cls === 'armor' || c.cls === 'hammer' ? '#ffe2a1' : '#cfe6ff', type: 'spark', spd0: 90, spd1: 300, grav: 500, life: .3, layer: 1 });
      Fx.spawn('shock', px, sy, { life: .22, size: 36, col: 'rgba(255,255,255,.5)', layer: 1 });
      try { Sfx.play(sword ? 'swordHit' : 'hitHeavy'); } catch (er) { }
      Fx.spawn('text', b.x, sy - 50, { text: o === 'break' ? 'كُسر الدفاع!' : o === 'partial' ? 'صد جزئي' : 'صد', size: 22, col: o === 'break' ? '#ffb3b3' : '#bfe3ff', life: .6, vy: -40, layer: 1, fade: true });
    }
    if (o === 'block' && !b.defeated && b.hp > 0 && !(t.atk && (t.atk.realHits || 1) > 1) && Math.random() < .5) b._ctr = { at: D.now + .3, a: a, ph: 0 };
    if (o === 'block' || o === 'partial') {
      /* يبقى واقفًا في وضع الدفاع بدل حركة إصابة كاملة */
      if (!b.defeated && b.hp > 0) { b.state = 'block'; b.hurtT = 0; b.flash = .15; b.poseT = poseFor(b, df.act, df.high); b.rate = 28; if (b.react) { b.react.state = Reaction.ST.READY; } df.hold = D.now + .45; }
    } else if (o === 'break') {
      if (!b.defeated && b.hp > 0) { b.poseT = P('guardBreak'); b.rate = 16; try { moveTo(b, (b.x - b.homeX) - dir * 70, 0, .3, 'out'); } catch (er) { } b._sta = Math.max(0, (b._sta || 0) - 20); df.hold = 0; }
    } else if (o === 'dodge' || o === 'graze') {
      Fx.spawn('text', b.x, sy - 50, { text: o === 'dodge' ? 'تفادي!' : 'خدش خفيف', size: 22, col: '#d4f5c8', life: .6, vy: -40, layer: 1, fade: true });
      if (o === 'dodge') { try { Fx.burst(b.x + dir * 10, sy, 6, { col: '#ffffff', spd0: 60, spd1: 180, grav: 0, life: .25, layer: 1 }); } catch (er) { } }
    }
    D.log.push({ o: o, who: b.kind, by: a.kind, atk: t.atk && t.atk.key, dmg: dmg }); if (D.log.length > 400) D.log.shift();
  }

  /* ---------- اتجاه الشخصيات: لا إدارة ظهر ---------- */
  function actors() {
    try {
      if (typeof Arena !== 'undefined' && Arena.active && Arena.actors) return Arena.actors;
      const L = []; if (Game.hero) L.push(Game.hero); if (Game.enemy) L.push(Game.enemy); return L;
    } catch (e) { return []; }
  }
  function facing() {
    const L = actors(); if (L.length < 2) return;
    for (const a of L) {
      if (!a || a.defeated || a._ghost || a._fin || a.held || a.state === 'down') continue;
      if (a.state !== 'ready' && a.state !== 'idle') continue;
      if (Combat.active && Combat.active.attacker === a) continue;
      let best = null, bd = 1e9;
      for (const o of L) { if (o === a || !o || o.defeated || o.hp <= 0) continue; const d = Math.abs(o.x - a.x); if (d < bd) { bd = d; best = o; } }
      if (best && bd > 6) { const f = best.x > a.x ? 1 : -1; if (a.facing !== f) a.facing = f; }
    }
  }

  /* ---------- الحلقة ---------- */
  const _cu = Combat.update;
  Combat.update = function (dt) { if (inPlay()) D.now += dt; return _cu.apply(this, arguments); };
  const _fu = Fx.update;
  Fx.update = function (dt) {
    const r = _fu.apply(this, arguments);
    try {
      if (!inPlay()) return r;
      if (!Combat.active) D.now += dt;
      scan(dt);
      for (const a of actors()) {
        if (!a) continue;
        const df = a._def;
        if (df && df.started && D.now < df.hold && a.state === 'block' && !a.defeated) { a.poseT = poseFor(a, df.act, df.high); }
        else if (a.state === 'block' && (!df || D.now >= df.hold || a.defeated)) { a.state = a.defeated ? a.state : 'ready'; }
        if (a._ctr) { const k = a._ctr; if (a.defeated || a.hp <= 0 || a.state === 'down' || a.hurtT > 0 && k.ph === 0 && D.now > k.at + .6) a._ctr = null; else if (D.now >= k.at) { counter(a, k); } }
        /* تعافي القدرة */
        if (a._sta != null) { const c = cfg(a); if (c && D.now - (a._staT || 0) > 1.2) a._sta = Math.min(c.sta, a._sta + dt * 16); }
      }
      facing();
    } catch (e) { if (!D._err) { D._err = 1; if (window.console) console.warn('DEF', e); } }
    return r;
  };
  /* إعادة الضبط عند بداية مستوى */
  const _sl = Game.startLevel;
  Game.startLevel = function () { try { for (const a of actors()) { if (a) { a._def = null; a._sta = null; } } } catch (e) { } return _sl.apply(this, arguments); };
})();

/* دخول سينمائي لكل شخصية عند بدء المواجهة + مناداة الشخصيات التاريخية */
(function () {
  'use strict';
  const W = window.WFX; if (!W || typeof Arena === 'undefined') return;
  const E = W.ENT = { list: [], banner: null, n: 0 };
  const STYLE = { superman: 'fly', ironman: 'fly', goblin: 'fly', spider: 'swing', black: 'swing', batman: 'drop', flash: 'dash', shadow: 'dash', hulk: 'leap', thor: 'thor', venom: 'ooze', thanos: 'stride', doom: 'hover', magneto: 'hover', funny: 'pop', joker: 'pop', sold: 'pop', pistol: 'pop', rifle: 'pop', knife: 'pop' };
  const HIST = {
    mehmed: { call: 'دستور! جلالة السلطان محمد الفاتح، فاتح القسطنطينية!', fact: 'فتح القسطنطينية سنة 1453م', col: '#2f6b3a', col2: '#c9a227' },
    osman: { call: 'دستور! جلالة السلطان عثمان الغازي، مؤسس الدولة العثمانية!', fact: 'أسّس الدولة العثمانية في مطلع القرن الرابع عشر الميلادي', col: '#8c1f24', col2: '#c9a227' },
    salah: { call: 'انتباه! جلالة السلطان صلاح الدين الأيوبي، محرر القدس!', fact: 'استعاد القدس سنة 1187م', col: '#2f4f8a', col2: '#b8202c' },
    tashfin: { call: 'انتباه! جلالة الأمير يوسف بن تاشفين، قائد معركة الزلاقة!', fact: 'قاد المرابطين في معركة الزلاقة سنة 1086م', col: '#3a4f7a', col2: '#d7c27a' },
    qutuz: { call: 'انتباه! جلالة السلطان سيف الدين قطز، بطل عين جالوت!', fact: 'قاد المسلمين في معركة عين جالوت سنة 1260م', col: '#7a2a2a', col2: '#c9a227' },
    baybars: { call: 'انتباه! جلالة السلطان الظاهر بيبرس، سلطان المماليك!', fact: 'شارك في معركة عين جالوت سنة 1260م ثم تولى السلطنة', col: '#5a3a7a', col2: '#c9a227' },
    alparslan: { call: 'دستور! جلالة السلطان ألب أرسلان، بطل ملاذكرد!', fact: 'انتصر على البيزنطيين في معركة ملاذكرد سنة 1071م', col: '#2f6b6b', col2: '#c9a227' },
    tariq: { call: 'انتباه! جلالة القائد طارق بن زياد، فاتح الأندلس!', fact: 'عبر إلى الأندلس سنة 711م', col: '#3a5f3a', col2: '#e6e0d2' }
  };
  W.HIST_CALLS = HIST;
  E.addStyle = function (k, s, t) { STYLE[k] = s; if (t) TSTYLE[k] = t; };
  /* تمييز الجيوش: عثماني (قلنسوة خوذة وراية)، مرابطون (رماح بلا خوذ، ألوان رملية)، أيوبي (راية صفراء ورماة)، مماليك، سلاجقة */
  const FAC = { mehmed: 'ott', osman: 'ott', salah: 'ayy', tashfin: 'mur', qutuz: 'mam', baybars: 'mam', alparslan: 'sel', tariq: 'umy' };
  const FACV = { ott: { hide: ['#5a3a26', '#2d2018'], sp: [1, 0, 1], helm: true, banner: 1, pen: 1 }, ayy: { hide: ['#c9b48a', '#8a7452'], sp: [0, 0, 1], helm: true, banner: 1, pen: 1, bow: 1 }, mur: { hide: ['#e8e0cc', '#a89a76'], sp: [1, 1, 1], helm: false, banner: 0, pen: 1 }, mam: { hide: ['#7a2a1a', '#3b2a20'], sp: [1, 0, 0], helm: true, banner: 1, pen: 0 }, sel: { hide: ['#6b4a32', '#8a6a46'], sp: [0, 1, 0], helm: false, banner: 1, pen: 1, bow: 1 }, umy: { hide: ['#e6e0d2', '#7a5a3a'], sp: [1, 1, 0], helm: false, banner: 0, pen: 1 } };
  W.escort = function (kind, i) { const f = FACV[FAC[kind]] || FACV.ott; return { hide: f.hide[i % 2], opts: { spear: !!f.sp[i % 3], pennant: !!f.pen, helm: f.helm && i !== 1, banner: !!f.banner && i === 1, bow: !!f.bow && i === 2 } }; };

  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, easeOut = t => 1 - Math.pow(1 - t, 3);

  /* مناد جهوري: صوت عربي عميق + بوق مُولَّد (يعمل حتى بدون أصوات نظام عربية) */
  function horn() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = E._ac || (E._ac = new AC()); if (c.state === 'suspended') c.resume();
      const t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .12); g.gain.setValueAtTime(.32, t + .9); g.gain.exponentialRampToValueAtTime(.001, t + 1.6); g.connect(c.destination);
      [[98, 0], [147, 0], [196, 0.35], [294, .35]].forEach(([f, d]) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .92, t + d); o.frequency.linearRampToValueAtTime(f, t + d + .25); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; o.connect(lp); lp.connect(g); o.start(t + d); o.stop(t + 1.7); });
    } catch (e) { }
  }
  function say(text, kind) {
    horn();
    try {
      const b = window.__CALL_B64 && window.__CALL_B64[kind];
      if (b && (!window.Sfx || Sfx.on !== false)) { const au = new Audio('assets/audio/243.mp3' + b); au.volume = 1; const pr = au.play(); if (pr && pr.catch) pr.catch(() => speak(text)); return; }
    } catch (e) { }
    speak(text);
  }
  function speak(text) {
    try {
      if (!window.speechSynthesis || (window.Settings && Settings.get().voice === false)) return;
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ar-SA'; u.rate = .85; u.pitch = .5; u.volume = 1; speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { }
  }
  function showBanner(h) {
    try {
      let d = document.getElementById('wfx-call'); if (!d) { d = document.createElement('div'); d.id = 'wfx-call'; d.style.cssText = 'position:fixed;left:50%;top:13%;transform:translateX(-50%);z-index:60;text-align:center;direction:rtl;pointer-events:none;transition:opacity .5s;max-width:88vw'; document.body.appendChild(d); }
      d.innerHTML = '<div style="font:900 26px system-ui,Tahoma,sans-serif;color:#ffe9a8;text-shadow:0 2px 0 #000,0 0 14px #000;padding:6px 18px;background:rgba(10,12,20,.55);border:1px solid rgba(255,220,140,.5);border-radius:14px">' + h.call + '</div><div style="margin-top:6px;font:700 16px system-ui,Tahoma,sans-serif;color:#fff;text-shadow:0 1px 0 #000,0 0 8px #000">' + h.fact + '</div>';
      d.style.opacity = '1'; clearTimeout(E._bt); E._bt = setTimeout(() => { d.style.opacity = '0'; }, 3600);
    } catch (e) { }
  }

  function nameCard(a) {
    const sp = (typeof HUM !== 'undefined' && HUM[a.kind]) || {}; const nm = sp.name || a.name || a.kind;
    showBanner({ call: nm, fact: (a.name && a.name !== nm) ? a.name : '', col: '#2f4f8a', col2: '#ffd166' });
  }
  /* ===== دخول السلطان محمد الفاتح السينمائي (صوت الفيديو الأصلي ~30.6 ث) ===== */
  const SULTAN_DUR = 30.6;
  function mkSkip(e) {
    try {
      let b = document.getElementById('wfx-skip');
      if (!b) { b = document.createElement('button'); b.id = 'wfx-skip'; b.textContent = 'تخطّي الدخول ⏭'; b.style.cssText = 'position:fixed;right:14px;top:92px;z-index:70;padding:9px 16px;font:800 15px system-ui,Tahoma,sans-serif;color:#fff;background:rgba(20,22,34,.78);border:1px solid rgba(255,220,140,.6);border-radius:12px;cursor:pointer'; document.body.appendChild(b); }
      b.style.display = 'block'; b.onclick = function (ev) { ev.stopPropagation(); e.skip = true; };
    } catch (er) { }
  }
  function playEntry(e) {
    try {
      if (e.done) return; if (e.a && e.a.kind !== 'mehmed') { try { say(HIST[e.a.kind].call, e.a.kind); } catch (er) { } return; } const b = window.__ENTRY_B64 && window.__ENTRY_B64.mehmed;
      if (b && (!window.Sfx || Sfx.on !== false)) { const au = new Audio('assets/audio/244.mp3' + b); au.volume = 1; e.audio = au; const pr = au.play(); if (pr && pr.catch) pr.catch(() => { }); }
    } catch (er) { }
  }
  function sultanStep(e, a, dt, dir, gy) {
    const T = e.t, sc = a.scale || 1, H = -(W.horse3dOn && W.horse3dOn() ? 150 : 96) * sc, DM = 62 * sc;
    const T1 = 13.5, T2 = 15.5, T3 = 20.5, T4 = 28.6;
    const c01 = v => Math.max(0, Math.min(1, v));
    a.alpha = 1; a.facing = dir; a.velX = a.velY = 0;
    const hrest = e.x1 - dir * DM;
    const hxRide = lerp(e.x0, hrest, ease(c01(T / T1)));
    const back = T > T3 ? ease(c01((T - T3) / (T4 - T3))) * 1300 : 0;
    const px = e.hx == null ? hxRide : e.hx; e.hx = hxRide - dir * back; e.back = back; e.rest = T >= T1;
    const spd = Math.abs(e.hx - px) / Math.max(dt, 1e-3); e.hphase = (e.hphase || 0) + dt * Math.min(9, spd * .13);
    e.dust = (e.dust || 0) + dt; if (spd > 25 && e.dust > .7) { e.dust = 0; try { dustRing(e.hx - dir * 40, gy, 20, 2); } catch (er) { } }
    if (T < T2) {
      a.x = e.hx; a.jump = H + Math.sin(T * 1.6) * 1.2 * sc; a.poseT = P('lanceHold', { hipY: 14, torso: .12 }); a.rate = 6;
    } else if (T < T3) {
      const u = c01((T - T2) / (T3 - T2)), q = ease(u);
      a.x = e.hx + dir * q * DM; a.jump = H * (1 - q) - Math.sin(u * Math.PI) * 26 * sc;
      a.poseT = u < .55 ? P('lanceHold', { hipY: 10, torso: .05 }) : P('idle', { hipY: 4 }); a.rate = 4;
      if (u > .97 && !e.landed) { e.landed = 1; try { dustRing(a.x, gy, 46, 8); Sfx.play('fall'); } catch (er) { } }
    } else {
      a.x = e.x1; a.jump = 0;
      a.poseT = (T < T3 + 3.2) ? P('guard') : stance(a); a.rate = 5;
    }
  }
  function enter(a, delay) {
    if (!a || a._ghost) return;
    const kind = a.kind, hist = HIST[kind] ? kind : null, style = hist ? 'horse' : STYLE[kind];
    if (!style) return;
    const x1 = a.x, cx = (typeof Layout !== 'undefined' ? (Layout.arenaMin + Layout.arenaMax) / 2 : 640), side = x1 < cx ? -1 : 1;
    const e = { a, style, hist, t: -delay, dur: ({ fly: 1.5, swing: 1.6, drop: 1.5, dash: .9, leap: 1.4, thor: 1.5, ooze: 1.4, stride: 1.9, hover: 1.6, pop: .9, horse: 3.4 })[style] || 1.4, x1, side, x0: x1 + side * 760, done: false, last: 0 };
    if (hist && style === 'horse') { e.sultan = true; e.dur = SULTAN_DUR; e.x0 = x1 + side * 900; mkSkip(e); }
    a._ent = e; a._entReq = true; a._entDone = false; E.list.push(e);
    a.state = 'ent'; a.alpha = (style === 'horse' || style === 'pop') ? 0 : 1; a.x = e.x0; a.jump = 0;
    if (!hist) { const nowT = Date.now(); const at = Math.max(nowT + delay * 1000 + 250, (E.nextCall || 0)); E.nextCall = at + 2200; setTimeout(() => { try { nameCard(a); Sfx.play('whoosh'); } catch (er) { } }, at - nowT); }
    if (hist) { const nowT = Date.now(); const at = Math.max(nowT + delay * 1000 + 300, (E.nextCall || 0)); E.nextCall = at + 3200; setTimeout(() => { try { showBanner(HIST[kind]); if (e.sultan) playEntry(e); else say(HIST[kind].call, kind); } catch (er) { } }, at - nowT); }
  }
  const DURS = { fly: 1.5, swing: 1.6, drop: 1.5, dash: .9, leap: 1.4, thor: 1.5, ooze: 1.4, stride: 1.9, hover: 1.6, pop: .9, horse: 3.4 };
  W.enter = function (list) {
    const arr = (list || []).filter(a => a && !a._ghost).sort((p, q) => (HIST[q.kind] ? 1 : 0) - (HIST[p.kind] ? 1 : 0));
    let d = 0; E.nextCall = 0;
    for (const a of arr) { enter(a, d); const st = HIST[a.kind] ? 'horse' : STYLE[a.kind]; d += (HIST[a.kind] ? SULTAN_DUR : (DURS[st] || 1.4)) + 1.1; }
  };

  function finish(e) {
    const a = e.a; e.done = true; a._ent = null; a._entDone = true;
    if (e.sultan) { try { if (e.audio) { e.audio.pause(); e.audio = null; } const sb = document.getElementById('wfx-skip'); if (sb) sb.style.display = 'none'; } catch (er) { } }
    a.x = e.x1; a.jump = 0; a.alpha = 1; if (a.state === 'ent') { a.state = 'ready'; try { a.poseT = stance(a); } catch (er) { } a.rate = 14; }
    a.velX = a.velY = 0;
  }
  function land(a, big) {
    try { dustRing(a.x, a.ground, big ? 130 : 80, big ? 26 : 14); Fx.spawn('shock', a.x, a.ground, { life: .4, size: big ? 70 : 40, col: 'rgba(255,255,255,.4)', layer: 0 }); if (big) Cam.shakeBy(14); Sfx.play(big ? 'hulkStep' : 'fall'); } catch (e) { }
  }
  function step(e, dt) {
    const a = e.a;
    if (a.state !== 'ent' || a.defeated) { finish(e); return; }
    e.t += dt; if (e.t < 0) { a.x = e.x0; a.alpha = (e.style === 'horse' || e.style === 'pop') ? 0 : (e.style ? 0 : 1); if (e.style !== 'horse' && e.style !== 'pop') a.alpha = 0; return; }
    const k = Math.min(1, e.t / e.dur), dir = -e.side, gy = a.ground;
    a.facing = dir; a.velX = a.velY = 0;
    if (e.style !== 'horse' && e.style !== 'pop') a.alpha = 1;
    const sp = (px, py, n, col) => { try { Fx.spawn('streak', px, py, { vx: -dir * rnd(180, 360), vy: rnd(-20, 20), life: .22, size: 18, col: col || 'rgba(220,235,255,.7)', layer: 1 }); } catch (er) { } };
    switch (e.style) {
      case 'fly': {
        const q = easeOut(k); a.x = lerp(e.x0, e.x1, q); a.jump = -(1 - q) * 380 - Math.sin(k * Math.PI) * 40;
        a.poseT = k < .82 ? P('dash', { rot: -.9 * dir * -1 * (1 - k) }) : P('guard'); a.rate = 18; sp(a.x - dir * 30, a.y - 90);
        if (a.kind === 'ironman') { try { Fx.spawn('spark', a.x - dir * 8, a.y + 6, { vx: rnd(-40, 40), vy: rnd(80, 200), life: .3, size: 3, col: '#9fe0ff', layer: 1 }); } catch (er) { } }
        break;
      }
      case 'swing': {
        const q = ease(k); a.x = lerp(e.x0, e.x1, q); a.jump = -Math.sin(Math.min(1, k * 1.08) * Math.PI) * 360 * (1 - k * .35);
        a.poseT = k < .85 ? P('swing', { rot: -.5 * dir }) : P('crouch'); a.rate = 16;
        try { Fx.spawn('webbit', a.x - dir * 20, a.y - 330, { vx: rnd(-40, 40), vy: rnd(0, 60), life: .5, size: 2, col: '#eaf2ff', layer: 1 }); } catch (er) { }
        break;
      }
      case 'drop': {
        const q = k < .25 ? 0 : easeOut((k - .25) / .75); a.x = e.x1 + e.side * 90 * (1 - q); a.jump = -(1 - q) * 520; a.poseT = P(k < .7 ? 'crouch' : 'guard', { aF1: 2.1, aF2: -2.0 }); a.rate = 12;
        if (k < .25) a.alpha = k / .25 * .6; break;
      }
      case 'dash': { const q = easeOut(k); a.x = lerp(e.x0, e.x1, q); a.jump = 0; a.poseT = P('dash'); a.rate = 24; if (k < .85) for (let i = 0; i < 2; i++) sp(a.x - dir * rnd(20, 70), a.y - rnd(30, 150), 1, 'rgba(255,230,120,.8)'); break; }
      case 'leap': {
        const q = easeOut(Math.min(1, k * 1.15)); a.x = lerp(e.x1 + e.side * 300, e.x1, q); a.jump = -Math.sin(Math.min(1, k * 1.15) * Math.PI) * 480; a.poseT = P(k < .72 ? 'slam' : 'roar'); a.rate = 14; break;
      }
      case 'thor': { const q = k < .3 ? 0 : easeOut((k - .3) / .7); a.x = e.x1; a.jump = -(1 - q) * 640; a.poseT = P(k < .72 ? 'fireUp' : 'guard'); a.rate = 16; if (k > .28 && k < .34 && !e.bolt) { e.bolt = 1; try { Sfx.play('thorLightning'); Cam.shakeBy(6); Fx.spawn('glow', a.x, gy - 200, { life: .4, size: 220, col: '#bfe4ff', layer: 1 }); } catch (er) { } } if (k < .72) try { Fx.spawn('spark', a.x + rnd(-24, 24), a.y - rnd(0, 200), { vx: rnd(-80, 80), vy: rnd(-60, 60), life: .25, size: 2.5, col: '#bfe4ff', layer: 1 }); } catch (er) { } break; }
      case 'ooze': { const q = easeOut(k); a.x = lerp(e.x0 * .55 + e.x1 * .45, e.x1, q); a.jump = -Math.sin(Math.min(1, k * 1.1) * Math.PI) * 300; a.poseT = P(k < .75 ? 'swing' : 'roar'); a.rate = 15; try { Fx.spawn('spark', a.x - dir * 20, a.y - 80, { vx: rnd(-40, 40), vy: rnd(-20, 60), life: .5, size: 3, col: '#241037', layer: 1 }); } catch (er) { } break; }
      case 'stride': { a.x = lerp(e.x0 * .6 + e.x1 * .4, e.x1, k); a.jump = 0; a.poseT = P('guard', { torso: .1, hipY: 6 }); a.rate = 10; const ph = Math.floor(e.t / .42); if (ph !== e.ph) { e.ph = ph; try { Cam.shakeBy(4); Sfx.play('hulkStep'); dustRing(a.x, gy, 50, 6); } catch (er) { } } if (k > .85) a.poseT = P('roar'); break; }
      case 'hover': { const q = easeOut(k); a.x = lerp(e.x0 * .5 + e.x1 * .5, e.x1, q); a.jump = -(1 - q) * 260 - Math.sin(e.t * 5) * 6 * (1 - k); a.poseT = P(k < .8 ? 'point' : 'guard'); a.rate = 14; try { Fx.spawn('spark', a.x + rnd(-20, 20), a.y - rnd(0, 160), { vx: rnd(-30, 30), vy: rnd(-30, 30), life: .4, size: 2.5, col: a.kind === 'magneto' ? '#c97bff' : '#66e0ff', layer: 1 }); } catch (er) { } break; }
      case 'pop': { a.x = e.x1; a.jump = 0; if (!e.pf) { e.pf = 1; try { Fx.burst(a.x, a.y - 80, 22, { col: '#b8ff7a', spd0: 80, spd1: 280, grav: -50, life: .8, layer: 1 }); Sfx.play('whoosh'); } catch (er) { } } a.alpha = Math.min(1, k * 2); a.poseT = P('laugh'); break; }
      case 'horse': {
        if (e.sultan) { if (e.skip) e.t = e.dur; sultanStep(e, a, dt, dir, gy); break; }
        const gallop = Math.min(1, e.t / (e.dur * .62)); const q = easeOut(gallop);
        e.hx = lerp(e.x0, e.x1, q); e.rest = gallop >= 1;
        if (e.t < e.dur * .62) { a.alpha = 1; a.x = e.hx; a.jump = -(W.horse3dOn && W.horse3dOn() ? 150 : 96) * (a.scale || 1); a.poseT = P('lanceHold', { hipY: 14 }); a.rate = 14; e.hphase = (e.hphase || 0) + dt * 22; if (!e.hs) { e.hs = 1; try { Sfx.play('horseCharge'); } catch (er) { } } if (Math.random() < .6) try { dustRing(e.hx - dir * 40, gy, 30, 2); } catch (er) { } }
        else {
          if (!e.dm) { e.dm = 1; try { Sfx.play('whoosh'); land(a, true); const hh = HIST[e.hist] || {}; Fx.spawn('glow', a.x, gy - 120, { life: .9, size: 340, col: hh.col2 || '#ffd166', layer: 0 }); Fx.burst(a.x, gy - 80, 40, { col: hh.col2 || '#ffd166', spd0: 120, spd1: 420, grav: 60, life: 1, layer: 1 }); Cam.shakeBy(18); } catch (er) { } e.ht = 0; }
          e.ht += dt; const u = Math.min(1, (e.t - e.dur * .62) / (e.dur * .3)); a.alpha = 1; a.x = e.x1 - dir * (1 - u) * 30; a.jump = -Math.sin(Math.min(1, u) * Math.PI) * 60; a.poseT = P(u < 1 ? 'swordWind' : 'guard'); a.rate = 14;
          e.hx = e.x1 + dir * e.ht * 560; /* يواصل الحصان في اتجاه حركته */
          e.hphase += dt * 22;
        }
        break;
      }
    }
    if (k >= 1) { if (e.style === 'fly' || e.style === 'drop' || e.style === 'thor' || e.style === 'leap' || e.style === 'ooze' || e.style === 'swing') land(a, e.style === 'leap' || e.style === 'thor'); finish(e); }
  }

  /* رسم الخيول والحرس خلف/حول الشخصية (العالم 2D، ويظهر في وضع 3D أيضًا) */
  /* [إزاحة (موجب=أمام الشخصية)، عمق، حجم] — الحرس ضخم الأجسام */
  /* [إزاحة (موجب=أمام السلطان)، عمق، حجم، 'H' = كبير الحرس] */
  const GUARDS = {
    mehmed: [[-80, 18, 1.04], [-190, -8, 1.0], [-310, 22, 1.02], [-430, -14, 1.0], [150, 18, 1.02], [270, -14, 1.04], [390, 24, 1.0], [520, -6, 1.02], [210, 2, 1.1, 'H']],
    salah: [[360, 16, 1.06], [360, -18, 1.06], [520, 18, 1.02], [520, -20, 1.02], [-160, 16, 1.02], [-160, -16, 1.02], [-320, 16, 1.0], [-320, -18, 1.0], [230, 0, 1.1, 'H']],
    def: [[-160, 16, 1.04], [-160, -16, 1.04], [-320, 4, 1.0], [300, 16, 1.02], [300, -16, 1.02], [200, 0, 1.1, 'H']]
  };
  GUARDS.salah.clear = true; GUARDS.mehmed.clear = false;
  GUARDS.mehmedEntry = [[-150, 16, 1.04], [-150, -16, 1.04], [-280, 18, 1.02], [-280, -18, 1.02], [-410, 16, 1.0], [-410, -16, 1.0], [-540, 2, 1.0], [-85, 0, 1.1, 'H']];
  function drawHorses(ctx) {
    const use3d = !!(W.horse3dOn && W.horse3dOn()), L3 = [];
    const HH = use3d ? function (c, x, y, s, d, col, ph, o) { L3.push({ x: x, y: y, s: s, dir: d, ph: ph, noRider: !!(o && o.noRider), a: cur }); } : function (c, x, y, s, d, col, ph, o) { Ult.horse(c, x, y, s, d, col, ph, o); };
    let cur = null;
    for (const e of E.list) {
      if (e.style !== 'horse' || e.done || e.t < 0) continue; const a = e.a, h = HIST[e.hist]; if (!h) continue; cur = a;
      const dir = -e.side, gy = a.ground, s = 1.5 * (a.scale || 1) * 1.0, ph = e.hphase || 0;
      const col = { hide: '#6b4a32', rider: h.col, head: '#e6e0d2', skin: '#c98d5a', steel: '#dbe5f0', tack: h.col2 };
      const mainX = e.hx; if (mainX == null) continue;
      const L = e.sultan ? GUARDS.mehmedEntry : (GUARDS[e.hist] || GUARDS.def);
      const list = L.map((g, n) => ({ off: g[0] * dir, y: g[1], sc: g[2], h: g[3], n: n }));
      list.sort((p, q) => q.y - p.y);
      for (const g of list) { try { const o = W.escort(e.hist, g.n); let gx = mainX + g.off; if (e.sultan) gx = mainX + g.off; if (L.clear && g.off * dir > 0 && e.rest) { const t2 = Math.min(1, (e.ht || 0) / 1.0); gx = mainX + g.off + dir * t2 * 380; } HH(ctx, gx, gy + g.y, s * g.sc, dir, Object.assign({}, col, { hide: o.hide, rider: h.col }), ph + g.n * 1.7, Object.assign({}, o.opts, { helm: true, pennant: true, heavy: true, rscale: 1.5, herald: g.h === 'H', spear: g.h !== 'H' && g.n % 2 === 0, banner: g.h === 'H' ? h.col2 : false })); } catch (er) { } }
      try { HH(ctx, mainX, gy, s * 1.08, dir, col, ph, { noRider: true }); } catch (er) { }
    }
    if (use3d) { try { W.horse3dFrame(L3); } catch (er) { } }
  }
  const _fd = Fx.draw;
  Fx.draw = function (ctx, layer) { const r = _fd.apply(this, arguments); try { if (layer === 1) { if (E.list.length) drawHorses(ctx); else if (W.horse3dFrame) W.horse3dFrame([]); } } catch (er) { if (!E._derr) { E._derr = 1; console.warn('WFX ent draw', er); } } return r; };
  const _fu = Fx.update;
  Fx.update = function (dt) { const r = _fu.apply(this, arguments); try { for (let i = E.list.length - 1; i >= 0; i--) { const e = E.list[i]; if (!e.done) step(e, dt); if (e.done && (e.sultan || !e.style || e.style !== 'horse' || (e.ht || 0) > 1.6 || e.t > e.dur + 1.4)) E.list.splice(i, 1); else if (e.done && e.style === 'horse') { e.t += dt; e.ht = (e.ht || 0) + dt; e.hphase = (e.hphase || 0) + dt * 22; e.hx = e.x1 + (-e.side) * e.ht * 560; } } } catch (er) { if (!E._uerr) { E._uerr = 1; console.warn('WFX ent', er); } } return r; };

  /* ---- نقاط البدء ---- */
  function wrap(obj, name, pick) {
    const f = obj && obj[name]; if (typeof f !== 'function') return;
    obj[name] = function () { const r = f.apply(this, arguments); try { setTimeout(() => { try { W.enter(pick()); } catch (e) { } }, 30); } catch (e) { } return r; };
  }
  wrap(Arena, 'start', () => (Arena.actors || []).slice());
  wrap(Game, 'startBossPhase', () => [Game.hero, Game.enemy]);
  wrap(Game, 'startPVP', () => (Arena.actors && Arena.active) ? Arena.actors.slice() : [Game.hero, Game.enemy]);

  /* ---- 3.5: لا يظهر السؤال قبل أن ينتهي دخول البطل التاريخي + جملة الفائز ---- */
  W.entering = function () { try { return E.list.some(e => !e.done && e.sultan); } catch (er) { return false; } };
  function entNeed(t0) {
    try {
      const L = [Game.hero, Game.enemy].concat((typeof Arena !== 'undefined' && Arena.active && Arena.actors) || []);
      return L.some(a => { if (!a || a._ghost || !HIST[a.kind] || a._entDone) return false; if (a._entReq) return true; if (Date.now() - t0 < 1600) return true; a._entDone = true; return false; });
    } catch (er) { return false; }
  }
  function gateWrap(name) {
    const f = Game[name]; if (typeof f !== 'function') return;
    Game[name] = function () {
      const self = this, args = arguments, t0 = Date.now();
      if (!entNeed(t0)) return f.apply(self, args);
      Game['_gw_' + name] = (Game['_gw_' + name] || 0) + 1; const my = Game['_gw_' + name];
      if (name === 'askQuestion') { try { Game.answerLock = true; } catch (er) { } }
      (function chk() {
        if (Game['_gw_' + name] !== my) return;
        if (Date.now() - t0 > 60000 || !entNeed(t0)) { setTimeout(() => { if (Game['_gw_' + name] === my) f.apply(self, args); }, 450); return; }
        setTimeout(chk, 150);
      })();
    };
  }
  gateWrap('askQuestion'); gateWrap('prepareTurn');
  W.winSay = function () {
    try {
      if (W._winAt && Date.now() - W._winAt < 8000) return; W._winAt = Date.now();
      const TXT = 'انتصرت بفضل الله وعلشان باخد مع مستر محمد';
      const el = document.getElementById('batal-win-audio'); const b = el && el.textContent.trim();
      setTimeout(() => {
        try { if (b && (!window.Sfx || Sfx.on !== false)) { const au = new Audio('assets/audio/245.mp3' + b); au.volume = 1; const pr = au.play(); if (pr && pr.catch) pr.catch(() => { }); } } catch (er) { }
        try { const d = document.createElement('div'); d.textContent = TXT; d.style.cssText = 'position:fixed;left:50%;bottom:12%;transform:translateX(-50%);z-index:95;padding:14px 26px;font:900 clamp(18px,3.4vw,30px) system-ui,Tahoma,sans-serif;color:#fff3c4;background:rgba(18,20,34,.88);border:2px solid #ffd166;border-radius:16px;text-align:center;pointer-events:none;direction:rtl;box-shadow:0 8px 40px rgba(0,0,0,.5)'; document.body.appendChild(d); setTimeout(() => { try { d.remove(); } catch (er) { } }, 6500); } catch (er) { }
      }, 900);
    } catch (er) { }
  };
  (function () { const f = Game.pvpEnd; if (typeof f === 'function') Game.pvpEnd = function (winner) { const was = !this.pvp.over; const r = f.apply(this, arguments); if (was && winner) W.winSay(); return r; }; })();
  (function () { const f = Arena.end; if (typeof f === 'function') Arena.end = function () { const was = this.active, alive = (this.players || []).filter(p => !p.defeated && p.hp > 0).length; const r = f.apply(this, arguments); if (was && alive > 0) W.winSay(); return r; }; })();

  /* ---------- انتقال المراحل: حركة خاصة بكل شخصية (2D) ---------- */
  const TSTYLE = { spider: 'web', black: 'web', superman: 'fly', ironman: 'fly', goblin: 'fly', thor: 'fly', flash: 'run', shadow: 'run', hulk: 'leap', venom: 'leap', batman: 'glide', thanos: 'stride', doom: 'hover', magneto: 'hover', funny: 'hover' };
  W.transStyle = function (h) { if (!h) return 'web'; if (HIST[h.kind]) return 'horse'; return TSTYLE[h.kind] || 'web'; };
  W.transUpdate = function (h, dt, t, dur, k) {
    const st = W.transStyle(h); if (st === 'web') return;
    const x = h.x, gy = World.groundY; h.facing = 1; h.x = lerp(-160, World.W + 160, st === 'stride' ? k : ease(k));
    const sp = (col) => { try { Fx.spawn('streak', h.x - 30, h.y - rnd(30, 200), { vx: -rnd(200, 420), vy: rnd(-20, 20), life: .25, size: 20, col: col || 'rgba(230,240,255,.7)', layer: 1 }); } catch (er) { } };
    switch (st) {
      case 'fly': h.jump = -250 + Math.sin(t * 3) * 20; h.poseT = P('dash', { rot: -1.25 }); h.rate = 14; sp(); if (h.kind === 'ironman' || h.kind === 'goblin') { try { Fx.spawn('spark', h.x - 20, h.y + 10, { vx: -rnd(40, 120), vy: rnd(60, 160), life: .3, size: 3, col: h.kind === 'ironman' ? '#9fe0ff' : '#ffb347', layer: 1 }); } catch (er) { } } if (h.kind === 'thor') { h.poseT = P('fireUp', { rot: -1.1 }); try { Fx.spawn('spark', h.x + rnd(-20, 20), h.y - rnd(0, 180), { vx: rnd(-80, 80), vy: rnd(-60, 60), life: .2, size: 2.5, col: '#bfe4ff', layer: 1 }); } catch (er) { } } break;
      case 'run': h.jump = 0; h.poseT = P('dash'); h.rate = 26; sp('rgba(255,230,120,.85)'); sp('rgba(255,230,120,.85)'); break;
      case 'leap': { const ph = Math.abs(Math.sin(t * 3.2)); h.jump = -ph * 330; h.poseT = P(ph > .5 ? 'slam' : 'crouch'); h.rate = 14; const n = Math.floor(t * 3.2 / Math.PI); if (n !== h._ln) { h._ln = n; try { dustRing(h.x, gy, 90, 14); Cam.shakeBy(8); Sfx.play('hulkStep'); } catch (er) { } } break; }
      case 'glide': h.jump = -190 - Math.sin(t * 2) * 25; h.poseT = P('dash', { rot: -.5, aF1: 2.2, aF2: -1.0 }); h.rate = 12; sp('rgba(180,190,210,.6)'); break;
      case 'stride': { h.jump = 0; h.poseT = P('guard', { torso: .1 }); h.rate = 10; const n = Math.floor(t / .45); if (n !== h._sn) { h._sn = n; try { Cam.shakeBy(4); Sfx.play('hulkStep'); dustRing(h.x, gy, 50, 6); } catch (er) { } } break; }
      case 'hover': h.jump = -150 + Math.sin(t * 3) * 14; h.poseT = P('point'); h.rate = 14; try { Fx.spawn('spark', h.x + rnd(-20, 20), h.y - rnd(0, 170), { vx: rnd(-60, -10), vy: rnd(-30, 30), life: .4, size: 2.5, col: h.kind === 'magneto' ? '#c97bff' : '#66e0ff', layer: 1 }); } catch (er) { } break;
      case 'horse': h.jump = -64 * (h.scale || 1); h.poseT = P('lanceHold'); h.rate = 14; h._hph = (h._hph || 0) + dt * 22; if (Math.random() < .5) try { dustRing(h.x - 50, gy, 30, 2); } catch (er) { } break;
    }
  };
  W.transUnder = function (ctx, h) {
    if (W.transStyle(h) !== 'horse') return; const c = HIST[h.kind]; if (!c) return;
    const s = 1.5 * (h.scale || 1), col = { hide: '#6b4a32', rider: c.col, head: '#e6e0d2', skin: '#c98d5a', steel: '#dbe5f0', tack: c.col2 }, ph = h._hph || 0, gy = World.groundY;
    for (let i = 2; i >= 0; i--) { try { Ult.horse(ctx, h.x - 150 - i * 110, gy + (i % 2 ? -6 : 4), s * (1 - i * .04), 1, Object.assign({}, col, { hide: W.escort(h.kind, i).hide }), ph + i * 1.7, W.escort(h.kind, i).opts); } catch (er) { } }
    try { Ult.horse(ctx, h.x, gy, s * 1.08, 1, col, ph, { pennant: true }); } catch (er) { }
  };
})();

/* خيل بشكل أقرب للواقع (رقبة مقوسة، رأس طويل، عرف وذيل، أرجل بمفاصل وحوافر) بدل شكل الجمل */
(function () {
  'use strict';
  if (typeof Ult === 'undefined' || !Ult.horse) return;
  Ult.horse = function (ctx, x, y, s, dir, col, phase, opts) {
    const o = opts || {}, d = dir, g = phase;
    const hide = col.hide || '#6b4a32', dk = darkHex(hide, .45), lt = mixHex(hide, .22);
    const sw = Math.sin(g), sw2 = Math.sin(g + Math.PI), lift = v => Math.max(0, v);
    ctx.save(); ctx.translate(x, y); ctx.scale(s * d, s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* ذيل */
    ctx.strokeStyle = col.mane || dk; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-34, -58); ctx.bezierCurveTo(-52, -56 - sw * 4, -62 - sw * 6, -40, -60 - sw * 8, -16); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-34, -56); ctx.bezierCurveTo(-56, -50, -68 - sw * 6, -34, -66 - sw * 8, -12); ctx.stroke();
    /* أرجل: بعيدة ثم قريبة */
    const leg = (hx, hy, ph, far) => {
      const a = Math.sin(ph), kneeX = hx + a * 9 + 4, kneeY = hy + 17, footX = hx + a * 16 - (a > 0 ? 0 : 3), footY = lift(Math.cos(ph)) * -7;
      ctx.strokeStyle = far ? dk : hide; ctx.lineWidth = far ? 5.4 : 6.2;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY - 2); ctx.stroke();
      ctx.strokeStyle = '#1b1410'; ctx.lineWidth = far ? 6 : 7; ctx.beginPath(); ctx.moveTo(footX, footY - 5); ctx.lineTo(footX + .5, footY); ctx.stroke();
    };
    leg(-24, -44, g + 1.2, true); leg(24, -44, g + Math.PI + 1.2, true);
    /* الجسم */
    const gr = ctx.createLinearGradient(0, -70, 0, -30); gr.addColorStop(0, lt); gr.addColorStop(.55, hide); gr.addColorStop(1, dk);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-36, -52); ctx.bezierCurveTo(-38, -72, -14, -70, 0, -66); ctx.bezierCurveTo(16, -66, 30, -72, 36, -60); ctx.bezierCurveTo(40, -48, 30, -32, 10, -32); ctx.bezierCurveTo(-8, -30, -30, -32, -36, -52); ctx.fill();
    ctx.strokeStyle = 'rgba(15,8,4,.4)'; ctx.lineWidth = 1.2; ctx.stroke();
    /* عباءة السرج */
    ctx.fillStyle = col.tack || '#c9a227'; ctx.beginPath(); ctx.moveTo(-14, -66); ctx.lineTo(12, -66); ctx.lineTo(14, -44); ctx.lineTo(-12, -44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col.rider || '#2f4f8a'; ctx.fillRect(-12, -48, 24, 4);
    if (o.armor) { ctx.strokeStyle = 'rgba(220,230,240,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(22, -62); ctx.quadraticCurveTo(30, -48, 20, -36); ctx.stroke(); }
    leg(-30, -42, g, false); leg(30, -42, g + Math.PI, false);
    /* رقبة مقوسة */
    ctx.fillStyle = hide; ctx.beginPath(); ctx.moveTo(24, -64); ctx.bezierCurveTo(36, -78, 44, -96, 52, -104); ctx.lineTo(64, -98); ctx.bezierCurveTo(60, -84, 52, -68, 40, -52); ctx.closePath(); ctx.fill();
    /* عرف */
    ctx.strokeStyle = col.mane || dk; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(25, -66); ctx.bezierCurveTo(35, -82, 42, -98, 50, -108); ctx.stroke();
    ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { const t = k / 3; ctx.beginPath(); ctx.moveTo(28 + t * 22, -70 - t * 38); ctx.lineTo(22 + t * 22 - 6, -66 - t * 36 + Math.sin(g * 1.5 + k) * 2); ctx.stroke(); }
    /* رأس */
    ctx.fillStyle = hide; ctx.save(); ctx.translate(60, -98); ctx.rotate(.75); ctx.beginPath(); ctx.ellipse(8, 0, 17, 7.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = dk; ctx.beginPath(); ctx.ellipse(22, 1, 5.5, 5.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = hide; ctx.beginPath(); ctx.moveTo(54, -106); ctx.lineTo(55, -116); ctx.lineTo(61, -107); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#10100f'; ctx.beginPath(); ctx.arc(63, -99, 1.7, 0, 7); ctx.fill();
    ctx.strokeStyle = col.tack || '#c9a227'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(56, -105); ctx.lineTo(70, -90); ctx.moveTo(66, -96); ctx.quadraticCurveTo(50, -84, 38, -64); ctx.stroke();
    ctx.restore();
  /* الفارس */
  ctx.save();
  ctx.translate(x, y); ctx.scale(d, 1);
  if (o.noRider) { ctx.restore(); return; }
  { const rs = o.rscale || 1; ctx.translate(0, -62); ctx.scale(rs, rs); ctx.translate(0, 62); }
  const bob = Math.sin(g) * 2;
  const ply = col.rider || '#2f4f8a';
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-6, -62 + bob); ctx.quadraticCurveTo(-16, -52 + bob, -18, -40 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -62 + bob); ctx.quadraticCurveTo(14, -50 + bob, 12, -38 + bob); ctx.stroke();
  const tg = ctx.createLinearGradient(0, -96, 0, -58);
  tg.addColorStop(0, mixHex(ply, .2)); tg.addColorStop(1, darkHex(ply, .35));
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(-11, -58 + bob); ctx.quadraticCurveTo(-13, -84 + bob, -2, -90 + bob); ctx.quadraticCurveTo(11, -86 + bob, 12, -60 + bob); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(16,10,6,.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  /* حزام وسيف */
  ctx.strokeStyle = col.tack || '#c9a227'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-11, -64 + bob); ctx.lineTo(11, -66 + bob); ctx.stroke();
  /* الرأس: عمامة أو خوذة */
  ctx.fillStyle = col.skin || '#c98d5a';
  ctx.beginPath(); ctx.arc(2, -99 + bob, 7.4, 0, TAU); ctx.fill();
  ctx.fillStyle = col.head || '#e6e0d2';
  ctx.beginPath();
  if (o.helm) { ctx.moveTo(-8, -104 + bob); ctx.quadraticCurveTo(2, -114 + bob, 12, -104 + bob); ctx.quadraticCurveTo(12, -95 + bob, 2, -94 + bob); ctx.quadraticCurveTo(-8, -95 + bob, -8, -104 + bob); }
  else { ctx.moveTo(-10, -102 + bob); ctx.quadraticCurveTo(2, -112 + bob, 13, -102 + bob); ctx.quadraticCurveTo(6, -106 + bob, -10, -102 + bob); }
  ctx.closePath(); ctx.fill();
  if (o.heavy) {
    /* درع صدر وكتفان ورِيشة وخوذة مدببة */
    const pg = ctx.createLinearGradient(-12, -90 + bob, 12, -60 + bob); pg.addColorStop(0, '#f2f5fa'); pg.addColorStop(.5, '#9aa6b6'); pg.addColorStop(1, '#4b5666');
    ctx.fillStyle = pg; ctx.strokeStyle = 'rgba(10,10,14,.7)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-11, -62 + bob); ctx.quadraticCurveTo(-14, -84 + bob, -2, -89 + bob); ctx.quadraticCurveTo(12, -85 + bob, 12, -62 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col.tack || '#c9a227'; ctx.fillRect(-9, -74 + bob, 20, 2.2); ctx.beginPath(); ctx.arc(-1, -76 + bob, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#aab4c2'; ctx.beginPath(); ctx.ellipse(-11, -86 + bob, 6, 4, -.3, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(11, -86 + bob, 6, 4, .3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c4ccd8'; ctx.beginPath(); ctx.moveTo(-9, -103 + bob); ctx.lineTo(2, -122 + bob); ctx.lineTo(13, -103 + bob); ctx.quadraticCurveTo(2, -108 + bob, -9, -103 + bob); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col.rider || '#8c1f24'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(2, -122 + bob); ctx.quadraticCurveTo(-8 - Math.sin(g * 1.3) * 3, -126 + bob, -16 - Math.sin(g * 1.3) * 5, -116 + bob); ctx.stroke();
  }
  /* الذراع والسلاح */
  const armA = o.thrust ? .5 : (o.aim ? -.25 : Math.sin(g * 2) * .18);
  ctx.strokeStyle = ply; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -84 + bob); ctx.quadraticCurveTo(14, -80 + bob, 20 + armA * 6, -74 + bob); ctx.stroke();
  ctx.strokeStyle = col.steel || '#cfd8e2'; ctx.lineWidth = 2;
  if (o.bow) {
    ctx.beginPath(); ctx.arc(24 + armA * 6, -80 + bob, 15, -1.1, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, -92 + bob); ctx.lineTo(30, -68 + bob); ctx.stroke();
  } else if (o.spear) {
    ctx.beginPath(); ctx.moveTo(4, -78 + bob); ctx.lineTo(58, -92 + bob); ctx.stroke();
    ctx.fillStyle = col.steel || '#cfd8e2'; ctx.beginPath(); ctx.moveTo(58, -92 + bob); ctx.lineTo(70, -95 + bob); ctx.lineTo(60, -86 + bob); ctx.closePath(); ctx.fill();
    if (o.pennant) { ctx.fillStyle = col.tack || '#c9a227'; ctx.beginPath(); ctx.moveTo(46, -90 + bob); ctx.lineTo(58, -84 + bob); ctx.lineTo(44, -80 + bob); ctx.closePath(); ctx.fill(); }
  } else {
    ctx.beginPath(); ctx.moveTo(16, -76 + bob); ctx.quadraticCurveTo(36, -92 + bob, 52, -86 + bob); ctx.stroke();
    ctx.save(); ctx.translate(52, -86 + bob); ctx.rotate(-.5); ctx.fillStyle = col.steel || '#cfd8e2';
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(14, -8, 26, -3); ctx.quadraticCurveTo(14, 4, 0, 3); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  if (o.heavy) {   /* ترس دائري على الذراع الأخرى */
    ctx.save(); ctx.translate(-4, -72 + bob); const sg = ctx.createRadialGradient(-2, -2, 1, 0, 0, 12); sg.addColorStop(0, '#f1e3b0'); sg.addColorStop(.35, col.rider || '#8c1f24'); sg.addColorStop(1, '#2a1010');
    ctx.fillStyle = sg; ctx.strokeStyle = '#d6dde8'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d6dde8'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill(); ctx.restore();
  }
  if (o.herald) {   /* كبير الحرس: يرفع ذراعه بالنداء */
    ctx.strokeStyle = '#8e99a8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(4, -86 + bob); ctx.quadraticCurveTo(14, -104 + bob, 12 + Math.sin(g * 2) * 2, -122 + bob); ctx.stroke();
    ctx.fillStyle = col.skin || '#c98d5a'; ctx.beginPath(); ctx.arc(12, -125 + bob, 3.6, 0, TAU); ctx.fill();
  }
  if (o.banner) {
    ctx.strokeStyle = '#5a4526'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-14, -60 + bob); ctx.lineTo(-20, -118 + bob); ctx.stroke();
    const sway = Math.sin(g * 1.4) * 4;
    ctx.fillStyle = o.banner;
    ctx.beginPath(); ctx.moveTo(-20, -118 + bob); ctx.quadraticCurveTo(-46 + sway, -110 + bob, -52 + sway, -98 + bob);
    ctx.quadraticCurveTo(-38 + sway, -104 + bob, -20, -96 + bob); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
};
})();

/* خواتم ذهبية بفصوص في يدي محمد الفاتح (2D) */
(function () {
  'use strict';
  if (typeof HUM === 'undefined' || !HUM.mehmed) return;
  const s = HUM.mehmed, old = s.extraDraw;
  s.extraDraw = function (ctx, a, J, pal, g) {
    if (old) old.apply(this, arguments);
    try {
      const sc = (a.scale || 1), dir = a.facing || 1;
      for (const L of [J.armF, J.armB]) {
        if (!L) continue; const p = worldPoint(a, { x: L.ex, y: L.ey });
        ctx.save(); ctx.translate(p.x, p.y);
        ctx.fillStyle = '#e2bd55'; ctx.strokeStyle = '#6a4a0a'; ctx.lineWidth = 1 * sc;
        ctx.beginPath(); ctx.arc(-dir * 3 * sc, 1.5 * sc, 2.6 * sc, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c4223a'; ctx.beginPath(); ctx.arc(-dir * 3 * sc, -.4 * sc, 1.5 * sc, 0, 7); ctx.fill();
        ctx.fillStyle = '#e2bd55'; ctx.beginPath(); ctx.arc(dir * 1.6 * sc, 3 * sc, 2 * sc, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#6ec6ff'; ctx.beginPath(); ctx.arc(dir * 1.6 * sc, 1.6 * sc, 1.1 * sc, 0, 7); ctx.fill();
        ctx.restore();
      }
    } catch (e) { }
  };
})();

/* حصان مدرّع 3D حقيقي (فارس + حصان مدرّع) للدخول التاريخي في وضع 3D */
(function () {
  'use strict';
  const T = window.THREE, W = window.WFX; if (!T || !W) return;
  let tpl = null, started = false, failed = false; const pool = [];
  function load() {
    if (started) return; started = true;
    try {
      const b64 = window.__HORSE_B64; if (!b64 || !window.__HulkLib) throw new Error('missing');
      const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer; window.__HORSE_B64 = null;
      new window.__HulkLib.GLTFLoader().parse(bin, '', g => { g.scene.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false; } }); tpl = g.scene; }, e => { failed = true; console.warn('horse3d parse', e); });
    } catch (e) { failed = true; console.warn('horse3d', e); }
  }
  W.horse3dOn = function () { try { if (!(window.R3D && R3D.on && R3D.active3d) || failed) return false; if (!tpl) { load(); return false; } return true; } catch (e) { return false; } };
  W.horse3dMake = function () { if (failed) return null; if (!tpl) { load(); return null; } return make(); };   /* للمغامرة 3D (PH4) */
  W.horse3dPrewarm = function () { try { load(); } catch (e) { } return !!tpl; };
  function scene3() { try { for (const [, rig] of R3D.rigs) if (rig.root.parent) return rig.root.parent; } catch (e) { } return null; }
  function make() {
    const root = new T.Group(), inner = new T.Group(); root.add(inner);
    const m = tpl.clone(true); inner.add(m); inner.rotation.y = -.5;
    const rider = m.children.find(c => c.name === 'rider');
    /* حركة الأرجل: تحريك رأسي للرؤوس في منطقة الأرجل حول محور الورك (قطر متقاطع: يمين أمامي مع يسار خلفي) */
    const hm = m.children.find(c => c.isMesh && c !== rider); const U = { ph: { value: 0 }, amp: { value: 0 } };
    if (hm && hm.material) {
      const mat = hm.material.clone(); mat.onBeforeCompile = sh => {
        sh.uniforms.uPh = U.ph; sh.uniforms.uAmp = U.amp;
        sh.vertexShader = 'uniform float uPh; uniform float uAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
          vec3 transformed = vec3(position);
          float lw = clamp((0.78 - position.y) / 0.45, 0.0, 1.0); lw = lw * lw * (3.0 - 2.0 * lw);
          if (lw > 0.0) {
            float fr = position.x > -0.1 ? 1.0 : 0.0; float sd = position.z > 0.0 ? 0.0 : 3.14159;
            float phs = uPh + sd + (1.0 - fr) * 3.14159;
            float th = sin(phs) * 0.5 * uAmp * lw;
            float px = fr > 0.5 ? 0.48 : -0.8; float py = 0.78;
            float dx = position.x - px, dy = position.y - py;
            transformed.x = px + dx * cos(th) - dy * sin(th);
            transformed.y = py + dx * sin(th) + dy * cos(th) + max(0.0, cos(phs)) * 0.1 * uAmp * lw;
          }`);
      };
      mat.customProgramCacheKey = () => 'horseLegs'; hm.material = mat;
    }
    root.userData = { inner, rider, U, lastPh: null, amp: 0 }; return root;
  }
  /* list: [{x, y (أرض), s (مقياس الرسم الثنائي)، dir, ph, noRider, a}] */
  W.horse3dFrame = function (list) {
    const sc = scene3(); if (!sc || !tpl) return;
    for (let i = 0; i < Math.max(list.length, pool.length); i++) {
      let r = pool[i];
      if (i >= list.length) { if (r) r.visible = false; continue; }
      if (!r) { r = pool[i] = make(); sc.add(r); }
      const h = list[i]; r.visible = true;
      let z = 0; try { z = R3D.depthFor(h.y, h.a); } catch (e) { }
      const pl = R3D.place(h.x, h.y, z), U = 62.5 * h.s * pl.k, bob = Math.abs(Math.sin(h.ph || 0)) * .035 * U;
      r.position.set(pl.x, pl.y + bob, z); r.scale.set(h.dir * U, U, U); r.rotation.z = Math.sin(h.ph || 0) * .02;
      if (r.userData.rider) r.userData.rider.visible = !h.noRider;
      const ud = r.userData, ph = h.ph || 0, moving = ud.lastPh != null && Math.abs(ph - ud.lastPh) > 1e-4; ud.lastPh = ph;
      ud.amp += ((moving ? 1 : 0) - ud.amp) * .2; ud.U.ph.value = ph * 1.0; ud.U.amp.value = ud.amp * 1.5;
    }
  };
})();

/* مناظير الكاميرا في وضع 3D: كلاسيكي / شخص أول / ثالث / خلف الكتف / علوي مائل / علوي
   تُركَّب فوق R3D دون هدمه: الكاميرا الكلاسيكية تبقى مطابقة للـ2D كما هي. */
(function () {
  'use strict';
  const R = window.R3D, T = window.THREE, W = window.WFX || (window.WFX = {}); if (!R || !T) return;
  const KEY = 'batal_cam_v1';
  const VIEWS = [
    ['classic', 'جانبي كلاسيكي', 'Classic Side'], ['first', 'شخص أول', 'First-Person'], ['third', 'شخص ثالث', 'Third-Person'],
    ['shoulder', 'خلف الكتف', 'Over-the-Shoulder'], ['iso', 'علوي مائل', 'Isometric'], ['top', 'علوي', 'Top-Down'],
    ['orbit', 'حر (دوران)', 'Free Orbit'], ['cinema', 'سينمائي', 'Cinematic']
  ];
  const S = { view: 'classic', sens: 1, speed: 1, invert: false, zoom: 1, yaw: 0, pitch: 0, hud: true };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  if (!VIEWS.some(v => v[0] === S.view)) S.view = 'classic';
  S.yaw = 0; S.pitch = 0;
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ view: S.view, sens: S.sens, speed: S.speed, invert: S.invert, zoom: S.zoom, hud: S.hud, autoCine: S.autoCine !== false })); } catch (e) { } }
  const CAM = W.CAM = { S: S, VIEWS: VIEWS, active: false, save: save, mat: null };
  const cur = { p: new T.Vector3(), l: new T.Vector3(), fov: 30, up: new T.Vector3(0, 1, 0), init: false };
  const tgt = { p: new T.Vector3(), l: new T.Vector3(), fov: 30 };
  const V = new T.Vector3(), V2 = new T.Vector3(), BB = new T.Box3();
  let lastCam = null, hid = null, hidHead = null, hcache = new WeakMap(), frameN = 0, lastView = 'classic';

  /* من يتحكم فيه هذا اللاعب؟ (دور اللاعب في PVP، وإلا البطل) */
  function focus() {
    const G = window.KnowledgeGame ? window.KnowledgeGame.Game : null; if (!G) return null;
    let a = null, b = null;
    try {
      if (G.mode === 'pvp' && G.pvp) { a = G.pvp.turn === 1 ? G.hero : G.enemy; b = G.pvp.turn === 1 ? G.enemy : G.hero; }
      else { a = G.hero; b = G.enemy; }
    } catch (e) { }
    if (W.manualActor) { try { const m = W.manualActor(); if (m) { a = m.a || a; b = m.t || b; } } catch (e) { } }
    return { a: a, b: (b && b !== a && !b.defeated) ? b : b };
  }
  function allActors() {
    const out = []; try { for (const [a, rig] of R.rigs) if (rig.root.visible) out.push(a); } catch (e) { } return out;
  }
  function wpos(a) {
    const z = (R.depthFor ? R.depthFor(a.y, a) + (a._z3 || 0) : 0);
    const k = (R._k1 ? 1 : 1);
    return V2.set(a.x, -a.y, z);
  }
  function heightOf(a) {
    let h = hcache.get(a); const rig = R.rigs.get(a);
    if (!rig) return (h || 190 * (a.scale || 1));
    if (!h || frameN % 90 === 0) {
      try { rig.root.updateWorldMatrix(true, true); BB.setFromObject(rig.root); const hh = BB.max.y - BB.min.y; if (isFinite(hh) && hh > 40 && hh < 900) { h = hh; hcache.set(a, h); } } catch (e) { }
    }
    return h || 190 * (a.scale || 1);
  }
  const RND = () => window.KnowledgeGame && window.KnowledgeGame.Render;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  /* حساب الهدف لكل منظور */
  function compute(camera, dt) {
    const f = focus(); const a = f && f.a, b = f && f.b;
    const v = S.view; const sens = S.yaw, pit = S.pitch, zm = S.zoom;
    if (!a || !R.rigs.get(a)) return false;
    /* لقطات سينمائية تلقائية قصيرة: دخول الزعيم، القدرة الخارقة، الفوز. لا تعمل أثناء طور التحكم اليدوي */
    if (SH) {
      const now = performance.now(), u = (now - SH.t0) / SH.dur;
      if (u >= 1 || !R.rigs.get(SH.a) || (SH.b && !R.rigs.get(SH.b))) SH = null;
      else if (S.view !== 'classic') {
        const e = u * u * (3 - 2 * u), A = SH.a, B = SH.b || null, pa = wpos(A).clone(), hh = heightOf(A), pb = B ? wpos(B).clone() : pa.clone();
        if (SH.kind === 'boss' && isFinite(A.homeX)) pa.x = A.homeX; /* أثناء دخول الزعيم يكون خارج الشاشة: نصوّب نحو موضعه النهائي */
        const dir = Math.sign(pb.x - pa.x) || 1;
        if (SH.kind === 'boss') {
          tgt.p.set(pa.x + dir * hh * 1.9 * (1 - .35 * e), Math.max(pa.y + hh * (.22 + .38 * e), 28), pa.z + hh * 2.5 - hh * .9 * e);
          tgt.l.set(pa.x, pa.y + hh * .62, pa.z); tgt.fov = 44 - 7 * e;
        } else if (SH.kind === 'special') {
          const mx = (pa.x + pb.x) / 2, mz = (pa.z + pb.z) / 2;
          tgt.p.set(mx - dir * hh * .5, Math.max(pa.y + hh * (.55 + .2 * e), 28), mz + hh * 3.6 - e * hh * .9);
          tgt.l.set(mx, pa.y + hh * .62, mz); tgt.fov = 42;
        } else {
          const yaw = .3 + e * 1.5, d = hh * 3.3;
          tgt.p.set(pa.x + Math.sin(yaw) * d, Math.max(pa.y + hh * (.7 + .2 * e), 28), pa.z + Math.cos(yaw) * d);
          tgt.l.set(pa.x, pa.y + hh * .8, pa.z); tgt.fov = 40;
        }
        return true;
      }
    }
    const P = wpos(a).clone(), h = heightOf(a); const fx = (a.facing || 1);
    let Q = null; if (b && R.rigs.get(b)) Q = wpos(b).clone();
    if (!Q) { Q = P.clone(); Q.x += fx * 400; }
    const dirT = Math.sign(Q.x - P.x) || fx;
    if (v === 'first') {
      const yaw = (dirT > 0 ? 0 : Math.PI) + sens, pitch = pit;
      tgt.p.set(P.x + dirT * h * .12, P.y + h * .88, P.z);
      const cp = Math.cos(pitch);
      tgt.l.set(tgt.p.x + Math.cos(yaw) * cp * 300, tgt.p.y + Math.sin(pitch) * 300 - h * .02 + (Q.y - P.y) * .15, tgt.p.z - Math.sin(yaw) * cp * 300);
      tgt.fov = 78 / Math.sqrt(zm);
    } else if (v === 'third') {
      /* الشاشة الطولية: نبعد الكاميرا ونرفعها ونزيحها جانبيًا حتى لا يغطي اللاعب الخصم */
      const aspT = (RND() && RND().W) ? RND().W / RND().H : 1.78, por = aspT < 1 ? Math.min(1, (1 - aspT) * 1.6 + .25) : 0;
      const gap = Math.abs(Q.x - P.x);
      const R0 = h * (2.0 + 1.1 * por) * zm + Math.min(gap, 900) * .25 * por, yaw = sens, pitch = .26 + pit + .10 * por;
      const back = -dirT, ax = Math.cos(yaw) * back, az = Math.sin(yaw) * -back;
      tgt.p.set(P.x + ax * Math.cos(pitch) * R0 + 0, P.y + h * .7 + Math.sin(pitch) * R0, P.z + az * Math.cos(pitch) * R0 + h * (.15 + .45 * por));
      tgt.l.set(P.x + dirT * (h * 1.1 + gap * .35 * por), P.y + h * .62, P.z);
      tgt.fov = 52 + 6 * por;
    } else if (v === 'shoulder') {
      const R0 = h * 1.25 * zm, yaw = sens + .5, pitch = .16 + pit;
      const back = -dirT, ax = Math.cos(yaw) * back, az = Math.sin(yaw);
      tgt.p.set(P.x + ax * Math.cos(pitch) * R0, P.y + h * .95 + Math.sin(pitch) * R0, P.z + az * Math.cos(pitch) * R0 + h * .35);
      tgt.l.set(P.x + (Q.x - P.x) * .7, P.y + h * .6 + (Q.y - P.y) * .3, P.z + (Q.z - P.z) * .7);
      tgt.fov = 46;
    } else if (v === 'iso' || v === 'top' || v === 'orbit' || v === 'cinema') {
      const acts = allActors(); let mx = 0, my = 0, mz = 0, n = 0, x0 = 1e9, x1 = -1e9;
      for (const q of acts) { const w = wpos(q); mx += w.x; mz += w.z; my += w.y; n++; x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x); }
      if (n) { mx /= n; my /= n; mz /= n; } else { mx = P.x; my = P.y; mz = P.z; x0 = x1 = P.x; }
      const asp = (RND() && RND().W) ? RND().W / RND().H : 1.78;
      const span = Math.max(500, (x1 - x0) * 1.15 + (asp < 1 ? 250 : 420));
      const fovR = (v === 'top' ? 40 : 34) * Math.PI / 180;
      const dist = Math.max(span / (2 * Math.tan(fovR / 2) * Math.min(1, asp)) * 1.0, v === 'top' ? (asp < 1 ? 800 : 1150) : (asp < 1 ? 760 : 1000)) * zm;
      tgt.l.set(mx, my + h * .3, mz);
      if (v === 'iso') { const yaw = .72 + sens, pitch = .95 + pit * .5; tgt.p.set(mx + Math.sin(yaw) * Math.cos(pitch) * dist, my + Math.sin(pitch) * dist, mz + Math.cos(yaw) * Math.cos(pitch) * dist); tgt.fov = 34; }
      else if (v === 'top') { tgt.p.set(mx + Math.sin(sens) * 1, my + dist * 1.05, mz + Math.cos(sens) * 1); tgt.fov = 40; }
      else if (v === 'orbit') {
        const yaw = .35 + sens, pitch = clamp(.30 + pit, .05, 1.3), d = Math.max(dist * .62, 760);
        tgt.p.set(mx + Math.sin(yaw) * Math.cos(pitch) * d, Math.max(my + Math.sin(pitch) * d, 28), mz + Math.cos(yaw) * Math.cos(pitch) * d);
        tgt.l.set(mx, my + h * .45, mz); tgt.fov = 38;
      } else {
        /* سينمائي: لقطات تتبدّل كل 5 ثوانٍ؛ سحب الكاميرا يضيف انحرافًا يدويًا فوق اللقطة */
        const t = performance.now() / 1000, sh = Math.floor(t / 5) % 4, u = (t % 5) / 5, d0 = Math.max(dist * .6, 700);
        const mkOrb = (yaw, pitch, d, ly) => { tgt.p.set(mx + Math.sin(yaw + sens) * Math.cos(pitch) * d, Math.max(my + Math.sin(pitch) * d, 28), mz + Math.cos(yaw + sens) * Math.cos(pitch) * d); tgt.l.set(mx, my + h * ly, mz); };
        if (sh === 0) { mkOrb(1.30 - .30 * u, .10, d0 * .85, .55); tgt.fov = 36; }
        else if (sh === 1) { tgt.p.set(P.x - dirT * h * 1.25, P.y + h * 1.0, P.z + h * .55); tgt.l.set(Q.x, Q.y + h * .6, Q.z); tgt.fov = 44; }
        else if (sh === 2) { mkOrb(-.9 + 1.3 * u, .24, d0 * .8, .5); tgt.fov = 40; }
        else { mkOrb(.35, .78 - .18 * u, d0 * 1.05, .3); tgt.fov = 40; }
      }
    }
    return true;
  }
  const CL = { p: new T.Vector3(), l: new T.Vector3() };

  /* منع اختراق الكاميرا للمباني والأجسام الصلبة: شعاع من نقطة النظر إلى موضع الكاميرا، ونقرّب الكاميرا قبل أول جسم صلب */
  const RC = new T.Raycaster(); let solids = null, solidScene = null;
  function avoidWalls(scene) {
    if (solidScene !== scene || !solids || frameN % 240 === 0) { solids = []; solidScene = scene; scene.traverse(o => { if (!o.isMesh || !o.geometry || o.geometry.type !== 'BoxGeometry') return; const pr = o.geometry.parameters || {}; if ((pr.height || 0) * (o.scale.y || 1) >= 150 && (pr.width || 0) * (o.scale.x || 1) >= 60) solids.push(o); }); }
    CAM._scene = scene; CAM.solidCount = solids.length; if (!solids.length) return;
    V.copy(tgt.p).sub(tgt.l); const dist = V.length(); if (dist < 1) return; V.normalize();
    RC.set(tgt.l, V); RC.far = dist + 30; RC.near = 0;
    const hit = RC.intersectObjects(solids, false)[0];
    if (hit && hit.distance < dist + 20) { const d = Math.max(60, hit.distance - 40); tgt.p.copy(tgt.l).addScaledVector(V, d); CAM.blocked = (CAM.blocked || 0) + 1; }
  }
  /* حدود الساحة المرئية (4.2): خطوط مسار العمق وأعمدة الزوايا تظهر في المناظير ثلاثية الأبعاد أثناء التحكم اليدوي */
  let bounds = null;
  function updBounds(scene) {
    try {
      const want = S.view !== 'classic' && R.on && W.CTRL && (W.CTRL.mode === 'manual' || W.CTRL.mode2 === 'manual');
      if (!bounds && !want) return;
      if (!bounds) {
        bounds = new T.Group(); bounds.name = 'cam-bounds';
        const acc = (R.envTheme && R.envTheme.accent) || '#ffd166', y = -((R.envTheme && R.envTheme.floorY) || 596) + 1.6, LM = (W.MANUAL_CFG && W.MANUAL_CFG.laneMax) || 150;
        const mat = new T.MeshBasicMaterial({ color: new T.Color(acc), transparent: true, opacity: .55, depthWrite: false });
        for (const z of [-LM, LM]) { const m = new T.Mesh(new T.BoxGeometry(1140, 1.2, 5), mat); m.position.set(640, y, z); bounds.add(m); }
        for (const x of [70, 1210]) { const m = new T.Mesh(new T.BoxGeometry(5, 1.2, LM * 2), mat); m.position.set(x, y, 0); bounds.add(m); for (const z of [-LM, LM]) { const pst = new T.Mesh(new T.CylinderGeometry(4, 4, 46, 8), mat); pst.position.set(x, y + 23, z); bounds.add(pst); } }
        bounds.userData.y = y; scene.add(bounds);
      }
      if (bounds.parent !== scene) scene.add(bounds);
      bounds.visible = !!want;
    } catch (e) { }
  }
  R.preRender = function (camera, scene, dt) {
    frameN++; dt = dt || .016; lastCam = camera; updBounds(scene);
    const want = S.view !== 'classic' && R.on;
    /* الكاميرا الكلاسيكية كما ضبطتها syncCamera */
    CL.p.copy(camera.position); CL.l.set(camera.position.x, camera.position.y, 0);
    const clFov = 30;
    if (!cur.init) { cur.p.copy(CL.p); cur.l.copy(CL.l); cur.fov = clFov; cur.init = true; }
    let ok = false;
    if (want) ok = compute(camera, dt);
    if (want && ok && (S.view === 'third' || S.view === 'shoulder' || S.view === 'first')) { try { avoidWalls(scene); } catch (e) { } }
    if (!want || !ok) { tgt.p.copy(CL.p); tgt.l.copy(CL.l); tgt.fov = clFov; }
    const k = (want && ok) ? 5.2 * S.speed : 6.5;
    const jump = !want && !CAM.active;
    cur.p.set(damp(cur.p.x, tgt.p.x, k, dt), damp(cur.p.y, tgt.p.y, k, dt), damp(cur.p.z, tgt.p.z, k, dt));
    cur.l.set(damp(cur.l.x, tgt.l.x, k, dt), damp(cur.l.y, tgt.l.y, k, dt), damp(cur.l.z, tgt.l.z, k, dt));
    cur.fov = damp(cur.fov, tgt.fov, k, dt);
    const near = cur.p.distanceTo(tgt.p) < 1.5 && Math.abs(cur.fov - tgt.fov) < .2;
    CAM.active = !!(want && ok) || (!want && !(near && cur.p.distanceTo(CL.p) < 1.5));
    if (!CAM.active) { cur.p.copy(CL.p); cur.l.copy(CL.l); cur.fov = clFov; camera.up.set(0, 1, 0); CAM.mat = null; unhide(); return; }
    camera.up.set(0, 1, 0);
    if (S.view === 'top' && want) camera.up.set(0, 0, -1);
    camera.position.copy(cur.p); camera.lookAt(cur.l); camera.fov = cur.fov;
    camera.near = 2; camera.far = 30000; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    /* الشخص الأول: إخفاء رأس بطلك لترى يديه وسلاحه من داخل عينيه */
    unhide();
    if (S.view === 'first' && want) {
      const f = focus(); if (f && f.a) { const rig = R.rigs.get(f.a); if (rig) { const hd = rig.head || rig.headG || null; if (hd && hd.isBone) { glbHidden.push([hd, hd.scale.clone()]); hd.scale.setScalar(.001); rig.root.updateMatrixWorld(true); } else if (hd) { hd.visible = false; hidHead = hd; } else { hid = rig.root; rig.root.traverse(n => { if (n.isMesh && n.userData.__fp == null) n.userData.__fp = 0; }); fpHideGlb(rig); } } }
    }
    /* مصفوفة تقريبية لرسم مؤثرات الـ2D فوق الـ3D */
    try { affine(camera); } catch (e) { }
  };
  let glbHidden = [];
  function fpHideGlb(rig) { /* GLB: نطمس عظمة الرأس فيختفي الرأس والشعر ويبقى الذراعان والسلاح */
    rig.root.traverse(n => { if (n.isBone && /head/i.test(n.name) && !/headtop|end/i.test(n.name)) { glbHidden.push([n, n.scale.clone()]); n.scale.setScalar(.001); } });
    rig.root.updateMatrixWorld(true);
  }
  function unhide() { if (hidHead) { hidHead.visible = true; hidHead = null; } for (const [n, sc] of glbHidden) { n.scale.copy(sc); } glbHidden.length = 0; hid = null; }

  /* تحويل تقريبي (affine) من إحداثيات لعبة الـ2D إلى الشاشة وفق الكاميرا الحالية، حول بؤرة الحدث */
  function proj(camera, x, y, z) { V.set(x, -y, z).project(camera); const Wd = RND().W, Hd = RND().H; return [(V.x * .5 + .5) * Wd, (-V.y * .5 + .5) * Hd]; }
  function affine(camera) {
    const f = focus(); if (!f || !f.a) { CAM.mat = null; return; }
    const a = f.a, ax = (a.x + (f.b ? f.b.x : a.x)) / 2, ay = a.y - heightOf(a) * .5 / 1;
    const z = R.depthFor ? R.depthFor(a.y, a) + (a._z3 || 0) : 0;
    const p0 = proj(camera, ax, ay, z), px = proj(camera, ax + 100, ay, z), py = proj(camera, ax, ay + 100, z);
    let m = [(px[0] - p0[0]) / 100, (px[1] - p0[1]) / 100, (py[0] - p0[0]) / 100, (py[1] - p0[1]) / 100];
    const det = m[0] * m[3] - m[1] * m[2];
    const lx = Math.hypot(m[0], m[1]) || 1;
    if (Math.abs(det) < lx * lx * .25) { m[2] = 0; m[3] = lx * .8; m[0] = Math.abs(m[0]) < lx * .5 ? lx : m[0]; }
    CAM.mat = [m[0], m[1], m[2], m[3], p0[0] - m[0] * ax - m[2] * ay, p0[1] - m[1] * ax - m[3] * ay];
  }
  /* مصفوفة تقريبية خاصة بجسم شخصية واحدة (لرسم جروحها 2D فوق مجسّمها بعد التقاط الكاميرا الجديدة) */
  CAM.actorMat = function (a) {
    if (!lastCam || !CAM.active || !RND()) return null;
    const h = heightOf(a), z = R.depthFor ? R.depthFor(a.y, a) + (a._z3 || 0) : 0, ax = a.x, ay = a.y - h * .5;
    const p0 = proj(lastCam, ax, ay, z), px = proj(lastCam, ax + 100, ay, z), py = proj(lastCam, ax, ay + 100, z);
    let m = [(px[0] - p0[0]) / 100, (px[1] - p0[1]) / 100, (py[0] - p0[0]) / 100, (py[1] - p0[1]) / 100];
    const lx = Math.hypot(m[0], m[1]) || 1, det = m[0] * m[3] - m[1] * m[2];
    if (Math.abs(det) < lx * lx * .25) { m[2] = 0; m[3] = lx * .8; }
    return [m[0], m[1], m[2], m[3], p0[0] - m[0] * ax - m[2] * ay, p0[1] - m[1] * ax - m[3] * ay];
  };
  /* Cam.apply يستعمل المصفوفة التقريبية في المناظير الجديدة */
  function patchCam() {
    const Cm = window.KnowledgeGame && window.KnowledgeGame.Cam; if (!Cm || Cm.__camPatched) return !!Cm;
    const o = Cm.apply; Cm.__camPatched = 1;
    Cm.apply = function (ctx, Wd, Hd) {
      if (CAM.active && CAM.mat && R.on && S.view !== 'classic') { CAM.base = ctx.getTransform(); ctx.save(); const m = CAM.mat; ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]); return; }
      return o.apply(this, arguments);
    };
    return true;
  }

  /* وضع الإحداثيات: مواضع 3D متسقة (بدون ضغط المنظور k) في المناظير الجديدة */
  const oPlace = R.place;
  R.place = function (x, y, z) { if (CAM.active || (S.view !== 'classic' && R.on)) return { x: x, y: -y, k: 1 }; return oPlace.apply(this, arguments); };

  /* إدخال: سحب لتدوير/توجيه + عجلة لتقريب وإبعاد + لمستين */
  let drag = null, pinch = null;
  function onDown(e) {
    if (S.view === 'classic' || !R.on || !R.active3d) return;
    const t = e.target; if (!t || (t.id !== 'cv' && t.id !== 'cv3d' && t.id !== 'wrap')) return;
    if (W.CTRL && W.CTRL.owns && W.CTRL.owns(e)) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, yaw: S.yaw, pitch: S.pitch };
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = .006 * S.sens * (S.invert ? -1 : 1);
    S.yaw = clamp(drag.yaw + dx * k, -1.6, 1.6); S.pitch = clamp(drag.pitch - dy * k * (S.view === 'first' ? 1 : .7), S.view === 'first' ? -.9 : -.3, S.view === 'first' ? .9 : .7);
    if (S.view === 'top') S.yaw = clamp(drag.yaw + dx * k, -3.2, 3.2);
    if (S.view === 'iso') S.yaw = drag.yaw + dx * k;
  }
  function onUp(e) { if (drag && e.pointerId === drag.id) drag = null; }
  function onWheel(e) { if (S.view === 'classic' || !R.on || !R.active3d) return; S.zoom = clamp(S.zoom * (e.deltaY > 0 ? 1.08 : .93), .6, 1.9); save(); }
  document.addEventListener('pointerdown', onDown, true); document.addEventListener('pointermove', onMove, true);
  document.addEventListener('pointerup', onUp, true); document.addEventListener('pointercancel', onUp, true);
  document.addEventListener('wheel', onWheel, { passive: true });
  document.addEventListener('keydown', e => {
    if (S.view === 'classic' || !R.on || e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') S.yaw = clamp(S.yaw - .08 * S.sens, -3.2, 3.2); if (e.key === 'ArrowRight') S.yaw = clamp(S.yaw + .08 * S.sens, -3.2, 3.2);
    if (e.key === '+' || e.key === '=') S.zoom = clamp(S.zoom * .93, .6, 1.9); if (e.key === '-') S.zoom = clamp(S.zoom * 1.08, .6, 1.9);
  });


  /* ---- اللقطات السينمائية التلقائية (4.2) ---- */
  let SH = null;
  CAM.shot = function (kind, a, b, dur) {
    try {
      if (S.autoCine === false || S.view === 'classic' || !R.on || !a || !R.rigs.get(a)) return;
      if (W.CTRL && W.CTRL.state && W.CTRL.state()) return;
      SH = { kind: kind, a: a, b: b || null, t0: performance.now(), dur: Math.max(.6, dur) * 1000 }; CAM.lastShot = kind;
    } catch (e) { }
  };
  CAM.stopShot = function () { SH = null; };
  try {
    const _cs = Combat.start;
    Combat.start = function (a, b, atk) { try { if (atk && atk.ultimate) CAM.shot('special', a, b, Math.min(2.4, (atk.dur || 2.4) * .85)); } catch (e) { } return _cs.apply(this, arguments); };
    const _sb = Game.startBossPhase;
    Game.startBossPhase = function () { const r = _sb.apply(this, arguments); try { const E = this.enemy, H = this.hero; setTimeout(() => CAM.shot('boss', E, H, 2.6), 60); } catch (e) { } return r; };
    const _lc = Game.levelClear;
    Game.levelClear = function () { const r = _lc.apply(this, arguments); try { CAM.shot('victory', this.hero, this.enemy, 3.2); } catch (e) { } return r; };
    const _pe = Game.pvpEnd;
    Game.pvpEnd = function () { const r = _pe.apply(this, arguments); try { const w = [this.hero, this.enemy].find(x => x && !x.defeated && x.hp > 0) || this.hero; CAM.shot('victory', w, null, 3.2); } catch (e) { } return r; };
  } catch (e) { console.warn('cine hooks', e); }

  /* ---- إعادة التركيز + التبديل السريع + تعليمات التحكم ---- */
  CAM.refocus = function () { S.yaw = 0; S.pitch = 0; S.zoom = 1; save(); toast('تمت إعادة تركيز الكاميرا'); };
  CAM.cycle = function () { const i = VIEWS.findIndex(v => v[0] === S.view); const n = VIEWS[(i + 1) % VIEWS.length]; CAM.set(n[0]); toast('الكاميرا: ' + n[1]); };
  let toastEl = null, toastT = 0;
  function toast(msg) { try { if (!toastEl) { toastEl = document.createElement('div'); toastEl.style.cssText = 'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:9200;background:rgba(8,12,24,.9);border:1px solid rgba(255,209,102,.7);color:#fff;padding:8px 16px;border-radius:14px;font:700 15px system-ui,Tahoma,sans-serif;direction:rtl;pointer-events:none;transition:opacity .3s'; document.body.appendChild(toastEl); } toastEl.textContent = msg; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.opacity = 0; }, 1800); } catch (e) { } }
  let helpEl = null;
  CAM.help = function (show) {
    if (helpEl && show !== true) { helpEl.remove(); helpEl = null; return; } if (helpEl) return;
    const K = (window.WFX && WFX.CTRL && WFX.CTRL.keys) || {}; const kk = x => ({ ' ': 'Space', tab: 'Tab', shift: 'Shift', enter: 'Enter' }[x] || String(x || '').toUpperCase());
    helpEl = document.createElement('div'); helpEl.id = 'cam-help';
    helpEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9300;width:min(92vw,430px);max-height:84vh;overflow:auto;background:rgba(8,12,24,.97);border:1px solid rgba(255,209,102,.8);border-radius:18px;padding:14px 16px;color:#fff;font:600 14px/1.9 system-ui,Tahoma,sans-serif;direction:rtl;box-shadow:0 14px 40px rgba(0,0,0,.6)';
    const rows = [['الحركة', [K.up, K.left, K.down, K.right].map(kk).join(' ')], ['قفز', kk(K.jump)], ['هجوم', kk(K.atk)], ['قدرة', kk(K.abil)], ['القدرة الخاصة', kk(K.ult)], ['مراوغة', kk(K.dodge)], ['دفاع (درع)', kk(K.guard || 'u')], ['تغيير الهدف', kk(K.tgt)], ['تغيير الكاميرا', 'C'], ['إعادة تركيز الكاميرا', 'R'], ['تدوير الكاميرا', 'سحب الماوس أو ← →'], ['تقريب / إبعاد', 'عجلة الماوس أو + -'], ['هذه التعليمات', 'H'], ['على الهاتف', 'عصا الحركة + أزرار الشاشة + السحب لتدوير الكاميرا']];
    helpEl.innerHTML = '<div style="font-size:17px;font-weight:800;color:#ffd166;margin-bottom:6px">🎮 تعليمات التحكم</div>' + rows.map(r => '<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(255,255,255,.08)"><span>' + r[0] + '</span><b style="color:#9fe0ff">' + r[1] + '</b></div>').join('') + '<button type="button" style="margin-top:10px;width:100%;padding:8px;border-radius:12px;border:0;background:#ffd166;color:#111;font:800 15px system-ui" id="cam-help-x">حسنًا</button>';
    document.body.appendChild(helpEl); const _he = helpEl; setTimeout(() => { if (helpEl === _he) { helpEl.remove(); helpEl = null; } }, 9000); helpEl.querySelector('#cam-help-x').addEventListener('click', () => { helpEl.remove(); helpEl = null; });
  };
  document.addEventListener('keydown', e => {
    if (!R.on || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = (e.key || '').toLowerCase();
    if (k === 'c') CAM.cycle(); else if (k === 'r') CAM.refocus(); else if (k === 'h') CAM.help();
    else if (e.key === 'ArrowUp' && S.view !== 'classic') S.pitch = clamp(S.pitch + .06 * S.sens, -.6, 1.2); else if (e.key === 'ArrowDown' && S.view !== 'classic') S.pitch = clamp(S.pitch - .06 * S.sens, -.6, 1.2);
  });
  window.addEventListener('batal-cam', e => { try { if (e.detail !== 'classic' && !localStorage.getItem('batal_help_seen')) { localStorage.setItem('batal_help_seen', '1'); setTimeout(() => CAM.help(true), 600); } } catch (x) { } });

  /* ---- القائمة ---- */
  let menu = null;
  const css = document.createElement('style'); css.textContent = `
#cam-menu{position:fixed;z-index:9100;min-width:210px;max-width:86vw;background:rgba(8,12,24,.96);border:1px solid rgba(255,209,102,.7);border-radius:16px;padding:8px;color:#fff;font:600 14px/1.4 system-ui,Tahoma,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.55);direction:rtl}
#cam-menu button{display:flex;align-items:center;justify-content:space-between;width:100%;gap:10px;margin:3px 0;padding:10px 12px;border-radius:11px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#fff;font:inherit;cursor:pointer;text-align:right}
#cam-menu button:hover{background:rgba(255,209,102,.18)}
#cam-menu button.sel{border-color:#ffd166;background:rgba(255,209,102,.22);color:#ffd166}
#cam-menu small{opacity:.6;font-weight:500;direction:ltr}
#cam-menu h4{margin:4px 6px 6px;font-size:12px;color:#ffd166;font-weight:700}
#cam-menu label{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;font-size:12px;font-weight:600}
#cam-menu input[type=range]{width:110px}`;
  document.head.appendChild(css);
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  function openMenu(btn, page) {
    closeMenu(); const m = document.createElement('div'); m.id = 'cam-menu'; menu = m;
    const r = btn.getBoundingClientRect();
    m.style.top = Math.min(r.bottom + 6, innerHeight - 20) + 'px'; m.style.right = Math.max(8, innerWidth - r.right) + 'px';
    const add = (txt, fn, cls, sm) => { const b = document.createElement('button'); b.type = 'button'; if (cls) b.className = cls; b.innerHTML = '<span>' + txt + '</span>' + (sm ? '<small>' + sm + '</small>' : ''); b.addEventListener('click', ev => { ev.stopPropagation(); fn(); }); m.appendChild(b); return b; };
    if (page === 'views') {
      const h = document.createElement('h4'); h.textContent = 'اختر منظور الكاميرا'; m.appendChild(h);
      for (const v of VIEWS) add((S.view === v[0] ? '✓ ' : '') + v[1], () => { CAM.set(v[0]); closeMenu(); }, S.view === v[0] ? 'sel' : '', v[2]);
      const sl = (lab, key, mn, mx, st) => { const l = document.createElement('label'); l.innerHTML = '<span>' + lab + '</span>'; const i = document.createElement('input'); i.type = 'range'; i.min = mn; i.max = mx; i.step = st; i.value = S[key]; i.addEventListener('input', () => { S[key] = parseFloat(i.value); save(); }); l.appendChild(i); m.appendChild(l); };
      sl('حساسية الحركة', 'sens', .3, 2.5, .1); sl('سرعة دوران الكاميرا', 'speed', .4, 2.5, .1);
      const l2 = document.createElement('label'); l2.innerHTML = '<span>عكس اتجاه الكاميرا</span>'; const c = document.createElement('input'); c.type = 'checkbox'; c.checked = S.invert; c.addEventListener('change', () => { S.invert = c.checked; save(); }); l2.appendChild(c); m.appendChild(l2);
      add('‹ رجوع', () => openMenu(btn, 'main'));
    } else {
      const h = document.createElement('h4'); h.textContent = 'العرض'; m.appendChild(h);
      add('🎥 تغيير منظور الكاميرا', () => openMenu(btn, 'views'), '', VIEWS.find(v => v[0] === S.view)[1]);
      add('🎯 إعادة تركيز الكاميرا', () => { CAM.refocus(); closeMenu(); }, '', 'R');
      add('🎮 تعليمات التحكم', () => { closeMenu(); CAM.help(true); }, '', 'H');
      add('🎬 لقطات سينمائية تلقائية', () => { S.autoCine = S.autoCine === false; save(); closeMenu(); toast('اللقطات السينمائية التلقائية: ' + (S.autoCine === false ? 'متوقفة' : 'تعمل')); }, '', S.autoCine === false ? 'متوقفة' : 'تعمل');
    }
    document.body.appendChild(m);
  }
  R.onToggle = function (btn) { if (menu) closeMenu(); else openMenu(btn, 'main'); };
  document.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target) && e.target.id !== 'r3d-toggle') closeMenu(); }, true);
  CAM.set = function (v) {
    if (!VIEWS.some(x => x[0] === v)) return false; S.view = v; S.yaw = 0; S.pitch = 0; save(); 
    window.dispatchEvent(new CustomEvent('batal-cam', { detail: v })); return true;
  };
  CAM.open = function () { const b = document.getElementById('r3d-toggle'); if (b) openMenu(b, 'main'); };
  CAM.openViews = function () { const b = document.getElementById('r3d-toggle'); if (b) openMenu(b, 'views'); };
  /* تحديث نص الزر ليُظهر المنظور */
  setInterval(() => { const b = document.getElementById('r3d-toggle'); if (!b) return; patchCam(); b.style.visibility = [...document.querySelectorAll('.herosel,.settings-grid')].some(e => e.offsetParent) ? 'hidden' : 'visible'; if (R.on) { const n = VIEWS.find(v => v[0] === S.view)[1]; const t = '📷 ' + n; if (b.textContent !== t) b.textContent = t; } }, 400);
})();

/* خواتم محمد الفاتح في وضع 3D: حلقتان ذهبيتان بفصّين على كل يد */
(function () {
  'use strict';
  const R = window.R3D, T = window.THREE; if (!R || !T) return;
  const gold = new T.MeshStandardMaterial({ color: '#e2bd55', metalness: .9, roughness: .25, emissive: new T.Color('#3a2a05'), emissiveIntensity: .5 });
  const ruby = new T.MeshStandardMaterial({ color: '#c4223a', metalness: .3, roughness: .15, emissive: new T.Color('#5a0a16'), emissiveIntensity: .8 });
  const sky = new T.MeshStandardMaterial({ color: '#6ec6ff', metalness: .3, roughness: .15, emissive: new T.Color('#12425e'), emissiveIntensity: .8 });
  function ring(hand, y, gem, r) {
    const g = new T.Group(); const t = new T.Mesh(new T.TorusGeometry(r, r * .22, 8, 18), gold); t.rotation.x = Math.PI / 2; g.add(t);
    const s = new T.Mesh(new T.SphereGeometry(r * .42, 10, 8), gem); s.position.set(0, 0, r * 1.02); g.add(s);
    g.position.set(0, y, 0); g.userData.ring3d = 1; hand.add(g);
  }
  function attach(rig) {
    if (!rig || rig._rings3d || !rig.F || !rig.B) return; rig._rings3d = 1;
    for (const side of [rig.F, rig.B]) { const h = side && side.hand; if (!h || !h.add) continue; ring(h, -3.5, ruby, 6.2); ring(h, -9.5, sky, 5.2); }
  }
  setInterval(() => { try { for (const [a, rig] of R.rigs) if (a && a.kind === 'mehmed') attach(rig); } catch (e) { } }, 600);
})();

/* القتال اليدوي: بعد الإجابة الصحيحة يتحكم الطالب في البطل (حركة/قفز/طيران/هجوم/قدرة/ضربة خارقة/هدف)
   يعترض بداية الهجمة الآلية فقط عندما يكون الوضع "يدوي"؛ الوضع الآلي لا يُمَس. */
(function () {
  'use strict';
  const W = window.WFX || (window.WFX = {});
  const KG = () => window.KnowledgeGame;
  /* قيم مركزية قابلة للضبط (لا أرقام مبعثرة في الكود) */
  const CFG = W.MANUAL_CFG = {
    base: 2,              /* رصيد الإجابة الصحيحة الأساسي (لجولة مرجعية) */
    refQuestions: 8,      /* عدد الأسئلة المرجعي للجولة؛ الجولات الأقصر تمنح رصيدًا أكبر لكل إجابة */
    minPerCorrect: 1, maxPerCorrect: 3,
    comboEvery: 3,        /* كل n إجابات متتالية تمنح وحدة إضافية */
    maxBank: 6,           /* الحد الأقصى للرصيد */
    normalCost: 1,        /* تكلفة الهجوم العادي */
    specialCost: 2,       /* تكلفة القدرة الخاصة */
    specialDmgMul: 1.15,  /* مضاعف ضرر القدرة لكل وحدة مصروفة */
    phaseSeconds: 16,     /* مهلة التحكم بعد كل إجابة صحيحة */
    speed: 250,           /* سرعة الحركة px/ث */
    maxStrikeFrac: 1, maxSpecialFrac: 1.3, /* سقف ضرر الضربة الواحدة نسبةً إلى ضرر الهجوم الآلي، حتى لا يتفوق اليدوي */
    laneMax: 150, laneSpeed: 170, /* مسار العمق في المناظير الثالثة/العلوية */
    dodgeDist: 170, dodgeCd: 1.1,
    guardCost: 1, guardPct: .35, /* وضع الدفاع: يصرف وحدة رصيد ويخفض ميزانية أول هجمة قادمة على اللاعب بنسبة 35% */
    flyAlt: 150, jumpV: 620, grav: 1800
  };
  const KEY = 'batal_ctrl_v1';
  const S = W.CTRL = { mode: 'auto', mode2: 'auto', btn: 1, joy: (function () { try { return !!(matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && 'ontouchstart' in window)); } catch (e) { return true; } })(), owns: () => false, am: [], keys: { up: 'w', down: 's', left: 'a', right: 'd', jump: ' ', atk: 'j', abil: 'k', ult: 'l', tgt: 'tab', done: 'enter', dodge: 'shift', guard: 'u' } };
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (o.mode === 'manual') S.mode = 'manual'; if (o.mode2 === 'manual') S.mode2 = 'manual'; if (o.btn) S.btn = +o.btn || 1; if (o.joyUser) S.joy = !!o.joy; if (o.keys) Object.assign(S.keys, o.keys); if (Array.isArray(o.am)) S.am = o.am.slice(0, 8); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ mode: S.mode, mode2: S.mode2, btn: S.btn, joy: S.joy, joyUser: !!S.joyUser, keys: S.keys, am: S.am })); } catch (e) { } };
  const FLYERS = { superman: 1, ironman: 1 };
  /* القدرة الخاصة لكل بطل: من حركاته الفعلية فقط */
  const ABIL = {
    spider: ['webShot', 'webBall', 'webBind', 'webPull', 'webZip', 'webSpray', 'webYank'], black: ['darkShot', 'bind'], batman: ['batarang', 'bola', 'smokeStrike'],
    ironman: ['repulsor', 'unibeam', 'missiles', 'overcharge'], superman: ['heatVision', 'freezeBreath', 'earthStrike'], thor: ['lightning', 'storm', 'hammer'],
    hulk: ['rockThrow', 'smash', 'clap'], captain: ['shieldThrow', 'aerialShield'], venom: ['lash', 'tendrilBarrage', 'groundSpikes', 'crossTendrils'],
    thanos: ['beam', 'power', 'space', 'reality', 'mind', 'time', 'soul'], joker: ['trickGun', 'cardFan', 'acidFlower', 'explosiveTeeth'], goblin: ['bomb', 'laugh'],
    doom: ['blast'], flash: ['lightning', 'rush'], magneto: ['shards', 'crush']
  };
  const ABIL_LABEL = { spider: '🕸 شبكة', batman: '🦇 أداة', ironman: '💥 ريبالسور', superman: '👁 نظرة حرارية', thor: '⚡ صاعقة', captain: '🛡 رمي الدرع', thanos: '💎 حجر' };
  const MELEE_X = /Guard|Recover|Grappler|Throw$/;
  let P = null, bypass = false, armed = null, raf = 0, panel = null, tick = 0;
  const kgs = () => KG();
  const alive = a => a && !a.defeated && (a.hp == null || a.hp > 0);
  const toast = t => { try { KG().UI.toast(t); } catch (e) { } };
  W.CTRL.active = () => !!P;

  /* ------------ الرصيد ------------ */
  function totalQ() {
    const G = KG().Game; let n = 0;
    try { if (G.mode === 'pvp' && KG().Match.conf) n = KG().Match.conf.rounds; else if (G.conf) n = (G.conf().questions || G.conf().qCount); } catch (e) { }
    return n && n > 0 ? n : CFG.refQuestions;
  }
  function grant(a) {
    const G = KG().Game; const per = Math.max(CFG.minPerCorrect, Math.min(CFG.maxPerCorrect, Math.round(CFG.base * CFG.refQuestions / Math.max(3, totalQ()))));
    const bonus = (G.combo && G.combo >= CFG.comboEvery && G.combo % CFG.comboEvery === 0) ? 1 : 0;
    a._mcred = Math.min(CFG.maxBank, (a._mcred || 0) + per + bonus); return per + bonus;
  }

  /* وضع التحكم لكل لاعب: في الفرق، الفريق الأول = الإعداد الأول، والثاني = الإعداد الثاني */
  function modeOf(kind, a) {
    try { if (kind === 'arena') { const i = KG().Arena.actors.indexOf(a); const m = S.am[i]; if (m === 'manual' || m === 'auto') return m; } } catch (e) { }
    try { const K = KG(); if (kind === 'pvp') return (K.Game.pvp.turn === 2 ? S.mode2 : S.mode); } catch (e) { }
    return S.mode;
  }
  /* ------------ الاعتراض ------------ */
  function install() {
    const K = KG(); if (!K || !K.Combat || !K.Game || K.Combat.__mp) return !!(K && K.Combat && K.Combat.__mp);
    const C = K.Combat, G = K.Game; C.__mp = 1;
    const oStart = C.start;
    C.start = function (a, b, atk, budget, kind, done) {
      if (!bypass && armed && modeOf(kind, a) === 'manual' && !P && (kind === armed) && alive(a) && alive(b) && !C.active) {
        let ok = true;
        if (kind === 'pvp') { try { ok = (a === K.Roster.activeActor(G.pvp.turn - 1)); } catch (e) { ok = false; } }
        if (ok) { begin({ a: a, b: b, atk: atk, budget: budget, kind: kind, done: done }); return; }
      }
      return oStart.apply(this, arguments);
    };
    const oHA = G.heroAttack; G.heroAttack = function () { armed = 'hero'; try { return oHA.apply(this, arguments); } finally { armed = null; } };
    if (K.Arena && K.Arena.sceneAttack) { const oSA = K.Arena.sceneAttack; K.Arena.sceneAttack = function () { armed = 'arena'; try { return oSA.apply(this, arguments); } finally { armed = null; } }; }
    const oPA = G.pvpAnswer; G.pvpAnswer = function () { armed = 'pvp'; try { return oPA.apply(this, arguments); } finally { armed = null; } };
    return true;
  }

  /* ------------ مراحل التحكم ------------ */
  const inp = { x: 0, y: 0, jump: false, keys: {} };
  function begin(ctx) {
    const K = KG(), G = K.Game; const got = grant(ctx.a);
    P = { unit: ctx.budget / Math.max(1, got), dealt: 0,  c: ctx, a: ctx.a, b: ctx.b, left: CFG.phaseSeconds, busy: false, vy: 0, jy: 0, fly: false, flyY: 0, strikes: 0, hits: 0, finished: false, t0: performance.now() };
    G.timerOn = false; G.manualPhase = true;
    try { K.UI.hideQuestion(); } catch (e) { }
    buildPanel(); upd(); toast('إجابة صحيحة! +' + got + ' رصيد هجوم — حرّك البطل واضرب بنفسك');
    cancelAnimationFrame(raf); P.last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function finish(why) {
    if (!P || P.finished) return; const p = P; p.finished = true; P = null;
    cancelAnimationFrame(raf); if (panel) { panel.remove(); panel = null; } try { const cp = document.querySelector('#powerwrap .mp-cr'); if (cp) cp.remove(); } catch (e) { }
    const K = KG(), a = p.a; a.jump = 0; a.state = a.state === 'attack' ? a.state : 'idle'; a.homeX = a.x;
    K.Game.manualPhase = false; if (a._z3) { const z0 = a._z3, t0 = performance.now(); const back = () => { const u = Math.min(1, (performance.now() - t0) / 400); a._z3 = z0 * (1 - u); if (u < 1) requestAnimationFrame(back); else a._z3 = 0; }; back(); }
    const M = K.Match; let restore = null;
    if (p.c.kind === 'pvp' && M && M.applyDamageAt) {
      const o = M.applyDamageAt, dealt = Math.round(p.dealt); restore = () => { M.applyDamageAt = o; };
      const by = p.by, orig = p.c.b, ro = K.Roster; let first = true;
      M.applyDamageAt = function (t, sl, amt, att) {
        /* عدة أهداف: ما أُصيب به الهدف الأصلي يمر عبر الاستدعاء الأصلي، وبقية الأهداف تُصاب مباشرة بما نالته */
        if (by && by.size > 1 && first) {
          first = false; let ret;
          for (const [tg, d] of by) { const slot = (ro.teams[t] || []).indexOf(tg); const dd = Math.max(0, Math.round(d)); if (slot < 0) continue; if (tg === orig) ret = o.call(this, t, slot, dd, att); else o.call(this, t, slot, dd, att); }
          return ret || o.call(this, t, sl, 0, att);
        }
        return o.call(this, t, sl, Math.max(0, Math.min(Math.round(amt * 3), dealt)), att);
      };
    }
    try { p.c.done && p.c.done(); } catch (e) { console.warn('manual done', e); } finally { if (restore) restore(); }
  }
  W.CTRL.finish = finish;
  /* 4.2: اصطدام اللاعب بعناصر الساحة الصلبة (صناديق/أعمدة): دفع شعاعي في مستوى (س، عمق) مع السماح بالقفز فوق الصناديق */
  function solidPush(x, z, jy) {
    try {
      if (typeof Env === 'undefined' || !Env.items) return { x: x, z: z };
      for (const it of Env.items) {
        if (it.broken || !(it.kind === 'crate' || it.kind === 'pillar' || it.kind === 'metal')) continue;
        if (jy > it.h * .9) continue;
        const r = it.w * .5 + 22, dx = x - it.x, dz = z - (-40), d = Math.hypot(dx, dz);
        if (d < r) { if (d < .01) { x = it.x + r; } else { x = it.x + dx / d * r; z = -40 + dz / d * r; } }
      }
    } catch (e) { }
    return { x: x, z: z };
  }
  W.CTRL.solidPush = solidPush;
  function pickAtk(type) {
    const K = KG(), a = P.a, b = P.b;
    const pool = (a.hero ? (K.HIST_ATTACKS[a.kind] || K.ALT_ATTACKS[a.kind] || K.HERO_ATTACKS) : (K.BOSS_ATTACKS[a.kind] || {}));
    if (type === 'abil') {
      const names = ABIL[a.kind] || []; let list = [];
      for (const k of Object.keys(pool)) { const m = pool[k]; if (!m || m.recovery === true) continue; if (m.special || names.includes(k) || names.some(n => k.indexOf(n) === 0)) list.push(m); }
      if (!list.length) list = Object.values(pool).filter(m => m && m.realHits > 0 && /Ranged|ranged|Special/.test(m.key || ''));
      if (list.length) { const d = Math.abs(b.x - a.x); const f = list.filter(m => !m.range || (d >= m.range[0] && d <= m.range[1])); const use = f.length ? f : list; const u = use.filter(m => m.key !== a.lastAttack); const arr = u.length ? u : use; return arr[(Math.random() * arr.length) | 0]; }
    }
    return K.Attacks.choose(a, b);
  }
  function abilKinds() { const a = P && P.a; if (!a) return false; const pool = (a.hero ? (KG().HIST_ATTACKS[a.kind] || KG().ALT_ATTACKS[a.kind] || KG().HERO_ATTACKS) : {}); const names = ABIL[a.kind] || []; return Object.keys(pool).some(k => pool[k] && (pool[k].special || names.some(n => k.indexOf(n) === 0))); }
  function strike(type) {
    if (!P || P.finished) return; const K = KG(), C = K.Combat, a = P.a;
    if (P.busy || C.active) return;
    if (!alive(P.b)) { retarget(); if (!alive(P.b)) { finish('no-target'); return; } }
    const cost = type === 'abil' ? CFG.specialCost : CFG.normalCost;
    if ((a._mcred || 0) < cost) { toast('تحتاج إلى إجابة صحيحة لشحن هجومك التالي'); flash('#mp-credits'); return; }
    const atk = pickAtk(type); if (!atk) return;
    const budget = Math.min(P.unit * cost * (type === 'abil' ? CFG.specialDmgMul : 1), P.c.budget * (type === 'abil' ? CFG.maxSpecialFrac : CFG.maxStrikeFrac));
    a._mcred -= cost; P.busy = true; P.strikes++; P.left = Math.max(P.left, 5); a.jump = 0; P.jy = 0; P.vy = 0;
    const hpB = P.b.hp; bypass = true;
    if (a._z3 || P.b._z3) { a._z3 = P.b._z3 || 0; }
    try { const tb = P.b; C.start(a, tb, atk, budget, P.c.kind, () => { P.busy = false; if (tb.hp < hpB) { P.hits++; P.dealt += hpB - tb.hp; (P.by || (P.by = new Map())).set(tb, ((P.by.get(tb)) || 0) + (hpB - tb.hp)); } after(); }); } finally { bypass = false; }
    if (!C.active && P.busy) { P.busy = false; a._mcred += cost; P.strikes--; toast('تعذّرت الحركة؛ لم يُخصم رصيدك'); }
    upd();
  }
  /* مراوغة: اندفاعة جانبية سريعة بعيدًا عن الخصم (أو نحوه) مع وضعية التفادي وتلاشٍ لحظي؛ لها تبريد */
  function guard() {
    if (!P || P.busy || KG().Combat.active) return; const a = P.a, K = KG();
    if ((a.guardNext || 0) >= CFG.guardPct - .001) { toast('الدرع مفعّل بالفعل — يخفض أول هجمة قادمة'); return; }
    const c = a._mcred || 0; if (c < CFG.guardCost) { flash('#mp-guard'); toast('الرصيد لا يكفي للدفاع'); return; }
    a._mcred = c - CFG.guardCost; a.guardNext = CFG.guardPct; P.guards = (P.guards || 0) + 1;
    try { a.poseT = K.P('guard'); K.Sfx.play('shield'); K.CineFX.add({ type: 'shield', a: a, color: '#7ce0ff', life: 1.1 }); } catch (e) { }
    toast('🛡 وضع الدفاع: أول هجمة قادمة عليك أخفّ بنسبة ' + Math.round(CFG.guardPct * 100) + '%'); upd();
  }
  W.CTRL.guard = guard;
  function dodge() {
    if (!P || P.busy || KG().Combat.active) return; const a = P.a, now = performance.now();
    if (now < (P.dodgeUntil || 0)) return; P.dodgeUntil = now + CFG.dodgeCd * 1000;
    const dir = (inp.x || (inp.keys[S.keys.left] ? -1 : inp.keys[S.keys.right] ? 1 : 0)) || -a.facing;
    const K = KG(); let tx = Math.max(70, Math.min(1210, a.x + Math.sign(dir) * CFG.dodgeDist));
    if (alive(P.b) && Math.abs(tx - P.b.x) < K.Combat.gap(a, P.b) + 14) tx = a.x;
    try { a.poseT = K.P('dodge'); a.state = 'move'; K.Sfx.play('whoosh'); } catch (e) { }
    const x0 = a.x, t0 = performance.now(); a.alpha = .45;
    const st = () => { if (!P || P.a !== a) { a.alpha = 1; return; } const u = Math.min(1, (performance.now() - t0) / 260); a.x = x0 + (tx - x0) * (1 - (1 - u) * (1 - u)); a.homeX = a.x; if (u < 1) requestAnimationFrame(st); else a.alpha = 1; };
    st(); P.dodges = (P.dodges || 0) + 1;
  }
  /* تنقل بالشبكة (سبايدرمان): قفزة قوسية طويلة نحو اتجاه الحركة أو نحو الخصم، تعبر مسافة أكبر من المراوغة */
  function swing() {
    if (!P || P.busy || KG().Combat.active || P.a.kind !== 'spider') return; const a = P.a, K = KG(), now = performance.now();
    if (now < (P.swingUntil || 0)) return; P.swingUntil = now + 1400;
    const dir = (inp.x || (inp.keys[S.keys.left] ? -1 : inp.keys[S.keys.right] ? 1 : 0)) || (P.b.x >= a.x ? 1 : -1);
    let tx = Math.max(70, Math.min(1210, a.x + Math.sign(dir) * 380)); const gap = K.Combat.gap(a, P.b) + 14;
    if (alive(P.b) && Math.abs(tx - P.b.x) < gap) tx = P.b.x + (a.x < P.b.x ? -gap : gap);
    try { a.poseT = K.P('dodge'); a.state = 'move'; K.Sfx.play('whoosh'); } catch (e) { }
    P.swinging = true; const x0 = a.x, t0 = performance.now(), sc = a.scale || 1;
    const st = () => { if (!P || P.a !== a) { a.jump = 0; return; } const u = Math.min(1, (performance.now() - t0) / 620); a.x = x0 + (tx - x0) * u; a.homeX = a.x; a.jump = -Math.sin(u * Math.PI) * 190 * sc; if (u < 1) requestAnimationFrame(st); else { a.jump = 0; P.swinging = false; } };
    st();
  }
  W.CTRL.swing = swing;
  W.CTRL.dodge = dodge;
  function after() {
    if (!P) return; upd();
    if (!alive(P.b)) { setTimeout(() => finish('ko'), 350); return; }
    if ((P.a._mcred || 0) <= 0 && !(P.c.kind === 'arena' ? (P.a.member && (P.a.member.ultCharge || 0) >= KG().Arena.ULT_NEED) : KG().Power.ready(P.a.kind))) setTimeout(() => finish('spent'), 600);
  }
  function ult() {
    if (!P || P.busy) return; const K = KG(), a = P.a, C = K.Combat;
    const AR = P.c.kind === 'arena' ? K.Arena : null, mem = AR && a.member;
    if (AR) {
      if (!mem || (mem.ultCharge || 0) < AR.ULT_NEED) { toast('القوة الجبارة تحتاج ' + (AR.ULT_NEED - ((mem && mem.ultCharge) || 0)) + ' إجابة صحيحة أخرى'); return; }
    } else if (!K.Power.ready(a.kind)) { toast('القوة الجبارة تحتاج ' + (K.Power.NEED - K.Power.of(a.kind)) + ' إجابة صحيحة أخرى'); return; }
    if (!alive(P.b)) { retarget(); if (!alive(P.b)) return; }
    const spec = K.ultOf ? K.ultOf(a.kind) : null; if (!spec) return;
    if (AR) {
      mem.ultCharge = 0; mem.ultUsed = (mem.ultUsed || 0) + 1;
      try { K.UI.banner('قوة جبارة: ' + mem.name, 'ضربة خارقة بيدك'); K.Sfx.play('power'); K.Sfx.voice(a.kind, 'special', {}); } catch (e) { }
      P.busy = true; P.left = Math.max(P.left, 6); a.jump = 0; bypass = true;
      try { const tb = P.b, hpB = tb.hp; C.start(a, tb, spec, Math.max(1, Math.round(AR.ULT_DAMAGE / (spec.damageScale || 1))), 'arena', () => { P.busy = false; if (tb.hp < hpB) { P.hits++; P.dealt += hpB - tb.hp; (P.by || (P.by = new Map())).set(tb, ((P.by.get(tb)) || 0) + (hpB - tb.hp)); } after(); }); } finally { bypass = false; }
      if (!C.active) P.busy = false; upd(); return;
    }
    const mode = K.Game.mode === 'pvp' ? 'pvp' : 'sp'; let dmg = 10; try { dmg = K.ultDamage ? K.ultDamage(P.b, mode) : P.c.budget * 3; } catch (e) { dmg = P.c.budget * 3; }
    K.Power.spend(a.kind); try { K.UI.banner(K.Power.label(a.kind), 'ضربة خارقة بيدك'); K.Sfx.play('power'); K.Sfx.voice(a.kind, 'roar', {}); } catch (e) { }
    P.busy = true; P.left = Math.max(P.left, 6); a.jump = 0; bypass = true; if (a._z3 || P.b._z3) a._z3 = P.b._z3 || 0;
    try { const tb = P.b, hpB = tb.hp; C.start(a, tb, spec, dmg, P.c.kind, () => { P.busy = false; if (tb.hp < hpB) { P.hits++; P.dealt += hpB - tb.hp; (P.by || (P.by = new Map())).set(tb, ((P.by.get(tb)) || 0) + (hpB - tb.hp)); } after(); }); } finally { bypass = false; }
    if (!C.active) { P.busy = false; }
    upd();
  }
  /* ------------ الأهداف ------------ */
  function enemies() {
    const K = KG(), G = K.Game, out = []; if (!P) return out;
    try {
      if (G.mode === 'pvp' && K.Match.active) { const tt = 1 - (G.pvp.turn - 1); const lst = K.Roster.teams[tt] || []; for (const e of lst) if (alive(e)) out.push(e); }
      else if (G.enemy && alive(G.enemy)) out.push(G.enemy);
    } catch (e) { }
    if (!out.length && alive(P.b)) out.push(P.b); return out;
  }
  function retarget() { const l = enemies(); if (l.length) P.b = l[0]; }
  function cycle() { if (!P || false) { if (!P) { const fl = foes(); if (fl.length > 1) { pre = fl[(Math.max(0, fl.indexOf(pre)) + 1) % fl.length]; } } return; } const l = enemies(); if (!l.length) return; const i = l.indexOf(P.b); P.b = l[(i + 1) % l.length]; if (P._z3o == null) P._z3o = 0; toast('الهدف: ' + (P.b.name || (KG().HUM[P.b.kind] || {}).name || '')); upd(); }
  W.manualActor = function () { return P ? { a: P.a, t: P.b } : null; };
  /* اختيار الهدف قبل الإجابة (فرق): يعمل عبر Roster.targetSlot */
  let pre = null;
  function foes() { const K = KG(), G = K.Game, out = []; try { if (G.mode === 'pvp' && K.Match.active) { const tt = 1 - (G.pvp.turn - 1); for (const e of (K.Roster.teams[tt] || [])) if (alive(e)) out.push(e); } } catch (e) { } return out; }
  W.CTRL.pre = () => pre;
  function installRoster() {
    const K = KG(); if (!K || !K.Roster || K.Roster.__mp) return !!(K && K.Roster && K.Roster.__mp); K.Roster.__mp = 1; const o = K.Roster.targetSlot;
    K.Roster.targetSlot = function (ti) { const r = o.apply(this, arguments); try { if ((S.mode === 'manual' || S.mode2 === 'manual') && pre && alive(pre)) { const i = (this.teams[ti] || []).indexOf(pre); if (i >= 0) return i; } } catch (e) { } return r; };
    return true;
  }

  /* ------------ الحلقة ------------ */
  function after2(dt) { }
  function loop(now) {
    if (!P) return; const dt = Math.min(.05, (now - P.last) / 1000); P.last = now;
    const K = KG(), a = P.a, G = K.Game;
    if (G.state !== 'play' || G.userPause || G.paused) { raf = requestAnimationFrame(loop); return; }
    if (!P.busy && !K.Combat.active) {
      P.left -= dt; if (P.left <= 0) { finish('time'); return; }
      const jx = inp.x + ((inp.keys[S.keys.right] || inp.keys['arrowright']) ? 1 : 0) - ((inp.keys[S.keys.left] || inp.keys['arrowleft']) ? 1 : 0);
      const jy = inp.y + ((inp.keys[S.keys.up] || inp.keys['arrowup']) ? 1 : 0) - ((inp.keys[S.keys.down] || inp.keys['arrowdown']) ? 1 : 0);
      const mx = Math.max(-1, Math.min(1, jx));
      if (alive(P.b)) { const gap = K.Combat.gap(a, P.b) + 14; let nx = a.x + mx * CFG.speed * dt; const lo = 70, hi = 1210; nx = Math.max(lo, Math.min(hi, nx)); if (Math.abs(nx - P.b.x) < gap) nx = a.x; if (nx !== a.x && W.CAM && W.CAM.active && W.CAM.S && W.CAM.S.view !== 'classic') { const q0 = solidPush(nx, a._z3 || 0, P.jy); nx = q0.x; a._z3 = q0.z; } a.x = nx; a.homeX = nx; a.facing = P.b.x >= a.x ? 1 : -1; }
      /* قفز / طيران */
      const sc = a.scale || 1;
      if (FLYERS[a.kind] && P.fly) { P.flyY += (Math.max(-1, Math.min(1, jy)) * 220) * dt; P.flyY = Math.max(0, Math.min(CFG.flyAlt * 1.5, P.flyY + (jy === 0 ? (CFG.flyAlt - P.flyY) * Math.min(1, dt * 1.5) * (P.flyY < CFG.flyAlt * .5 ? 1 : 0) : 0))); a.jump = -P.flyY * sc; }
      const altView = !!(W.CAM && W.CAM.active && W.CAM.S && W.CAM.S.view !== 'classic');
      if (altView && !(FLYERS[a.kind] && P.fly) && !P.laneTween) { a._z3 = Math.max(-CFG.laneMax, Math.min(CFG.laneMax, (a._z3 || 0) - Math.max(-1, Math.min(1, jy)) * CFG.laneSpeed * dt)); const q1 = solidPush(a.x, a._z3, P.jy); a.x = q1.x; a.homeX = q1.x; a._z3 = Math.max(-CFG.laneMax, Math.min(CFG.laneMax, q1.z)); }
      if (FLYERS[a.kind] && P.fly) { /* ارتفاع */ }
      else { if (inp.jump && P.jy <= 0.01) { P.vy = CFG.jumpV; inp.jump = false; } if (P.vy !== 0 || P.jy > 0) { P.vy -= CFG.grav * dt; P.jy = Math.max(0, P.jy + P.vy * dt * .25); if (P.jy === 0) P.vy = 0; } if (!P.swinging) a.jump = -P.jy * sc; }
      if (a.state !== 'attack') { const moving = Math.abs(mx) > .15 || (altView && Math.abs(jy) > .15 && !P.fly); a.state = (moving && !P.fly && P.jy <= .5) ? 'walk' : (moving ? 'move' : 'idle'); try { a.poseT = K.P(P.fly ? 'lanceHold' : 'idle'); } catch (e) { } }
    }
    tick++; if (tick % 6 === 0) upd(); markTarget();
    raf = requestAnimationFrame(loop);
  }

  /* ------------ الواجهة ------------ */
  const css = document.createElement('style'); css.textContent = `
#mp{position:fixed;inset:0;z-index:8900;pointer-events:none;font:700 14px system-ui,Tahoma,sans-serif;direction:rtl;--s:1}
#mp *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;touch-action:none;user-select:none}
#mp .joy{position:absolute;left:calc(20px*var(--s));bottom:calc(96px*var(--s));width:calc(124px*var(--s));height:calc(124px*var(--s));border-radius:50%;background:rgba(10,16,34,.45);border:2px solid rgba(255,209,102,.55);pointer-events:auto}
#mp .joy i{position:absolute;left:50%;top:50%;width:46%;height:46%;margin:-23% 0 0 -23%;border-radius:50%;background:rgba(255,209,102,.8);box-shadow:0 2px 10px rgba(0,0,0,.5)}
#mp .btns{position:absolute;right:calc(16px*var(--s));bottom:calc(92px*var(--s));width:calc(210px*var(--s));height:calc(190px*var(--s));pointer-events:none}
#mp .b{position:absolute;width:calc(62px*var(--s));height:calc(62px*var(--s));border-radius:50%;border:2px solid rgba(255,209,102,.8);background:rgba(10,16,34,.72);color:#fff;font-size:calc(11px*var(--s));display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;line-height:1.15;text-align:center;padding:2px}
#mp .b:active{transform:scale(.92);background:rgba(255,209,102,.35)}
#mp .b.big{width:calc(82px*var(--s));height:calc(82px*var(--s));font-size:calc(14px*var(--s))}
#mp .b.dis{opacity:.45;filter:grayscale(.6)}
#mp .b.ult{border-color:#ff5d73;background:radial-gradient(#ff5d73,#7a1428);animation:mpp 1s infinite alternate}
@keyframes mpp{to{box-shadow:0 0 22px 6px rgba(255,93,115,.8)}}
#mp .b small{font-size:.75em;opacity:.8}
#mp .top{position:absolute;left:50%;transform:translateX(-50%);top:calc(70px*var(--s));display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;max-width:90vw}
#mp #mp-credits{background:rgba(8,12,24,.82);border:1px solid rgba(255,209,102,.7);border-radius:14px;padding:5px 12px;display:flex;gap:6px;align-items:center;color:#ffd166;font-size:calc(13px*var(--s))}
#mp .pip{width:calc(14px*var(--s));height:calc(14px*var(--s));border-radius:50%;background:rgba(255,255,255,.18);border:1px solid rgba(255,209,102,.7)}
#mp .pip.on{background:#ffd166;box-shadow:0 0 8px #ffd166}
#mp .tm{height:5px;width:calc(190px*var(--s));background:rgba(255,255,255,.15);border-radius:3px;overflow:hidden}
#mp .tm b{display:block;height:100%;background:#8ef0a0;width:100%}
#mp .mini{position:absolute;left:calc(14px*var(--s));top:calc(76px*var(--s));display:flex;gap:6px;pointer-events:auto}
#mp .mini button{padding:6px 10px;border-radius:12px;border:1px solid rgba(255,209,102,.6);background:rgba(8,12,24,.8);color:#ffd166;font:inherit;font-size:12px}
@media (max-aspect-ratio:1/1){#mp .joy{bottom:calc(150px*var(--s))}#mp .btns{bottom:calc(140px*var(--s))}#mp .top{top:calc(112px*var(--s))}#mp .mini{top:calc(150px*var(--s));left:50%;transform:translateX(-50%)}#mp #mp-credits{font-size:11px;padding:4px 8px}#mp #mp-dodge{right:calc(6px*var(--s))!important;bottom:calc(172px*var(--s))!important}#mp #mp-swing{right:calc(76px*var(--s))!important;bottom:calc(172px*var(--s))!important}#mp #mp-guard{right:calc(146px*var(--s))!important;bottom:calc(172px*var(--s))!important}}
#mp-tgt{position:fixed;z-index:8890;pointer-events:none;width:64px;height:64px;margin:-32px 0 0 -32px;border:3px solid #ff5d73;border-radius:50%;box-shadow:0 0 14px #ff5d73,inset 0 0 10px #ff5d73;animation:mpr 1.2s linear infinite}
#mp-tgt:after{content:'🎯';position:absolute;top:-26px;left:50%;margin-left:-10px;font-size:20px}
@keyframes mpr{50%{transform:scale(1.14)}}
@media (max-aspect-ratio:1/1){body:has(#mp) #toast{bottom:auto!important;top:46%!important}}
.mp-set{margin:10px 0;padding:10px;border:1px solid rgba(255,209,102,.4);border-radius:12px}.mp-set h4{margin:0 0 8px;color:#ffd166}.mp-set label{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0}`;
  document.head.appendChild(css);
  function btn(cls, html, x, y, fn, id) { const b = document.createElement('button'); b.type = 'button'; b.className = 'b ' + cls; b.innerHTML = html; if (id) b.id = id; b.style.right = x + 'px'; b.style.bottom = y + 'px'; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); }); return b; }
  function buildPanel() {
    if (panel) panel.remove(); const K = KG(), a = P.a;
    panel = document.createElement('div'); panel.id = 'mp'; panel.style.setProperty('--s', S.btn);
    const top = document.createElement('div'); top.className = 'top'; top.innerHTML = '<div id="mp-credits"></div><div class="tm"><b id="mp-tm"></b></div>'; panel.appendChild(top);
    if (S.joy) {
      const j = document.createElement('div'); j.className = 'joy'; j.innerHTML = '<i></i>'; panel.appendChild(j);
      let id = null; const knob = j.firstChild;
      const mv = e => { const r = j.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } inp.x = Math.abs(dx) < .18 ? 0 : dx; inp.y = Math.abs(dy) < .25 ? 0 : -dy; knob.style.transform = 'translate(' + dx * 40 * S.btn + 'px,' + dy * 40 * S.btn + 'px)'; };
      j.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; j.setPointerCapture(id); mv(e); });
      j.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
      const up = e => { if (e.pointerId === id) { id = null; inp.x = 0; inp.y = 0; knob.style.transform = ''; } };
      j.addEventListener('pointerup', up); j.addEventListener('pointercancel', up);
    }
    const bt = document.createElement('div'); bt.className = 'btns'; panel.appendChild(bt);
    bt.appendChild(btn('big', '⚔<br>هجوم<small>1</small>', 6, 4, () => strike('atk'), 'mp-atk'));
    if (abilKinds()) bt.appendChild(btn('', (ABIL_LABEL[a.kind] || '✦ قدرة').replace(' ', '<br>') + '<small>2</small>', 96, 14, () => strike('abil'), 'mp-abil'));
    bt.appendChild(btn('', '⬆<br>قفز', 6, 100, () => { if (P && !P.fly) inp.jump = true; }, 'mp-jump'));
    if (FLYERS[a.kind]) bt.appendChild(btn('', '✈<br>طيران', 74, 104, () => { if (P) { P.fly = !P.fly; if (!P.fly) P.flyY = 0; upd(); } }, 'mp-fly'));
    bt.appendChild(btn('', '💨<br>مراوغة', 164, 8, dodge, 'mp-dodge'));
    bt.appendChild(btn('', '🛡<br>دفاع<small>' + CFG.guardCost + '</small>', 6, 172, guard, 'mp-guard'));
    if (a.kind === 'spider') bt.appendChild(btn('', '🕸<br>تنقل', 232, 8, swing, 'mp-swing'));
    bt.appendChild(btn('ult', '💥<br>خارقة', 146, 84, ult, 'mp-ult'));
    const mini = document.createElement('div'); mini.className = 'mini';
    const m1 = document.createElement('button'); m1.textContent = '🎯 الهدف'; m1.addEventListener('pointerdown', e => { e.stopPropagation(); cycle(); });
    const m2 = document.createElement('button'); m2.textContent = '✔ انتهيت'; m2.id = 'mp-done'; m2.addEventListener('pointerdown', e => { e.stopPropagation(); if (P && !P.busy) finish('user'); });
    const m3 = document.createElement('button'); m3.textContent = '📷 كاميرا'; m3.id = 'mp-cam'; m3.addEventListener('pointerdown', e => { e.stopPropagation(); try { W.CAM.cycle(); } catch (er) { } });
    const m4 = document.createElement('button'); m4.textContent = '🎥 تركيز'; m4.id = 'mp-focus'; m4.addEventListener('pointerdown', e => { e.stopPropagation(); try { W.CAM.refocus(); } catch (er) { } });
    mini.appendChild(m1); mini.appendChild(m3); mini.appendChild(m4); mini.appendChild(m2); panel.appendChild(mini);
    document.body.appendChild(panel);
  }
  function flash(sel) { const e = document.querySelector(sel); if (!e) return; e.style.transition = 'none'; e.style.background = 'rgba(255,93,115,.7)'; setTimeout(() => { e.style.transition = 'background .5s'; e.style.background = ''; }, 60); }
  function upd() {
    if (!panel || !P) return; const K = KG(), a = P.a, c = a._mcred || 0;
    const cr = panel.querySelector('#mp-credits'); if (cr) { let h = '<span>رصيد الهجوم</span>'; for (let i = 0; i < CFG.maxBank; i++) h += '<i class="pip' + (i < c ? ' on' : '') + '"></i>'; const need = K.Power.NEED - K.Power.of(a.kind); h += '<span style="color:#ff9fb0">| خارقة: ' + (need <= 0 ? 'جاهزة!' : (K.Power.NEED - need) + '/' + K.Power.NEED) + '</span>'; cr.innerHTML = h; }
    try { const pw = document.getElementById('powerwrap'); if (pw) { let cp = pw.querySelector('.mp-cr'); if (!cp) { cp = document.createElement('div'); cp.className = 'mp-cr'; cp.style.cssText = 'position:absolute;left:4px;top:50%;transform:translateY(-50%);display:flex;gap:2px;pointer-events:none'; pw.appendChild(cp); } cp.innerHTML = Array.from({ length: CFG.maxBank }, (_, i) => '<i style="width:6px;height:6px;border-radius:50%;background:' + (i < c ? '#ffd166' : 'rgba(255,255,255,.25)') + '"></i>').join(''); } } catch (e) { }
    const tm = panel.querySelector('#mp-tm'); if (tm) tm.style.width = Math.max(0, P.left / CFG.phaseSeconds * 100) + '%';
    const set = (id, dis) => { const e = panel.querySelector(id); if (e) e.classList.toggle('dis', !!dis); };
    set('#mp-guard', c < CFG.guardCost || P.busy || (a.guardNext || 0) >= CFG.guardPct - .001); set('#mp-atk', c < CFG.normalCost || P.busy); set('#mp-abil', c < CFG.specialCost || P.busy);
    const ub = panel.querySelector('#mp-ult'); if (ub) { const rdy = P.c.kind === 'arena' ? !!(a.member && K.Arena && (a.member.ultCharge || 0) >= K.Arena.ULT_NEED) : K.Power.ready(a.kind); ub.style.display = rdy ? '' : 'none'; ub.classList.toggle('dis', P.busy); }
    const fb = panel.querySelector('#mp-fly'); if (fb) fb.style.borderColor = P.fly ? '#8ef0a0' : '';
  }
  /* علامة الهدف فوق الخصم (تتبع الكاميرا أيًا كان المنظور) */
  let mark = null;
  function toScreen(x, y) {
    const K = KG(), R = K.Render, cv = document.getElementById('cv3d') && W.CAM && W.CAM.active ? document.getElementById('cv3d') : document.getElementById('cv'); if (!R || !cv) return null; const r = cv.getBoundingClientRect();
    let sx, sy; const cm = W.CAM;
    if (cm && cm.active && cm.mat) { const m = cm.mat; sx = m[0] * x + m[2] * y + m[4]; sy = m[1] * x + m[3] * y + m[5]; } else { const p = K.Cam.worldToScreen(x, y, R.W, R.H); sx = p.x; sy = p.y; }
    return { x: r.left + sx * r.width / R.W, y: r.top + sy * r.height / R.H };
  }
  function markTarget() {
    const tg = P ? P.b : ((S.mode === 'manual' || S.mode2 === 'manual') && foes().length > 1 ? (pre && alive(pre) ? pre : (pre = foes()[0])) : null);
    if (!tg || !alive(tg)) { if (mark) { mark.remove(); mark = null; } return; } if (!mark) { mark = document.createElement('div'); mark.id = 'mp-tgt'; document.body.appendChild(mark); }
    const b = tg; const p = toScreen(b.x, b.y - 110 * (b.scale || 1)); if (p) { mark.style.left = p.x + 'px'; mark.style.top = p.y + 'px'; mark.style.display = ''; } else mark.style.display = 'none';
  }
  setInterval(() => { markTarget(); }, 120);
  /* لوحة المفاتيح والماوس */
  document.addEventListener('keydown', e => {
    if (!P && (S.mode === 'manual' || S.mode2 === 'manual') && (e.key || '').toLowerCase() === 'tab') { const fl = foes(); if (fl.length > 1) { e.preventDefault(); pre = fl[(Math.max(0, fl.indexOf(pre)) + 1) % fl.length]; toast('الهدف: ' + (pre.name || (KG().HUM[pre.kind] || {}).name || '')); } return; }
    if (!P || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = (e.key || '').toLowerCase(); inp.keys[k] = true;
    if (k === S.keys.jump) { if (!P.fly) inp.jump = true; e.preventDefault(); } else if (k === S.keys.atk) strike('atk'); else if (k === S.keys.abil) strike('abil'); else if (k === S.keys.ult) ult(); else if (k === S.keys.dodge) dodge(); else if (k === S.keys.guard) guard(); else if (k === 'e') swing();
    else if (k === S.keys.tgt) { e.preventDefault(); cycle(); } else if (k === S.keys.done) { if (!P.busy) finish('user'); } else if (k === 'f' && FLYERS[P.a.kind]) { P.fly = !P.fly; if (!P.fly) P.flyY = 0; }
  });
  document.addEventListener('keyup', e => { inp.keys[(e.key || '').toLowerCase()] = false; });
  document.addEventListener('contextmenu', e => { if (P) e.preventDefault(); });
  document.addEventListener('pointerdown', e => {
    if (!P) { if (S.mode !== 'manual' && S.mode2 !== 'manual') return; const t0 = e.target; if (!t0 || (t0.id !== 'cv' && t0.id !== 'cv3d' && t0.id !== 'wrap')) return; const fl = foes(); if (fl.length < 2) return; let bb = null, dd = 90; for (const en of fl) { const p = toScreen(en.x, en.y - 90 * (en.scale || 1)); if (!p) continue; const d = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (d < dd) { dd = d; bb = en; } } if (bb) { pre = bb; toast('الهدف: ' + (bb.name || (KG().HUM[bb.kind] || {}).name || '')); } return; } const t = e.target; if (!t || (t.id !== 'cv' && t.id !== 'cv3d' && t.id !== 'wrap')) return;
    /* اضغط على خصم لاختياره، وإلا: يسار=هجوم عادي، يمين=قدرة */
    let best = null, bd = 90; for (const en of enemies()) { const p = toScreen(en.x, en.y - 90 * (en.scale || 1)); if (!p) continue; const d = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (d < bd) { bd = d; best = en; } }
    if (best) { if (best !== P.b) { P.b = best; upd(); } return; }
    if (e.button === 2) strike('abil'); else if (e.button === 0 && e.pointerType === 'mouse') strike('atk');
  }, true);
  S.owns = function (e) { return !!P && !!(e.target && e.target.closest && e.target.closest('#mp')); };

  /* ------------ الإعدادات ------------ */
  W.ctrlHTML = function () {
    const V = (W.CAM && W.CAM.VIEWS) || []; const cv = (W.CAM && W.CAM.S.view) || 'classic';
    return '<div class="mp-set"><h4>طريقة التحكم في البطل</h4>' +
      '<label>طريقة القتال <select data-mp="mode"><option value="auto"' + (S.mode === 'auto' ? ' selected' : '') + '>القتال الآلي (الأصلي)</option><option value="manual"' + (S.mode === 'manual' ? ' selected' : '') + '>القتال اليدوي</option></select></label>' +
      '<label>منظور الكاميرا (في وضع 3D) <select data-mp="view">' + V.map(v => '<option value="' + v[0] + '"' + (v[0] === cv ? ' selected' : '') + '>' + v[1] + '</option>').join('') + '</select></label>' +
      '<label>التحكم للاعب الثاني (نفس الجهاز) <select data-mp="mode2"><option value="auto"' + (S.mode2 === 'auto' ? ' selected' : '') + '>آلي</option><option value="manual"' + (S.mode2 === 'manual' ? ' selected' : '') + '>يدوي</option></select></label>' +
      '<label>إظهار عصا الحركة <input type="checkbox" data-mp="joy"' + (S.joy ? ' checked' : '') + '></label>' +
      '<label>حجم أزرار الهاتف <input type="range" min="0.7" max="1.5" step="0.1" value="' + S.btn + '" data-mp="btn"></label>' +
      '<label>حساسية حركة الكاميرا <input type="range" min="0.3" max="2.5" step="0.1" value="' + ((W.CAM && W.CAM.S.sens) || 1) + '" data-mp="sens"></label>' +
      '<label>سرعة دوران الكاميرا <input type="range" min="0.4" max="2.5" step="0.1" value="' + ((W.CAM && W.CAM.S.speed) || 1) + '" data-mp="cspeed"></label>' +
      '<label>عكس اتجاه الكاميرا <input type="checkbox" data-mp="invert"' + ((W.CAM && W.CAM.S.invert) ? ' checked' : '') + '></label>' +
'<div class="mp-keys"><b>مفاتيح الكمبيوتر (اضغط الزر ثم المفتاح الجديد)</b>' + [['up','أعلى'],['down','أسفل'],['left','يسار'],['right','يمين'],['jump','قفز'],['atk','هجوم'],['abil','قدرة'],['ult','خارقة'],['dodge','مراوغة'],['tgt','الهدف'],['done','انتهيت']].map(([k,l]) => '<button type="button" data-mpkey="' + k + '" style="margin:3px;padding:5px 9px;border-radius:9px;border:1px solid rgba(255,209,102,.5);background:#16243b;color:#ffd166;font:inherit">' + l + ': ' + (S.keys[k] === ' ' ? 'Space' : S.keys[k]) + '</button>').join('') + '<button type="button" data-mpkey="reset" style="margin:3px;padding:5px 9px;border-radius:9px;border:1px solid #ff5d73;background:#16243b;color:#ff9fb0;font:inherit">استعادة الافتراضي</button></div>' +
      '<div class="mp-am"><b>التحكم لكل لاعب في الحلبة</b>' + [0,1,2,3,4,5].map(i => '<label>لاعب ' + (i + 1) + ' <select data-mp="am' + i + '"><option value=""' + (!S.am[i] ? ' selected' : '') + '>حسب الإعداد العام</option><option value="manual"' + (S.am[i] === 'manual' ? ' selected' : '') + '>يدوي</option><option value="auto"' + (S.am[i] === 'auto' ? ' selected' : '') + '>آلي</option></select></label>').join('') + '</div>' +
      '<small style="opacity:.7">لوحة المفاتيح: W A S D حركة • مسافة قفز • J هجوم • K قدرة • L خارقة • Tab الهدف • F طيران • Enter انتهيت (قابلة للتعديل من الأزرار أعلاه)</small>' +
      '<details class="mp-credits-box" style="margin-top:10px"><summary><b>🏅 الاعتمادات (Credits)</b></summary><div style="font-size:12.5px;line-height:1.9;opacity:.9;padding:6px 2px">' +
      'النماذج ثلاثية الأبعاد من Sketchfab، وكل نموذج يخضع لترخيص مؤلفه المذكور في صفحته (يُرجى مراجعتها قبل أي استخدام تجاري):<br>' +
      '• ثور: «Thor (Textured)(Rigged)» — CAPTAAINR<br>• مطرقة ثور: «thor_hammer» — themagicalcoder<br>' +
      '• هالك (Brand New Day): Kabiidev<br>• سبايدرمان No Way Home: Visiion<br>• ثانوس وفينوم: DEV STUDIOS 3D<br>• جوكر 2019: Framen intentando<br>• غوكو وفيجيتا (Dragon Ball Z: Budokai Tenkaichi 3): ChaoAmon — الشخصيات ملك لأصحابها (Bird Studio / Toei)، واستخدامها هنا تعليمي غير ربحي<br>• سوبرمان · باتمان · آيرون مان: Sketchfab<br>' +
      'عُدّل الربط الهيكلي لتناسب اللعبة، وبعض النماذج خُففت خاماتها.</div></details></div>';
  };
  let capKey = null;
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-mpkey]'); if (!b) return; e.preventDefault();
    const k = b.dataset.mpkey; if (k === 'reset') { Object.assign(S.keys, { up: 'w', down: 's', left: 'a', right: 'd', jump: ' ', atk: 'j', abil: 'k', ult: 'l', tgt: 'tab', done: 'enter', dodge: 'shift' }); save(); b.textContent = 'تمت الاستعادة'; return; }
    capKey = { k: k, b: b }; b.textContent = 'اضغط المفتاح الآن…';
  }, true);
  document.addEventListener('keydown', e => {
    if (!capKey) return; e.preventDefault(); e.stopPropagation(); const nk = (e.key || '').toLowerCase(); if (nk === 'escape') { capKey.b.textContent = 'أُلغي'; capKey = null; return; }
    for (const k of Object.keys(S.keys)) if (k !== capKey.k && S.keys[k] === nk) S.keys[k] = S.keys[capKey.k];
    S.keys[capKey.k] = nk; save(); capKey.b.textContent = 'تم: ' + (nk === ' ' ? 'Space' : nk); capKey = null;
  }, true);
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.dataset || !t.dataset.mp) return; const k = t.dataset.mp, v = t.type === 'checkbox' ? t.checked : t.value;
    if (/^am\d$/.test(k)) { S.am[+k[2]] = v === 'manual' || v === 'auto' ? v : null; } else if (k === 'mode') S.mode = v === 'manual' ? 'manual' : 'auto'; else if (k === 'mode2') S.mode2 = v === 'manual' ? 'manual' : 'auto'; else if (k === 'joy') { S.joy = !!v; S.joyUser = true; } else if (k === 'btn') S.btn = +v || 1;
    else if (W.CAM) { const C = W.CAM; if (k === 'view') C.set(v); else if (k === 'sens') C.S.sens = +v; else if (k === 'cspeed') C.S.speed = +v; else if (k === 'invert') C.S.invert = !!v; C.save(); }
    save(); try { KG().UI.toast('تم حفظ إعدادات التحكم'); } catch (e2) { }
  });
  document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.mp && t.type === 'range') { const k = t.dataset.mp; if (k === 'btn') { S.btn = +t.value || 1; save(); } else if (W.CAM) { if (k === 'sens') W.CAM.S.sens = +t.value; if (k === 'cspeed') W.CAM.S.speed = +t.value; W.CAM.save(); } } });
  /* واجهة برمجية للاختبار والتحكم */
  W.CTRL.set = function (m, m2) { S.mode = m === 'manual' ? 'manual' : 'auto'; if (m2) S.mode2 = m2 === 'manual' ? 'manual' : 'auto'; save(); };
  W.CTRL.strike = strike; W.CTRL.ult = ult; W.CTRL.cycle = cycle; W.CTRL.state = () => P ? { cred: P.a._mcred, left: P.left, busy: P.busy, tgt: P.b && P.b.kind, strikes: P.strikes, hits: P.hits, x: P.a.x } : null;
  W.CTRL.input = inp;
  const iv = setInterval(() => { if (install() & installRoster()) clearInterval(iv); }, 300);
})();

/* عدّاد إطارات للاختبار على الهاتف: اضغط F3 أو المس الزاوية العلوية اليسرى 5 مرات، أو افتح الرابط مع #fps */
(function () {
  'use strict';
  let el = null, on = false, n = 0, t0 = performance.now(), worst = 0, last = performance.now(), raf = 0;
  function loop(now) { n++; const d = now - last; last = now; if (d > worst) worst = d; if (now - t0 >= 1000) { if (el) el.textContent = Math.round(n * 1000 / (now - t0)) + ' fps • أسوأ إطار ' + Math.round(worst) + 'ms' + (window.WFX && WFX.CAM ? ' • ' + (WFX.CAM.S.view || '') : '') + (window.BQ ? ' • ' + BQ.label() : ''); n = 0; t0 = now; worst = 0; } if (on) raf = requestAnimationFrame(loop); }
  function toggle(v) {
    on = v == null ? !on : v; if (on) { if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99999;background:rgba(0,0,0,.7);color:#8ef0a0;font:12px monospace;padding:3px 8px;border-radius:8px;pointer-events:none;direction:ltr'; document.body.appendChild(el); } n = 0; t0 = last = performance.now(); raf = requestAnimationFrame(loop); } else { cancelAnimationFrame(raf); if (el) { el.remove(); el = null; } }
  }
  window.WFX = window.WFX || {}; WFX.fps = toggle;
  document.addEventListener('keydown', e => { if (e.key === 'F3') { e.preventDefault(); toggle(); } });
  let taps = 0, tt = 0; document.addEventListener('pointerdown', e => { if (e.clientX < 50 && e.clientY < 50) { const now = performance.now(); taps = now - tt < 700 ? taps + 1 : 1; tt = now; if (taps >= 5) { taps = 0; toggle(); } } }, true);
  if (/fps/.test(location.hash)) setTimeout(() => toggle(true), 1500);
})();

/* ==========================================================================
   نظام القتال القريب (المسافة صفر): مكتبة حركات مترابطة + اختيار حسب الشخصية والمسافة
   - يعمل فوق نظام Combat/moveSpec/cue/contact الأصلي دون تغيير حساب الضرر
   - كل ضربة تُسجَّل عند وضع القبضة/القدم الفعلي (يُقاس ويُسجَّل في W.CC.log)
   ========================================================================== */
(function () {
  'use strict';
  const W = window.WFX; if (!W || typeof moveSpec !== 'function' || typeof Attacks === 'undefined') return;
  const CC = W.CC = { log: [], stats: { chosen: {}, near: 0, far: 0 }, state: 'idle' };
  const dirOf = (a, b) => (b.x >= a.x ? 1 : -1);
  const sc = a => a.scale || 1;

  /* ---------- أوضاع الجسم (تُمرَّر كـ over فوق وضع guard) ---------- */
  const G = { torso: .24, hipY: 14, aF1: 1.3, aF2: -1.85, aB1: 1.2, aB2: -1.95, gripF: .9, gripB: .9, lF1: .64, lF2: 1.05, lB1: 1.22, lB2: 1.0, eye: 1 };
  const O = (o) => Object.assign({}, G, o);
  const POS = {
    guard: G,
    side: O({ torso: .12, hipY: 12, lF1: .5, lF2: 1.0, lB1: 1.42, lB2: .9, aF1: 1.0, aF2: -1.5, aB1: 1.5, aB2: -1.9, ox: -2 }),
    feint: O({ torso: .2, aF1: .8, aF2: -1.15, aB1: 1.3, aB2: -1.9, lF1: .7, ox: 4 }),
    jabF: O({ aF1: .12, aF2: -.08, torso: .3, lF1: .8, lF2: 1.08, ox: 8 }),
    crossB: O({ aB1: .1, aB2: -.08, aF1: 1.3, aF2: -1.85, torso: .42, lF1: .7, lB1: 1.0, lB2: 1.0, ox: 12 }),
    shortF: O({ aF1: .42, aF2: -.6, torso: .3, hipY: 18, lF1: .78, ox: 6 }),
    shortB: O({ aB1: .4, aB2: -.55, torso: .34, hipY: 18, aF1: 1.3, aF2: -1.85, ox: 8 }),
    lowJab: O({ aF1: -.35, aF2: -.1, torso: .42, hipY: 26, lF1: .85, lF2: 1.2, ox: 8 }),
    kickSide: O({ lF1: .06, lF2: .08, lB1: 1.5, lB2: .06, torso: -.14, hipY: 8, ox: 2, aF1: 1.2, aF2: -1.7, aB1: .9, aB2: -1.3 }),
    kickLow: O({ lF1: .42, lF2: -.2, lB1: 1.5, lB2: .08, torso: .02, hipY: 10 }),
    kneeUp: O({ lF1: .55, lF2: 1.25, lB1: 1.5, lB2: .08, torso: .12, hipY: 8, aF1: 1.1, aF2: -1.6, aB1: 1.1, aB2: -1.6 }),
    kneeStrike: O({ lF1: .12, lF2: 1.35, lB1: 1.5, lB2: .08, torso: .3, hipY: 8, aF1: .9, aF2: -1.2, aB1: .9, aB2: -1.2, ox: 8 }),
    elbow: O({ aF1: .22, aF2: -2.55, torso: .38, aB1: 1.25, aB2: -1.95, ox: 8 }),
    parry: O({ aF1: .62, aF2: -.85, aB1: .82, aB2: -1.0, torso: .18, lF1: .66 }),
    bong: O({ aF1: .9, aF2: -.3, aB1: .6, aB2: -1.2, torso: .2 }),
    wcF: O({ aF1: .14, aF2: -.15, aB1: .85, aB2: -1.1, torso: .26, lF1: .78, ox: 6 }),
    wcB: O({ aB1: .14, aB2: -.15, aF1: .85, aF2: -1.1, torso: .3, lB1: 1.05, ox: 8 }),
    duck: O({ torso: .62, hipY: 36, aF1: 1.4, aF2: -1.8, aB1: 1.25, aB2: -1.9, lF1: .92, lF2: 1.45, lB1: 1.42, lB2: 1.25, headT: .18 }),
    leanBack: O({ torso: -.2, hipY: 16, aF1: 1.5, aF2: -1.8, aB1: 1.4, aB2: -1.9, lF1: .5, lF2: .9, lB1: 1.38, lB2: 1.1, headT: .12 }),
    rise: O({ torso: .3, hipY: 22, aF1: -.7, aF2: -.7, aB1: 1.3, aB2: -1.9, lF1: .8, lF2: 1.15, ox: 6, headT: -.1 }),
    grip: O({ aF1: .5, aF2: -.28, aB1: .62, aB2: -.35, gripF: .1, gripB: .1, torso: .3, hipY: 16, lF1: .75 }),
    clinch: O({ aF1: .72, aF2: -.5, aB1: .85, aB2: -.55, gripF: .1, gripB: .1, torso: .34, hipY: 18, lF1: .8 }),
    push: O({ aF1: .35, aF2: -.1, aB1: .45, aB2: -.12, torso: .3, hipY: 14 }),
    hipLoad: O({ torso: .5, hipY: 34, aF1: .3, aF2: -.2, aB1: .45, aB2: -.3, gripF: .1, gripB: .1, lF1: .95, lF2: 1.3, lB1: 1.3, lB2: 1.1 }),
    hipThrow: O({ torso: .7, hipY: 30, aF1: .1, aF2: -.15, aB1: .3, aB2: -.3, gripF: .1, gripB: .1, lF1: 1.0, lF2: 1.25, lB1: 1.45, lB2: 1.0 }),
    brawlHook: O({ torso: .36, hipY: 16, aF1: .1, aF2: -.2, aB1: 2.0, aB2: -1.2, lF1: .85 }),
    heavyCross: O({ torso: .5, hipY: 20, aB1: .05, aB2: -.1, aF1: 1.9, aF2: -1.0, lF1: .75, lB1: .95, ox: 14 })
  };
  /* أوزان الفئات: ts سرعة، p قوة */
  const CLASS = {
    agile: { ts: .88, p: 1, mv: ['jabs', 'intercept', 'wingchun', 'ninja', 'jackie', 'kicks', 'clinch'] },
    tactical: { ts: 1, p: 1, mv: ['jabs', 'wingchun', 'intercept', 'judo', 'clinch', 'kicks'] },
    power: { ts: 1.12, p: 1.12, mv: ['jabs', 'intercept', 'clinch', 'brawl'] },
    brute: { ts: 1.25, p: 1.2, mv: ['brawl', 'clinch', 'judo', 'jabs'] },
    armor: { ts: 1.1, p: 1.05, mv: ['jabs', 'wingchun', 'clinch', 'intercept'] },
    joker: { ts: .95, p: 1, mv: ['jackie', 'jabs', 'kicks', 'clinch'] },
    hist: { ts: 1.02, p: 1, mv: ['jabs', 'wingchun', 'judo', 'kicks', 'clinch', 'intercept'] }
  };
  const KIND = { spider: 'agile', black: 'agile', flash: 'agile', shadow: 'agile', goblin: 'agile', batman: 'tactical', /* هالك وسوبرمان: قوة جبارة لا فنون قتالية؛ يبقيان على حركاتهما الأصلية */ thanos: 'brute', venom: 'brute', thor: 'brute', ironman: 'armor', doom: 'armor', magneto: 'armor', joker: 'joker', funny: 'joker', salah: 'hist', qutuz: 'hist', baybars: 'hist', mehmed: 'hist', osman: 'hist', alparslan: 'hist', tariq: 'hist', tashfin: 'hist' };

  function reach(a) { const p = a.spec.prop; return (p.upArm + p.foreArm) * sc(a); }
  function limbPt(a, limb) {
    try { const J = joints(a.spec, a.pose); const L = limb === 'legF' ? J.legF : limb === 'armB' ? J.armB : J.armF; return worldPoint(a, { x: L.ex, y: L.ey }); } catch (e) { return null; }
  }
  /* ضربة حقيقية: تثبيت الوضع، قياس بعد القبضة/القدم عن جسم الخصم، ثم تسجيل الإصابة */
  function strike(a, b, cb, name, limb, w, p, C, kind) {
    if (!a || !b || b.defeated || b.hp <= 0) return 0;
    if (a.pose && a.poseT) Object.assign(a.pose, a.poseT);
    const dep = (b.ground || 0) - (a.ground || 0); /* فرق عمق الحلبة لا يُحسب */
    const span = ((b.spec.prop.torso || 80) + (b.spec.prop.headR || 20)) * sc(b) * .75;   /* الضربة تصيب أي نقطة على ارتفاع جسم الخصم (رأس-جذع) */
    const dd = (pt, bp) => Math.hypot(pt.x - bp.x, Math.max(0, Math.abs(pt.y - (bp.y - dep)) - span) * .8);
    let pt = limbPt(a, limb), bp = null; try { bp = bodyPoint(b); if (limb === 'legF') bp = { x: bp.x, y: bp.y + 26 * sc(b) }; } catch (e) { }
    let dist = pt && bp ? dd(pt, bp) : -1;
    const lim = (b.spec.prop.chestW * sc(b) * .5 * .9) + (limb === 'legF' ? 40 : 14);
    if (dist > lim && pt && bp) { /* خطوة تعويض صغيرة: لا تلمس الضربة إلا إذا وصل الطرف */
      const dir = dirOf(a, b), step = Math.min(dist - lim + 4, 130, Math.max(0, Math.abs(b.x - a.x) - Combat.gap(a, b) * .72)) * dir; a.x += step; if (a.motion) { a.motion.tx += step; } pt = limbPt(a, limb); dist = pt && bp ? dd(pt, bp) : dist;
    }
    try { Sfx.play(limb === 'legF' ? 'whoosh' : 'whoosh'); } catch (e) { }
    const miss = dist > lim + 6 && pt && bp;   /* الخصم ابتعد/تفادى: ضربة في الهواء بلا أضرار ولا ملامسة وهمية */
    const r = miss ? 0 : contact(a, b, cb, w, p * C.p, { type: 'impact', color: '#ffe2a1' });
    if (CC.freeze) { try { Cam.hitStop = CC.freeze; } catch (e) { } }
    CC.log.push({ pt: pt && [Math.round(pt.x), Math.round(pt.y)], bp: bp && [Math.round(bp.x), Math.round(bp.y)], ax: Math.round(a.x), bx: Math.round(b.x), who: a.kind, to: b.kind, mv: name, limb, dist: +dist.toFixed(1), lim: +lim.toFixed(1), ok: true, miss: !!miss, hit: !!r, gap: Math.round(Math.abs(b.x - a.x)) });
    if (CC.log.length > 3000) CC.log.shift();
    return r;
  }
  const st = (a, s) => { a._cc = s; CC.state = s; };

  /* ---------- بناء الحركات (يتم تقدير زمن الاقتراب من المسافة الفعلية) ---------- */
  function mk(kind, C, id) {
    const T = C.ts; const t = v => v * T;
    const nm = (k, n, hits, dur, build, extra) => moveSpec(k, n, t(dur) + .5, hits.map(t), build, Object.assign({ damageScale: .95, range: [0, 460], realHits: hits.length, cost: 0, close: true, combo: hits.length > 1 }, extra || {}));
    const go = (a, b, keepAdd) => approachX(a, b, Combat.gap(a, b) + (keepAdd == null ? 22 : keepAdd + 16));
    const travel = (a, b) => Math.min(.5, Math.max(.16, (Math.abs(b.x - a.x) - Combat.gap(a, b)) / 1500));
    const M = {};
    M.jabs = nm('cc_jabs', 'سلسلة لكمات قريبة', [.5, .8, 1.08], 1.6, (a, b, cb) => {
      const d = dirOf(a, b), tr = travel(a, b), h = [.5, .8, 1.08].map(x => t(x) + tr), base = go(a, b);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base, 0, tr, 'inOut'], { over: POS.guard, rate: 26 }),
        cue(tr + t(.18), 'guard', () => st(a, 'CloseGuard'), null, { over: POS.side, rate: 26 }),
        cue(h[0] - .05, 'guard', null, [base + d * 6, 0, .1, 'out'], { over: POS.jabF, rate: 60 }),
        cue(h[0], 'guard', () => { st(a, 'CloseAttack'); strike(a, b, cb, 'jabs1', 'armF', .34, .5, C); }, null, { over: POS.jabF, rate: 80 }),
        cue(h[0] + t(.13), 'guard', () => st(a, 'ComboTransition'), null, { over: POS.guard, rate: 40 }),
        cue(h[1] - .05, 'guard', null, [base + d * 4, 0, .1, 'out'], { over: POS.crossB, rate: 60 }),
        cue(h[1], 'guard', () => strike(a, b, cb, 'jabs2', 'armB', .4, .62, C), null, { over: POS.crossB, rate: 80 }),
        cue(h[1] + t(.12), 'guard', () => st(a, 'ComboTransition'), null, { over: POS.guard, rate: 40 }),
        cue(h[2] - .05, 'guard', null, [base + d * 8, 0, .09, 'out'], { over: POS.shortF, rate: 60 }),
        cue(h[2], 'guard', () => strike(a, b, cb, 'jabs3', 'armF', .56, .82, C), null, { over: POS.lowJab, rate: 80 }),
        cue(h[2] + t(.18), 'guard', () => st(a, 'ComboRecovery'), [0, 0, t(.4), 'inOut'], { over: POS.guard, rate: 22 }),
        cue(h[2] + t(.62), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    });
    M.intercept = nm('cc_intercept', 'اعتراض مباشر', [.82, 1.28], 1.9, (a, b, cb) => {
      const d = dirOf(a, b), tr = travel(a, b), h = [.82, 1.28].map(x => t(x) + tr), base = go(a, b);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base, 0, tr, 'inOut'], { over: POS.side, rate: 24 }),
        cue(tr + t(.2), 'guard', () => st(a, 'CloseGuard'), null, { over: POS.feint, rate: 40 }),
        cue(tr + t(.42), 'guard', () => st(a, 'Parry'), [base + d * 6, 0, .14, 'out'], { over: POS.parry, rate: 50 }),
        cue(h[0] - .05, 'guard', null, [base + d * 8, 0, .08, 'out'], { over: POS.jabF, rate: 60 }),
        cue(h[0], 'guard', () => { st(a, 'CloseAttack'); strike(a, b, cb, 'intercept1', 'armF', .5, .74, C); }, null, { over: POS.jabF, rate: 80 }),
        cue(h[0] + t(.2), 'guard', () => st(a, 'ComboTransition'), null, { over: POS.kneeUp, rate: 36 }),
        cue(h[1], 'guard', () => strike(a, b, cb, 'intercept2', 'legF', .8, .9, C), null, { over: POS.kickSide, rate: 70 }),
        cue(h[1] + t(.25), 'guard', () => st(a, 'ComboRecovery'), [0, 0, t(.45), 'inOut'], { over: POS.guard, rate: 22 }),
        cue(h[1] + t(.7), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    }, { damageScale: .98 });
    M.wingchun = nm('cc_wingchun', 'وينغ تشون: ثلاثية الخط المركزي', [.62, .84, 1.06], 1.6, (a, b, cb) => {
      const d = dirOf(a, b), tr = travel(a, b), h = [.62, .84, 1.06].map(x => t(x) + tr), base = go(a, b, 4);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base, 0, tr, 'inOut'], { over: POS.parry, rate: 26 }),
        cue(tr + t(.2), 'guard', () => st(a, 'Parry'), null, { over: POS.bong, rate: 44 }),
        cue(h[0] - .05, 'guard', null, null, { over: POS.wcF, rate: 70 }),
        cue(h[0], 'guard', () => { st(a, 'CloseAttack'); strike(a, b, cb, 'wc1', 'armF', .3, .55, C); }, null, { over: POS.wcF, rate: 90 }),
        cue(h[0] + t(.09), 'guard', null, null, { over: POS.parry, rate: 60 }),
        cue(h[1] - .04, 'guard', null, null, { over: POS.wcB, rate: 70 }),
        cue(h[1], 'guard', () => strike(a, b, cb, 'wc2', 'armB', .34, .6, C), null, { over: POS.wcB, rate: 90 }),
        cue(h[1] + t(.09), 'guard', null, null, { over: POS.parry, rate: 60 }),
        cue(h[2] - .05, 'guard', null, [base + d * 12, 0, .1, 'out'], { over: POS.wcF, rate: 70 }),
        cue(h[2], 'guard', () => strike(a, b, cb, 'wc3', 'armF', .6, .8, C), null, { over: POS.wcF, rate: 90 }),
        cue(h[2] + t(.2), 'guard', () => st(a, 'ComboRecovery'), [0, 0, t(.4), 'inOut'], { over: POS.guard, rate: 22 }),
        cue(h[2] + t(.6), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    }, { damageScale: .95 });
    M.ninja = nm('cc_ninja', 'مراوغة نينجا وهجوم مضاد', [1.0, 1.42], 2.1, (a, b, cb) => {
      const d = dirOf(a, b), tr = travel(a, b), h = [1.0, 1.42].map(x => t(x) + tr), base = go(a, b, 16);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base - d * 10, 0, tr, 'inOut'], { over: POS.side, rate: 26 }),
        cue(tr + t(.2), 'guard', () => st(a, 'Dodge'), null, { over: POS.leanBack, rate: 36 }),
        cue(tr + t(.42), 'guard', null, [base + d * 8, 0, t(.28), 'inOut'], { over: POS.duck, rate: 40 }),
        cue(tr + t(.7), 'guard', null, [base + d * 14, 0, t(.2), 'inOut'], { over: POS.rise, rate: 44 }),
        cue(h[0], 'guard', () => { st(a, 'CloseAttack'); strike(a, b, cb, 'ninja1', 'armF', .56, .8, C); }, null, { over: POS.rise, rate: 80 }),
        cue(h[0] + t(.16), 'guard', () => st(a, 'ComboTransition'), null, { over: POS.kneeUp, rate: 40 }),
        cue(h[1], 'guard', () => strike(a, b, cb, 'ninja2', 'legF', .7, .78, C), null, { over: POS.kickLow, rate: 70 }),
        cue(h[1] + t(.28), 'guard', () => st(a, 'ComboRecovery'), [0, 0, t(.45), 'inOut'], { over: POS.guard, rate: 22 }),
        cue(h[1] + t(.72), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    }, { damageScale: .96 });
    M.jackie = nm('cc_jackie', 'مراوغات متتابعة وردّ', [1.3, 1.7], 2.3, (a, b, cb) => {
      const d = dirOf(a, b), tr = travel(a, b), h = [1.3, 1.7].map(x => t(x) + tr), base = go(a, b, 14);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base - d * 6, 0, tr, 'inOut'], { over: POS.feint, rate: 26 }),
        cue(tr + t(.22), 'guard', () => st(a, 'Dodge'), [base - d * 24, 0, t(.2), 'out'], { over: POS.leanBack, rate: 40 }),
        cue(tr + t(.5), 'guard', null, [base - d * 12, 0, t(.2), 'inOut'], { over: POS.feint, rate: 40 }),
        cue(tr + t(.74), 'guard', () => st(a, 'Dodge'), [base - d * 4, 0, t(.2), 'out'], { over: POS.duck, rate: 44 }),
        cue(tr + t(1.0), 'guard', null, [base + d * 12, 0, t(.2), 'inOut'], { over: POS.rise, rate: 44 }),
        cue(h[0], 'guard', () => { st(a, 'CloseAttack'); strike(a, b, cb, 'jackie1', 'armF', .6, .78, C); }, null, { over: POS.shortF, rate: 80 }),
        cue(h[0] + t(.14), 'guard', () => st(a, 'ComboTransition'), null, { over: POS.kneeUp, rate: 40 }),
        cue(h[1], 'guard', () => strike(a, b, cb, 'jackie2', 'legF', .74, .86, C), null, { over: POS.kickSide, rate: 70 }),
        cue(h[1] + t(.26), 'guard', () => st(a, 'ComboRecovery'), [0, 0, t(.45), 'inOut'], { over: POS.guard, rate: 22 }),
        cue(h[1] + t(.7), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    }, { damageScale: .96 });
    M.kicks = nm('cc_kicks', 'ركلة قصيرة وضربة مضادة', [.85, 1.3], 1.9, (a, b, cb) => {
      const d = dirOf(a, b), tr = travel(a, b), h = [.85, 1.3].map(x => t(x) + tr), base = go(a, b, 10);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base, 0, tr, 'inOut'], { over: POS.guard, rate: 26 }),
        cue(tr + t(.3), 'guard', () => st(a, 'CloseGuard'), null, { over: POS.kneeUp, rate: 44 }),
        cue(h[0], 'guard', () => { st(a, 'CloseAttack'); strike(a, b, cb, 'kicks1', 'legF', .62, .78, C); }, null, { over: POS.kneeStrike, rate: 80 }),
        cue(h[0] + t(.22), 'guard', () => st(a, 'ComboTransition'), [base + d * 6, 0, t(.2), 'inOut'], { over: POS.guard, rate: 40 }),
        cue(h[1] - .05, 'guard', null, null, { over: POS.crossB, rate: 60 }),
        cue(h[1], 'guard', () => strike(a, b, cb, 'kicks2', 'armB', .7, .84, C), null, { over: POS.crossB, rate: 80 }),
        cue(h[1] + t(.2), 'guard', () => st(a, 'ComboRecovery'), [0, 0, t(.42), 'inOut'], { over: POS.guard, rate: 22 }),
        cue(h[1] + t(.62), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    }, { damageScale: .95 });
    M.clinch = nm('cc_clinch', 'فك الاشتباك: كوع وركبة', [1.0, 1.45], 2.0, (a, b, cb) => {
      const d = dirOf(a, b), tr = travel(a, b), h = [1.0, 1.45].map(x => t(x) + tr), base = go(a, b, 0);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base, 0, tr, 'inOut'], { over: POS.guard, rate: 26 }),
        cue(tr + t(.2), 'guard', () => st(a, 'Clinch'), null, { over: POS.clinch, rate: 44 }),
        cue(tr + t(.5), 'guard', null, [base - d * 8, 0, t(.2), 'inOut'], { over: POS.push, rate: 44 }),
        cue(h[0] - .05, 'guard', null, [base + d * 4, 0, .08, 'out'], { over: POS.elbow, rate: 60 }),
        cue(h[0], 'guard', () => { st(a, 'CloseAttack'); strike(a, b, cb, 'clinch1', 'armF', .5, .7, C); }, null, { over: POS.elbow, rate: 80 }),
        cue(h[0] + t(.18), 'guard', () => st(a, 'ComboTransition'), null, { over: POS.clinch, rate: 40 }),
        cue(h[1], 'guard', () => strike(a, b, cb, 'clinch2', 'legF', .82, .9, C), null, { over: POS.kneeStrike, rate: 80 }),
        cue(h[1] + t(.28), 'guard', () => st(a, 'ComboRecovery'), [-d * 6, 0, t(.5), 'inOut'], { over: POS.guard, rate: 22 }),
        cue(h[1] + t(.78), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    }, { damageScale: .98 });
    M.brawl = nm('cc_brawl', 'ضربات ثقيلة قصيرة', [.85, 1.45], 2.1, (a, b, cb) => {
      const d = dirOf(a, b), tr = travel(a, b), h = [.85, 1.45].map(x => t(x) + tr), base = go(a, b, 6);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base, 0, tr, 'inOut'], { over: POS.guard, rate: 20 }),
        cue(tr + t(.25), 'guard', () => st(a, 'CloseGuard'), null, { over: POS.brawlHook, rate: 24 }),
        cue(h[0], 'guard', () => { st(a, 'CloseAttack'); strike(a, b, cb, 'brawl1', 'armF', .55, .92, C); }, [base + d * 6, 0, .1, 'out'], { over: POS.jabF, rate: 70 }),
        cue(h[0] + t(.3), 'guard', () => st(a, 'ComboTransition'), null, { over: POS.heavyCross, rate: 22 }),
        cue(h[1], 'guard', () => strike(a, b, cb, 'brawl2', 'armB', .85, 1.12, C), [base + d * 10, 0, .12, 'out'], { over: POS.crossB, rate: 70 }),
        cue(h[1] + t(.35), 'guard', () => st(a, 'ComboRecovery'), [0, 0, t(.5), 'inOut'], { over: POS.guard, rate: 18 }),
        cue(h[1] + t(.9), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    }, { damageScale: 1.05 });
    M.judo = judo(C);
    return M;
  }

  /* ---------- رمية جودو: دخول → كسر توازن → دوران → إسقاط ---------- */
  const THROWS = W.CC.throws = [];
  function judo(C) {
    const T = C.ts, t = v => v * T;
    const mv = moveSpec('cc_judo', 'رمية جودو', t(2.3) + .5, [t(1.55)], (a, b, cb) => {
      const d = dirOf(a, b), tr = Math.min(.5, Math.max(.16, (Math.abs(b.x - a.x) - Combat.gap(a, b)) / 1500)), base = approachX(a, b, Combat.gap(a, b) + 2);
      const T0 = tr + t(.25), TL = T0 + t(.4), TT = TL + t(.35), TE = TT + t(.55);
      const th = { a, b, d, t0: T0, tl: TL, tt: TT, te: TE, active: false, done: false, sx: b.x };
      THROWS.push(th);
      return [
        cue(0, 'guard', () => st(a, 'CloseRangeApproach'), [base, 0, tr, 'inOut'], { over: POS.guard, rate: 26 }),
        cue(T0, 'guard', () => { st(a, 'ThrowSetup'); th.active = true; th.sx = b.x; try { clearAction(b); } catch (e) { } b.held = true; b.state = 'held'; }, null, { over: POS.grip, rate: 40 }),
        cue(TL, 'guard', () => st(a, 'ThrowSetup'), [base - d * 12, 0, t(.3), 'inOut'], { over: POS.hipLoad, rate: 36 }),
        cue(TT, 'guard', () => st(a, 'ThrowExecution'), null, { over: POS.hipThrow, rate: 40 }),
        cue(TE - .02, 'guard', () => {
          th.active = false; th.done = true; st(a, 'Knockdown'); b.held = false; b.state = 'ready'; b.rigGrip = null; a.rigGrip = null;
          const gx = a.x - d * (Combat.gap(a, b) * .9); b.x = gx; b.jump = 0; b.y = b.ground;
          try { dustRing(b.x, b.ground, 90, 18); Env.impact(b.x, b.ground, { power: 1.3, kind: 'ground', actor: b }); Cam.shakeBy(8); Sfx.play('hitHeavy'); } catch (e) { }
          contact(a, b, cb, 1, 1.25 * C.p, { type: 'ground', color: '#c9b48a' });
          try { b.poseT = P('down'); b.hurtT = .5; } catch (e) { }
          CC.log.push({ who: a.kind, to: b.kind, mv: 'judo', limb: 'throw', dist: 0, lim: 0, ok: true, hit: true, gap: Math.round(Math.abs(b.x - a.x)) });
        }, null, { over: POS.guard, rate: 30 }),
        cue(TE + t(.3), 'guard', () => st(a, 'ComboRecovery'), [0, 0, t(.5), 'inOut'], { over: POS.guard, rate: 22 }),
        cue(TE + t(.8), 'guard', () => st(a, 'idle'), null, { over: POS.guard })
      ];
    }, { damageScale: 1.1, range: [0, 460], realHits: 1, cost: 0, close: true, judo: true, knockdown: true });
    return mv;
  }
  /* تحريك الخصم المرفوع على قوس حول حوض المهاجم */
  function driveThrows(dt) {
    for (let i = THROWS.length - 1; i >= 0; i--) {
      const th = THROWS[i], a = th.a, b = th.b; if (!Combat.active || Combat.active.attacker !== a) { if (th.active) { b.held = false; b.state = 'ready'; } THROWS.splice(i, 1); continue; }
      if (!th.active) { if (th.done) THROWS.splice(i, 1); continue; }
      const t = a.anim ? a.anim.t : 0, gap = Combat.gap(a, b), d = th.d, ground = a.ground;
      const hipY = ground - (a.spec.prop.hip * sc(a) * .62), px = a.x + d * 6;
      if (t < th.tl) { /* دخول: الخصم أمام المهاجم، ميل خفيف نحوه */
        const k = Math.min(1, (t - th.t0) / (th.tl - th.t0));
        b.x = lerp(th.sx, a.x + d * (gap * .86), k); b.jump = -4 * k; b.y = ground + b.jump; b.poseT = P('held'); b.poseT.rot = d * -.0 + (-.18 * k) * 1; b.facing = -d;
      } else { /* رمي: قوس حول نقطة الحوض من الأمام إلى الخلف */
        const k = Math.min(1, (t - th.tl) / (th.te - th.tl)), psi = k * Math.PI, R = gap * .95 + 28;
        b.x = px + d * Math.cos(psi) * R * 1.0; const Ha = (a.spec.prop.hip + a.spec.prop.torso) * sc(a); b.jump = Math.min(0, -Math.sin(psi) * (R * .9 + Ha * .6)); b.y = ground + b.jump;
        b.poseT = P('held'); b.poseT.rot = d * (-psi * .98 + (k > .8 ? 0 : 0)); b.facing = -d; b.poseT.torso = -.1;
        /* القدمان لا تدخلان الأرض */
        try { const J = joints(b.spec, b.pose), lo = Math.max(worldPoint(b, { x: J.legF.ex, y: J.legF.ey }).y, worldPoint(b, { x: J.legB.ex, y: J.legB.ey }).y); if (lo > b.ground + 6) { b.jump -= lo - b.ground - 6; b.y = b.ground + b.jump; } } catch (e) { }
      }
      b.held = true; b.state = 'held';
      /* اليدان على كتف/ذراع الخصم */
      try { const bp = bodyPoint(b); solveArmIK(a, { x: bp.x - d * 6, y: bp.y - 10 }, 'F'); solveArmIK(a, { x: bp.x - d * 12, y: bp.y + 4 }, 'B'); } catch (e) { }
    }
  }

  /* ---------- التسجيل واختيار الحركة ---------- */
  const POOLS = {};
  function register() {
    for (const [kind, cls] of Object.entries(KIND)) {
      if (!HUM[kind]) continue; const C = CLASS[cls]; const lib = mk(kind, C, cls); const pool = [];
      for (const id of C.mv) { const m0 = lib[id]; if (!m0) continue; if (id === 'judo' && (kind === 'hulk')) { /* الضخم لا يقلّد رمية جودو دقيقة: يستخدم رميته الأصلية */ continue; } const m = Object.assign({}, m0, { key: m0.key, owner: kind, ccId: id, ccClass: cls, modes: ['sp', 'pvp'], cancel: 'match end / stale turn / safe deadline', timeline: [] }); m.windup = m.hits[0]; m.execution = Math.max(.1, (m.hits.at(-1) || 1) - m.windup); m.recovery = m.dur - (m.hits.at(-1) || 1); pool.push(m); }
      try { if (window.FistMoves && ALT_ATTACKS[kind] && !FistMoves.skip[kind]) FistMoves.keys.forEach(fk => { const fm = ALT_ATTACKS[kind][fk]; if (fm && !pool.includes(fm)) pool.push(fm); }); } catch (e) { }
      POOLS[kind] = pool;
    }
  }
  function closeRange(a, b) { return Combat.gap(a, b) + reach(a) * 1.1 + 70; }
  function massOf(x) { try { return Reaction.mass ? Reaction.mass(x) : 1; } catch (e) { return 1; } }
  function allowed(m, a, b) {
    if (m.ccId === 'judo') { const ma = massOf(a), mb = massOf(b); if (mb > ma * 2.2 || ma > mb * 4.5) return false; if (b.held || b.knocked) return false; }
    return true;
  }
  const _choose = Attacks.choose;
  Attacks.choose = function (a, b) {
    try {
      if (!a.hero && window.BossAI && Game.phase === 'boss' && Game.mode === 'sp' && BOSS_ATTACKS[a.kind] && b && !b.defeated) {
        const _bm = BossAI.choose(a, b, (ALT_ATTACKS[a.kind] || BOSS_ATTACKS[a.kind]), POOLS[a.kind] || [], { allowed: allowed, near: Math.abs(b.x - a.x) <= closeRange(a, b) });
        if (_bm) { if (_bm.ccId) { CC.stats.chosen[a.kind + ':' + _bm.key] = (CC.stats.chosen[a.kind + ':' + _bm.key] || 0) + 1; } return _bm; }
      }
      const pool = POOLS[a && a.kind];
      if (pool && pool.length && b && !b.defeated && !a.held && b.state !== 'down' && !b.knocked && !b.held) {
        const d = Math.abs(b.x - a.x), near = d <= closeRange(a, b);
        if (near || Math.random() < .7) {
          let ch = pool.filter(m => allowed(m, a, b) && m.key !== a.lastAttack);
          if (!ch.length) ch = pool.filter(m => allowed(m, a, b));
          if (ch.length) {
            const cnt = a.attackUse || (a.attackUse = {}), min = Math.min(...ch.map(m => cnt[m.key] || 0)), fresh = ch.filter(m => (cnt[m.key] || 0) === min);
            const m = fresh[Math.floor(Math.random() * fresh.length)]; cnt[m.key] = (cnt[m.key] || 0) + 1;
            CC.stats.chosen[a.kind + ':' + m.key] = (CC.stats.chosen[a.kind + ':' + m.key] || 0) + 1; if (near) CC.stats.near++; else CC.stats.far++;
            return m;
          }
        }
      }
    } catch (e) { if (window.console && !CC._e) { CC._e = 1; console.warn('CC choose', e); } }
    return _choose.apply(this, arguments);
  };
  W.CC.forceChoose = (a, b, id) => { const p = POOLS[a.kind]; return p && p.find(m => m.ccId === id); };
  W.CC.pools = POOLS;
  register();
  const _fu = Fx.update;
  Fx.update = function (dt) { const r = _fu.apply(this, arguments); try { if (THROWS.length) driveThrows(dt); } catch (e) { if (!CC._de) { CC._de = 1; console.warn('CC drive', e); } } return r; };
})();

