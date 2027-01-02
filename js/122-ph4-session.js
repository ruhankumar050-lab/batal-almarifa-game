/* ===== بطل المعرفة 4.0 — وضع 3D القصصي (الجزء ج: الجلسة، التحكم، الكاميرا، الأعداء، الأسئلة، القصة) ===== */
(function () {
  'use strict';
  const T = window.THREE; const PH4 = window.PH4; if (!T || !PH4 || !PH4._css) return;
  const V3 = T.Vector3, { clamp, lerp, sstep } = PH4.util, PI = Math.PI, AU = PH4.audio, KEYS = PH4._KEYS, esc = PH4._esc, rnd = PH4._rnd;
  const $ = (s, r) => (r || document).querySelector(s);
  const ang = (a, b, k) => { let d = ((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; return a + d * k; };
  const TOUCH = () => (window.matchMedia && matchMedia('(pointer:coarse)').matches) || 'ontouchstart' in window;

  /* ---------------- مواقع الأعداء لكل خريطة ---------------- */
  const CLUSTERS = {
    stadium: [
      { id: 'c', name: 'دائرة المنتصف', at: [0, 0], list: ['knife', 'leader', 'knife'] },
      { id: 'w', name: 'منطقة الجزاء الغربية', at: [-36, 14], list: ['pistol', 'pistol', 'knife'] },
      { id: 'e', name: 'الجناح الشرقي', at: [38, -12], list: ['knife', 'knife', 'bat'] },
      { id: 'n', name: 'قرب النفق الشمالي', at: [8, -28], list: ['rifle', 'rifle'] }
    ],
    geonosis: [{ id: 'a', name: 'الساحة الوسطى', at: [0, 0], list: ['leader', 'knife', 'pistol'] }, { id: 'b', name: 'الجناح الشمالي', at: [-30, -20], list: ['pistol', 'rifle'] }, { id: 'c', name: 'الجناح الجنوبي', at: [30, 18], list: ['knife', 'knife', 'knife'] }],
    arena: [{ id: 'a', name: 'وسط الحلبة', at: [0, 0], list: ['leader', 'knife'] }, { id: 'b', name: 'طرف الحلبة', at: [-8, -8], list: ['pistol', 'knife'] }]
  };
  const ENEMY = {
    knife: { hp: 100, dmg: 12, time: 20, kind: 'melee', shirt: '#6a2c91', wp: 'knife', name: 'رجل بسكين', detect: 15, range: 2.3, atkCd: 1.5, windup: .62 },
    bat:   { hp: 100, dmg: 14, time: 20, kind: 'melee', shirt: '#2f7d3a', wp: 'bat',   name: 'رجل بهراوة', detect: 15, range: 2.4, atkCd: 1.7, windup: .7 },
    pistol:{ hp: 100, dmg: 15, time: 22, kind: 'gun', shirt: '#7a2f5e', wp: 'pistol', name: 'مسلّح بمسدس', detect: 16, range: 16, fireCd: 2.7, raiseTime: 1.1 },
    rifle: { hp: 100, dmg: 18, time: 25, kind: 'gun', shirt: '#2b3b5e', wp: 'rifle',  name: 'مسلّح ببندقية', detect: 17, range: 19, fireCd: 3.4, raiseTime: 1.3 },
    leader:{ hp: 260, dmg: 16, time: 22, kind: 'melee', shirt: '#5a1f1f', wp: 'bat',  name: 'قائد المجموعة', detect: 17, range: 2.4, atkCd: 1.6, windup: .58, leader: true, h: 1.98 },
    boss:  { hp: 900, dmg: 20, time: 26, kind: 'gun', wp: 'pistol', name: 'الزعيم', detect: 26, range: 17, fireCd: 2.5, raiseTime: 1.15 },
    duelist: { hp: 480, dmg: 12, time: 0, kind: 'melee', wp: null, name: 'الخصم', detect: 60, range: 2.3, atkCd: .9, windup: .5 }
  };
  PH4.ENEMY = ENEMY; PH4.CLUSTERS = CLUSTERS;

  const HUD = `
<canvas class="ph4c"></canvas>
<div class="ph4-flash" id="ph4fl"></div>
<div class="ph4-hud">
 <div class="ph4-top">
  <div class="ph4-card ph4-hp"><b id="ph4hn">البطل</b><div class="ph4-bar"><i id="ph4hb"></i></div><small id="ph4st"></small></div>
  <div class="ph4-card ph4-obj" id="ph4obj"></div>
  <div class="ph4-btns"><button class="ph4-b" id="ph4pause" title="إيقاف مؤقت (P)">⏸</button><button class="ph4-b" id="ph4cfg" title="الإعدادات">⚙️</button><button class="ph4-b" id="ph4cam" title="الكاميرا (C)">📷</button><button class="ph4-b" id="ph4lock" title="تثبيت الهدف (T)">🎯</button><button class="ph4-b" id="ph4snd" title="الصوت (M)" style="display:none">🔊</button><button class="ph4-b" id="ph4ex" title="خروج (Esc)">✖</button></div>
 </div>
 <div id="ph4q"><div class="ph4-card"><div class="ph4-tm" id="ph4tm"><i></i></div><h3 id="ph4qt"></h3><div class="ph4-opts" id="ph4qo"></div><div class="ph4-ex" id="ph4qx"></div></div></div>
 <div id="ph4cap"></div>
 <div id="ph4energy"><div class="en-card"><div class="en-row"><span class="en-lab">⚡ الطاقة</span><div class="en-track"><i id="ph4en"></i><span class="en-tick" style="inset-inline-start:10%"></span><span class="en-tick" style="inset-inline-start:30%"></span><span class="en-tick" style="inset-inline-start:70%"></span><span class="en-pct" id="ph4enT">0%</span></div></div><div class="en-marks"><span style="inset-inline-start:10%">👊10</span><span style="inset-inline-start:30%">⭐30</span><span style="inset-inline-start:70%">💥70</span></div><button class="en-charge" id="ph4charge" type="button">⚡ اشحن طاقة (سؤال +33%)</button><button class="en-charge" id="ph4heal" type="button" style="margin-inline-start:6px;background:linear-gradient(#ff6b81,#c0392b)">❤ ارفع صحتك (سؤال +30%)</button></div></div>
 <div id="ph4boss"><b id="ph4bn">الزعيم</b><div class="ph4-bar enemy"><i id="ph4bb"></i></div></div>
 <canvas id="ph4mini" width="240" height="168"></canvas>
 <div id="ph4keys">WASD حركة · J ضربة (وسلسلة على أكتر من عدو) · U لكمة قوية · K ركلة · V صدّ (وبعد الصدّ اضرب J للردّ) · L مراوغة · Space قفز · F حركة · E قدرة · R قاضية · 1–4 إجابة</div>
 <div id="ph4floats"></div>
 <div id="ph4foehp"><b>100</b><small>الهدف</small><div class="bar"><i></i></div></div>
 <button class="ph4-b" id="ph4skip">تخطي المشهد ⏭</button>
 <div class="ph4-tc" id="ph4tc"><div class="ph4-js" id="ph4js"><i></i></div><button class="ph4-ab" id="ph4tj" style="bottom:160px;inset-inline-start:14px">⬆<span>قفز</span></button><button class="ph4-ab" id="ph4ta" style="bottom:90px;inset-inline-start:14px"></button><button class="ph4-ab" id="ph4td" style="bottom:20px;inset-inline-start:14px;display:none">⬇<span>هبوط</span></button><button class="ph4-bpx ph4-bhv" id="ph4heavy">🥊<span>قوية</span></button><button class="ph4-bpx" id="ph4punch">👊<span>ضربة</span></button><button class="ph4-bkx" id="ph4kick">🦵<span>ركلة</span></button><button class="ph4-bdg" id="ph4dodge">💨<span>مراوغة</span></button><button class="ph4-bpx ph4-bmd" id="ph4mid">⭐<span>قدرة 30%</span></button><button class="ph4-bpx ph4-bs2" id="ph4s2" style="display:none"></button><button class="ph4-bpx ph4-bs3" id="ph4s3" style="display:none"></button><button class="ph4-bpx ph4-bult ult" id="ph4ult">💥<span>قاضية 70%</span></button><button id="ph4guard" style="display:none">🛡<span>صدّ</span></button></div>
</div>
<div id="ph4end"><div class="ph4-card" id="ph4endc"></div></div>`;

  /* =====================================================================
     بدء الجلسة
     ===================================================================== */
  PH4.start = async function (opts) {
    if (PH4.session()) PH4.stop(true);
    PH4._css(); AU.on = !(window.localStorage && localStorage.getItem('ph4_mute') === '1');
    const map = PH4.MAPS[opts.map || 'stadium']; const root = document.createElement('div'); root.id = 'ph4'; root.innerHTML = HUD; document.body.appendChild(root); document.body.classList.add('ph4-on');
    const S = { opts, map, root, state: 'loading', t: 0, hero: null, enemies: [], score: { c: 0, w: 0, def: 0, byLesson: {} }, Q: null, res: null, cam: { mode: opts.cam || 'shoulder', yaw: 0, pitch: -.12, dist: 1, shake: 0 }, cdt: {}, rows: (opts.rows || []).filter(r => r && Array.isArray(r.options) && r.options.length >= 2), order: [], ptr: 0, fx: [], flashT: 0, caps: [], ended: false, clusters: [], keys: {}, acc: 0 };
    PH4._setS(S);
    const _capEl = S.root.querySelector('#ph4cap');
    /* مؤشر تحميل واضح: نسبة + نص لكل مرحلة (الخريطة والموديلات بتنزل عند الطلب) */
    const setCap = (pct, txt) => { try { _capEl.innerHTML = '<div style="min-width:min(78vw,340px);text-align:center">' +
      '<b style="display:block;font-size:15px;margin-bottom:8px">' + txt + '</b>' +
      '<div style="height:10px;border-radius:99px;background:rgba(255,255,255,.18);overflow:hidden">' +
      '<i style="display:block;height:100%;width:' + pct + '%;background:linear-gradient(90deg,#ffd166,#3ee08f);transition:width .25s"></i></div>' +
      '<small style="display:block;margin-top:6px;opacity:.8">' + pct + '%</small></div>'; } catch (e) { } };
    setCap(4, 'بحمّل الحلبة…'); /* التحميل كله بقى في شاشة البداية: من غير شاشة ولا نسبة تانية جوه اللعبة */
    try {
      const canvas = $('canvas.ph4c', root); const tier = (window.BQ && typeof BQ.tier === 'number') ? BQ.tier : 1;
      S.tier = tier; S.lite = liteOn(tier); /* وضع ٦٠ فريم (الموبايل والأجهزة الضعيفة) */ /* ?old=1 يرجّع الرسم القديم للمقارنة. مع الـpost المشهد بيترسم في هدف فيه MSAA، فـantialias الكانفاس شغل مكرر */
      S.perf = !/[?&]old=1/.test(location.search); try { if (window.__FPS && localStorage.getItem('bm-perf-old') === '1') S.perf = false; } catch (e) { } S.renderer = new T.WebGLRenderer({ canvas, antialias: S.lite || (tier >= 2 && !(S.perf && !window.__NOGFX)), powerPreference: 'high-performance', alpha: false, precision: (tier <= 0 && !window.__NOOPT) ? 'mediump' : 'highp' });
      S.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, S.lite ? LITE_PR : tier <= 0 ? 1 : (tier >= 2 ? 2 : 1.5))); S.renderer.outputColorSpace = T.SRGBColorSpace; S.renderer.debug.checkShaderErrors = false; S.renderer.toneMapping = T.ACESFilmicToneMapping; S.renderer.toneMappingExposure = 1.05;
      S.scene = new T.Scene(); S.camera = new T.PerspectiveCamera(62, 16 / 9, .15, 900); S.scene.add(S.camera);
      S.scene.fog = new T.Fog(map.fog, map.fogD[0], map.fogD[1]);
      const sky = new T.Mesh(new T.SphereGeometry(420, 24, 16), new T.MeshBasicMaterial({ map: PH4._skyTexture(map.sky), side: T.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -10; S.sky = sky; S.scene.add(sky);
      PH4._setupLights(S.scene, map.story.mood);
      const g = await PH4._loadMapGLB(map.id); S.mapObj = g.scene; S.scene.add(S.mapObj); S.mapObj.updateMatrixWorld(true);
      S.mapObj.traverse(o => { if (o.isMesh) { o.frustumCulled = true; if (o.material && o.material.map) o.material.map.anisotropy = 4; } });
      await PH4.layoutMap(S); setCap(45, 'بجهّز الحلبة…');
      const hk = opts.hero || 'spider'; setCap(62, 'بحمّل بطلّك…'); S.hero = makeHero(S, await PH4.loadHero(hk)); S.scene.add(S.hero.A.holder); applyMidSel(S, opts.mid || 0); setCap(85, 'بحمّل الخصوم…');
      if (map.id === 'stadium') { PH4._buildCrowd(S, S.mapObj, tier <= 0 ? 700 : (tier >= 2 ? 2600 : 1500)); PH4._buildMatch(S); }
      await buildStory(S); try { buildCover(S); } catch (e) { console.warn('cover', e); } PH4._optimize(S); PH4.gfx && PH4.gfx.setup(S);
    } catch (e) { console.warn('PH4 start failed', e); S.root.querySelector('#ph4cap').textContent = 'تعذر تشغيل وضع 3D على هذا الجهاز: ' + (e && e.message || e); S.state = 'failed'; setTimeout(() => PH4.stop(), 3500); return S; }
    window.PHX && PHX.load(); setCap(100, 'جاهز!'); bind(S);  resize(S); S.state = S.duelOn ? 'play' : 'intro'; S.introT = 0; if (S.duelOn) setTimeout(() => { try { S.state === 'play' && heroVoice(S, 'roar', 1); } catch (e) { } }, 500); setTimeout(() => { try { _capEl.classList.remove('on'); } catch (e) { } }, 260); updateHudStatic(S);
    try { if (!S.duelOn && /^(salah|qutuz|baybars|mehmed|osman|alparslan|tariq|tashfin)$/.test(opts.hero || '') && opts.entrance !== false && window.WFX && WFX.horse3dPrewarm) { WFX.horse3dPrewarm(); S._entWait = performance.now(); S.state = 'entrWait'; } } catch (e) { }
    if (S.duelOn) {
      const H = S.hero, e = S.enemies[0];
      H.yaw = Math.atan2(e.pos.x - H.pos.x, e.pos.z - H.pos.z);
      S.cam.yaw = PI + H.yaw;
      H.A.holder.rotation.y = H.yaw;
      cameraUpdate(S, 1);
    }
    $('#ph4skip', S.root).style.display = S.duelOn ? 'none' : 'block'; AU.on && (PH4._auInit(), PH4._auCrowd('cheer'));
    if (opts.manual) return S;
    S.last = performance.now(); S._minDt = 15.2; /* سقف 60 فريم: شاشات 90/120Hz لا تضاعف الحمل والحرارة */
    S.raf = requestAnimationFrame(function loop(now) { if (PH4.session() !== S || S.ended) return;
      if (!window.__NOOPT && !frameDue(S, now)) { S.raf = requestAnimationFrame(loop); return; }
      const rd = now - S.last, dt = Math.min(.08, rd / 1000); S.last = now; if (S._govTick && !document.hidden) S._govTick(rd); if (window.__FPS && !document.hidden) fpsTick(S, rd); try { PH4.step(dt); } catch (e) { console.warn(e); } S.raf = requestAnimationFrame(loop); });
    return S;
  };
  function fpsTick(S, d) {
    const F = S.fps || (S.fps = { n: 0, acc: 0, worst: 0, el: document.createElement('div') });
    if (!F.el.parentNode) { F.el.style.cssText = 'position:absolute;top:60px;left:50%;transform:translateX(-50%);z-index:60;background:rgba(0,0,0,.7);color:#7dff9b;font:700 13px monospace;padding:3px 9px;border-radius:7px;pointer-events:auto;cursor:pointer;direction:ltr;white-space:nowrap'; S.root.appendChild(F.el);
      F.el.onclick = () => { let old = false; try { old = localStorage.getItem('bm-perf-old') !== '1'; localStorage.setItem('bm-perf-old', old ? '1' : '0'); } catch (e) { } flashMsg(S, old ? 'المعركة الجاية هتشتغل بالرسم القديم (OLD)' : 'المعركة الجاية هتشتغل بالتحسينات (NEW)'); }; }
    if (d > 1000) return; F.n++; F.acc += d; F.worst = Math.max(F.worst, d);
    if (F.acc >= 1000) { F.el.textContent = (S.perf ? 'NEW ' : 'OLD ') + Math.round(F.n * 1000 / F.acc) + ' FPS | slowest ' + Math.round(F.worst) + 'ms'; F.n = 0; F.acc = 0; F.worst = 0; }
  }
  PH4.layoutMap = async function (S) {   /* ضبط الأرضية والحدود */
    const m = S.map; S.B = m.bounds; S.ground = m.ground; if (m.scale) S.mapObj.scale.setScalar(m.scale); if (m.off) S.mapObj.position.set(m.off[0], m.off[1], m.off[2]); S.mapObj.updateMatrixWorld(true);
  };

  function makeHero(S, A) {
    const cfg = A.cfg, p = S.map.hero0;
    const H = { A, cfg, pos: new V3(p[0], S.ground, p[2]), vel: new V3(), yaw: Math.atan2(-p[0], -p[2]), hp: 220, hpMax: 220, en: 100, enMax: 100, dodgeT: 0, stepT: 0, strikeT: -1, dmgK: (A.cfg.dmgK || 1), mode: 'ground', onGround: true, sprint: 0, burst: 0, dashT: 0, actT: -1, act: null, face: null, nearWall: null, wallN: null, spdN: 0, glide: false, wasAir: false };
    A.holder.position.copy(H.pos); return H;
  }

  /* ---------------- القصة والأعداء ---------------- */
  async function buildStory(S) {
    /* ===== وضع المصارعة: حلبة + خصم واحد (أو أكثر) بذكاء حقيقي ===== */
    const DU = S.opts && S.opts.duel;
    if (DU) {
      const keys = (DU.enemies && DU.enemies.length) ? DU.enemies : [DU.enemy || 'superman'];
      const diff = DU.difficulty || 'medium';
      const HPX = DU.hp || 0;
      /* الصعوبة: سهل = اللاعب أقوى والخصم أضعف وبيستخدم جزء من قدراته · متوسط = ٧٠٪ · صعب = كل القدرات */
      const TUNE = ({ easy: { hp: 360, dmg: 11, en: 100, php: 320, abil: .35, ult: false },
        medium: { hp: 600, dmg: 14, en: 100, php: 220, abil: .70, ult: true },
        hard: { hp: 900, dmg: 18, en: 100, php: 220, abil: 1, ult: true } })[diff] || { hp: 480, dmg: 14, en: 120, php: 220, abil: .7, ult: true };
      if (HPX) TUNE.hp = HPX;
      S.duelDiff = diff; S.duelTune = TUNE;
      const seq = !!DU.sequential;
      /* عدد الخصوم المختار = عدد اللي واقفين في الحلبة في نفس الوقت */
      const want = seq ? Math.max(1, Math.min((+DU.count || 1), keys.length)) : keys.length;
      S.duelWant = want;
      S.duelQueue = seq ? keys.slice(want) : [];
      const now = seq ? keys.slice(0, want) : keys;
      for (let i = 0; i < now.length; i++) await spawnDuelEnemy(S, now[i], i, TUNE);
      /* زملاء الفريق: أبطال بيقاتلوا معاك */
      S.mates = [];
      for (const k of (DU.mates || [])) {
        if (k === (S.opts && S.opts.hero)) continue;
        let A = null; try { A = await PH4.loadHero(k); } catch (er) { A = null; }
        if (!A) continue;
        const a = (S.mates.length + 1) * (Math.PI * 2 / 3) + .6;
        A.holder.position.set(Math.sin(a) * 3.1, S.ground, Math.cos(a) * 3.1);
        A.holder.rotation.y = Math.atan2(-A.holder.position.x, -A.holder.position.z);
        S.scene.add(A.holder);
        S.mates.push({ key: k, A, pos: A.holder.position, yaw: A.holder.rotation.y, atkCd: .6 + Math.random(), strikeT: -1, hitDone: 0 });
      }
      if (S.hero) { S.hero.enMax = TUNE.en || 100; S.hero.en = Math.min(30, S.hero.enMax); /* النزال يبدأ بطاقة قليلة علشان الأسئلة تكون جزء من الفوز */ S.hero.hpMax = TUNE.php || S.hero.hpMax; S.hero.hp = S.hero.hpMax; }
      S.duelOn = true;
      try { window.__fastAudio && window.__fastAudio.preload(); } catch (e) { }
      /* لا أسئلة تلقائية في النزال: السؤال يفتح بزر الشحن فقط، أو إجباريًا لما الطاقة تخلص */
      try { if (S.duelTimer) { clearInterval(S.duelTimer); S.duelTimer = null; } } catch (e) { }
      return;
    }
    const cl = CLUSTERS[S.map.id] || CLUSTERS.stadium; S.clusters = cl.map(c => ({ ...c, done: false, enemies: [] }));
    for (const c of S.clusters) {
      c.list.forEach((type, i) => {
        const a = i / c.list.length * PI * 2 + .6, r = c.list.length > 1 ? 2.6 : 0; const e = makeEnemy(S, type, c.at[0] + Math.cos(a) * r, c.at[1] + Math.sin(a) * r, c); c.enemies.push(e); S.enemies.push(e);
      });
    }
    /* الجوكر: مجسّم GLB حقيقي */
    const vk = S.map.story.villain; let A = null; try { A = await PH4.loadHero(vk); } catch (e) { A = PH4.makePuppet({ h: 1.85, shirt: '#7b2fa0', pants: '#2a1a3a', mask: '#f0f0f0', hair: '#2e8b3a' }); }
    if (S.map.story.boss === 'gun') attachGun(A); const b = makeEnemy(S, 'boss', 0, (S.map.entry ? S.map.entry[1] : -44), null, A); b.boss = true; b.active = false; b.A.holder.visible = false; S.boss = b; S.enemies.push(b);
  }
  function attachGun(A) {
    if (A.kind !== 'glb') return; const hand = A.B.R.hand; if (!hand || !hand.parent) return; const g = new T.Group();
    const body = new T.Mesh(new T.BoxGeometry(.05, .08, .22), new T.MeshStandardMaterial({ color: '#16161a', roughness: .4, metalness: .6 })); body.position.set(0, 0, .1); g.add(body);
    hand.updateWorldMatrix(true, false); const sc = new V3(); hand.matrixWorld.decompose(new V3(), new T.Quaternion(), sc); g.scale.setScalar(1 / (sc.x || 1));
    const fore = A.B.R.fore; fore.updateWorldMatrix(true, false); const fp = new V3().setFromMatrixPosition(fore.matrixWorld), hp = new V3().setFromMatrixPosition(hand.matrixWorld), dw = hp.sub(fp).normalize();
    const hq = new T.Quaternion(); hand.matrixWorld.decompose(new V3(), hq, new V3()); const dl = dw.applyQuaternion(hq.invert());
    g.quaternion.setFromUnitVectors(new V3(0, 0, 1), dl); g.position.copy(dl).multiplyScalar(.03 / (sc.x || 1)); hand.add(g); A.gun = g;
  }
  function makeEnemy(S, type, x, z, cluster, A) {
    let D = ENEMY[type]; const isB = type === 'boss'; if (isB && S.map.story.boss === 'melee') D = Object.assign({}, D, { kind: 'melee', wp: null, name: S.map.story.vname, dmg: 22, range: 2.6, atkCd: 1.9, windup: .75 });
    const gs = S.map.story.goon || {}; const isLeader = !!(D && D.leader); A = A || PH4.makePuppet({ h: (D && D.h) || (isLeader ? 1.98 : 1.74 + Math.random() * .12), shirt: '#46513d', pants: '#323c2a', skin: '#cda77e', soldier: isLeader ? 'leader' : (D.wp || 'knife'), weapon: D.wp });
    A.holder.position.set(x, S.ground, z); S.scene.add(A.holder);
    return { A, type, D, hp: D.hp, hpMax: D.hp, pos: A.holder.position, yaw: 0, state: 'idle', cluster, active: true, t: rnd(0, 6), aggro: isB ? 26 : 17, detect: D.detect || (isB ? 26 : 15), home: new V3(x, S.ground, z), dead: 0, wasEngaged: false, flash: 0, qDone: false, cfgH: (A.cfg && A.cfg.h) || D.h || 1.8, stunT: 0, slowT: 0, windup: null, atkCd: rnd(.4, 1.2), fireT: rnd(.8, 1.6) };
  }

  /* ---------------- الإدخال ---------------- */
  function bind(S) {
    const root = S.root, cv = $('canvas.ph4c', root), L = S.listeners = [];
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); L.push([t, e, f, o]); };
    on(window, 'keydown', ev => {
      if (PH4.session() !== S) return; const c = ev.code; if (ev.target && /input|textarea|select/i.test(ev.target.tagName)) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) ev.preventDefault();
      if (!KEYS[c]) { KEYS[c] = 1; keyPress(S, c); }
    });
    on(window, 'keyup', ev => { KEYS[ev.code] = 0; if (ev.code === 'KeyV') endGuard(S); });
    on(window, 'blur', () => { for (const k in KEYS) KEYS[k] = 0; });
    on(window, 'resize', () => resize(S)); on(window, 'orientationchange', () => setTimeout(() => resize(S), 200));
    /* الماوس/اللمس لتدوير الكاميرا */
    S.look = { id: null, x: 0, y: 0 };
    on(cv, 'pointerdown', ev => { if (S.look.id != null) return; if (ev.pointerType === 'touch' && ev.clientX < innerWidth * .35 && false) return; S.look.id = ev.pointerId; S.look.x = ev.clientX; S.look.y = ev.clientY; try { cv.setPointerCapture(ev.pointerId); } catch (e) { } });
    on(cv, 'pointermove', ev => { if (ev.pointerId === S.look.id) S.lookT = S.t; if (ev.pointerId !== S.look.id) return; const dx = ev.clientX - S.look.x, dy = ev.clientY - S.look.y; S.look.x = ev.clientX; S.look.y = ev.clientY; const k = ev.pointerType === 'touch' ? .006 : .0045; S.cam.yaw -= dx * k; S.cam.pitch = clamp(S.cam.pitch - dy * k, -1.1, .9); });
    const up = ev => { if (ev.pointerId === S.look.id) S.look.id = null; }; on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
    on(cv, 'wheel', ev => { S.cam.dist = clamp(S.cam.dist * (ev.deltaY > 0 ? 1.08 : .92), .6, 2.2); ev.preventDefault(); }, { passive: false });
    $('#ph4pause', root).onclick = () => openMenu(S, 'pause'); $('#ph4cfg', root).onclick = () => openMenu(S, 'settings'); $('#ph4cam', root).onclick = () => cycleCam(S); $('#ph4lock', root).onclick = () => toggleLock(S);
    /* قرصة بإصبعين للتقريب/التبعيد + نقرة مزدوجة للتثبيت */
    S.ptrs = new Map(); on(cv, 'pointerdown', ev => { S.ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]); if (S.ptrs.size === 2) { const a = [...S.ptrs.values()]; S.pinch0 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); S.dist0 = S.cam.dist; } const now = performance.now(); if (now - (S.lastTap || 0) < 280 && ev.pointerType === 'touch') toggleLock(S); S.lastTap = now; });
    on(cv, 'pointermove', ev => { if (!S.ptrs.has(ev.pointerId)) return; S.ptrs.set(ev.pointerId, [ev.clientX, ev.clientY]); if (S.ptrs.size === 2 && S.pinch0) { const a = [...S.ptrs.values()]; const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); S.cam.dist = clamp(S.dist0 * (S.pinch0 / Math.max(10, d)), .6, 2.2); } });
    const upP = ev => { S.ptrs.delete(ev.pointerId); if (S.ptrs.size < 2) S.pinch0 = 0; }; on(cv, 'pointerup', upP); on(cv, 'pointercancel', upP); $('#ph4snd', root).onclick = () => toggleSound(S); $('#ph4ex', root).onclick = () => confirmExit(S); $('#ph4skip', root).onclick = () => skipIntro(S);
    /* لمس */
    const tc = $('#ph4tc', root); tc.style.display = 'block'; S.touch = TOUCH();
    { const chb = $('#ph4charge', root); if (chb) { chb.addEventListener('pointerdown', ev => { ev.stopPropagation(); }); chb.addEventListener('click', ev => { ev.stopPropagation(); PH4.charge(); }); } const hb = $('#ph4heal', root); if (hb) { hb.addEventListener('pointerdown', ev => { ev.stopPropagation(); }); hb.addEventListener('click', ev => { ev.stopPropagation(); PH4.charge('hp'); }); } }
    { const gb = $('#ph4guard', root); if (gb) { const down = ev => { ev.preventDefault(); ev.stopPropagation(); startGuard(S); }; const up = ev => { if (ev) { ev.stopPropagation(); } endGuard(S); }; gb.addEventListener('pointerdown', down); gb.addEventListener('pointerup', up); gb.addEventListener('pointercancel', up); gb.addEventListener('pointerleave', up); } }
    if (!TOUCH()) { const js0 = $('#ph4js', root); if (js0) js0.style.display = 'none'; }
    { const __b = (id, fn) => { const el = $(id, root); if (el) el.addEventListener('pointerdown', ev => { fn(); ev.stopPropagation(); ev.preventDefault(); }); };
      if (!TOUCH()) { __b('#ph4tj', () => { S.keys.jump = 1; setTimeout(() => { S.keys.jump = 0; }, 140); }); __b('#ph4ta', () => heroAbility(S)); __b('#ph4punch', () => heroStrike(S, 'punch')); __b('#ph4heavy', () => heroStrike(S, 'heavy')); __b('#ph4kick', () => heroStrike(S, 'kick')); __b('#ph4dodge', () => heroDodge(S)); __b('#ph4mid', () => heroAbilityKit(S, 'mid')); __b('#ph4ult', () => heroAbilityKit(S, 'ult')); __b('#ph4s2', () => useSkill(S, 's2')); __b('#ph4s3', () => useSkill(S, 's3')); } }
    if (TOUCH()) {
      const js = $('#ph4js', root), knob = $('i', js); S.joy = { x: 0, y: 0, id: null };
      const set = ev => { const r = js.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (ev.clientX - cx) / (r.width / 2), dy = (ev.clientY - cy) / (r.height / 2); const L2 = Math.hypot(dx, dy); if (L2 > 1) { dx /= L2; dy /= L2; } const Lc = Math.min(1, L2), dz = Lc < .14 ? 0 : (Lc - .14) / .86 / Lc; S.joy.x = dx * dz; S.joy.y = dy * dz;   /* منطقة ميتة */ knob.style.transform = `translate(${dx * 36}px,${dy * 36}px)`; };
      /* Floating Joystick: المس أي مكان في الناحية الشمال تحت والعصا تيجي تحت صباعك */
      const homeJs = () => { js.style.left = js.style.top = js.style.right = js.style.bottom = ''; js.style.insetInlineEnd = ''; js.style.insetInlineStart = ''; };
      on(cv, 'pointerdown', ev => { if (ev.pointerType !== 'touch' || S.joy.id != null || ev.clientX > innerWidth * .42 || ev.clientY < innerHeight * .35) return;
        const box = js.offsetParent.getBoundingClientRect(), r = js.offsetWidth / 2; js.style.insetInlineStart = 'auto'; js.style.insetInlineEnd = 'auto'; js.style.right = 'auto'; js.style.bottom = 'auto'; js.style.left = (ev.clientX - box.left - r) + 'px'; js.style.top = (ev.clientY - box.top - r) + 'px';
        S.look.id = null; S.ptrs.delete(ev.pointerId); S.joy.id = ev.pointerId; try { js.setPointerCapture(ev.pointerId); } catch (e) { } });
      js.addEventListener('lostpointercapture', homeJs);
      js.addEventListener('pointerdown', ev => { S.joy.id = ev.pointerId; js.setPointerCapture(ev.pointerId); set(ev); ev.stopPropagation(); }); js.addEventListener('pointermove', ev => { if (ev.pointerId === S.joy.id) set(ev); });
      const rel = ev => { if (ev.pointerId === S.joy.id) { S.joy.id = null; S.joy.x = S.joy.y = 0; knob.style.transform = ''; } }; js.addEventListener('pointerup', rel); js.addEventListener('pointercancel', rel);
      $('#ph4tj', root).addEventListener('pointerdown', ev => { S.keys.jump = 1; ev.stopPropagation(); }); $('#ph4tj', root).addEventListener('pointerup', () => { S.keys.jump = 0; });
      $('#ph4td', root).addEventListener('pointerdown', ev => { S.keys.down = 1; ev.stopPropagation(); }); $('#ph4td', root).addEventListener('pointerup', () => { S.keys.down = 0; });
      $('#ph4ta', root).addEventListener('pointerdown', ev => { heroAbility(S); ev.stopPropagation(); });
      const __v6bind = (id, fn) => { const el = $(id, root); if (el) el.addEventListener('pointerdown', ev => { fn(); ev.stopPropagation(); }); };
      __v6bind('#ph4punch', () => heroStrike(S, 'punch')); __v6bind('#ph4heavy', () => heroStrike(S, 'heavy')); __v6bind('#ph4kick', () => heroStrike(S, 'kick')); __v6bind('#ph4dodge', () => heroDodge(S)); __v6bind('#ph4mid', () => heroAbilityKit(S, 'mid')); __v6bind('#ph4ult', () => heroAbilityKit(S, 'ult')); __v6bind('#ph4s2', () => useSkill(S, 's2')); __v6bind('#ph4s3', () => useSkill(S, 's3'));
      S.touch = true;
    }
  }
  function unbind(S) { (S.listeners || []).forEach(([t, e, f, o]) => t.removeEventListener(e, f, o)); S.listeners = []; for (const k in KEYS) KEYS[k] = 0; }
  /* وضع السلاسة (اختياري، مقفول افتراضيًا): دقة رسم أقل سِنّة مقابل فريمات أعلى */
  /* ---------- وضع ٦٠ فريم ---------- */
  const LITE_PR = 1.25;
  function liteOn(tier) { let v = null; try { v = localStorage.getItem('bm-hq'); } catch (e) { } if (v === '1') return false; if (v === '0') return true; const touch = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches); return touch || tier <= 0; }
  /* موعد الفريم الجاي: على شاشة ٩٠ هرتز المقارنة القديمة بآخر فريم كانت بتنزّل السقف لـ٤٥ */
  function frameDue(S, now) { const step = S._minDt > 20 ? 33.33 : 16.667; if (S.nextT != null && now < S.nextT - 3) return false; S.nextT = Math.max((S.nextT == null ? now : S.nextT) + step, now + step - 12); return true; }
  /* ---------------- قايمة الإيقاف المؤقت والإعدادات ---------------- */
  const hqOn = S => { let v = null; try { v = localStorage.getItem('bm-hq'); } catch (e) { } return v == null ? !S.lite : v === '1'; };
  function openMenu(S, page) {
    if (S.state === 'end' || S.state === 'failed' || S.root.querySelector('#ph4tip')) return;
    let d = S.root.querySelector('#ph4menu');
    if (!d) {
      try { endGuard(S); } catch (e) { } for (const k in S.keys) S.keys[k] = 0;
      d = document.createElement('div'); d.id = 'ph4menu'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
      d.style.cssText = 'position:absolute;inset:0;z-index:60;display:flex;padding:14px;overflow:auto;background:rgba(4,8,18,.78);direction:rtl;pointer-events:auto';
      ['pointerdown', 'pointerup', 'touchstart', 'click'].forEach(t => d.addEventListener(t, ev => ev.stopPropagation()));
      S.paused = true; S.root.appendChild(d); if (AU.on) PH4._auCrowd('off');
    }
    drawMenu(S, d, page);
  }
  function closeMenu(S) {
    const d = S.root.querySelector('#ph4menu'); if (!d) return; d.remove(); S.paused = false;
    if (AU.on) PH4._auCrowd(S.crowd && S.crowd.mode === 'panic' ? 'quiet' : 'cheer');
  }
  function drawMenu(S, d, page) {
    const btn = (id, label, on, bg) => '<button type="button" data-m="' + id + '" aria-pressed="' + !!on + '" style="flex:1;min-width:0;min-height:50px;margin:4px;border-radius:14px;border:2px solid ' + (on ? '#ffd166' : 'rgba(160,190,255,.35)') + ';background:' + (bg || (on ? '#5a4410' : '#0e1428')) + ';color:' + (bg === '#3ee08f' ? '#06210f' : '#fff') + ';font:inherit;font-weight:800;font-size:15px;cursor:pointer">' + label + '</button>';
    const row = h => '<div style="display:flex">' + h + '</div>';
    const head = t => '<div style="color:#ffd166;font-weight:900;margin:10px 4px 2px">' + t + '</div>';
    let body;
    if (page === 'settings') {
      const hq = hqOn(S), changed = hq === !!S.lite;   /* lite = وضع السلاسة شغال في النزال الحالي */
      const vol = (id, label) => { const el = document.getElementById(id); return el ? '<label style="display:flex;gap:8px;align-items:center;margin:8px 4px"><span style="min-width:96px">' + label + '</span><input type="range" min="0" max="100" value="' + el.value + '" data-vol="' + id + '" style="flex:1;min-width:0"></label>' : ''; };
      body = '<h3 style="margin:0;text-align:center;color:#ffd166">⚙️ الإعدادات</h3>' +
        head('الجرافيكس') + row(btn('lite', '⚡ سلاسة (٦٠ فريم)', !hq) + btn('hq', '✨ جرافيك عالي', hq)) +
        (changed ? row(btn('apply', 'طبّق دلوقتي (النزال هيبدأ من الأول)', false, '#3b4f9a')) : '') +
        head('الصوت') + row(btn('snd', AU.on ? '🔊 الصوت شغال' : '🔇 الصوت مقفول', AU.on)) + vol('baEffectsVol', 'المؤثرات') + vol('baDialogueVol', 'أصوات الأبطال') +
        head('الكاميرا') + row([['shoulder', 'من الكتف'], ['first', 'عين البطل'], ['third', 'من بعيد']].map(c => btn('cam:' + c[0], c[1], S.cam.mode === c[0])).join('')) +
        row(btn('back', 'رجوع', false) + btn('resume', '▶ كمّل اللعب', false, '#3ee08f'));
    } else {
      body = '<h3 style="margin:0 0 8px;text-align:center;color:#ffd166">⏸ اللعبة متوقفة</h3>' +
        row(btn('resume', '▶ كمّل اللعب', false, '#3ee08f')) + row(btn('settings', '⚙️ الإعدادات', false)) + row(btn('restart', '🔁 ابدأ من الأول', false)) + row(btn('exit', '✖ خروج', false));
    }
    d.innerHTML = '<div style="margin:auto;width:100%;max-width:380px;background:#16213f;color:#fff;border:2px solid #ffd166;border-radius:18px;padding:12px;font-size:15px">' + body + '</div>';
    d.querySelectorAll('[data-vol]').forEach(inp => inp.oninput = () => { const el = document.getElementById(inp.dataset.vol); if (el) { el.value = inp.value; el.dispatchEvent(new Event('input')); } });
    d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const m = b.dataset.m;
      if (m === 'resume') return closeMenu(S);
      if (m === 'settings') return drawMenu(S, d, 'settings');
      if (m === 'back') return drawMenu(S, d, 'pause');
      if (m === 'exit') return confirmExit(S);
      if (m === 'restart' || m === 'apply') { const o = S.opts; PH4.stop(true); PH4.start(o); return; }
      if (m === 'lite' || m === 'hq') { try { localStorage.setItem('bm-hq', m === 'hq' ? '1' : '0'); } catch (e) { } }
      else if (m === 'snd') { toggleSound(S); if (AU.on) PH4._auCrowd('off'); }
      else if (m.indexOf('cam:') === 0) S.cam.mode = m.slice(4);
      drawMenu(S, d, 'settings');
    });
  }
  function resize(S) { const w = S.root.clientWidth || innerWidth, h = S.root.clientHeight || innerHeight; S._vw = w; S._vh = h; S.renderer.setSize(w, h, false); S.camera.aspect = w / h; S.camera.fov = w / h < 1 ? 74 : 62; S.camera.updateProjectionMatrix(); }
  function keyPress(S, c) {
    if (c === 'KeyB') { PH4.debug = !PH4.debug; flashMsg(S, PH4.debug ? 'Debug: مناطق الإصابة ظاهرة' : 'Debug: مخفي'); } else if (c === 'KeyC') cycleCam(S); else if (c === 'KeyT') toggleLock(S); else if (c === 'KeyM') toggleSound(S); else if (c === 'KeyF') heroAbility(S); else if (c === 'Escape' || c === 'KeyP') { if (S.root.querySelector('#ph4menu')) closeMenu(S); else openMenu(S, 'pause'); }
    else if (c === 'KeyJ') heroStrike(S, 'punch'); else if (c === 'KeyK') heroStrike(S, 'kick'); else if (c === 'KeyU') heroStrike(S, 'heavy'); else if (c === 'KeyL') heroDodge(S); else if (c === 'KeyV') startGuard(S); else if (c === 'KeyQ') useSkill(S, 's2'); else if (c === 'KeyG') useSkill(S, 's3'); else if (c === 'KeyE') heroAbilityKit(S, 'mid'); else if (c === 'KeyR') heroAbilityKit(S, 'ult');
    else if (/^Digit[1-4]$/.test(c)) PH4.answer(+c.slice(5) - 1); else if (c === 'Enter' && (S.state === 'intro' || S.state === 'entr')) skipIntro(S);
  }
  function toggleLock(S) { if (S.cam.lock) { S.cam.lock = null; flashMsg(S, 'تحرير الهدف'); return; } const H = S.hero; let best = null, bd = 1e9; for (const e of S.enemies) { if (!e.active || e.hp <= 0 || !e.A.holder.visible || e.dead > .3 || (e.boss && !S.bossOn)) continue; const d = Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z); if (d < bd && d < 40) { bd = d; best = e; } } if (best) { S.cam.lock = best; flashMsg(S, '🎯 تثبيت الهدف'); } else flashMsg(S, 'لا هدف قريب'); }
  const _camB = new T.Vector3();   /* اتجاه خلف البطل (منظور الكتف) */
  const _camRay = new T.Raycaster();
  function camClear(S, from, to) { /* أقرب عائق بين الرأس والكاميرا (كل 90 مللي ثانية) */ const now = S.t; if (S._camRayT != null && now - S._camRayT < .22 && S._camRayK === S._camRayKey) return S._camRayD; S._camRayT = now; const d = to.clone().sub(from); const L = d.length(); if (L < .01) return 1; d.normalize(); _camRay.set(from, d); _camRay.far = L; let k = 1; try { const hits = _camRay.intersectObject(S.mapObj, true); for (const h of hits) { if (h.object.visible === false || (h.object.material && h.object.material.transparent && h.object.material.opacity < .5)) continue; if (h.distance > .15) { k = clamp((h.distance - .35) / L, .12, 1); break; } } } catch (e) { } S._camRayD = k; S._camRayK = S._camRayKey; return k; }
  function cycleCam(S) { const order = ['shoulder', 'first', 'third']; S.cam.mode = order[(order.indexOf(S.cam.mode) + 1) % 3]; flashMsg(S, { shoulder: 'منظور الكتف', first: 'منظور الشخص الأول', third: 'منظور الشخص الثالث' }[S.cam.mode]); }
  function toggleSound(S) { AU.on = !AU.on; try { localStorage.setItem('ph4_mute', AU.on ? '0' : '1'); } catch (e) { } $('#ph4snd', S.root).textContent = AU.on ? '🔊' : '🔇'; if (AU.on) { PH4._auInit(); PH4._auCrowd(S.crowd && S.crowd.mode === 'panic' ? 'quiet' : 'cheer'); } else PH4._auCrowd('off'); }
  function flashMsg(S, t) { const c = $('#ph4cap', S.root); c.textContent = t; c.classList.add('on'); clearTimeout(S.capTimer); S.capTimer = setTimeout(() => c.classList.remove('on'), 1600); }
  function confirmExit(S) { if (S.state === 'end') return; S.paused = true; if (confirm('الخروج من المغامرة؟ لن يُحفظ تقدّم هذه الجولة.')) { PH4.stop(); } else S.paused = !!S.root.querySelector('#ph4menu'); }

  /* ---------------- ابدأ/تخطَّ المقدمة ---------------- */
  const INTRO = 15;

  /* ===== دخول الشخصيات التاريخية: الجمهور يقف، موكب جيش فوق الخيل، ثم النزول بفخامة ===== */
  const ENT = { RIDE: 6.6, DISM: 2.5, WALK: 1.7, SADDLE: 1.79 };
  function H_sheathPose(S) { try { PH4.applyPose(S.hero.A); } catch (e) { } }

  /* ===== أماكن تغطية واختباء فيزيائية: حواجز خرسانية تسدّ الرصاص والمشي، وملاجئ مسقوفة لا يدخل الأعداء حولها ===== */
  const COVER = {
    stadium: { bar: [[-12, -8, 'x'], [12, 10, 'x'], [-22, 6, 'z'], [24, -18, 'z'], [4, -14, 'x'], [-8, 18, 'z'], [30, 14, 'x'], [-30, -12, 'x'], [-16, -20, 'z'], [16, 24, 'z']], sh: [[-20, -34.3, 'S'], [22, 34.3, 'N'], [-50, 6, 'E']] },
    geonosis: { bar: [[-10, 8, 'x'], [10, -8, 'x'], [-16, -12, 'z'], [16, 14, 'z'], [0, 16, 'x']], sh: [[-26, 18, 'E'], [26, -14, 'W']] },
    arena: { bar: [[-5, 3, 'x'], [6, -4, 'z'], [0, -9, 'x']], sh: [[10.2, 4, 'W'], [-10.2, -3, 'E']] }
  };
  function addSolid(S, x0, x1, z0, z1, y0, y1, color, roof) {
    const m = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new T.MeshStandardMaterial({ color, roughness: .92, metalness: .05 }));
    m.position.set((x0 + x1) / 2, S.ground + (y0 + y1) / 2, (z0 + z1) / 2); S.scene.add(m); S.coverMeshes.push(m);
    S.solids.push({ x0, x1, z0, z1, y0, y1, roof: !!roof }); return m;
  }
  function buildCover(S) {
    S.solids = []; S.shelters = []; S.coverMeshes = [];
    const L = COVER[S.map.id]; if (!L) return; const B = S.B, ok = (x, z) => x > B.x0 + 1 && x < B.x1 - 1 && z > B.z0 + 1 && z < B.z1 - 1;
    const h0 = S.map.hero0, far = (x, z, r) => Math.hypot(x - h0[0], z - h0[2]) > r;
    for (const [x, z, ax] of L.bar) { if (!ok(x, z) || !far(x, z, 5)) continue; const hl = ax === 'x' ? 1.9 : .3, hw = ax === 'x' ? .3 : 1.9;
      addSolid(S, x - hl, x + hl, z - hw, z + hw, 0, 1.25, '#9aa3ad'); addSolid(S, x - hl - .02, x + hl + .02, z - hw - .02, z + hw + .02, 1.1, 1.25, '#c9453d', false); S.solids.pop(); }
    for (const [x, z, dir] of L.sh) { if (!ok(x, z)) continue; const W = 5, D = 3.4, t = .35, H = 2.7, c = '#4d5663';
      const ns = dir === 'N' || dir === 'S', hx = ns ? W / 2 : D / 2, hz = ns ? D / 2 : W / 2;      /* نصف الأبعاد */
      const x0 = x - hx, x1 = x + hx, z0 = z - hz, z1 = z + hz;
      if (dir === 'S') { addSolid(S, x0, x1, z0, z0 + t, 0, H, c); addSolid(S, x0, x0 + t, z0, z1, 0, H, c); addSolid(S, x1 - t, x1, z0, z1, 0, H, c); }
      if (dir === 'N') { addSolid(S, x0, x1, z1 - t, z1, 0, H, c); addSolid(S, x0, x0 + t, z0, z1, 0, H, c); addSolid(S, x1 - t, x1, z0, z1, 0, H, c); }
      if (dir === 'E') { addSolid(S, x0, x0 + t, z0, z1, 0, H, c); addSolid(S, x0, x1, z0, z0 + t, 0, H, c); addSolid(S, x0, x1, z1 - t, z1, 0, H, c); }
      if (dir === 'W') { addSolid(S, x1 - t, x1, z0, z1, 0, H, c); addSolid(S, x0, x1, z0, z0 + t, 0, H, c); addSolid(S, x0, x1, z1 - t, z1, 0, H, c); }
      addSolid(S, x0, x1, z0, z1, H - .25, H, '#2f3640', true);    /* السقف: يسدّ الرصاص فقط */
      S.shelters.push({ x0: x0 + .3, x1: x1 - .3, z0: z0 + .3, z1: z1 - .3, cx: x, cz: z });
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const g = cv.getContext('2d'); g.fillStyle = 'rgba(20,90,50,.85)'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🛡 ملجأ', 128, 50);
      const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), depthTest: true, fog: false })); sp.scale.set(3, 1.1, 1); sp.position.set(x, S.ground + H + .9, z); S.scene.add(sp); S.coverMeshes.push(sp); }
  }
  /* دفع الجسم خارج الحواجز. isE: عدو — يُمنع من حول الملجأ حين يكون البطل بداخله */
  function pushCover(S, pos, r, isE, owner) {
    const sol = S.solids; if (!sol || !sol.length) return;
    const pv = owner && owner._pc;
    for (const b of sol) { if (b.roof) continue; if (pos.y > b.y1 + .2) continue;
      const x0 = b.x0 - r, x1 = b.x1 + r, z0 = b.z0 - r, z1 = b.z1 + r;
      if (pv) { /* تصادم ممسوح: لو عبر الخطّ (الموضع السابق ← الحالي) الصندوق في فريم واحد (اندفاع/ارتداد) نرجعه لحافة الدخول مع إبقاء الانزلاق */
        const px = pv.x, pz = pv.z, dx = pos.x - px, dz = pos.z - pz;
        const inPrev = px > x0 && px < x1 && pz > z0 && pz < z1, inNow = pos.x > x0 && pos.x < x1 && pos.z > z0 && pos.z < z1;
        if (!inPrev && (dx || dz) && dx * dx + dz * dz < 25) {
          let tx0 = -1e9, tx1 = 1e9, tz0 = -1e9, tz1 = 1e9;
          if (dx) { const a = (x0 - px) / dx, c = (x1 - px) / dx; tx0 = Math.min(a, c); tx1 = Math.max(a, c); } else if (px <= x0 || px >= x1) continue;
          if (dz) { const a = (z0 - pz) / dz, c = (z1 - pz) / dz; tz0 = Math.min(a, c); tz1 = Math.max(a, c); } else if (pz <= z0 || pz >= z1) continue;
          const te = Math.max(tx0, tz0), tl = Math.min(tx1, tz1);
          if (te < tl && te >= 0 && te <= 1) { if (tx0 > tz0) pos.x = px + dx * te - Math.sign(dx) * .001; else pos.z = pz + dz * te - Math.sign(dz) * .001; }
        } }
      if (pos.x > x0 && pos.x < x1 && pos.z > z0 && pos.z < z1) {
        const dl = pos.x - x0, dr = x1 - pos.x, dt = pos.z - z0, db = z1 - pos.z, m = Math.min(dl, dr, dt, db);
        if (m === dl) pos.x = x0; else if (m === dr) pos.x = x1; else if (m === dt) pos.z = z0; else pos.z = z1; } }
    if (isE && S.hid) for (const sh of S.shelters) { const m = 2.6, x0 = sh.x0 - .3 - m, x1 = sh.x1 + .3 + m, z0 = sh.z0 - .3 - m, z1 = sh.z1 + .3 + m;
      if (pos.x > x0 && pos.x < x1 && pos.z > z0 && pos.z < z1) { const dl = pos.x - x0, dr = x1 - pos.x, dt = pos.z - z0, db = z1 - pos.z, mm = Math.min(dl, dr, dt, db); if (mm === dl) pos.x = x0; else if (mm === dr) pos.x = x1; else if (mm === dt) pos.z = z0; else pos.z = z1; } }
    if (owner) { const c = owner._pc || (owner._pc = { x: 0, z: 0 }); c.x = pos.x; c.z = pos.z; }
  }
  function updateHide(S) {
    const H = S.hero, was = S.hid; let hit = null; if (S.shelters) for (const sh of S.shelters) if (H.pos.x > sh.x0 && H.pos.x < sh.x1 && H.pos.z > sh.z0 && H.pos.z < sh.z1 && H.pos.y < 2.2) { hit = sh; break; }
    S.hid = hit; if (hit && !was) flashMsg(S, '🛡 داخل الملجأ — لا يصلك أحد. اشحن ⚡ أو ارفع صحتك ❤ ثم عد للقتال'); else if (!hit && was) flashMsg(S, 'خرجت من الملجأ');
  }

  /* ===== تحسين الأداء للأجهزة الضعيفة (لا يمسّ الشخصيات ولا الضرب) =====
     1) دمج مجسمات البيئة الثابتة (نفس الخامة + نفس الحي) في مجسمات قليلة → استدعاءات رسم أقل بكثير
     2) مقياس دقة تكيّفي: يخفّض دقة الرسم تدريجيًا إذا نزل الفريم ريت ويرفعها عند الراحة */
  /* three-mesh-bvh 0.9.1 (MIT) — يسرّع تتبّع الأشعة (كاميرا/عوائق) بهيكل BVH بدل مسح كل المثلثات */
  function __bvhInit() { if (window.__BVH) return window.__BVH; try { window.THREE = window.THREE || T; (()=>{var Ln=Object.create;var Ce=Object.defineProperty;var Cn=Object.getOwnPropertyDescriptor;var Rn=Object.getOwnPropertyNames;var Vn=Object.getPrototypeOf,Un=Object.prototype.hasOwnProperty;var zn=(n,t)=>()=>{try{return t||n((t={exports:{}}).exports,t),t.exports}catch(e){throw t=0,e}};var On=(n,t,e,i)=>{if(t&&typeof t=="object"||typeof t=="function")for(let r of Rn(t))!Un.call(n,r)&&r!==e&&Ce(n,r,{get:()=>t[r],enumerable:!(i=Cn(t,r))||i.enumerable});return n};var Y=(n,t,e)=>(e=n!=null?Ln(Vn(n)):{},On(t||!n||!n.__esModule?Ce(e,"default",{value:n,enumerable:!0}):e,n));var G=zn((Ti,Re)=>{Re.exports=window.THREE});var lt=Y(G(),1);var Ve=Math.pow(2,-24),Ot=Symbol("SKIP_GENERATION");var Ue=Y(G(),1);function Hn(n){return n.index?n.index.count:n.attributes.position.count}function et(n){return Hn(n)/3}function kn(n,t=ArrayBuffer){return n>65535?new Uint32Array(new t(4*n)):new Uint16Array(new t(2*n))}function ze(n,t){if(!n.index){let e=n.attributes.position.count,i=t.useSharedArrayBuffer?SharedArrayBuffer:ArrayBuffer,r=kn(e,i);n.setIndex(new Ue.BufferAttribute(r,1));for(let a=0;a<e;a++)r[a]=a}}function le(n,t){let e=et(n),i=t||n.drawRange,r=i.start/3,a=(i.start+i.count)/3,s=Math.max(0,r),c=Math.min(e,a)-s;return[{offset:Math.floor(s),count:Math.floor(c)}]}function fe(n,t){if(!n.groups||!n.groups.length)return le(n,t);let e=[],i=new Set,r=t||n.drawRange,a=r.start/3,s=(r.start+r.count)/3;for(let o of n.groups){let p=o.start/3,f=(o.start+o.count)/3;i.add(Math.max(a,p)),i.add(Math.min(s,f))}let c=Array.from(i.values()).sort((o,p)=>o-p);for(let o=0;o<c.length-1;o++){let p=c[o],f=c[o+1];e.push({offset:Math.floor(p),count:Math.floor(f-p)})}return e}function Oe(n,t){let e=et(n),i=fe(n,t).sort((s,c)=>s.offset-c.offset),r=i[i.length-1];r.count=Math.min(e-r.offset,r.count);let a=0;return i.forEach(({count:s})=>a+=s),e!==a}function Ht(n,t,e,i,r){let a=1/0,s=1/0,c=1/0,o=-1/0,p=-1/0,f=-1/0,u=1/0,l=1/0,m=1/0,g=-1/0,w=-1/0,y=-1/0;for(let x=t*6,d=(t+e)*6;x<d;x+=6){let h=n[x+0],A=n[x+1],T=h-A,B=h+A;T<a&&(a=T),B>o&&(o=B),h<u&&(u=h),h>g&&(g=h);let b=n[x+2],v=n[x+3],_=b-v,P=b+v;_<s&&(s=_),P>p&&(p=P),b<l&&(l=b),b>w&&(w=b);let E=n[x+4],S=n[x+5],I=E-S,D=E+S;I<c&&(c=I),D>f&&(f=D),E<m&&(m=E),E>y&&(y=E)}i[0]=a,i[1]=s,i[2]=c,i[3]=o,i[4]=p,i[5]=f,r[0]=u,r[1]=l,r[2]=m,r[3]=g,r[4]=w,r[5]=y}function He(n,t=null,e=null,i=null){let r=n.attributes.position,a=n.index?n.index.array:null,s=et(n),c=r.normalized,o;t===null?(o=new Float32Array(s*6),e=0,i=s):(o=t,e=e||0,i=i||s);let p=r.array,f=r.offset||0,u=3;r.isInterleavedBufferAttribute&&(u=r.data.stride);let l=["getX","getY","getZ"];for(let m=e;m<e+i;m++){let g=m*3,w=m*6,y=g+0,x=g+1,d=g+2;a&&(y=a[y],x=a[x],d=a[d]),c||(y=y*u+f,x=x*u+f,d=d*u+f);for(let h=0;h<3;h++){let A,T,B;c?(A=r[l[h]](y),T=r[l[h]](x),B=r[l[h]](d)):(A=p[y+h],T=p[x+h],B=p[d+h]);let b=A;T<b&&(b=T),B<b&&(b=B);let v=A;T>v&&(v=T),B>v&&(v=B);let _=(v-b)/2,P=h*2;o[w+P+0]=b+_,o[w+P+1]=_+(Math.abs(b)+_)*Ve}}return o}function L(n,t,e){return e.min.x=t[n],e.min.y=t[n+1],e.min.z=t[n+2],e.max.x=t[n+3],e.max.y=t[n+4],e.max.z=t[n+5],e}function ue(n){let t=-1,e=-1/0;for(let i=0;i<3;i++){let r=n[i+3]-n[i];r>e&&(e=r,t=i)}return t}function pe(n,t){t.set(n)}function me(n,t,e){let i,r;for(let a=0;a<3;a++){let s=a+3;i=n[a],r=t[a],e[a]=i<r?i:r,i=n[s],r=t[s],e[s]=i>r?i:r}}function It(n,t,e){for(let i=0;i<3;i++){let r=t[n+2*i],a=t[n+2*i+1],s=r-a,c=r+a;s<e[i]&&(e[i]=s),c>e[i+3]&&(e[i+3]=c)}}function yt(n){let t=n[3]-n[0],e=n[4]-n[1],i=n[5]-n[2];return 2*(t*e+e*i+i*t)}var nt=32,Gn=(n,t)=>n.candidate-t.candidate,rt=new Array(nt).fill().map(()=>({count:0,bounds:new Float32Array(6),rightCacheBounds:new Float32Array(6),leftCacheBounds:new Float32Array(6),candidate:0})),kt=new Float32Array(6);function Ge(n,t,e,i,r,a){let s=-1,c=0;if(a===0)s=ue(t),s!==-1&&(c=(t[s]+t[s+3])/2);else if(a===1)s=ue(n),s!==-1&&(c=Xn(e,i,r,s));else if(a===2){let o=yt(n),p=1.25*r,f=i*6,u=(i+r)*6;for(let l=0;l<3;l++){let m=t[l],y=(t[l+3]-m)/nt;if(r<nt/4){let x=[...rt];x.length=r;let d=0;for(let A=f;A<u;A+=6,d++){let T=x[d];T.candidate=e[A+2*l],T.count=0;let{bounds:B,leftCacheBounds:b,rightCacheBounds:v}=T;for(let _=0;_<3;_++)v[_]=1/0,v[_+3]=-1/0,b[_]=1/0,b[_+3]=-1/0,B[_]=1/0,B[_+3]=-1/0;It(A,e,B)}x.sort(Gn);let h=r;for(let A=0;A<h;A++){let T=x[A];for(;A+1<h&&x[A+1].candidate===T.candidate;)x.splice(A+1,1),h--}for(let A=f;A<u;A+=6){let T=e[A+2*l];for(let B=0;B<h;B++){let b=x[B];T>=b.candidate?It(A,e,b.rightCacheBounds):(It(A,e,b.leftCacheBounds),b.count++)}}for(let A=0;A<h;A++){let T=x[A],B=T.count,b=r-T.count,v=T.leftCacheBounds,_=T.rightCacheBounds,P=0;B!==0&&(P=yt(v)/o);let E=0;b!==0&&(E=yt(_)/o);let S=1+1.25*(P*B+E*b);S<p&&(s=l,p=S,c=T.candidate)}}else{for(let h=0;h<nt;h++){let A=rt[h];A.count=0,A.candidate=m+y+h*y;let T=A.bounds;for(let B=0;B<3;B++)T[B]=1/0,T[B+3]=-1/0}for(let h=f;h<u;h+=6){let B=~~((e[h+2*l]-m)/y);B>=nt&&(B=nt-1);let b=rt[B];b.count++,It(h,e,b.bounds)}let x=rt[nt-1];pe(x.bounds,x.rightCacheBounds);for(let h=nt-2;h>=0;h--){let A=rt[h],T=rt[h+1];me(A.bounds,T.rightCacheBounds,A.rightCacheBounds)}let d=0;for(let h=0;h<nt-1;h++){let A=rt[h],T=A.count,B=A.bounds,v=rt[h+1].rightCacheBounds;T!==0&&(d===0?pe(B,kt):me(B,kt,kt)),d+=T;let _=0,P=0;d!==0&&(_=yt(kt)/o);let E=r-d;E!==0&&(P=yt(v)/o);let S=1+1.25*(_*d+P*E);S<p&&(s=l,p=S,c=A.candidate)}}}}else console.warn(`MeshBVH: Invalid build strategy value ${a} used.`);return{axis:s,pos:c}}function Xn(n,t,e,i){let r=0;for(let a=t,s=t+e;a<s;a++)r+=n[a*6+i*2];return r/e}var ht=class{constructor(){this.boundingData=new Float32Array(6)}};function Xe(n,t,e,i,r,a){let s=i,c=i+r-1,o=a.pos,p=a.axis*2;for(;;){for(;s<=c&&e[s*6+p]<o;)s++;for(;s<=c&&e[c*6+p]>=o;)c--;if(s<c){for(let f=0;f<3;f++){let u=t[s*3+f];t[s*3+f]=t[c*3+f],t[c*3+f]=u}for(let f=0;f<6;f++){let u=e[s*6+f];e[s*6+f]=e[c*6+f],e[c*6+f]=u}s++,c--}else return s}}function je(n,t,e,i,r,a){let s=i,c=i+r-1,o=a.pos,p=a.axis*2;for(;;){for(;s<=c&&e[s*6+p]<o;)s++;for(;s<=c&&e[c*6+p]>=o;)c--;if(s<c){let f=n[s];n[s]=n[c],n[c]=f;for(let u=0;u<6;u++){let l=e[s*6+u];e[s*6+u]=e[c*6+u],e[c*6+u]=l}s++,c--}else return s}}function V(n,t){return t[n+15]===65535}function O(n,t){return t[n+6]}function H(n,t){return t[n+14]}function k(n){return n+8}function q(n,t){return t[n+6]}function qt(n,t){return t[n+7]}var Ye,Dt,Gt,We,jn=Math.pow(2,32);function Xt(n){return"count"in n?1:1+Xt(n.left)+Xt(n.right)}function Ze(n,t,e){return Ye=new Float32Array(e),Dt=new Uint32Array(e),Gt=new Uint16Array(e),We=new Uint8Array(e),de(n,t)}function de(n,t){let e=n/4,i=n/2,r="count"in t,a=t.boundingData;for(let s=0;s<6;s++)Ye[e+s]=a[s];if(r)if(t.buffer){let s=t.buffer;We.set(new Uint8Array(s),n);for(let c=n,o=n+s.byteLength;c<o;c+=32){let p=c/2;V(p,Gt)||(Dt[c/4+6]+=e)}return n+s.byteLength}else{let s=t.offset,c=t.count;return Dt[e+6]=s,Gt[i+14]=c,Gt[i+15]=65535,n+32}else{let s=t.left,c=t.right,o=t.splitAxis,p;if(p=de(n+32,s),p/4>jn)throw new Error("MeshBVH: Cannot store child pointer greater than 32 bits.");return Dt[e+6]=p/4,p=de(p,c),Dt[e+7]=o,p}}function Yn(n,t){let e=(n.index?n.index.count:n.attributes.position.count)/3,i=e>2**16,r=i?4:2,a=t?new SharedArrayBuffer(e*r):new ArrayBuffer(e*r),s=i?new Uint32Array(a):new Uint16Array(a);for(let c=0,o=s.length;c<o;c++)s[c]=c;return s}function Wn(n,t,e,i,r){let{maxDepth:a,verbose:s,maxLeafTris:c,strategy:o,onProgress:p,indirect:f}=r,u=n._indirectBuffer,l=n.geometry,m=l.index?l.index.array:null,g=f?je:Xe,w=et(l),y=new Float32Array(6),x=!1,d=new ht;return Ht(t,e,i,d.boundingData,y),A(d,e,i,y),d;function h(T){p&&p(T/w)}function A(T,B,b,v=null,_=0){if(!x&&_>=a&&(x=!0,s&&(console.warn(`MeshBVH: Max depth of ${a} reached when generating BVH. Consider increasing maxDepth.`),console.warn(l))),b<=c||_>=a)return h(B+b),T.offset=B,T.count=b,T;let P=Ge(T.boundingData,v,t,B,b,o);if(P.axis===-1)return h(B+b),T.offset=B,T.count=b,T;let E=g(u,m,t,B,b,P);if(E===B||E===B+b)h(B+b),T.offset=B,T.count=b;else{T.splitAxis=P.axis;let S=new ht,I=B,D=E-B;T.left=S,Ht(t,I,D,S.boundingData,y),A(S,I,D,y,_+1);let F=new ht,z=E,it=b-D;T.right=F,Ht(t,z,it,F.boundingData,y),A(F,z,it,y,_+1)}return T}}function Ke(n,t){let e=n.geometry;t.indirect&&(n._indirectBuffer=Yn(e,t.useSharedArrayBuffer),Oe(e,t.range)&&!t.verbose&&console.warn('MeshBVH: Provided geometry contains groups or a range that do not fully span the vertex contents while using the "indirect" option. BVH may incorrectly report intersections on unrendered portions of the geometry.')),n._indirectBuffer||ze(e,t);let i=t.useSharedArrayBuffer?SharedArrayBuffer:ArrayBuffer,r=He(e),a=t.indirect?le(e,t.range):fe(e,t.range);n._roots=a.map(s=>{let c=Wn(n,r,s.offset,s.count,t),o=Xt(c),p=new i(32*o);return Ze(0,c,p),p})}var Z=Y(G(),1);var $e=Y(G(),1),$=class{constructor(){this.min=1/0,this.max=-1/0}setFromPointsField(t,e){let i=1/0,r=-1/0;for(let a=0,s=t.length;a<s;a++){let o=t[a][e];i=o<i?o:i,r=o>r?o:r}this.min=i,this.max=r}setFromPoints(t,e){let i=1/0,r=-1/0;for(let a=0,s=e.length;a<s;a++){let c=e[a],o=t.dot(c);i=o<i?o:i,r=o>r?o:r}this.min=i,this.max=r}isSeparated(t){return this.min>t.max||t.min>this.max}};$.prototype.setFromBox=(function(){let n=new $e.Vector3;return function(e,i){let r=i.min,a=i.max,s=1/0,c=-1/0;for(let o=0;o<=1;o++)for(let p=0;p<=1;p++)for(let f=0;f<=1;f++){n.x=r.x*o+a.x*(1-o),n.y=r.y*p+a.y*(1-p),n.z=r.z*f+a.z*(1-f);let u=e.dot(n);s=Math.min(u,s),c=Math.max(u,c)}this.min=s,this.max=c}})();var qi=(function(){let n=new $;return function(e,i){let r=e.points,a=e.satAxes,s=e.satBounds,c=i.points,o=i.satAxes,p=i.satBounds;for(let f=0;f<3;f++){let u=s[f],l=a[f];if(n.setFromPoints(l,c),u.isSeparated(n))return!1}for(let f=0;f<3;f++){let u=p[f],l=o[f];if(n.setFromPoints(l,r),u.isSeparated(n))return!1}}})();var R=Y(G(),1);var J=Y(G(),1),Zn=(function(){let n=new J.Vector3,t=new J.Vector3,e=new J.Vector3;return function(r,a,s){let c=r.start,o=n,p=a.start,f=t;e.subVectors(c,p),n.subVectors(r.end,r.start),t.subVectors(a.end,a.start);let u=e.dot(f),l=f.dot(o),m=f.dot(f),g=e.dot(o),y=o.dot(o)*m-l*l,x,d;y!==0?x=(u*l-g*m)/y:x=0,d=(u+x*l)/m,s.x=x,s.y=d}})(),Ft=(function(){let n=new J.Vector2,t=new J.Vector3,e=new J.Vector3;return function(r,a,s,c){Zn(r,a,n);let o=n.x,p=n.y;if(o>=0&&o<=1&&p>=0&&p<=1){r.at(o,s),a.at(p,c);return}else if(o>=0&&o<=1){p<0?a.at(0,c):a.at(1,c),r.closestPointToPoint(c,!0,s);return}else if(p>=0&&p<=1){o<0?r.at(0,s):r.at(1,s),a.closestPointToPoint(s,!0,c);return}else{let f;o<0?f=r.start:f=r.end;let u;p<0?u=a.start:u=a.end;let l=t,m=e;if(r.closestPointToPoint(u,!0,t),a.closestPointToPoint(f,!0,e),l.distanceToSquared(u)<=m.distanceToSquared(f)){s.copy(l),c.copy(u);return}else{s.copy(f),c.copy(m);return}}}})(),Je=(function(){let n=new J.Vector3,t=new J.Vector3,e=new J.Plane,i=new J.Line3;return function(a,s){let{radius:c,center:o}=a,{a:p,b:f,c:u}=s;if(i.start=p,i.end=f,i.closestPointToPoint(o,!0,n).distanceTo(o)<=c||(i.start=p,i.end=u,i.closestPointToPoint(o,!0,n).distanceTo(o)<=c)||(i.start=f,i.end=u,i.closestPointToPoint(o,!0,n).distanceTo(o)<=c))return!0;let w=s.getPlane(e);if(Math.abs(w.distanceToPoint(o))<=c){let x=w.projectPoint(o,t);if(s.containsPoint(x))return!0}return!1}})();var Kn=1e-15;function xe(n){return Math.abs(n)<Kn}var X=class extends R.Triangle{constructor(...t){super(...t),this.isExtendedTriangle=!0,this.satAxes=new Array(4).fill().map(()=>new R.Vector3),this.satBounds=new Array(4).fill().map(()=>new $),this.points=[this.a,this.b,this.c],this.sphere=new R.Sphere,this.plane=new R.Plane,this.needsUpdate=!0}intersectsSphere(t){return Je(t,this)}update(){let t=this.a,e=this.b,i=this.c,r=this.points,a=this.satAxes,s=this.satBounds,c=a[0],o=s[0];this.getNormal(c),o.setFromPoints(c,r);let p=a[1],f=s[1];p.subVectors(t,e),f.setFromPoints(p,r);let u=a[2],l=s[2];u.subVectors(e,i),l.setFromPoints(u,r);let m=a[3],g=s[3];m.subVectors(i,t),g.setFromPoints(m,r),this.sphere.setFromPoints(this.points),this.plane.setFromNormalAndCoplanarPoint(c,t),this.needsUpdate=!1}};X.prototype.closestPointToSegment=(function(){let n=new R.Vector3,t=new R.Vector3,e=new R.Line3;return function(r,a=null,s=null){let{start:c,end:o}=r,p=this.points,f,u=1/0;for(let l=0;l<3;l++){let m=(l+1)%3;e.start.copy(p[l]),e.end.copy(p[m]),Ft(e,r,n,t),f=n.distanceToSquared(t),f<u&&(u=f,a&&a.copy(n),s&&s.copy(t))}return this.closestPointToPoint(c,n),f=c.distanceToSquared(n),f<u&&(u=f,a&&a.copy(n),s&&s.copy(c)),this.closestPointToPoint(o,n),f=o.distanceToSquared(n),f<u&&(u=f,a&&a.copy(n),s&&s.copy(o)),Math.sqrt(u)}})();X.prototype.intersectsTriangle=(function(){let n=new X,t=new Array(3),e=new Array(3),i=new $,r=new $,a=new R.Vector3,s=new R.Vector3,c=new R.Vector3,o=new R.Vector3,p=new R.Vector3,f=new R.Line3,u=new R.Line3,l=new R.Line3,m=new R.Vector3;function g(w,y,x){let d=w.points,h=0,A=-1;for(let T=0;T<3;T++){let{start:B,end:b}=f;B.copy(d[T]),b.copy(d[(T+1)%3]),f.delta(s);let v=xe(y.distanceToPoint(B));if(xe(y.normal.dot(s))&&v){x.copy(f),h=2;break}let _=y.intersectLine(f,m);if(!_&&v&&m.copy(B),(_||v)&&!xe(m.distanceTo(b))){if(h<=1)(h===1?x.start:x.end).copy(m),v&&(A=h);else if(h>=2){(A===1?x.start:x.end).copy(m),h=2;break}if(h++,h===2&&A===-1)break}}return h}return function(y,x=null,d=!1){this.needsUpdate&&this.update(),y.isExtendedTriangle?y.needsUpdate&&y.update():(n.copy(y),n.update(),y=n);let h=this.plane,A=y.plane;if(Math.abs(h.normal.dot(A.normal))>1-1e-10){let T=this.satBounds,B=this.satAxes;e[0]=y.a,e[1]=y.b,e[2]=y.c;for(let _=0;_<4;_++){let P=T[_],E=B[_];if(i.setFromPoints(E,e),P.isSeparated(i))return!1}let b=y.satBounds,v=y.satAxes;t[0]=this.a,t[1]=this.b,t[2]=this.c;for(let _=0;_<4;_++){let P=b[_],E=v[_];if(i.setFromPoints(E,t),P.isSeparated(i))return!1}for(let _=0;_<4;_++){let P=B[_];for(let E=0;E<4;E++){let S=v[E];if(a.crossVectors(P,S),i.setFromPoints(a,t),r.setFromPoints(a,e),i.isSeparated(r))return!1}}return x&&(d||console.warn("ExtendedTriangle.intersectsTriangle: Triangles are coplanar which does not support an output edge. Setting edge to 0, 0, 0."),x.start.set(0,0,0),x.end.set(0,0,0)),!0}else{let T=g(this,A,u);if(T===1&&y.containsPoint(u.end))return x&&(x.start.copy(u.end),x.end.copy(u.end)),!0;if(T!==2)return!1;let B=g(y,h,l);if(B===1&&this.containsPoint(l.end))return x&&(x.start.copy(l.end),x.end.copy(l.end)),!0;if(B!==2)return!1;if(u.delta(c),l.delta(o),c.dot(o)<0){let I=l.start;l.start=l.end,l.end=I}let b=u.start.dot(c),v=u.end.dot(c),_=l.start.dot(c),P=l.end.dot(c),E=v<_,S=b<P;return b!==P&&_!==v&&E===S?!1:(x&&(p.subVectors(u.start,l.start),p.dot(c)>0?x.start.copy(u.start):x.start.copy(l.start),p.subVectors(u.end,l.end),p.dot(c)<0?x.end.copy(u.end):x.end.copy(l.end)),!0)}}})();X.prototype.distanceToPoint=(function(){let n=new R.Vector3;return function(e){return this.closestPointToPoint(e,n),e.distanceTo(n)}})();X.prototype.distanceToTriangle=(function(){let n=new R.Vector3,t=new R.Vector3,e=["a","b","c"],i=new R.Line3,r=new R.Line3;return function(s,c=null,o=null){let p=c||o?i:null;if(this.intersectsTriangle(s,p))return(c||o)&&(c&&p.getCenter(c),o&&p.getCenter(o)),0;let f=1/0;for(let u=0;u<3;u++){let l,m=e[u],g=s[m];this.closestPointToPoint(g,n),l=g.distanceToSquared(n),l<f&&(f=l,c&&c.copy(n),o&&o.copy(g));let w=this[m];s.closestPointToPoint(w,n),l=w.distanceToSquared(n),l<f&&(f=l,c&&c.copy(w),o&&o.copy(n))}for(let u=0;u<3;u++){let l=e[u],m=e[(u+1)%3];i.set(this[l],this[m]);for(let g=0;g<3;g++){let w=e[g],y=e[(g+1)%3];r.set(s[w],s[y]),Ft(i,r,n,t);let x=n.distanceToSquared(t);x<f&&(f=x,c&&c.copy(n),o&&o.copy(t))}}return Math.sqrt(f)}})();var U=class{constructor(t,e,i){this.isOrientedBox=!0,this.min=new Z.Vector3,this.max=new Z.Vector3,this.matrix=new Z.Matrix4,this.invMatrix=new Z.Matrix4,this.points=new Array(8).fill().map(()=>new Z.Vector3),this.satAxes=new Array(3).fill().map(()=>new Z.Vector3),this.satBounds=new Array(3).fill().map(()=>new $),this.alignedSatBounds=new Array(3).fill().map(()=>new $),this.needsUpdate=!1,t&&this.min.copy(t),e&&this.max.copy(e),i&&this.matrix.copy(i)}set(t,e,i){this.min.copy(t),this.max.copy(e),this.matrix.copy(i),this.needsUpdate=!0}copy(t){this.min.copy(t.min),this.max.copy(t.max),this.matrix.copy(t.matrix),this.needsUpdate=!0}};U.prototype.update=(function(){return function(){let t=this.matrix,e=this.min,i=this.max,r=this.points;for(let p=0;p<=1;p++)for(let f=0;f<=1;f++)for(let u=0;u<=1;u++){let l=1*p|2*f|4*u,m=r[l];m.x=p?i.x:e.x,m.y=f?i.y:e.y,m.z=u?i.z:e.z,m.applyMatrix4(t)}let a=this.satBounds,s=this.satAxes,c=r[0];for(let p=0;p<3;p++){let f=s[p],u=a[p],l=1<<p,m=r[l];f.subVectors(c,m),u.setFromPoints(f,r)}let o=this.alignedSatBounds;o[0].setFromPointsField(r,"x"),o[1].setFromPointsField(r,"y"),o[2].setFromPointsField(r,"z"),this.invMatrix.copy(this.matrix).invert(),this.needsUpdate=!1}})();U.prototype.intersectsBox=(function(){let n=new $;return function(e){this.needsUpdate&&this.update();let i=e.min,r=e.max,a=this.satBounds,s=this.satAxes,c=this.alignedSatBounds;if(n.min=i.x,n.max=r.x,c[0].isSeparated(n)||(n.min=i.y,n.max=r.y,c[1].isSeparated(n))||(n.min=i.z,n.max=r.z,c[2].isSeparated(n)))return!1;for(let o=0;o<3;o++){let p=s[o],f=a[o];if(n.setFromBox(p,e),f.isSeparated(n))return!1}return!0}})();U.prototype.intersectsTriangle=(function(){let n=new X,t=new Array(3),e=new $,i=new $,r=new Z.Vector3;return function(s){this.needsUpdate&&this.update(),s.isExtendedTriangle?s.needsUpdate&&s.update():(n.copy(s),n.update(),s=n);let c=this.satBounds,o=this.satAxes;t[0]=s.a,t[1]=s.b,t[2]=s.c;for(let l=0;l<3;l++){let m=c[l],g=o[l];if(e.setFromPoints(g,t),m.isSeparated(e))return!1}let p=s.satBounds,f=s.satAxes,u=this.points;for(let l=0;l<3;l++){let m=p[l],g=f[l];if(e.setFromPoints(g,u),m.isSeparated(e))return!1}for(let l=0;l<3;l++){let m=o[l];for(let g=0;g<4;g++){let w=f[g];if(r.crossVectors(m,w),e.setFromPoints(r,t),i.setFromPoints(r,u),e.isSeparated(i))return!1}}return!0}})();U.prototype.closestPointToPoint=(function(){return function(t,e){return this.needsUpdate&&this.update(),e.copy(t).applyMatrix4(this.invMatrix).clamp(this.min,this.max).applyMatrix4(this.matrix),e}})();U.prototype.distanceToPoint=(function(){let n=new Z.Vector3;return function(e){return this.closestPointToPoint(e,n),e.distanceTo(n)}})();U.prototype.distanceToBox=(function(){let n=["x","y","z"],t=new Array(12).fill().map(()=>new Z.Line3),e=new Array(12).fill().map(()=>new Z.Line3),i=new Z.Vector3,r=new Z.Vector3;return function(s,c=0,o=null,p=null){if(this.needsUpdate&&this.update(),this.intersectsBox(s))return(o||p)&&(s.getCenter(r),this.closestPointToPoint(r,i),s.closestPointToPoint(i,r),o&&o.copy(i),p&&p.copy(r)),0;let f=c*c,u=s.min,l=s.max,m=this.points,g=1/0;for(let y=0;y<8;y++){let x=m[y];r.copy(x).clamp(u,l);let d=x.distanceToSquared(r);if(d<g&&(g=d,o&&o.copy(x),p&&p.copy(r),d<f))return Math.sqrt(d)}let w=0;for(let y=0;y<3;y++)for(let x=0;x<=1;x++)for(let d=0;d<=1;d++){let h=(y+1)%3,A=(y+2)%3,T=x<<h|d<<A,B=1<<y|x<<h|d<<A,b=m[T],v=m[B];t[w].set(b,v);let P=n[y],E=n[h],S=n[A],I=e[w],D=I.start,F=I.end;D[P]=u[P],D[E]=x?u[E]:l[E],D[S]=d?u[S]:l[E],F[P]=l[P],F[E]=x?u[E]:l[E],F[S]=d?u[S]:l[E],w++}for(let y=0;y<=1;y++)for(let x=0;x<=1;x++)for(let d=0;d<=1;d++){r.x=y?l.x:u.x,r.y=x?l.y:u.y,r.z=d?l.z:u.z,this.closestPointToPoint(r,i);let h=r.distanceToSquared(i);if(h<g&&(g=h,o&&o.copy(i),p&&p.copy(r),h<f))return Math.sqrt(h)}for(let y=0;y<12;y++){let x=t[y];for(let d=0;d<12;d++){let h=e[d];Ft(x,h,i,r);let A=i.distanceToSquared(r);if(A<g&&(g=A,o&&o.copy(i),p&&p.copy(r),A<f))return Math.sqrt(A)}}return Math.sqrt(g)}})();var st=class{constructor(t){this._getNewPrimitive=t,this._primitives=[]}getPrimitive(){let t=this._primitives;return t.length===0?this._getNewPrimitive():t.pop()}releasePrimitive(t){this._primitives.push(t)}};var ye=class extends st{constructor(){super(()=>new X)}},K=new ye;var Qe=Y(G(),1);var he=class{constructor(){this.float32Array=null,this.uint16Array=null,this.uint32Array=null;let t=[],e=null;this.setBuffer=i=>{e&&t.push(e),e=i,this.float32Array=new Float32Array(i),this.uint16Array=new Uint16Array(i),this.uint32Array=new Uint32Array(i)},this.clearBuffer=()=>{e=null,this.float32Array=null,this.uint16Array=null,this.uint32Array=null,t.length!==0&&this.setBuffer(t.pop())}}},M=new he;var ot,At,Tt=[],Yt=new st(()=>new Qe.Box3);function tn(n,t,e,i,r,a){ot=Yt.getPrimitive(),At=Yt.getPrimitive(),Tt.push(ot,At),M.setBuffer(n._roots[t]);let s=Te(0,n.geometry,e,i,r,a);M.clearBuffer(),Yt.releasePrimitive(ot),Yt.releasePrimitive(At),Tt.pop(),Tt.pop();let c=Tt.length;return c>0&&(At=Tt[c-1],ot=Tt[c-2]),s}function Te(n,t,e,i,r=null,a=0,s=0){let{float32Array:c,uint16Array:o,uint32Array:p}=M,f=n*2;if(V(f,o)){let l=O(n,p),m=H(f,o);return L(n,c,ot),i(l,m,!1,s,a+n,ot)}else{let P=function(S){let{uint16Array:I,uint32Array:D}=M,F=S*2;for(;!V(F,I);)S=k(S),F=S*2;return O(S,D)},E=function(S){let{uint16Array:I,uint32Array:D}=M,F=S*2;for(;!V(F,I);)S=q(S,D),F=S*2;return O(S,D)+H(F,I)},l=k(n),m=q(n,p),g=l,w=m,y,x,d,h;if(r&&(d=ot,h=At,L(g,c,d),L(w,c,h),y=r(d),x=r(h),x<y)){g=m,w=l;let S=y;y=x,x=S,d=h}d||(d=ot,L(g,c,d));let A=V(g*2,o),T=e(d,A,y,s+1,a+g),B;if(T===2){let S=P(g),D=E(g)-S;B=i(S,D,!0,s+1,a+g,d)}else B=T&&Te(g,t,e,i,r,a,s+1);if(B)return!0;h=At,L(w,c,h);let b=V(w*2,o),v=e(h,b,x,s+1,a+w),_;if(v===2){let S=P(w),D=E(w)-S;_=i(S,D,!0,s+1,a+w,h)}else _=v&&Te(w,t,e,i,r,a,s+1);return!!_}}var we=Y(G(),1),Nt=new we.Vector3,ge=new we.Vector3;function en(n,t,e={},i=0,r=1/0){let a=i*i,s=r*r,c=1/0,o=null;if(n.shapecast({boundsTraverseOrder:f=>(Nt.copy(t).clamp(f.min,f.max),Nt.distanceToSquared(t)),intersectsBounds:(f,u,l)=>l<c&&l<s,intersectsTriangle:(f,u)=>{f.closestPointToPoint(t,Nt);let l=t.distanceToSquared(Nt);return l<c&&(ge.copy(Nt),c=l,o=u),l<a}}),c===1/0)return null;let p=Math.sqrt(c);return e.point?e.point.copy(ge):e.point=ge.clone(),e.distance=p,e.faceIndex=o,e}var N=Y(G(),1),Jn=parseInt(N.REVISION)>=169,ft=new N.Vector3,ut=new N.Vector3,pt=new N.Vector3,Wt=new N.Vector2,Zt=new N.Vector2,Kt=new N.Vector2,nn=new N.Vector3,rn=new N.Vector3,sn=new N.Vector3,Lt=new N.Vector3;function Qn(n,t,e,i,r,a,s,c){let o;if(a===N.BackSide?o=n.intersectTriangle(i,e,t,!0,r):o=n.intersectTriangle(t,e,i,a!==N.DoubleSide,r),o===null)return null;let p=n.origin.distanceTo(r);return p<s||p>c?null:{distance:p,point:r.clone()}}function ti(n,t,e,i,r,a,s,c,o,p,f){ft.fromBufferAttribute(t,a),ut.fromBufferAttribute(t,s),pt.fromBufferAttribute(t,c);let u=Qn(n,ft,ut,pt,Lt,o,p,f);if(u){let l=new N.Vector3;N.Triangle.getBarycoord(Lt,ft,ut,pt,l),i&&(Wt.fromBufferAttribute(i,a),Zt.fromBufferAttribute(i,s),Kt.fromBufferAttribute(i,c),u.uv=N.Triangle.getInterpolation(Lt,ft,ut,pt,Wt,Zt,Kt,new N.Vector2)),r&&(Wt.fromBufferAttribute(r,a),Zt.fromBufferAttribute(r,s),Kt.fromBufferAttribute(r,c),u.uv1=N.Triangle.getInterpolation(Lt,ft,ut,pt,Wt,Zt,Kt,new N.Vector2)),e&&(nn.fromBufferAttribute(e,a),rn.fromBufferAttribute(e,s),sn.fromBufferAttribute(e,c),u.normal=N.Triangle.getInterpolation(Lt,ft,ut,pt,nn,rn,sn,new N.Vector3),u.normal.dot(n.direction)>0&&u.normal.multiplyScalar(-1));let m={a,b:s,c,normal:new N.Vector3,materialIndex:0};N.Triangle.getNormal(ft,ut,pt,m.normal),u.face=m,u.faceIndex=a,Jn&&(u.barycoord=l)}return u}function gt(n,t,e,i,r,a,s){let c=i*3,o=c+0,p=c+1,f=c+2,u=n.index;n.index&&(o=u.getX(o),p=u.getX(p),f=u.getX(f));let{position:l,normal:m,uv:g,uv1:w}=n.attributes,y=ti(e,l,m,g,w,o,p,f,t,a,s);return y?(y.faceIndex=i,r&&r.push(y),y):null}var be=Y(G(),1);function C(n,t,e,i){let r=n.a,a=n.b,s=n.c,c=t,o=t+1,p=t+2;e&&(c=e.getX(c),o=e.getX(o),p=e.getX(p)),r.x=i.getX(c),r.y=i.getY(c),r.z=i.getZ(c),a.x=i.getX(o),a.y=i.getY(o),a.z=i.getZ(o),s.x=i.getX(p),s.y=i.getY(p),s.z=i.getZ(p)}function on(n,t,e,i,r,a,s,c){let{geometry:o,_indirectBuffer:p}=n;for(let f=i,u=i+r;f<u;f++)gt(o,t,e,f,a,s,c)}function cn(n,t,e,i,r,a,s){let{geometry:c,_indirectBuffer:o}=n,p=1/0,f=null;for(let u=i,l=i+r;u<l;u++){let m;m=gt(c,t,e,u,null,a,s),m&&m.distance<p&&(f=m,p=m.distance)}return f}function an(n,t,e,i,r,a,s){let{geometry:c}=e,{index:o}=c,p=c.attributes.position;for(let f=n,u=t+n;f<u;f++){let l;if(l=f,C(s,l*3,o,p),s.needsUpdate=!0,i(s,l,r,a))return!0}return!1}function ln(n,t=null){t&&Array.isArray(t)&&(t=new Set(t));let e=n.geometry,i=e.index?e.index.array:null,r=e.attributes.position,a,s,c,o,p=0,f=n._roots;for(let l=0,m=f.length;l<m;l++)a=f[l],s=new Uint32Array(a),c=new Uint16Array(a),o=new Float32Array(a),u(0,p),p+=a.byteLength;function u(l,m,g=!1){let w=l*2;if(c[w+15]===65535){let x=s[l+6],d=c[w+14],h=1/0,A=1/0,T=1/0,B=-1/0,b=-1/0,v=-1/0;for(let _=3*x,P=3*(x+d);_<P;_++){let E=i[_],S=r.getX(E),I=r.getY(E),D=r.getZ(E);S<h&&(h=S),S>B&&(B=S),I<A&&(A=I),I>b&&(b=I),D<T&&(T=D),D>v&&(v=D)}return o[l+0]!==h||o[l+1]!==A||o[l+2]!==T||o[l+3]!==B||o[l+4]!==b||o[l+5]!==v?(o[l+0]=h,o[l+1]=A,o[l+2]=T,o[l+3]=B,o[l+4]=b,o[l+5]=v,!0):!1}else{let x=l+8,d=s[l+6],h=x+m,A=d+m,T=g,B=!1,b=!1;t?T||(B=t.has(h),b=t.has(A),T=!B&&!b):(B=!0,b=!0);let v=T||B,_=T||b,P=!1;v&&(P=u(x,m,T));let E=!1;_&&(E=u(d,m,T));let S=P||E;if(S)for(let I=0;I<3;I++){let D=x+I,F=d+I,z=o[D],it=o[D+3],Pt=o[F],Et=o[F+3];o[l+I]=z<Pt?z:Pt,o[l+I+3]=it>Et?it:Et}return S}}}function Q(n,t,e,i,r){let a,s,c,o,p,f,u=1/e.direction.x,l=1/e.direction.y,m=1/e.direction.z,g=e.origin.x,w=e.origin.y,y=e.origin.z,x=t[n],d=t[n+3],h=t[n+1],A=t[n+3+1],T=t[n+2],B=t[n+3+2];return u>=0?(a=(x-g)*u,s=(d-g)*u):(a=(d-g)*u,s=(x-g)*u),l>=0?(c=(h-w)*l,o=(A-w)*l):(c=(A-w)*l,o=(h-w)*l),a>o||c>s||((c>a||isNaN(a))&&(a=c),(o<s||isNaN(s))&&(s=o),m>=0?(p=(T-y)*m,f=(B-y)*m):(p=(B-y)*m,f=(T-y)*m),a>f||p>s)?!1:((p>a||a!==a)&&(a=p),(f<s||s!==s)&&(s=f),a<=r&&s>=i)}function fn(n,t,e,i,r,a,s,c){let{geometry:o,_indirectBuffer:p}=n;for(let f=i,u=i+r;f<u;f++){let l=p?p[f]:f;gt(o,t,e,l,a,s,c)}}function un(n,t,e,i,r,a,s){let{geometry:c,_indirectBuffer:o}=n,p=1/0,f=null;for(let u=i,l=i+r;u<l;u++){let m;m=gt(c,t,e,o?o[u]:u,null,a,s),m&&m.distance<p&&(f=m,p=m.distance)}return f}function pn(n,t,e,i,r,a,s){let{geometry:c}=e,{index:o}=c,p=c.attributes.position;for(let f=n,u=t+n;f<u;f++){let l;if(l=e.resolveTriangleIndex(f),C(s,l*3,o,p),s.needsUpdate=!0,i(s,l,r,a))return!0}return!1}function mn(n,t,e,i,r,a,s){M.setBuffer(n._roots[t]),Be(0,n,e,i,r,a,s),M.clearBuffer()}function Be(n,t,e,i,r,a,s){let{float32Array:c,uint16Array:o,uint32Array:p}=M,f=n*2;if(V(f,o)){let l=O(n,p),m=H(f,o);on(t,e,i,l,m,r,a,s)}else{let l=k(n);Q(l,c,i,a,s)&&Be(l,t,e,i,r,a,s);let m=q(n,p);Q(m,c,i,a,s)&&Be(m,t,e,i,r,a,s)}}var ei=["x","y","z"];function dn(n,t,e,i,r,a){M.setBuffer(n._roots[t]);let s=_e(0,n,e,i,r,a);return M.clearBuffer(),s}function _e(n,t,e,i,r,a){let{float32Array:s,uint16Array:c,uint32Array:o}=M,p=n*2;if(V(p,c)){let u=O(n,o),l=H(p,c);return cn(t,e,i,u,l,r,a)}else{let u=qt(n,o),l=ei[u],g=i.direction[l]>=0,w,y;g?(w=k(n),y=q(n,o)):(w=q(n,o),y=k(n));let d=Q(w,s,i,r,a)?_e(w,t,e,i,r,a):null;if(d){let T=d.point[l];if(g?T<=s[y+u]:T>=s[y+u+3])return d}let A=Q(y,s,i,r,a)?_e(y,t,e,i,r,a):null;return d&&A?d.distance<=A.distance?d:A:d||A||null}}var Qt=Y(G(),1);var $t=new Qt.Box3,wt=new X,bt=new X,Ct=new Qt.Matrix4,xn=new U,Jt=new U;function yn(n,t,e,i){M.setBuffer(n._roots[t]);let r=ve(0,n,e,i);return M.clearBuffer(),r}function ve(n,t,e,i,r=null){let{float32Array:a,uint16Array:s,uint32Array:c}=M,o=n*2;if(r===null&&(e.boundingBox||e.computeBoundingBox(),xn.set(e.boundingBox.min,e.boundingBox.max,i),r=xn),V(o,s)){let f=t.geometry,u=f.index,l=f.attributes.position,m=e.index,g=e.attributes.position,w=O(n,c),y=H(o,s);if(Ct.copy(i).invert(),e.boundsTree)return L(n,a,Jt),Jt.matrix.copy(Ct),Jt.needsUpdate=!0,e.boundsTree.shapecast({intersectsBounds:d=>Jt.intersectsBox(d),intersectsTriangle:d=>{d.a.applyMatrix4(i),d.b.applyMatrix4(i),d.c.applyMatrix4(i),d.needsUpdate=!0;for(let h=w*3,A=(y+w)*3;h<A;h+=3)if(C(bt,h,u,l),bt.needsUpdate=!0,d.intersectsTriangle(bt))return!0;return!1}});for(let x=w*3,d=(y+w)*3;x<d;x+=3){C(wt,x,u,l),wt.a.applyMatrix4(Ct),wt.b.applyMatrix4(Ct),wt.c.applyMatrix4(Ct),wt.needsUpdate=!0;for(let h=0,A=m.count;h<A;h+=3)if(C(bt,h,m,g),bt.needsUpdate=!0,wt.intersectsTriangle(bt))return!0}}else{let f=n+8,u=c[n+6];return L(f,a,$t),!!(r.intersectsBox($t)&&ve(f,t,e,i,r)||(L(u,a,$t),r.intersectsBox($t)&&ve(u,t,e,i,r)))}}var mt=Y(G(),1);var te=new mt.Matrix4,Se=new U,Rt=new U,ni=new mt.Vector3,ii=new mt.Vector3,ri=new mt.Vector3,si=new mt.Vector3;function hn(n,t,e,i={},r={},a=0,s=1/0){t.boundingBox||t.computeBoundingBox(),Se.set(t.boundingBox.min,t.boundingBox.max,e),Se.needsUpdate=!0;let c=n.geometry,o=c.attributes.position,p=c.index,f=t.attributes.position,u=t.index,l=K.getPrimitive(),m=K.getPrimitive(),g=ni,w=ii,y=null,x=null;r&&(y=ri,x=si);let d=1/0,h=null,A=null;return te.copy(e).invert(),Rt.matrix.copy(te),n.shapecast({boundsTraverseOrder:T=>Se.distanceToBox(T),intersectsBounds:(T,B,b)=>b<d&&b<s?(B&&(Rt.min.copy(T.min),Rt.max.copy(T.max),Rt.needsUpdate=!0),!0):!1,intersectsRange:(T,B)=>{if(t.boundsTree)return t.boundsTree.shapecast({boundsTraverseOrder:v=>Rt.distanceToBox(v),intersectsBounds:(v,_,P)=>P<d&&P<s,intersectsRange:(v,_)=>{for(let P=v,E=v+_;P<E;P++){C(m,3*P,u,f),m.a.applyMatrix4(e),m.b.applyMatrix4(e),m.c.applyMatrix4(e),m.needsUpdate=!0;for(let S=T,I=T+B;S<I;S++){C(l,3*S,p,o),l.needsUpdate=!0;let D=l.distanceToTriangle(m,g,y);if(D<d&&(w.copy(g),x&&x.copy(y),d=D,h=S,A=P),D<a)return!0}}}});{let b=et(t);for(let v=0,_=b;v<_;v++){C(m,3*v,u,f),m.a.applyMatrix4(e),m.b.applyMatrix4(e),m.c.applyMatrix4(e),m.needsUpdate=!0;for(let P=T,E=T+B;P<E;P++){C(l,3*P,p,o),l.needsUpdate=!0;let S=l.distanceToTriangle(m,g,y);if(S<d&&(w.copy(g),x&&x.copy(y),d=S,h=P,A=v),S<a)return!0}}}}}),K.releasePrimitive(l),K.releasePrimitive(m),d===1/0?null:(i.point?i.point.copy(w):i.point=w.clone(),i.distance=d,i.faceIndex=h,r&&(r.point?r.point.copy(x):r.point=x.clone(),r.point.applyMatrix4(te),w.applyMatrix4(te),r.distance=w.sub(r.point).length(),r.faceIndex=A),i)}function Tn(n,t=null){t&&Array.isArray(t)&&(t=new Set(t));let e=n.geometry,i=e.index?e.index.array:null,r=e.attributes.position,a,s,c,o,p=0,f=n._roots;for(let l=0,m=f.length;l<m;l++)a=f[l],s=new Uint32Array(a),c=new Uint16Array(a),o=new Float32Array(a),u(0,p),p+=a.byteLength;function u(l,m,g=!1){let w=l*2;if(c[w+15]===65535){let x=s[l+6],d=c[w+14],h=1/0,A=1/0,T=1/0,B=-1/0,b=-1/0,v=-1/0;for(let _=x,P=x+d;_<P;_++){let E=3*n.resolveTriangleIndex(_);for(let S=0;S<3;S++){let I=E+S;I=i?i[I]:I;let D=r.getX(I),F=r.getY(I),z=r.getZ(I);D<h&&(h=D),D>B&&(B=D),F<A&&(A=F),F>b&&(b=F),z<T&&(T=z),z>v&&(v=z)}}return o[l+0]!==h||o[l+1]!==A||o[l+2]!==T||o[l+3]!==B||o[l+4]!==b||o[l+5]!==v?(o[l+0]=h,o[l+1]=A,o[l+2]=T,o[l+3]=B,o[l+4]=b,o[l+5]=v,!0):!1}else{let x=l+8,d=s[l+6],h=x+m,A=d+m,T=g,B=!1,b=!1;t?T||(B=t.has(h),b=t.has(A),T=!B&&!b):(B=!0,b=!0);let v=T||B,_=T||b,P=!1;v&&(P=u(x,m,T));let E=!1;_&&(E=u(d,m,T));let S=P||E;if(S)for(let I=0;I<3;I++){let D=x+I,F=d+I,z=o[D],it=o[D+3],Pt=o[F],Et=o[F+3];o[l+I]=z<Pt?z:Pt,o[l+I+3]=it>Et?it:Et}return S}}}function An(n,t,e,i,r,a,s){M.setBuffer(n._roots[t]),Pe(0,n,e,i,r,a,s),M.clearBuffer()}function Pe(n,t,e,i,r,a,s){let{float32Array:c,uint16Array:o,uint32Array:p}=M,f=n*2;if(V(f,o)){let l=O(n,p),m=H(f,o);fn(t,e,i,l,m,r,a,s)}else{let l=k(n);Q(l,c,i,a,s)&&Pe(l,t,e,i,r,a,s);let m=q(n,p);Q(m,c,i,a,s)&&Pe(m,t,e,i,r,a,s)}}var oi=["x","y","z"];function gn(n,t,e,i,r,a){M.setBuffer(n._roots[t]);let s=Ee(0,n,e,i,r,a);return M.clearBuffer(),s}function Ee(n,t,e,i,r,a){let{float32Array:s,uint16Array:c,uint32Array:o}=M,p=n*2;if(V(p,c)){let u=O(n,o),l=H(p,c);return un(t,e,i,u,l,r,a)}else{let u=qt(n,o),l=oi[u],g=i.direction[l]>=0,w,y;g?(w=k(n),y=q(n,o)):(w=q(n,o),y=k(n));let d=Q(w,s,i,r,a)?Ee(w,t,e,i,r,a):null;if(d){let T=d.point[l];if(g?T<=s[y+u]:T>=s[y+u+3])return d}let A=Q(y,s,i,r,a)?Ee(y,t,e,i,r,a):null;return d&&A?d.distance<=A.distance?d:A:d||A||null}}var ie=Y(G(),1);var ee=new ie.Box3,Bt=new X,_t=new X,Vt=new ie.Matrix4,wn=new U,ne=new U;function bn(n,t,e,i){M.setBuffer(n._roots[t]);let r=Ie(0,n,e,i);return M.clearBuffer(),r}function Ie(n,t,e,i,r=null){let{float32Array:a,uint16Array:s,uint32Array:c}=M,o=n*2;if(r===null&&(e.boundingBox||e.computeBoundingBox(),wn.set(e.boundingBox.min,e.boundingBox.max,i),r=wn),V(o,s)){let f=t.geometry,u=f.index,l=f.attributes.position,m=e.index,g=e.attributes.position,w=O(n,c),y=H(o,s);if(Vt.copy(i).invert(),e.boundsTree)return L(n,a,ne),ne.matrix.copy(Vt),ne.needsUpdate=!0,e.boundsTree.shapecast({intersectsBounds:d=>ne.intersectsBox(d),intersectsTriangle:d=>{d.a.applyMatrix4(i),d.b.applyMatrix4(i),d.c.applyMatrix4(i),d.needsUpdate=!0;for(let h=w,A=y+w;h<A;h++)if(C(_t,3*t.resolveTriangleIndex(h),u,l),_t.needsUpdate=!0,d.intersectsTriangle(_t))return!0;return!1}});for(let x=w,d=y+w;x<d;x++){let h=t.resolveTriangleIndex(x);C(Bt,3*h,u,l),Bt.a.applyMatrix4(Vt),Bt.b.applyMatrix4(Vt),Bt.c.applyMatrix4(Vt),Bt.needsUpdate=!0;for(let A=0,T=m.count;A<T;A+=3)if(C(_t,A,m,g),_t.needsUpdate=!0,Bt.intersectsTriangle(_t))return!0}}else{let f=n+8,u=c[n+6];return L(f,a,ee),!!(r.intersectsBox(ee)&&Ie(f,t,e,i,r)||(L(u,a,ee),r.intersectsBox(ee)&&Ie(u,t,e,i,r)))}}var dt=Y(G(),1);var re=new dt.Matrix4,De=new U,Ut=new U,ci=new dt.Vector3,ai=new dt.Vector3,li=new dt.Vector3,fi=new dt.Vector3;function Bn(n,t,e,i={},r={},a=0,s=1/0){t.boundingBox||t.computeBoundingBox(),De.set(t.boundingBox.min,t.boundingBox.max,e),De.needsUpdate=!0;let c=n.geometry,o=c.attributes.position,p=c.index,f=t.attributes.position,u=t.index,l=K.getPrimitive(),m=K.getPrimitive(),g=ci,w=ai,y=null,x=null;r&&(y=li,x=fi);let d=1/0,h=null,A=null;return re.copy(e).invert(),Ut.matrix.copy(re),n.shapecast({boundsTraverseOrder:T=>De.distanceToBox(T),intersectsBounds:(T,B,b)=>b<d&&b<s?(B&&(Ut.min.copy(T.min),Ut.max.copy(T.max),Ut.needsUpdate=!0),!0):!1,intersectsRange:(T,B)=>{if(t.boundsTree){let b=t.boundsTree;return b.shapecast({boundsTraverseOrder:v=>Ut.distanceToBox(v),intersectsBounds:(v,_,P)=>P<d&&P<s,intersectsRange:(v,_)=>{for(let P=v,E=v+_;P<E;P++){let S=b.resolveTriangleIndex(P);C(m,3*S,u,f),m.a.applyMatrix4(e),m.b.applyMatrix4(e),m.c.applyMatrix4(e),m.needsUpdate=!0;for(let I=T,D=T+B;I<D;I++){let F=n.resolveTriangleIndex(I);C(l,3*F,p,o),l.needsUpdate=!0;let z=l.distanceToTriangle(m,g,y);if(z<d&&(w.copy(g),x&&x.copy(y),d=z,h=I,A=P),z<a)return!0}}}})}else{let b=et(t);for(let v=0,_=b;v<_;v++){C(m,3*v,u,f),m.a.applyMatrix4(e),m.b.applyMatrix4(e),m.c.applyMatrix4(e),m.needsUpdate=!0;for(let P=T,E=T+B;P<E;P++){let S=n.resolveTriangleIndex(P);C(l,3*S,p,o),l.needsUpdate=!0;let I=l.distanceToTriangle(m,g,y);if(I<d&&(w.copy(g),x&&x.copy(y),d=I,h=P,A=v),I<a)return!0}}}}}),K.releasePrimitive(l),K.releasePrimitive(m),d===1/0?null:(i.point?i.point.copy(w):i.point=w.clone(),i.distance=d,i.faceIndex=h,r&&(r.point?r.point.copy(x):r.point=x.clone(),r.point.applyMatrix4(re),w.applyMatrix4(re),r.distance=w.sub(r.point).length(),r.faceIndex=A),i)}function _n(){return typeof SharedArrayBuffer<"u"}var at=Y(G(),1);var zt=new M.constructor,se=new M.constructor,ct=new st(()=>new at.Box3),vt=new at.Box3,St=new at.Box3,Me=new at.Box3,Fe=new at.Box3,Ne=!1;function vn(n,t,e,i){if(Ne)throw new Error("MeshBVH: Recursive calls to bvhcast not supported.");Ne=!0;let r=n._roots,a=t._roots,s,c=0,o=0,p=new at.Matrix4().copy(e).invert();for(let f=0,u=r.length;f<u;f++){zt.setBuffer(r[f]),o=0;let l=ct.getPrimitive();L(0,zt.float32Array,l),l.applyMatrix4(p);for(let m=0,g=a.length;m<g&&(se.setBuffer(a[m]),s=tt(0,0,e,p,i,c,o,0,0,l),se.clearBuffer(),o+=a[m].length,!s);m++);if(ct.releasePrimitive(l),zt.clearBuffer(),c+=r[f].length,s)break}return Ne=!1,s}function tt(n,t,e,i,r,a=0,s=0,c=0,o=0,p=null,f=!1){let u,l;f?(u=se,l=zt):(u=zt,l=se);let m=u.float32Array,g=u.uint32Array,w=u.uint16Array,y=l.float32Array,x=l.uint32Array,d=l.uint16Array,h=n*2,A=t*2,T=V(h,w),B=V(A,d),b=!1;if(B&&T)f?b=r(O(t,x),H(t*2,d),O(n,g),H(n*2,w),o,s+t,c,a+n):b=r(O(n,g),H(n*2,w),O(t,x),H(t*2,d),c,a+n,o,s+t);else if(B){let v=ct.getPrimitive();L(t,y,v),v.applyMatrix4(e);let _=k(n),P=q(n,g);L(_,m,vt),L(P,m,St);let E=v.intersectsBox(vt),S=v.intersectsBox(St);b=E&&tt(t,_,i,e,r,s,a,o,c+1,v,!f)||S&&tt(t,P,i,e,r,s,a,o,c+1,v,!f),ct.releasePrimitive(v)}else{let v=k(t),_=q(t,x);L(v,y,Me),L(_,y,Fe);let P=p.intersectsBox(Me),E=p.intersectsBox(Fe);if(P&&E)b=tt(n,v,e,i,r,a,s,c,o+1,p,f)||tt(n,_,e,i,r,a,s,c,o+1,p,f);else if(P)if(T)b=tt(n,v,e,i,r,a,s,c,o+1,p,f);else{let S=ct.getPrimitive();S.copy(Me).applyMatrix4(e);let I=k(n),D=q(n,g);L(I,m,vt),L(D,m,St);let F=S.intersectsBox(vt),z=S.intersectsBox(St);b=F&&tt(v,I,i,e,r,s,a,o,c+1,S,!f)||z&&tt(v,D,i,e,r,s,a,o,c+1,S,!f),ct.releasePrimitive(S)}else if(E)if(T)b=tt(n,_,e,i,r,a,s,c,o+1,p,f);else{let S=ct.getPrimitive();S.copy(Fe).applyMatrix4(e);let I=k(n),D=q(n,g);L(I,m,vt),L(D,m,St);let F=S.intersectsBox(vt),z=S.intersectsBox(St);b=F&&tt(_,I,i,e,r,s,a,o,c+1,S,!f)||z&&tt(_,D,i,e,r,s,a,o,c+1,S,!f),ct.releasePrimitive(S)}}return b}var oe=new U,Sn=new lt.Box3,ui={strategy:0,maxDepth:40,maxLeafTris:10,useSharedArrayBuffer:!1,setBoundingBox:!0,onProgress:null,indirect:!1,verbose:!0,range:null},xt=class n{static serialize(t,e={}){e={cloneBuffers:!0,...e};let i=t.geometry,r=t._roots,a=t._indirectBuffer,s=i.getIndex(),c;return e.cloneBuffers?c={roots:r.map(o=>o.slice()),index:s?s.array.slice():null,indirectBuffer:a?a.slice():null}:c={roots:r,index:s?s.array:null,indirectBuffer:a},c}static deserialize(t,e,i={}){i={setIndex:!0,indirect:!!t.indirectBuffer,...i};let{index:r,roots:a,indirectBuffer:s}=t,c=new n(e,{...i,[Ot]:!0});if(c._roots=a,c._indirectBuffer=s||null,i.setIndex){let o=e.getIndex();if(o===null){let p=new lt.BufferAttribute(t.index,1,!1);e.setIndex(p)}else o.array!==r&&(o.array.set(r),o.needsUpdate=!0)}return c}get indirect(){return!!this._indirectBuffer}constructor(t,e={}){if(t.isBufferGeometry){if(t.index&&t.index.isInterleavedBufferAttribute)throw new Error("MeshBVH: InterleavedBufferAttribute is not supported for the index attribute.")}else throw new Error("MeshBVH: Only BufferGeometries are supported.");if(e=Object.assign({...ui,[Ot]:!1},e),e.useSharedArrayBuffer&&!_n())throw new Error("MeshBVH: SharedArrayBuffer is not available.");this.geometry=t,this._roots=null,this._indirectBuffer=null,e[Ot]||(Ke(this,e),!t.boundingBox&&e.setBoundingBox&&(t.boundingBox=this.getBoundingBox(new lt.Box3))),this.resolveTriangleIndex=e.indirect?i=>this._indirectBuffer[i]:i=>i}refit(t=null){return(this.indirect?Tn:ln)(this,t)}traverse(t,e=0){let i=this._roots[e],r=new Uint32Array(i),a=new Uint16Array(i);s(0);function s(c,o=0){let p=c*2,f=a[p+15]===65535;if(f){let u=r[c+6],l=a[p+14];t(o,f,new Float32Array(i,c*4,6),u,l)}else{let u=c+32/4,l=r[c+6],m=r[c+7];t(o,f,new Float32Array(i,c*4,6),m)||(s(u,o+1),s(l,o+1))}}}raycast(t,e=lt.FrontSide,i=0,r=1/0){let a=this._roots,s=this.geometry,c=[],o=e.isMaterial,p=Array.isArray(e),f=s.groups,u=o?e.side:e,l=this.indirect?An:mn;for(let m=0,g=a.length;m<g;m++){let w=p?e[f[m].materialIndex].side:u,y=c.length;if(l(this,m,w,t,c,i,r),p){let x=f[m].materialIndex;for(let d=y,h=c.length;d<h;d++)c[d].face.materialIndex=x}}return c}raycastFirst(t,e=lt.FrontSide,i=0,r=1/0){let a=this._roots,s=this.geometry,c=e.isMaterial,o=Array.isArray(e),p=null,f=s.groups,u=c?e.side:e,l=this.indirect?gn:dn;for(let m=0,g=a.length;m<g;m++){let w=o?e[f[m].materialIndex].side:u,y=l(this,m,w,t,i,r);y!=null&&(p==null||y.distance<p.distance)&&(p=y,o&&(y.face.materialIndex=f[m].materialIndex))}return p}intersectsGeometry(t,e){let i=!1,r=this._roots,a=this.indirect?bn:yn;for(let s=0,c=r.length;s<c&&(i=a(this,s,t,e),!i);s++);return i}shapecast(t){let e=K.getPrimitive(),i=this.indirect?pn:an,{boundsTraverseOrder:r,intersectsBounds:a,intersectsRange:s,intersectsTriangle:c}=t;if(s&&c){let u=s;s=(l,m,g,w,y)=>u(l,m,g,w,y)?!0:i(l,m,this,c,g,w,e)}else s||(c?s=(u,l,m,g)=>i(u,l,this,c,m,g,e):s=(u,l,m)=>m);let o=!1,p=0,f=this._roots;for(let u=0,l=f.length;u<l;u++){let m=f[u];if(o=tn(this,u,a,s,r,p),o)break;p+=m.byteLength}return K.releasePrimitive(e),o}bvhcast(t,e,i){let{intersectsRanges:r,intersectsTriangles:a}=i,s=K.getPrimitive(),c=this.geometry.index,o=this.geometry.attributes.position,p=this.indirect?g=>{let w=this.resolveTriangleIndex(g);C(s,w*3,c,o)}:g=>{C(s,g*3,c,o)},f=K.getPrimitive(),u=t.geometry.index,l=t.geometry.attributes.position,m=t.indirect?g=>{let w=t.resolveTriangleIndex(g);C(f,w*3,u,l)}:g=>{C(f,g*3,u,l)};if(a){let g=(w,y,x,d,h,A,T,B)=>{for(let b=x,v=x+d;b<v;b++){m(b),f.a.applyMatrix4(e),f.b.applyMatrix4(e),f.c.applyMatrix4(e),f.needsUpdate=!0;for(let _=w,P=w+y;_<P;_++)if(p(_),s.needsUpdate=!0,a(s,f,_,b,h,A,T,B))return!0}return!1};if(r){let w=r;r=function(y,x,d,h,A,T,B,b){return w(y,x,d,h,A,T,B,b)?!0:g(y,x,d,h,A,T,B,b)}}else r=g}return vn(this,t,e,r)}intersectsBox(t,e){return oe.set(t.min,t.max,e),oe.needsUpdate=!0,this.shapecast({intersectsBounds:i=>oe.intersectsBox(i),intersectsTriangle:i=>oe.intersectsTriangle(i)})}intersectsSphere(t){return this.shapecast({intersectsBounds:e=>t.intersectsBox(e),intersectsTriangle:e=>e.intersectsSphere(t)})}closestPointToGeometry(t,e,i={},r={},a=0,s=1/0){return(this.indirect?Bn:hn)(this,t,e,i,r,a,s)}closestPointToPoint(t,e={},i=0,r=1/0){return en(this,t,e,i,r)}getBoundingBox(t){return t.makeEmpty(),this._roots.forEach(i=>{L(0,new Float32Array(i),Sn),t.union(Sn)}),t}};var W=Y(G(),1);function Le(n,t,e){return n===null?null:(n.point.applyMatrix4(t.matrixWorld),n.distance=n.point.distanceTo(e.ray.origin),n.object=t,n)}var qs=parseInt(W.REVISION)>=166,ce=new W.Ray,Pn=new W.Vector3,En=new W.Matrix4,pi=W.Mesh.prototype.raycast,mi=W.BatchedMesh.prototype.raycast,In=new W.Vector3,j=new W.Mesh,ae=[];function Dn(n,t){this.isBatchedMesh?di.call(this,n,t):xi.call(this,n,t)}function di(n,t){if(this.boundsTrees){let e=this.boundsTrees,i=this._drawInfo||this._instanceInfo,r=this._drawRanges||this._geometryInfo,a=this.matrixWorld;j.material=this.material,j.geometry=this.geometry;let s=j.geometry.boundsTree,c=j.geometry.drawRange;j.geometry.boundingSphere===null&&(j.geometry.boundingSphere=new W.Sphere);for(let o=0,p=i.length;o<p;o++){if(!this.getVisibleAt(o))continue;let f=i[o].geometryIndex;if(j.geometry.boundsTree=e[f],this.getMatrixAt(o,j.matrixWorld).premultiply(a),!j.geometry.boundsTree){this.getBoundingBoxAt(f,j.geometry.boundingBox),this.getBoundingSphereAt(f,j.geometry.boundingSphere);let u=r[f];j.geometry.setDrawRange(u.start,u.count)}j.raycast(n,ae);for(let u=0,l=ae.length;u<l;u++){let m=ae[u];m.object=this,m.batchId=o,t.push(m)}ae.length=0}j.geometry.boundsTree=s,j.geometry.drawRange=c,j.material=null,j.geometry=null}else mi.call(this,n,t)}function xi(n,t){if(this.geometry.boundsTree){if(this.material===void 0)return;En.copy(this.matrixWorld).invert(),ce.copy(n.ray).applyMatrix4(En),In.setFromMatrixScale(this.matrixWorld),Pn.copy(ce.direction).multiply(In);let e=Pn.length(),i=n.near/e,r=n.far/e,a=this.geometry.boundsTree;if(n.firstHitOnly===!0){let s=Le(a.raycastFirst(ce,this.material,i,r),this,n);s&&t.push(s)}else{let s=a.raycast(ce,this.material,i,r);for(let c=0,o=s.length;c<o;c++){let p=Le(s[c],this,n);p&&t.push(p)}}}else pi.call(this,n,t)}function Mn(n={}){return this.boundsTree=new xt(this,n),this.boundsTree}var Fn=`

// A stack of uint32 indices can can store the indices for
// a perfectly balanced tree with a depth up to 31. Lower stack
// depth gets higher performance.
//
// However not all trees are balanced. Best value to set this to
// is the trees max depth.
#ifndef BVH_STACK_DEPTH
#define BVH_STACK_DEPTH 60
#endif

#ifndef INFINITY
#define INFINITY 1e20
#endif

// Utilities
uvec4 uTexelFetch1D( usampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

ivec4 iTexelFetch1D( isampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

vec4 texelFetch1D( sampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

vec4 textureSampleBarycoord( sampler2D tex, vec3 barycoord, uvec3 faceIndices ) {

	return
		barycoord.x * texelFetch1D( tex, faceIndices.x ) +
		barycoord.y * texelFetch1D( tex, faceIndices.y ) +
		barycoord.z * texelFetch1D( tex, faceIndices.z );

}

void ndcToCameraRay(
	vec2 coord, mat4 cameraWorld, mat4 invProjectionMatrix,
	out vec3 rayOrigin, out vec3 rayDirection
) {

	// get camera look direction and near plane for camera clipping
	vec4 lookDirection = cameraWorld * vec4( 0.0, 0.0, - 1.0, 0.0 );
	vec4 nearVector = invProjectionMatrix * vec4( 0.0, 0.0, - 1.0, 1.0 );
	float near = abs( nearVector.z / nearVector.w );

	// get the camera direction and position from camera matrices
	vec4 origin = cameraWorld * vec4( 0.0, 0.0, 0.0, 1.0 );
	vec4 direction = invProjectionMatrix * vec4( coord, 0.5, 1.0 );
	direction /= direction.w;
	direction = cameraWorld * direction - origin;

	// slide the origin along the ray until it sits at the near clip plane position
	origin.xyz += direction.xyz * near / dot( direction, lookDirection );

	rayOrigin = origin.xyz;
	rayDirection = direction.xyz;

}
`;var Nn=`

#ifndef TRI_INTERSECT_EPSILON
#define TRI_INTERSECT_EPSILON 1e-5
#endif

// Raycasting
bool intersectsBounds( vec3 rayOrigin, vec3 rayDirection, vec3 boundsMin, vec3 boundsMax, out float dist ) {

	// https://www.reddit.com/r/opengl/comments/8ntzz5/fast_glsl_ray_box_intersection/
	// https://tavianator.com/2011/ray_box.html
	vec3 invDir = 1.0 / rayDirection;

	// find intersection distances for each plane
	vec3 tMinPlane = invDir * ( boundsMin - rayOrigin );
	vec3 tMaxPlane = invDir * ( boundsMax - rayOrigin );

	// get the min and max distances from each intersection
	vec3 tMinHit = min( tMaxPlane, tMinPlane );
	vec3 tMaxHit = max( tMaxPlane, tMinPlane );

	// get the furthest hit distance
	vec2 t = max( tMinHit.xx, tMinHit.yz );
	float t0 = max( t.x, t.y );

	// get the minimum hit distance
	t = min( tMaxHit.xx, tMaxHit.yz );
	float t1 = min( t.x, t.y );

	// set distance to 0.0 if the ray starts inside the box
	dist = max( t0, 0.0 );

	return t1 >= dist;

}

bool intersectsTriangle(
	vec3 rayOrigin, vec3 rayDirection, vec3 a, vec3 b, vec3 c,
	out vec3 barycoord, out vec3 norm, out float dist, out float side
) {

	// https://stackoverflow.com/questions/42740765/intersection-between-line-and-triangle-in-3d
	vec3 edge1 = b - a;
	vec3 edge2 = c - a;
	norm = cross( edge1, edge2 );

	float det = - dot( rayDirection, norm );
	float invdet = 1.0 / det;

	vec3 AO = rayOrigin - a;
	vec3 DAO = cross( AO, rayDirection );

	vec4 uvt;
	uvt.x = dot( edge2, DAO ) * invdet;
	uvt.y = - dot( edge1, DAO ) * invdet;
	uvt.z = dot( AO, norm ) * invdet;
	uvt.w = 1.0 - uvt.x - uvt.y;

	// set the hit information
	barycoord = uvt.wxy; // arranged in A, B, C order
	dist = uvt.z;
	side = sign( det );
	norm = side * normalize( norm );

	// add an epsilon to avoid misses between triangles
	uvt += vec4( TRI_INTERSECT_EPSILON );

	return all( greaterThanEqual( uvt, vec4( 0.0 ) ) );

}

bool intersectTriangles(
	// geometry info and triangle range
	sampler2D positionAttr, usampler2D indexAttr, uint offset, uint count,

	// ray
	vec3 rayOrigin, vec3 rayDirection,

	// outputs
	inout float minDistance, inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord,
	inout float side, inout float dist
) {

	bool found = false;
	vec3 localBarycoord, localNormal;
	float localDist, localSide;
	for ( uint i = offset, l = offset + count; i < l; i ++ ) {

		uvec3 indices = uTexelFetch1D( indexAttr, i ).xyz;
		vec3 a = texelFetch1D( positionAttr, indices.x ).rgb;
		vec3 b = texelFetch1D( positionAttr, indices.y ).rgb;
		vec3 c = texelFetch1D( positionAttr, indices.z ).rgb;

		if (
			intersectsTriangle( rayOrigin, rayDirection, a, b, c, localBarycoord, localNormal, localDist, localSide )
			&& localDist < minDistance
		) {

			found = true;
			minDistance = localDist;

			faceIndices = uvec4( indices.xyz, i );
			faceNormal = localNormal;

			side = localSide;
			barycoord = localBarycoord;
			dist = localDist;

		}

	}

	return found;

}

bool intersectsBVHNodeBounds( vec3 rayOrigin, vec3 rayDirection, sampler2D bvhBounds, uint currNodeIndex, out float dist ) {

	uint cni2 = currNodeIndex * 2u;
	vec3 boundsMin = texelFetch1D( bvhBounds, cni2 ).xyz;
	vec3 boundsMax = texelFetch1D( bvhBounds, cni2 + 1u ).xyz;
	return intersectsBounds( rayOrigin, rayDirection, boundsMin, boundsMax, dist );

}

// use a macro to hide the fact that we need to expand the struct into separate fields
#define	bvhIntersectFirstHit(		bvh,		rayOrigin, rayDirection, faceIndices, faceNormal, barycoord, side, dist	)	_bvhIntersectFirstHit(		bvh.position, bvh.index, bvh.bvhBounds, bvh.bvhContents,		rayOrigin, rayDirection, faceIndices, faceNormal, barycoord, side, dist	)

bool _bvhIntersectFirstHit(
	// bvh info
	sampler2D bvh_position, usampler2D bvh_index, sampler2D bvh_bvhBounds, usampler2D bvh_bvhContents,

	// ray
	vec3 rayOrigin, vec3 rayDirection,

	// output variables split into separate variables due to output precision
	inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord,
	inout float side, inout float dist
) {

	// stack needs to be twice as long as the deepest tree we expect because
	// we push both the left and right child onto the stack every traversal
	int ptr = 0;
	uint stack[ BVH_STACK_DEPTH ];
	stack[ 0 ] = 0u;

	float triangleDistance = INFINITY;
	bool found = false;
	while ( ptr > - 1 && ptr < BVH_STACK_DEPTH ) {

		uint currNodeIndex = stack[ ptr ];
		ptr --;

		// check if we intersect the current bounds
		float boundsHitDistance;
		if (
			! intersectsBVHNodeBounds( rayOrigin, rayDirection, bvh_bvhBounds, currNodeIndex, boundsHitDistance )
			|| boundsHitDistance > triangleDistance
		) {

			continue;

		}

		uvec2 boundsInfo = uTexelFetch1D( bvh_bvhContents, currNodeIndex ).xy;
		bool isLeaf = bool( boundsInfo.x & 0xffff0000u );

		if ( isLeaf ) {

			uint count = boundsInfo.x & 0x0000ffffu;
			uint offset = boundsInfo.y;

			found = intersectTriangles(
				bvh_position, bvh_index, offset, count,
				rayOrigin, rayDirection, triangleDistance,
				faceIndices, faceNormal, barycoord, side, dist
			) || found;

		} else {

			uint leftIndex = currNodeIndex + 1u;
			uint splitAxis = boundsInfo.x & 0x0000ffffu;
			uint rightIndex = boundsInfo.y;

			bool leftToRight = rayDirection[ splitAxis ] >= 0.0;
			uint c1 = leftToRight ? leftIndex : rightIndex;
			uint c2 = leftToRight ? rightIndex : leftIndex;

			// set c2 in the stack so we traverse it later. We need to keep track of a pointer in
			// the stack while we traverse. The second pointer added is the one that will be
			// traversed first
			ptr ++;
			stack[ ptr ] = c2;

			ptr ++;
			stack[ ptr ] = c1;

		}

	}

	return found;

}
`;var Zs=`
	${Fn}
	${Nn}
`;window.__BVH={MeshBVH:xt,acceleratedRaycast:Dn,computeBoundsTree:Mn};})(); } catch (e) { console.warn('bvh', e); } return window.__BVH; }
  function bvhMap(S) { const B = __bvhInit(); if (!B || !S.mapObj) return 0; let n = 0, t0 = performance.now(); S.mapObj.traverse(m => { if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || !m.geometry || !m.geometry.attributes.position || m.geometry.boundsTree) return; try { m.geometry.boundsTree = new B.MeshBVH(m.geometry, { indirect: true, maxLeafSize: 12 }); m.raycast = B.acceleratedRaycast; n++; } catch (e) { } }); S._bvhMs = Math.round(performance.now() - t0); return n; }
  function mergeStatic(root) {
    const T3 = T; root.updateMatrixWorld(true); const inv = new T3.Matrix4().copy(root.matrixWorld).invert();
    const bb = new T3.Box3().setFromObject(root), sz = bb.getSize(new T3.Vector3()); const cell = Math.max(8, Math.max(sz.x, sz.z) / 8);
    const groups = new Map(), list = [];
    root.traverse(m => {
      if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || Array.isArray(m.material) || !m.material || m.material.transparent || m.material.alphaTest > 0 || m.material.side === T3.DoubleSide && false) return;
      const g = m.geometry; if (!g || !g.attributes || !g.attributes.position || g.morphAttributes && Object.keys(g.morphAttributes).length) return;
      const keys = Object.keys(g.attributes).filter(k => /^(position|normal|uv|color)$/.test(k)).sort().join(',');
      const c = new T3.Vector3().setFromMatrixPosition(m.matrixWorld).applyMatrix4(inv);
      const id = m.material.uuid + '|' + keys + '|' + (g.index ? 'i' : 'n') + '|' + Math.floor(c.x / cell) + '|' + Math.floor(c.z / cell) + '|' + (m.visible ? 1 : 0);
      let G = groups.get(id); if (!G) { G = { mat: m.material, keys: keys.split(','), idx: !!g.index, ms: [], v: 0 }; groups.set(id, G); } G.ms.push(m); G.v += g.attributes.position.count; list.push(m);
    });
    let merged = 0, made = 0;
    for (const G of groups.values()) {
      if (G.ms.length < 2) continue;
      const pos = new Float32Array(G.v * 3), nrm = G.keys.includes('normal') ? new Float32Array(G.v * 3) : null, uv = G.keys.includes('uv') ? new Float32Array(G.v * 2) : null, col = G.keys.includes('color') ? new Float32Array(G.v * 3) : null;
      let ic = 0; if (G.idx) for (const m of G.ms) ic += m.geometry.index.count; const big = G.v > 65535, idx = G.idx ? (big ? new Uint32Array(ic) : new Uint16Array(ic)) : null;
      let vo = 0, io = 0; const mtx = new T3.Matrix4(), nm = new T3.Matrix3(), v = new T3.Vector3();
      for (const m of G.ms) {
        const g = m.geometry, p = g.attributes.position, n = p.count; mtx.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(mtx);
        for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mtx); pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z; }
        if (nrm) { const a = g.attributes.normal; if (a) for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, i).applyMatrix3(nm).normalize(); nrm[(vo + i) * 3] = v.x; nrm[(vo + i) * 3 + 1] = v.y; nrm[(vo + i) * 3 + 2] = v.z; } }
        if (uv) { const a = g.attributes.uv; if (a) for (let i = 0; i < n; i++) { uv[(vo + i) * 2] = a.getX(i); uv[(vo + i) * 2 + 1] = a.getY(i); } }
        if (col) { const a = g.attributes.color; if (a) for (let i = 0; i < n; i++) { col[(vo + i) * 3] = a.getX(i); col[(vo + i) * 3 + 1] = a.getY(i); col[(vo + i) * 3 + 2] = a.getZ(i); } }
        if (idx) { const ix = g.index; for (let i = 0; i < ix.count; i++) idx[io + i] = ix.getX(i) + vo; io += ix.count; }
        vo += n;
      }
      const mg = new T3.BufferGeometry(); mg.setAttribute('position', new T3.BufferAttribute(pos, 3)); if (nrm) mg.setAttribute('normal', new T3.BufferAttribute(nrm, 3)); if (uv) mg.setAttribute('uv', new T3.BufferAttribute(uv, 2)); if (col) mg.setAttribute('color', new T3.BufferAttribute(col, 3)); if (idx) mg.setIndex(new T3.BufferAttribute(idx, 1));
      mg.computeBoundingSphere(); mg.computeBoundingBox();
      const mesh = new T3.Mesh(mg, G.mat); mesh.name = 'merged_static'; mesh.visible = G.ms[0].visible; mesh.matrixAutoUpdate = false; mesh.frustumCulled = true; root.add(mesh);
      for (const m of G.ms) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); }
      merged += G.ms.length; made++;
    }
    return { merged, made, before: list.length };
  }
  function perfGovernor(S) {
    const R = S.renderer; if (!R || S._gov) return; const maxPR = R.getPixelRatio(), minPR = Math.min(maxPR, .55);
    const G = S._gov = { pr: maxPR, maxPR, minPR, avg: 16.7, n: 0, acc: 0, calm: 0, steps: 0, lowT: 0 };
    if (S.lite) {   /* ٦٠ فريم: لو الفريم طوّل نقلّل دقة الرسم خطوة، ولو فضل مريح نرجّعها */
      S._govTick = function (d) { if (d > 200) return; G.acc += d; G.n++; if (G.n < 30) return; const avg = G.acc / G.n; G.avg = avg; G.acc = 0; G.n = 0;
        let pr = G.pr; if (avg > 19) { G.calm = 0; if (++G.lowT >= 2) { pr = Math.max(Math.min(.75, G.maxPR), pr - .15); G.lowT = 0; G.steps++; } } else { G.lowT = 0; if (avg < 17.4 && ++G.calm >= 8 + G.steps * 6) { pr = Math.min(G.maxPR, pr + .1); G.calm = 0; } }
        if (pr !== G.pr) { G.pr = pr; R.setPixelRatio(pr); resize(S); } };
      return;
    }
    S._govTick = function (d) { if (d > 200) return; G.acc += d; G.n++; if (G.n < 30) return; const avg = G.acc / G.n; G.avg = avg; G.acc = 0; G.n = 0;
      const capped = S._minDt > 20;
      /* الدقة ما بتقلش أبدًا. على جهاز ضعيف جدًا بس بنثبّت 30 فريم (أنعم من فريمات متقطعة) */
      if (avg > 30 && !capped) { if (++G.lowT >= 3) { S._minDt = 32; G.lowT = 0; } } else G.lowT = 0; };
  }
  PH4._optimize = function (S) {
    if (window.__NOOPT) return;
    try { if (!S._opt && S.mapObj) { const t0 = performance.now(); S._opt = mergeStatic(S.mapObj); S._opt.ms = +(performance.now() - t0).toFixed(0); } } catch (e) { console.warn('merge', e); }
    /* chunkMap(S) مُعطَّل: كسب المثلثات ضئيل مقابل زيادة استدعاءات الرسم */
    try { if (!S._bvh) S._bvh = bvhMap(S); } catch (e) { console.warn('bvhMap', e); }
    try { perfGovernor(S); } catch (e) { console.warn('gov', e); }
  };
  function entHud(S, hide) { ['#ph4tc', '#ph4keys', '#ph4mini', '#ph4energy', '#ph4obj'].forEach(q => { const el = $(q, S.root); if (el) el.style.visibility = hide ? 'hidden' : ''; }); }
  function entStart(S) {
    const hk = heroKey(S); const W = window.WFX; const call = (W && W.HIST_CALLS && W.HIST_CALLS[hk]) || null;
    const mk = () => { try { return W && W.horse3dMake && W.horse3dMake(); } catch (e) { return null; } };
    const lead = mk(); if (!lead) return false;
    const M = S.map, B = S.B, h0 = M.hero0, E = S.ent = { t: 0, call, hk, riders: [], phase: 0, hip: .95 * (S.hero.cfg.h || 1.8) / 1.8 };
    const x1 = h0[0] - 3.2, z0 = h0[2], span = Math.max(14, Math.min(34, (B ? (h0[0] - B.x0 - 3) : 30)));
    E.x1 = x1; E.z0 = z0; E.x0 = x1 - span;
    const add = (hs, dx, dz, army) => { hs.userData.inner.rotation.y = 0; const r = hs.userData.rider; if (r) r.visible = !!army; S.scene.add(hs); E.riders.push({ h: hs, dx, dz, army, ph: Math.random() * 6 }); };
    add(lead, 0, 0, false);
    const rows = [[-3.4, -2.3], [-3.4, 2.3], [-6.8, -2.3], [-6.8, 2.3], [-10.2, -1.2], [-10.2, 1.2]];
    rows.forEach(rw => { const hs = mk(); if (hs) add(hs, rw[0], rw[1], true); });
    const H = S.hero; H.A.holder.visible = true; H.A.p.ride = 1; H.A.p.dism = 0; H.A.p.noGround = true; H.A.p.spd = 0; H.A.p.act = null;
    S.state = 'entr'; entHud(S, true);
    PH4._crowdMode(S, 'sit'); AU.on && PH4._auCrowd('cheer');
    if (call) setCap(S, call.call); $('#ph4skip', S.root).style.display = 'block';
    const J = S.boss; if (J) J.A.holder.visible = false;
    S.clusters.forEach(c => c.enemies.forEach(g => { g.A.holder.visible = false; }));
    return true;
  }
  function entEnd(S) {
    const E = S.ent; if (!E) return; entHud(S, false); for (const r of E.riders) { S.scene.remove(r.h); }
    const H = S.hero, p = H.A.p; p.ride = 0; p.dism = 0; p.noGround = false; p.spd = 0; H.pos.y = S.ground;
    S.ent = null; S.state = 'intro'; S.introT = 0; S.iPhase = 0; setCap(S, ''); $('#ph4skip', S.root).style.display = 'block';
    S.clusters.forEach(c => c.enemies.forEach(g => { g.A.holder.visible = true; }));
  }
  function entFrame(S, dt) {
    const E = S.ent; E.t += dt; const t = E.t, H = S.hero, p = H.A.p, cam = S.camera, M = S.map, h0 = M.hero0;
    const ease = k => { k = clamp(k, 0, 1); return 1 - Math.pow(1 - k, 2.2); };
    const kR = clamp(t / ENT.RIDE, 0, 1), px = lerp(E.x0, E.x1, ease(kR)), moving = kR < .985;
    /* مواقع الخيول */
    for (const r of E.riders) {
      const lag = kR < 1 ? 0 : 0; const x = px + r.dx, z = E.z0 + r.dz; const hs = r.h;
      hs.position.set(x, S.ground + Math.abs(Math.sin(r.ph)) * .035, z); hs.rotation.y = 0;   /* الاتجاه +x */
      hs.scale.setScalar(1); const ud = hs.userData; if (moving) r.ph += dt * (4 + 9 * (1 - kR * .6)); ud.amp += ((moving ? 1 : 0) - ud.amp) * .15; ud.U.ph.value = r.ph; ud.U.amp.value = ud.amp * 1.5;
    }
    /* الجمهور */
    if (t > .9 && E.phase < 1) { E.phase = 1; PH4._crowdMode(S, 'stand'); AU.on && PH4._auBurst('en'); }
    /* البطل */
    const lead = E.riders[0], hx = lead.h.position.x + .12, hz = lead.h.position.z;
    const tD = t - ENT.RIDE; const d = clamp(tD / ENT.DISM, 0, 1);
    if (E.phase < 2 && tD >= 0) { E.phase = 2; if (E.call) setCap(S, E.call.fact || ''); }
    p.ride = 1; p.dism = d; H.yaw = PI / 2; 
    const seat = (ENT.SADDLE - E.hip) * (1 - sstep((d - .12) / .6));
    if (d < 1) { p.noGround = true; H.pos.set(hx + (d > .3 ? -.15 * sstep((d - .3) / .5) : 0), S.ground + seat, hz - (d > .3 ? .55 * sstep((d - .3) / .5) : 0)); p.spd = 0; }
    else {
      p.ride = 0; p.noGround = false; const w = clamp((tD - ENT.DISM) / ENT.WALK, 0, 1); const sx = hx - .15, sz = hz - .55, tx = h0[0], tz = h0[2];
      H.pos.set(lerp(sx, tx, sstep(w)), S.ground, lerp(sz, tz, sstep(w))); H.yaw = Math.atan2(tx - sx, tz - sz); if (w < 1) { p.spd = .55; p.ph += dt * 6; } else p.spd = 0;
    }
    H.A.holder.position.copy(H.pos); H.A.holder.rotation.y = H.yaw; PH4.applyPose(H.A);
    /* الكاميرا */
    const hy = S.ground + 1.4;
    if (t < ENT.RIDE * .55) { cam.position.set(px + 7.5, 1.7, E.z0 + 6); cam.lookAt(px - 2, 1.9, E.z0 - .5); }
    else if (t < ENT.RIDE) { const k = sstep((t - ENT.RIDE * .55) / (ENT.RIDE * .45)); cam.position.set(lerp(px + 7.5, E.x1 + 4.5, k), lerp(1.7, 1.5, k), lerp(E.z0 + 6, E.z0 + 5.5, k)); cam.lookAt(lead.h.position.x - 1, 2.0, E.z0 - .4); }
    else { const k = sstep(tD / 5); cam.position.set(E.x1 + 2.6 - k * .6, 1.5 + k * .35, E.z0 - 4.6); cam.lookAt(E.x1 - .2 + k * 2.4, 1.6, E.z0 - .3); }
    updateWorld(S, dt);
    if (t >= ENT.RIDE + ENT.DISM + ENT.WALK + .4) entEnd(S);
  }
  PH4._entFrame = entFrame;
  function entSkip(S) { if (S.state !== 'entr') return; entEnd(S); }
  function skipIntro(S) { if (S.state === 'entr') { entSkip(S); return; } if (S.state !== 'intro') return; S.introT = INTRO - .01; introFrame(S, .001, true); }
  function setCap(S, t) { const c = $('#ph4cap', S.root); if (S.capNow === t) return; S.capNow = t; if (!t) { c.classList.remove('on'); return; } c.textContent = t; c.classList.add('on'); }
  function introFrame(S, dt, force) {
    S.introT += dt; const t = S.introT, B = S.B, M = S.map, H = S.hero, cam = S.camera, J = S.boss;
    const goons = S.clusters.length ? S.clusters[S.clusters.length - 1].enemies : [];
    const hero0 = M.hero0, ez = M.entry ? M.entry[1] : -44, ew = M.walk || 25, ez2 = ez + ew, ez1 = ez2 + 2;
    /* مراحل */
    if (!S.iPhase) { S.iPhase = 0; H.A.holder.visible = false; J.A.holder.visible = false; goons.forEach((g, i) => { g.A.holder.position.set(-4 + i * 4, S.ground, ez - 1); g.A.holder.visible = false; }); S.shots = 0; }
    if (t < 5) {            /* لقطة واسعة: المباراة والجمهور */
      if (S.iPhase < 1) { S.iPhase = 1; setCap(S, M.story.cap1); }
      const a = t * .14 + .6, r = M.camR || 40; cam.position.set(Math.cos(a) * r * .8, (M.camH || 24) + Math.sin(t * .5) * 2, Math.sin(a) * r * .55 + (M.id === 'stadium' ? 20 : 0)); cam.lookAt(0, M.id === 'stadium' ? 3 : 1.5, 0);
    } else if (t < 11.5) {  /* الجوكر يقتحم الملعب */
      if (S.iPhase < 2) { S.iPhase = 2; setCap(S, M.story.cap2); J.A.holder.visible = true; J.A.holder.position.set(0, S.ground, ez); goons.forEach(g => g.A.holder.visible = true); }
      const k = t - 5, jz = Math.min(ez2, ez + k * (ew / 7), ez2), jx = 0; J.A.holder.position.set(jx, S.ground, jz); J.yaw = 0; J.A.holder.rotation.y = 0;
      goons.forEach((g, i) => { g.A.holder.position.set(-4 + i * 8 * Math.min(1, ew / 25 + .3), S.ground, Math.min(ez2 - 2, ez - 1 + k * (ew / 7.4))); g.A.holder.rotation.y = 0; g.A.p.spd = jz < ez2 - .1 ? .6 : 0; g.A.p.ph += dt * 6; PH4.applyPose(g.A); });
      J.A.p.spd = jz < ez2 - .1 ? .55 : 0; J.A.p.ph += dt * 6;
      if (t > 8 && S.shots < 3 && t > 8 + S.shots * .45) { S.shots++; muzzle(S, J, new V3(0, 1, 0)); AU.on && PH4._auBurst('shot'); if (S.shots === 1) { PH4._crowdMode(S, 'panic'); fleePlayers(S); setCap(S, M.story.cap3); } J.A.p.act = 'shoot'; J.A.p.actT = 0.6; }
      if (t > 8) { J.A.p.act = 'shoot'; J.A.p.actT = .6; J.A.p.spd = 0; }
      PH4.applyPose(J.A);
      cam.position.set(-9 * Math.min(1, ew / 25 + .2) + Math.min(4, k * .5), 2.4, ez2 + 12 * Math.min(1, ew / 25 + .1)); cam.lookAt(0, 2.2 + (t > 8 ? 1.2 : 0), ez2 - 6);
    } else {                /* وصول البطل */
      if (S.iPhase < 3) { S.iPhase = 3; setCap(S, M.story.cap4); H.A.holder.visible = true; PH4._crowdMode(S, 'panic'); S.matchOn = false; fleePlayers(S, true); }
      const k = clamp((t - 11.5) / 2.6, 0, 1), sx = hero0[0] - 14 * (1 - sstep(k)); H.pos.set(sx, S.ground, hero0[2]); H.yaw = Math.atan2(-hero0[0], -hero0[2]) * .0 + PI / 2 * .0; H.A.holder.position.copy(H.pos); H.yaw = PI / 2; H.A.holder.rotation.y = H.yaw; H.A.p.spd = 1 - sstep(k) * .8; H.A.p.ph += dt * 9; PH4.applyPose(H.A);
      J.A.holder.position.z = Math.max(ez - 1, J.A.holder.position.z - dt * 3.5); J.A.p.spd = .6; J.A.p.ph += dt * 6; J.yaw = PI; J.A.holder.rotation.y = PI; J.A.p.act = 'laugh'; PH4.applyPose(J.A); if (J.A.holder.position.z <= ez - .5) J.A.holder.visible = false;
      goons.forEach((g, i) => { const tgt = new V3(S.clusters[S.clusters.length - 1].at[0] + (i - .5) * 3, S.ground, S.clusters[S.clusters.length - 1].at[1]); const pz = g.A.holder.position; pz.lerp(tgt, Math.min(1, dt * 1.4)); g.A.p.spd = .6; g.A.p.ph += dt * 6; PH4.applyPose(g.A); });
      cam.position.set(H.pos.x - 6, 2.0, H.pos.z + 5); cam.lookAt(H.pos.x + 4, 1.6, H.pos.z - 1);
    }
    updateWorld(S, dt);
    if (t >= INTRO) { S.state = 'play'; try { heroVoice(S, 'roar', 1); } catch (e) { } setCap(S, ''); $('#ph4skip', S.root).style.display = 'none'; S.matchOn = false; goons.forEach(g => { g.A.holder.position.copy(g.home); g.A.holder.visible = true; g.A.p.spd = 0; g.A.p.act = null; });
      J.A.holder.visible = false; PH4._crowdMode(S, 'panic'); AU.on && PH4._auCrowd('quiet'); fleePlayers(S, true); S.cam.yaw = Math.atan2(-Math.sin(H.yaw), -Math.cos(H.yaw)) + PI; S.cam.yaw = -H.yaw + PI + 0; H.pos.set(hero0[0], S.ground, hero0[2]); H.yaw = Math.atan2(-hero0[0], -hero0[2]); S.cam.yaw = PI + H.yaw; S.cam.pitch = -.1; H.A.p.spd = 0; hudObj(S); flashMsg(S, TOUCH() ? 'العصا للحركة · 👊 ضربة · 🦵 ركلة · 💨 مراوغة · أجب إجابات صحيحة لتشحن ⚡' : 'WASD حركة · J ضربة · K ركلة · L مراوغة · Space قفز · F حركة · E قدرة · R قاضية · أجب إجابات صحيحة لتشحن ⚡'); }
  }
  function fleePlayers(S, snap) {
    if (!S.players) return; const B = S.B;
    S.players.forEach(P => { P.fled = true; const sx = P.holder.position.x < 0 ? -1 : 1; P.fleeTo = { x: sx * (B.x1 + 14), z: clamp(P.holder.position.z, -20, 20) }; if (snap) { P.holder.visible = false; } });
  }
  function muzzle(S, E, dir) { const p = E.A.holder.position.clone(); p.y += 1.4; p.x += .2; p.z += .5; spawnFx(S, 'flash', p, .12, '#ffe08a', 1.2); const q = p.clone(); q.addScaledVector(dir, 14); spawnBeam(S, p, q, '#ffd27a', .12, .03); }

  /* ---------------- مؤثرات ---------------- */
  const _flashGeo = new T.SphereGeometry(1, 10, 8), _beamGeo = new T.CylinderGeometry(1, 1, 1, 6, 1, true);
  function spawnFx(S, kind, pos, life, color, size) {
    /* بند 11: وميض محدود — لا يتراكم إلى شاشة بيضاء، وسقف لعدد الومضات الحية */
    const dim = kind === 'flash';
    if (dim) { let n = 0; for (let i = 0; i < S.fx.length; i++) if (S.fx[i].kind === 'flash') n++; if (n >= 8) return null; }
    const sz = dim ? Math.min(size || .5, .7) : (size || .5);
    const blend = color === '#00e05a' ? T.NormalBlending : T.AdditiveBlending, op = dim ? .5 : .95;
    let m = S.perf && S.fxPool && S.fxPool.pop();
    if (m) { m.material.color.set(color); m.material.opacity = op; m.material.blending = blend; m.rotation.set(0, 0, 0); }
    else m = new T.Mesh(_flashGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, fog: false, blending: blend }));
    m.userData.pooled = 1; m.position.copy(pos); m.scale.setScalar(sz); S.scene.add(m); const o = { m, t: 0, life, size: sz, kind }; S.fx.push(o); return o;
  }
  /* أثر الاصطدام على العظم نفسه: يُربط بالعظم فيتحرك مع الطرف بدل أن يبقى ملصقًا في نقطة ثابتة */
  function spawnFxBone(S, kind, bone, life, color, size, off) {
    if (!bone) return null;
    const m = new T.Mesh(_flashGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: .5, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
    bone.updateWorldMatrix(true, false); const ws = bone.getWorldScale(new V3()).x || 1;   /* مقياس العظمة يختلف من مجسم لمجسم: من غير القسمة عليه الوميض بيبقى كرة بيضاء كبيرة */
    const sz = (size || .5) * .6 / ws; m.scale.setScalar(sz); if (off) m.position.copy(off).divideScalar(ws);
    bone.add(m); S.fx.push({ m, t: 0, life, size: sz, kind, bone });
    return m;
  }
  /* عظم الصدر/الرأس/اليد للعدو أو البطل — لتثبيت المؤثرات على الجسم */
  function bodyBone(A, which) {
    const B = A && A.B; if (!B) return null;
    if (which === 'head') return B.head || null;
    if (which === 'chest') return (B.spine && B.spine[B.spine.length - 1]) || B.neck && B.neck[0] || B.head || null;
    if (which === 'hand') return (B.R && B.R.hand) || (B.L && B.L.hand) || null;
    return (B.spine && B.spine[B.spine.length - 1]) || B.head || null;
  }
  function boneWorld(bone, out) { if (!bone) return null; bone.updateWorldMatrix(true, false); return (out || new V3()).setFromMatrixPosition(bone.matrixWorld); }
  function spawnBeam(S, a, b, color, life, r) { const m = new T.Mesh(_beamGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false, fog: false, blending: T.AdditiveBlending })); const L = a.distanceTo(b); m.position.copy(a).lerp(b, .5); m.scale.set(r || .08, L, r || .08); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); S.scene.add(m); S.fx.push({ m, t: 0, life, kind: 'beam', size: r || .08 }); }
  function updateFx(S, dt) { for (let i = S.fx.length - 1; i >= 0; i--) { const f = S.fx[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { if (f.bone) { try { f.bone.remove(f.m); } catch (e) { } } else S.scene.remove(f.m); if (S.perf && f.m.userData.pooled && !f.bone && (S.fxPool || (S.fxPool = [])).length < 24) S.fxPool.push(f.m); else f.m.material.dispose(); S.fx.splice(i, 1); continue; } f.m.material.opacity = (1 - k) * (f.kind === 'flash' ? .55 : .9); if (f.kind === 'flash') f.m.scale.setScalar(f.size * (1 + k * .8)); else if (f.kind === 'arc') { f.m.scale.setScalar(f.size * (1 + k * .35)); f.m.rotation.z -= .35; }
      else if (f.kind === 'slam') { const g = f.size + (f.grow - f.size) * k; f.m.scale.set(g, g, 1); }
      else f.m.scale.x = f.m.scale.z = f.size * (1 - k * .6); } }

  /* =====================================================================
     تحديث العالم كل إطار
     ===================================================================== */
  /* شرح قصير أول مرة في المصارعة (طفل ١٠ سنين يفهمه) */
  function duelTip(S) {
    try { if (localStorage.getItem('bm-duel-tip')) return; } catch (e) { }
    const d = document.createElement('div'); d.id = 'ph4tip'; d.setAttribute('role', 'dialog');
    d.style.cssText = 'position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,8,18,.72);direction:rtl;pointer-events:auto';
    const row = (i, t) => '<div style="display:flex;gap:10px;align-items:center;margin:11px 0"><span style="font-size:28px">' + i + '</span><span>' + t + '</span></div>';
    d.innerHTML = '<div style="max-width:360px;width:100%;background:#16213f;color:#fff;border:2px solid #ffd166;border-radius:18px;padding:16px;font-size:16px;font-weight:700;line-height:1.6">' +
      '<h3 style="margin:0 0 6px;color:#ffd166;text-align:center">إزاي تلعب؟</h3>' +
      row('🕹️', 'حرّك بطلك بالعصا (على الشمال)') + row('👊', 'قرّب من الخصم ودوس لكمة أو ركلة') + row('⚠️', 'لما يظهر اسم قدرة الخصم: اجري أو دوس «صد»') + row('⚡', 'الطاقة خلصت؟ دوس «اشحن» وجاوب على السؤال') +
      '<button type="button" style="width:100%;min-height:52px;margin-top:8px;border:0;border-radius:14px;background:#3ee08f;color:#06210f;font:900 19px inherit">فهمت — يلا نلعب</button></div>';
    d.querySelector('button').onclick = ev => { ev.stopPropagation(); d.remove(); S.paused = false; try { localStorage.setItem('bm-duel-tip', '1'); } catch (e) { } };
    d.addEventListener('pointerdown', ev => ev.stopPropagation());
    S.paused = true; S.root.appendChild(d);
  }
  /* وقت السؤال وشاشة النتيجة: ما فيش حاجة تغطيهم */
  { const st2 = document.createElement('style'); st2.textContent = '#ph4energy.compact .en-charge{display:inline-block!important;width:calc(50% - 4px)!important;margin:3px 2px 0!important;min-height:30px!important;padding:1px 3px!important;font-size:10px!important;line-height:1.25;vertical-align:top}*:not(html){-webkit-backdrop-filter:none!important;backdrop-filter:none!important}'; document.head.appendChild(st2); }
  { const st = document.createElement('style'); st.textContent = '.ph4-asking #ph4energy,.ph4-asking #ph4warn,.ph4-asking .ph4-float,.ph4-asking #ph4cap,.ph4-asking #ph4team,.ph4-over #ph4team,.ph4-over #ph4energy,.ph4-over #ph4warn,.ph4-over .ph4-float,.ph4-over #ph4cap,.ph4-over #ph4boss,.ph4-over #ph4mini,.ph4-over #ph4foehp,.ph4-asking #ph4foehp{visibility:hidden!important}@media (orientation:portrait){#ph4cap{bottom:44%!important;font-size:16px!important}#ph4warn{top:262px!important}}'; document.head.appendChild(st); }
  PH4.step = function (dt) {
    const S = PH4.session(); if (!S || S.paused || S.state === 'failed') return;
    /* لوحة الشحن ما تغطيش الإجابات وقت السؤال */
    S.root.classList.toggle('ph4-asking', !!S.Q); S.root.classList.toggle('ph4-over', S.state === 'end');
    if (S.duelOn && S.state === 'play' && !S.tipDone) { S.tipDone = 1; duelTip(S); if (S.paused) return; }
    if (S.slow && S.slow.t > 0) { S.slow.t -= dt; dt *= S.slow.k; }
    S.t += dt; PH4._simT = S.t; PH4._simWall = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    if (S.state === 'entrWait') { if (WFX.horse3dMake && (performance.now() - S._entWait > 5000 || WFX.horse3dPrewarm())) { S.state = entStart(S) ? 'entr' : 'intro'; if (S.state === 'intro') { S.introT = 0; S.iPhase = 0; $('#ph4skip', S.root).style.display = 'block'; } } renderFrame(S, dt, true); return; }
    if (S.state === 'entr') { entFrame(S, dt); renderFrame(S, dt, true); return; }
    if (S.state === 'intro') { introFrame(S, dt); renderFrame(S, dt, true); return; }
    if (S.state === 'play') { playFrame(S, dt); }
    else if (S.state === 'end') for (const e of S.enemies) if (e.active && e.hp <= 0 && e.A.holder.visible) corpseTick(S, e, dt);
    if (S.sheath != null && S.hero) { const p = S.hero.A.p; S.sheath += dt / 1.27; p.act = 'sheath'; p.actT = Math.min(1, S.sheath); p.spd = 0; H_sheathPose(S); if (S.sheath >= 1.15) { p.act = null; S.sheath = null; H_sheathPose(S); } }
    updateWorld(S, dt); cameraUpdate(S, dt); renderFrame(S, dt);
  };
  function updateWorld(S, dt) {
    PH4._updateCrowd(S, dt); PH4._updateMatch(S, dt); updateFx(S, dt); goreUpdate(S, dt); window.PHX && PHX.step(S, dt);
    if (S.state === 'play' && S.hero) { const H0 = S.hero, p0 = H0.A.p, hk0 = heroKey(S); if (S._drew == null) S._drew = S.t; const dd = S.t - S._drew; if ((HIST_KEYS[hk0]) && dd < 1.5 && !heroBusy(S) && p0.spd < .1 && !S.Q) { p0.act = 'draw'; p0.actT = dd / 1.5; } else if (p0.act === 'draw') p0.act = null; try { PH4._swordTick && PH4._swordTick(S); } catch (e) { } }
    if (S.flashT > 0) { S.flashT -= dt * 2.2; $('#ph4fl', S.root).style.opacity = clamp(S.flashT, 0, 1); }
    if (S.cam.shake > 0) S.cam.shake = Math.max(0, S.cam.shake - dt * 2.2);
    if (S.cam.dmgT > 0) S.cam.dmgT = Math.max(0, S.cam.dmgT - dt);   /* تقريب الكاميرا لحظة الإصابة */
    S.sky.position.copy(S.camera.position);
  }
  function renderFrame(S, dt, intro) {
    if (S.state === 'intro') { /* الكاميرا مُدارة من الإخراج */ }
    if (!S.noRender) { PH4.motion && PH4.motion.before(S, dt); if (PH4.gfx) PH4.gfx.render(S, dt); else S.renderer.render(S.scene, S.camera); PH4.motion && PH4.motion.after(S); window.PHX && PHX.draw(S, dt); }
    S.acc += dt; if (S.acc > .1) { S.acc = 0; drawMini(S); }
  }


  /* ---- وضع Debug اختياري (مفتاح B أو ?debug=1) — لا يظهر للطلاب ---- */
  try { PH4.debug = PH4.debug || /[?&]debug=1/.test(location.search); } catch (e) { }
  function updateDebug(S) {
    const on = !!(PH4.debug); if (!S.dbg) { if (!on) return; S.dbg = { g: new T.Group(), pool: [] }; S.scene.add(S.dbg.g); }
    S.dbg.g.visible = on; if (!on) return; let n = 0;
    const ring = (x, y, z, r, col) => { let m = S.dbg.pool[n]; if (!m) { m = new T.Mesh(new T.RingGeometry(.96, 1, 40), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide, transparent: true, opacity: .8, depthTest: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 999; S.dbg.g.add(m); S.dbg.pool[n] = m; } m.visible = true; m.material.color.set(col); m.position.set(x, y + .06, z); m.scale.set(r, r, 1); n++; };
    const H = S.hero; if (!H) return;
    ring(H.pos.x, H.pos.y, H.pos.z, BAL.strike.punch.reach, '#00ff66'); ring(H.pos.x, H.pos.y, H.pos.z, BAL.strike.kick.reach, '#00c8ff');
    for (const e of S.enemies) { if (!e.active || e.hp <= 0) continue; ring(e.pos.x, e.pos.y, e.pos.z, (e.D.range || 2.3) + (e.D.kind === 'melee' ? .12 : 0), '#ff3355'); ring(e.pos.x, e.pos.y, e.pos.z, .45, '#ffd000'); }
    for (let i = n; i < S.dbg.pool.length; i++) S.dbg.pool[i].visible = false;
    if (!S.dbg.dir) { S.dbg.dir = new T.Mesh(new T.BoxGeometry(.06, .06, 1), new T.MeshBasicMaterial({ color: '#00ff66', depthTest: false })); S.dbg.dir.renderOrder = 999; S.dbg.g.add(S.dbg.dir); }
    S.dbg.dir.position.set(H.pos.x + Math.sin(H.yaw) * .5, H.pos.y + 1, H.pos.z + Math.cos(H.yaw) * .5); S.dbg.dir.rotation.y = H.yaw;
  }
  /* طلقات الأعداء: جسم حقيقي سريع يُتفادى بالحركة الجانبية أو المراوغة */
  function fireBolt(S, e, a, b) {
    if (S.hid) return;   /* البطل في الملجأ: لا يرونه */
    const d = b.clone().sub(a); d.y = (b.y - a.y) * .6; const L = d.length() || 1; d.multiplyScalar(1 / L);
    const m = new T.Mesh(new T.SphereGeometry(.16, 8, 8), new T.MeshBasicMaterial({ color: '#ffd27a', fog: false })); m.position.copy(a); S.scene.add(m);
    const tr = new T.Mesh(_beamGeo, new T.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .55, depthWrite: false, fog: false, blending: T.AdditiveBlending })); tr.scale.set(.05, 1.2, .05); tr.quaternion.setFromUnitVectors(new V3(0, 1, 0), d); m.add(tr); tr.position.copy(d).multiplyScalar(-.6); tr.quaternion.copy(new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d));
    (S.bolts || (S.bolts = [])).push({ m, e, d, v: BAL.boltSpeed, life: ((e.D.range || 16) + 4) / BAL.boltSpeed, t: 0 });
  }
  function updateBolts(S, dt) {
    const arr = S.bolts; if (!arr || !arr.length) return; const H = S.hero;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i]; b.t += dt; const step = b.v * dt; let done = false; const nsub = Math.max(1, Math.ceil(step / .25)), sst = step / nsub;
      for (let k = 0; k < nsub && !done; k++) { b.m.position.addScaledVector(b.d, sst); if (b.m.position.y < S.ground - .2) { done = true; break; }
      if (S.solids) { const bp = b.m.position, by = bp.y - S.ground; for (const q of S.solids) { if (bp.x > q.x0 - .08 && bp.x < q.x1 + .08 && bp.z > q.z0 - .08 && bp.z < q.z1 + .08 && by > q.y0 && by < q.y1) { done = true; spawnFx(S, 'flash', bp.clone(), .12, '#cfd6dd', .5); break; } } } }
      if (b.t > b.life) done = true;
      if (!done && H.hp > 0) { const dx = H.pos.x - b.m.position.x, dz = H.pos.z - b.m.position.z, hy = H.pos.y + H.cfg.h * .55; if (Math.hypot(dx, dz) < .75 && Math.abs(hy - b.m.position.y) < H.cfg.h * .6) { done = true; if (H.dodgeT > 0) floatText(S, 'مراوغة!', 'miss'); else { damagePlayer(S, b.e); spawnFx(S, 'flash', b.m.position.clone(), .15, '#ffe08a', .6); } } }
      if (done) { S.scene.remove(b.m); b.m.traverse(c => { if (c.material) c.material.dispose && c.material.dispose(); }); arr.splice(i, 1); }
    }
  }
  /* مستوى تفاصيل للأعداء: على بُعد > 20م نُخفي القطع الدقيقة (قفازات/نظارات/جيوب) — الجسم والأطراف والسلاح والضرب كما هي */
  function enemyLOD(S) {
    if ((S._lodN = (S._lodN || 0) + 1) % 8) return; const cp = S.cam && S.cam.pos || S.camera.position;
    for (const e of S.enemies) { const A = e.A; if (!A || !A.holder || A.kind !== 'puppet') continue;
      if (!A._tiny) { A._tiny = []; A.holder.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && m.geometry && m !== A.hd && m !== A.shadow) { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const sc = Math.max(m.scale.x, m.scale.y, m.scale.z); if (g.boundingSphere.radius * sc < .075 && m.visible) A._tiny.push(m); } }); }
      const far = Math.hypot(e.pos.x - cp.x, e.pos.z - cp.z) > 20; if (A._lodFar === far) continue; A._lodFar = far; for (const m of A._tiny) m.visible = !far; }
  }
  function playFrame(S, dt) {
    if (S._hs > 0) { S._hs -= dt; dt *= .1; } else if (S._slow > 0) { S._slow -= dt; dt *= .4; }   /* تصوير بطيء لحظة القاضية */
    const H = S.hero;
    /* السؤال لا يجمّد اللعبة: الزمن يتباطأ (نفس أسلوب البطء الموجود) لكن مؤقّت السؤال يبقى بالزمن الحقيقي */
    const wdt = S.Q ? dt * .32 : dt;
    if (S.duelOn) {   /* نزال: السؤال إجباري فقط لما الطاقة تخلص فعلًا — غير قابل للتخطي */
      if (S.hero && S.hero.hp > 0 && !S.ended && S.state === 'play' && !S.Q && !S.res && S.hero.en <= 0) { startQuestion(S, nearestEnemy(S, 80, false), true); updateHudLive(S); return; }
    } else if (S._autoQ && S.t >= S._autoQ && !S.res && S.hero.en < 10) { S._autoQ = 0; S._autoQLast = S.t; startQuestion(S, null, true); updateHudLive(S); return; }
    updateHero(S, wdt); updateEnemies(S, wdt); updateBolts(S, wdt); if (!window.__NOOPT) enemyLOD(S); updateEncounter(S, dt); hudTick(S);
    updatePending(S, wdt); try { PH4._skDrive(S, wdt); PH4._skUpdate(S, wdt); } catch (e) { console.warn('skills', e); } try { updateDebug(S); } catch (e) { }
    if (H.strikeT != null && H.strikeT >= 0) {
      /* استعداد قصير (anticipation) ثم تنفيذ، مع إبقاء وضعية النهاية لحظة (follow-through) */
      H.strikeT += wdt; const p = H.A.p, dur = H.strikeDur || .4;
      const u = clamp(H.strikeT / dur, 0, 1), ant = clamp(H.strikeT / .07, 0, 1);
      p.actT = u * (.14 + .86 * ant);
      if (H.strikeT > dur + .04) { H.strikeT = -1; H.followT = .14; p.actT = 1; }
    } else if (H.followT > 0) { H.followT -= wdt; if (H.followT <= 0) { H.followT = 0; H.A.p.act = null; H.A.p.hand = null; } }
    if (H.dodgeT > 0) H.dodgeT -= wdt;
    if (H.buf && !heroBusy(S) && S.t >= (H.atkLockT || 0)) { const b = H.buf; H.buf = null; if (S.t - b.t <= .45) heroStrike(S, b.kind); }
    if (H.stepT == null) H.stepT = 0;
    if (H.onGround && H.mode === 'ground') { const spd2 = Math.hypot(H.vel.x, H.vel.z); if (spd2 > 1.6) { H.stepT -= wdt * (0.8 + spd2 / 6); if (H.stepT <= 0) { H.stepT = .36; AU.on && PH4._auBurst('step', H.A.key); } } }
  }
  function __v6_old_playFrame(S, dt) {
    const H = S.hero; updateHero(S, dt); updateEnemies(S, dt); updateEncounter(S, dt); updateHudLive(S);
  }

  /* ---------------- البطل ---------------- */
  function inputVec(S) {
    let ix = (KEYS.KeyD || KEYS.ArrowRight ? 1 : 0) - (KEYS.KeyA || KEYS.ArrowLeft ? 1 : 0), iz = (KEYS.KeyW || KEYS.ArrowUp ? 1 : 0) - (KEYS.KeyS || KEYS.ArrowDown ? 1 : 0);
    if (S.joy && (S.joy.x || S.joy.y)) { ix = S.joy.x; iz = -S.joy.y; }
    const L = Math.hypot(ix, iz); if (L > 1) { ix /= L; iz /= L; } return [ix, iz];
  }
  const _F = new V3(), _R = new V3();
  function heroAbility(S) {
    if (S.state !== 'play' || S.res) return; const H = S.hero, c = H.cfg, now = S.t;
    if (H.mode === 'fly') { H.mode = 'ground'; return; } if (H.mode === 'zip') return; if (H.mode === 'climb' && (S.cdt.ab || 0) <= now) { webZip(S); return; }
    if ((S.cdt.ab || 0) > now) { flashMsg(S, 'القدرة في فترة التبريد'); return; }
    if (c.mv === 'fly') { H.mode = 'fly'; H.vel.y = 8; H.onGround = false; H.flyTo = S.ground + 6.5; flashMsg(S, 'الطيران مُفعّل — قفز = صعود'); }
    else if (c.mv === 'climb') { webZip(S);
    } else if (c.mv === 'speed') { H.burst = 4; S.cdt.ab = now + 7; flashMsg(S, '⚡ سرعة خارقة!'); }
    else if (c.mv === 'dash') { H.dashT = .28; S.cdt.ab = now + 2; }
    else if (c.mv === 'leap') { if (H.onGround) { H.vel.y = c.jump * 1.3; H.vel.x += Math.sin(H.yaw) * 9; H.vel.z += Math.cos(H.yaw) * 9; H.onGround = false; S.cdt.ab = now + 3; H.leapLand = true; } }
    else if (c.mv === 'glide') { H.glide = !H.glide; flashMsg(S, H.glide ? 'التحليق مُفعّل' : 'التحليق متوقف'); }
  }
  function updateHero(S, dt) {
    const H = S.hero, c = H.cfg, A = H.A, p = A.p, B = S.B, g = S.ground; if (H.hp <= 0) return;
    if (H.downT > 0) {   /* ساقط على الأرض: لا إدخال ولا حركة، ومحمي حتى يقف */
      H.downT -= dt; H.invT = Math.max(0, H.invT - dt); H.vel.set(0, 0, 0); p.spd = 0;
      if (H.mode !== 'ground') H.mode = 'ground'; if (H.pos.y > g) H.pos.y = Math.max(g, H.pos.y - 14 * dt);   /* اتضرب وهو فوق: يقع */
      A.holder.position.copy(H.pos); A.holder.rotation.y = H.yaw;
      if (A.shadow) { A.shadow.position.y = (g - H.pos.y) + .03; A.shadow.visible = true; }
      PH4.applyPose(A); return;
    }
    const locked = !!(S.res && S.res.lock);
    let [ix, iz] = locked ? [0, 0] : inputVec(S); const camYaw = S.cam.yaw;
    _F.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)); _R.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const slow = S.Q && !S.Q.done ? .55 : 1;
    let sp = c.sp * slow * (KEYS.ShiftLeft || KEYS.ShiftRight || Math.hypot(ix, iz) > .92 ? 1.3 : 1);   /* دفع العصا لأقصاها = جري تلقائي */
    if (H.guard) sp *= GUARD.moveK;   /* الصدّ يبطئ الحركة */
    if (H.burst > 0) { H.burst -= dt; sp *= c.speedK || 2.4; }
    if (c.n === 'فلاش') sp *= 1 + (H.en / H.enMax) * .8;
    if (H.dashT > 0) { H.dashT -= dt; sp = 20; if (H.dashDir) { ix = 0; iz = 0; } }
    const wantJump = !locked && (KEYS.Space || S.keys.jump); const wantDown = !locked && (KEYS.KeyX || KEYS.ControlLeft || S.keys.down);
    const dir = new V3().addScaledVector(_F, iz).addScaledVector(_R, ix); if (H.dashT > 0 && H.dashDir) dir.set(H.dashDir.x, 0, H.dashDir.z); const mag = Math.min(1, Math.hypot(ix, iz));
    const first = S.cam.mode === 'first';
    if (H.mode === 'ground') {
      if (H.dashT > 0) { dir.set(Math.sin(H.yaw), 0, Math.cos(H.yaw)); }
      const tv = dir.multiplyScalar(sp); const acc = !H.onGround ? 4 : (mag > .08 || H.dashT > 0 ? 11 : 17);   /* تسارع تدريجي وتوقف أسرع */
      H.vel.x = lerp(H.vel.x, tv.x, 1 - Math.exp(-acc * dt)); H.vel.z = lerp(H.vel.z, tv.z, 1 - Math.exp(-acc * dt));
      /* Coyote Time + Jump Buffer + نطة متغيّرة حسب طول الضغطة */
      H.airT = H.onGround ? 0 : (H.airT || 0) + dt; if (H.onGround) H.jumped = false;
      if (wantJump && !H.jHeld) H.jBuf = .14; else H.jBuf = Math.max(0, (H.jBuf || 0) - dt);
      if (!wantJump && H.jHeld && H.jumped && H.vel.y > 2) H.vel.y *= .6;
      H.jHeld = !!wantJump;
      if (H.jBuf > 0 && !H.jumped && (H.onGround || (H.airT < .12 && H.vel.y <= 0))) { H.vel.y = c.jump; H.onGround = false; H.jumped = true; H.jBuf = 0; AU.on && PH4._auBurst('jump'); }
      if (!H.onGround) { const gr = H.glide && H.vel.y < 0 ? 5 : 26; H.vel.y -= gr * dt; if (H.glide && H.vel.y < -2.4) H.vel.y = -2.4; if (H.glide) { H.vel.x += Math.sin(H.yaw) * 6 * dt; H.vel.z += Math.cos(H.yaw) * 6 * dt; } }
      H.pos.x += H.vel.x * dt; H.pos.z += H.vel.z * dt; H.pos.y += H.vel.y * dt;
      if (H.pos.y <= g) { if (!H.onGround) AU.on && PH4._auBurst('land'); if (!H.onGround && H.leapLand) { H.leapLand = false; S.cam.shake = .9; spawnFx(S, 'flash', new V3(H.pos.x, g + .2, H.pos.z), .3, '#ffd9a0', 2.6); AU.on && PH4._auBurst('boom'); } H.pos.y = g; H.vel.y = 0; H.onGround = true; }
    } else if (H.mode === 'fly') {
      const fsp = (c.fly || 12) * slow * (KEYS.ShiftLeft ? 1.4 : 1); const tv = dir.multiplyScalar(fsp); H.vel.x = lerp(H.vel.x, tv.x, 1 - Math.exp(-5 * dt)); H.vel.z = lerp(H.vel.z, tv.z, 1 - Math.exp(-5 * dt));
      let vy = (wantJump ? 1 : 0) - (wantDown ? 1 : 0); if (H.flyTo) { if (wantDown || H.pos.y >= H.flyTo) H.flyTo = 0; else vy = 1; } H.vel.y = lerp(H.vel.y, vy * 8 + (mag > .1 && S.cam.mode !== 'first' ? Math.sin(S.cam.pitch) * -fsp * .4 * 0 : 0), 1 - Math.exp(-4 * dt));
      H.pos.x += H.vel.x * dt; H.pos.z += H.vel.z * dt; H.pos.y += H.vel.y * dt; const top = c.maxH || Math.min(S.map.ceil, g + 12);
      if (H.pos.y > top) { H.pos.y = top; H.vel.y = 0; } if (H.pos.y <= g + .02) { H.pos.y = g; H.vel.y = 0; if (!wantJump && vy < 0) { H.mode = 'ground'; H.onGround = true; } }
    } else if (H.mode === 'zip') {
      const z = H.zip; z.t += dt; const k = clamp(z.t / z.dur, 0, 1); H.pos.lerpVectors(z.from, z.to, k); H.pos.y += Math.sin(k * PI) * 2.4; H.A.p.act = 'shoot'; H.A.p.actT = .8;
      if (k >= 1) { H.mode = 'climb'; H.wallN = z.n; H.A.p.act = null; H.pos.copy(z.to); }
    } else if (H.mode === 'climb') {
      const n = H.wallN, side = new V3(-n.z, 0, n.x); const sv = ix * 3.2, uv = iz * 4.2;
      if (Math.abs(sv) + Math.abs(uv) > .05) {
        const old = H.pos.clone(); H.pos.y = Math.min(g + (S.map.wallTop || 7), H.pos.y + uv * dt); H.pos.addScaledVector(side, -sv * dt);
        const ox = H.pos.x + n.x * 2.5, oz = H.pos.z + n.z * 2.5, h = bodyHit(S, ox, H.pos.y, oz, n.clone().negate());
        if (h && h.distance < 6) { H.pos.x = ox - n.x * (h.distance - .5); H.pos.z = oz - n.z * (h.distance - .5);
          if (h.face) { const fn = h.face.normal.clone().transformDirection(h.object.matrixWorld); fn.y = 0; if (fn.length() > .6) { fn.normalize(); if (fn.dot(n) < 0) fn.negate(); n.lerp(fn, .25).normalize(); } } }
        else H.pos.copy(old);   /* مفيش سطح: ما نتسلقش على الهوا */
      }
      if (H.pos.y <= g + .02) { H.pos.y = g; H.mode = 'ground'; H.onGround = true; }
      if (wantJump) { H.mode = 'ground'; H.vel.set(n.x * 5, 6, n.z * 5); H.onGround = false; }
    }
    /* حدود الملعب (الجدران لا تُخترق) */
    if (H.mode !== 'climb' && H.mode !== 'zip') { const ex = H.mode === 'fly' ? 5 : 0, x0 = B.x0 - ex, x1 = B.x1 + ex, z0 = B.z0 - ex, z1 = B.z1 + ex, back = 14 * dt;   /* راجع من المدرج: بينزل تدريجي بدل ما يقفز */
      if (H.pos.x > x1) H.pos.x = Math.max(x1, H.pos.x - back); if (H.pos.x < x0) H.pos.x = Math.min(x0, H.pos.x + back); if (H.pos.z > z1) H.pos.z = Math.max(z1, H.pos.z - back); if (H.pos.z < z0) H.pos.z = Math.min(z0, H.pos.z + back); }
    pushCover(S, H.pos, .45, false, H); updateHide(S);
    /* الأعداء أجسام صلبة */
    for (const e of S.enemies) { if (!e.active || e.dead > .5 || !e.A.holder.visible) continue; const dx = H.pos.x - e.pos.x, dz = H.pos.z - e.pos.z, d = Math.hypot(dx, dz), R = .95; if (d < R && d > .001 && Math.abs(H.pos.y - e.pos.y) < 2) { H.pos.x += dx / d * (R - d); H.pos.z += dz / d * (R - d); } }
    /* توجيه الكاميرا التلقائي: الدفع المائل للأمام يدير الكاميرا برفق نحو اتجاه السير (مناورة أسهل بإصبع واحد) */
    if (!first && S.cam.mode !== 'first' && !S.cam.lock && mag > .5 && iz > .3 && Math.abs(ix) > .35 && H.mode === 'ground' && S.t - (S.lookT || -9) > .6 && !S.Q) { const wantY = Math.atan2(-dir.x, -dir.z); S.cam.yaw = ang(S.cam.yaw, wantY, 1 - Math.exp(-1.0 * dt)); }
    /* الاتجاه */
    const spdXZ = Math.hypot(H.vel.x, H.vel.z);
    if (H.mode === 'climb') { const n = H.wallN; H.yaw = ang(H.yaw, Math.atan2(-n.x, -n.z), 1 - Math.exp(-12 * dt)); }
    else if (first && !locked) H.yaw = ang(H.yaw, camYaw + PI, 1 - Math.exp(-18 * dt));
    else if (S.face && !locked && mag < .1) H.yaw = ang(H.yaw, Math.atan2(S.face.x - H.pos.x, S.face.z - H.pos.z), 1 - Math.exp(-10 * dt));
    else if (mag > .08) { if (S.cam.mode === 'shoulder' && S.Q && !S.Q.done && S.face) H.yaw = ang(H.yaw, Math.atan2(S.face.x - H.pos.x, S.face.z - H.pos.z), 1 - Math.exp(-8 * dt)); else H.yaw = ang(H.yaw, Math.atan2(dir.x, dir.z), 1 - Math.exp(-12 * dt)); }
    /* استرافِل: مع تثبيت الهدف 🎯 يواجه البطل خصمه أثناء الحركة الجانبية (للأبطال أصحاب مجموعة حركات السيف والدرع) */
    p.strafe = 0;
    { const lk = S.cam && S.cam.lock, CI = PH4.clipInfo, st = CI && CI.SETS[CI.HEROSET[H.A.key]]; if (lk && st && st.strafe && lk.hp > 0 && H.mode === 'ground' && H.onGround && spdXZ > .6 && !S.Q) { const tx = lk.pos.x - H.pos.x, tz = lk.pos.z - H.pos.z, L = Math.hypot(tx, tz); if (L < 14 && L > .5) { H.yaw = ang(H.yaw, Math.atan2(tx, tz), 1 - Math.exp(-14 * dt)); const lx = Math.cos(H.yaw), lz = -Math.sin(H.yaw), mvx = H.vel.x / spdXZ, mvz = H.vel.z / spdXZ, lat = mvx * lx + mvz * lz; if (Math.abs(lat) > .55) p.strafe = lat > 0 ? 1 : -1; } } }
    /* الإيماءة */
    const rel = clamp(spdXZ / c.sp, 0, 1.8); p.spd = H.mode === 'climb' ? .5 : rel; p.ph += dt * (H.mode === 'climb' ? (Math.abs(iz) + Math.abs(ix)) * 5 : (H.mode === 'ground' && H.onGround && PH4.gait ? PH4.gait.omega(c.h, rel, spdXZ, A.legL, c.gs && c.gs.stride) : 4 + 6 * rel));
    p.air = H.mode === 'ground' && !H.onGround ? 1 : lerp(p.air, 0, .2); if (H.mode === 'ground' && H.onGround) p.air = 0;
    const ft = H.mode === 'fly' ? (c.atk === 'blast' && c.mv === 'fly' && H.cfg.maxH ? 1 : clamp(.25 + spdXZ / (c.fly || 12), .25, 1)) : 0; p.flyK = lerp(p.flyK, ft, 1 - Math.exp(-6 * dt)); p.flyKind = c.maxH ? 3 : (c.n === 'سوبرمان' ? 1 : 2);
    p.climbK = lerp(p.climbK, H.mode === 'climb' ? 1 : 0, 1 - Math.exp(-10 * dt));
    if (H.burst > 0) p.spd *= 1.1;
    A.holder.position.copy(H.pos); A.holder.rotation.y = H.yaw; A.holder.visible = !(first && S.state === 'play' && !(S.res && S.res.kind === 'heroAtk'));
    /* ظل أرضي */
    A.shadow.position.y = (g - H.pos.y) + .03; A.shadow.scale.setScalar(clamp(1 - (H.pos.y - g) * .04, .4, 1)); A.shadow.visible = H.mode !== 'climb';
    if (H.guard) {
      H.guardT += dt; H.parryT = Math.max(0, H.parryT - dt);
      H.en = Math.max(0, H.en - GUARD.drain * dt);
      p.act = H.guardT < .16 ? 'guard' : 'guardHold';
      p.actT = H.guardT < .16 ? clamp(H.guardT / .16, 0, 1) : clamp((H.guardT - .16) / .3, 0, 1);
      if (H.en <= 0) { endGuard(S); flashMsg(S, 'نفدت الطاقة — انتهى الصدّ'); }
    } else if (H.hitT > 0) {           /* بند 12: نافذة رد فعل الإصابة — تُبقي وضعية الضربة الحية بدل مسحها في الإطار التالي */
      H.hitT = Math.max(0, H.hitT - dt);
      p.act = 'hit'; p.actT = clamp(1 - H.hitT / H.hitTN, 0, 1);
      if (H.hitT <= 0) p.act = null;
    } else if ((S.res && S.res.kind === 'heroAtk') || (H.strikeT != null && H.strikeT >= 0) || H.followT > 0) { /* الضربة/القدرة تدير الوضعية */ } else { p.act = null; }
    PH4.applyPose(A);
    /* تنفّس خفيف في الوقوف: يكسر جمود الوقفة بلا حركة إضافية */
    if (H.mode === 'ground' && H.onGround && !H.guard && H.strikeT < 0 && !(H.followT > 0)) { H._ph0 = H._ph0 == null ? Math.random() * 6.28 : H._ph0; const br = Math.sin(S.t * 1.7 + H._ph0) * .012; if (A.tilt) A.tilt.position.y = A.pivY + br; }
  }

  /* v6-3d: قتال يدوي — ضربات، مراوغة، قدرات لكل بطل، طاقة موحدة */
  let _alertTex = null;
  function spawnAlert(S, e) {
    if (!_alertTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.lineWidth = 7; x.strokeStyle = '#201400'; x.fillStyle = '#ffd166'; x.font = '900 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('!', 32, 36); x.fillText('!', 32, 36); _alertTex = new T.CanvasTexture(c); }
    try { const sp = new T.Sprite(new T.SpriteMaterial({ map: _alertTex, depthTest: false, transparent: true })); sp.position.set(0, (e.cfgH || 1.9) + .75, 0); sp.scale.set(.9, .9, .9); e.A.holder.add(sp); setTimeout(() => { try { e.A.holder.remove(sp); sp.material.dispose(); } catch (err) { } }, 950); } catch (err) { }
  }
  function denyBtn(S, cost, kind) { const b = kind === 'punch' ? $('#ph4punch', S.root) : kind === 'kick' ? $('#ph4kick', S.root) : (cost >= 70 ? $('#ph4ult', S.root) : (cost >= 30 ? $('#ph4mid', S.root) : null)); if (b) { b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny'); } }
  function consumeEnergy(S, cost) { const H = S.hero; if (H.en < cost) { flashMsg(S, 'الطاقة لا تكفي — تحتاج ' + cost + '% (أجب إجابة صحيحة للشحن ⚡)'); denyBtn(S, cost); if (H.en < 10 && S.t - (S._autoQLast || -99) > 6) S._autoQ = S.t + .3; return false; } H.en = Math.max(0, H.en - cost); updateHudLive(S); if (H.en < 10) S._autoQ = S.t + .9; return true; }
  function nearestEnemy(S, maxR, frontal) {
    const H = S.hero; let best = null, bd = 1e9;
    for (const e of S.enemies) { if (!e.active || e.hp <= 0 || !e.A.holder.visible || e.dead > .3) continue; if (e.boss && !S.bossOn) continue;
      const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz); if (d > (maxR || 2.4)) continue; if (maxR < 6 && Math.abs(e.pos.y - H.pos.y) > 2.4) continue;
      if (frontal) { const dot = (Math.sin(H.yaw) * dx + Math.cos(H.yaw) * dz) / (d || 1); if (dot < .3) continue; }
      if (d < bd) { bd = d; best = e; } }
    return best;
  }
  function maybeBossPhase(S, e) {
    const k = e.hp / (e.hpMax || 900);
    if (k <= .3 && !S.p3) { S.p3 = 1; S.bossPace = .62; flashMsg(S, '⚠ ' + S.map.story.vname + ' يستشيط غضبًا!'); AU.on && PH4._auBurst('boom'); }
    else if (k <= .6 && !S.p2) { S.p2 = 1; S.bossPace = .78; flashMsg(S, '⚠ ' + S.map.story.vname + ' يغيّر أسلوبه!'); }
    updateHudLive(S);
  }
  /* ===== أثر الضربة (مرجع GTA V): نواة بيضاء لحظية + هالة ملوّنة + شرارات متطايرة + شظايا + حلقة ===== */
  const _UPV = new V3(0, 1, 0);
  function impactFx(S, pos, col, power) {
    power = clamp(power || 1, .5, 1.6);   /* سقف للأثر: الشقّ والشرارات ما يغطّوش الكادر عند الكاميرا القريبة */
    const P = pos.clone(), C = col || '#ffcf8a';
    /* مفيش أي شكل كروي في أثر الضربة: شقّ ضوء مسطّح + شرارات خطية + شظايا + حلقة أرضية */
    const sl = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#fffdf5', transparent: true, opacity: .9, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    sl.renderOrder = 9;
    addObj(S, { m: sl, t: 0, life: .16, kind: 'slashfx', update(dt) {
      const k = this.t / this.life; const ang = Math.random() * PI;
      sl.position.copy(P); sl.rotation.set(ang * .3, ang, ang * .7);
      sl.scale.set((.95 + k * .75) * power, (.08 + k * .05) * power, 1);   /* شقّ رفيع مسطّح مش مربع أبيض بيغطّي الكادر */
      sl.material.opacity = .5 * (1 - k);
    } });
    const n = Math.round(5 + 3 * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2, el = rnd(-.35, 1.15), sp = rnd(6, 13) * (.6 + power * .4);
      const v = new V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).multiplyScalar(sp);
      const m = new T.Mesh(_cylGeo, new T.MeshBasicMaterial({ color: Math.random() < .3 ? '#fff6d8' : C, transparent: true, opacity: 1, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
      m.renderOrder = 8;
      addObj(S, { m, t: 0, life: rnd(.22, .42), kind: 'spark', v, update(dt) {
        this.v.y -= 20 * dt;
        m.position.copy(P).addScaledVector(this.v, this.t);
        const len = Math.max(.09, this.v.length() * .042);   /* شرارة أقصر */
        m.scale.set(.02, len, .02);
        m.quaternion.setFromUnitVectors(_UPV, this.v.clone().normalize());
        m.material.opacity = clamp(1 - this.t / this.life, 0, 1);
      } });
    }
    /* شظايا صغيرة تقع على الأرض */
    for (let i = 0; i < Math.round(2 + power); i++) {
      const m = new T.Mesh(new T.BoxGeometry(1, 1, 1), mat('#6b6257', false, .95));
      m.scale.set(rnd(.08, .18) * power, rnd(.06, .14) * power, rnd(.08, .18) * power);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const v = new V3(rnd(-4, 4), rnd(2.5, 7), rnd(-4, 4));
      addObj(S, { m, t: 0, life: rnd(.45, .8), kind: 'debris', v, update(dt) {
        this.v.y -= 22 * dt; m.position.copy(P).addScaledVector(this.v, this.t);
        if (m.position.y < S.ground + .03) { m.position.y = S.ground + .03; this.v.set(0, 0, 0); }
      } });
    }
    /* حلقة صدمة صغيرة في مستوى الضربة */
    const rg = new T.Mesh(_ringGeo, mat(C, true, .55)); rg.renderOrder = 7;
    rg.position.copy(P); rg.rotation.x = -PI / 2;
    addObj(S, { m: rg, t: 0, life: .22, kind: 'ihit', update(dt) { const k = this.t / this.life; rg.scale.setScalar((.25 + k * .85) * power); rg.material.opacity = .6 * (1 - k); } });
  }
  PH4.impactFx = impactFx;
  function damageEnemy(S, e, dmg, opts) {
    if (!e || e.hp <= 0) return 0; opts = opts || {};
    if (e.invT > 0) { floatText(S, 'منيع أثناء النهوض', 'miss'); return 0; }   /* مناعة العدو أثناء السقوط والنهوض */
    if (e.boss) dmg = Math.min(dmg, Math.round((e.hpMax || 900) * BAL.bossCapPct));   /* الحد الأقصى 30% من طاقة الزعيم لكل ضربة قاضية وما دون */
    const lethal = e.hp - dmg <= 0;
    /* توقّف لحظي عند كل اصطدام: لكمة .05 · ركلة .07 · ضربة ثقيلة .10 · أطول عند الضربة القاتلة */
    let hs = opts.hitstop != null ? opts.hitstop : (opts.tier === 'ult' ? .10 : opts.tier === 'strike' ? .05 : .06);
    if (lethal && !opts.ally) { hs = Math.max(hs, .16); S._slow = .6; }
    if (!opts.ally) S._hs = Math.max(S._hs || 0, hs);
    e.hp = Math.max(0, e.hp - dmg); e.flash = .3;
    if (window.PHX && (lethal || dmg >= 90 || opts.tier === 'ult')) PHX.fx(S, 'ToonHit', e.pos, lethal ? .42 : .3, 1.2);
    /* خصم المصارعة: وهو بيجهّز قدرة (أو لسه متضرب من شوية) الضربة بتنقص صحته بس من غير ما تقطعه أو توقعه */
    let armored = false;
    if (e.duel && e.hp > 0 && !opts.ally) {
      const P = (DUEL_LEVEL[S.duelDiff] || DUEL_LEVEL.medium).poise || 0;
      if (P) { armored = !!(e.cast || e.backT > 0) || S.t < (e.poiseT || 0); if (!armored) e.poiseT = S.t + .5 + P; }
    }
    if (opts.ally && e.duel) armored = true;
    if (e.kit && (e.cast || e.backT > 0)) armored = true;
    if (armored) opts = Object.assign({}, opts, { knock: 0, launch: null, knockdown: false });
    /* رد فعل الإصابة: اتجاه الضربة + قطع استعداد العدو (تبادل الضربات يُحسّ) */
    if (!armored) { const hx = S.hero.pos.x - e.pos.x, hz = S.hero.pos.z - e.pos.z, hl = Math.hypot(hx, hz) || 1;
      e.hitDir = { x: hx / hl, z: hz / hl }; e.hitTN = dmg >= 120 ? .4 : .26; e.hitT = e.hitTN;
      if (e.windup != null) { e.windup = null; e.atkCd = Math.max(e.atkCd || 0, .9); floatText(S, 'انقطع!', 'info'); } }
    if (!opts.noGore) { goreOnEnemyHit(S, e, dmg, opts); goreMaybeThrow(S, e, opts); }
    const dx = e.pos.x - S.hero.pos.x, dz = e.pos.z - S.hero.pos.z, L = Math.hypot(dx, dz) || 1; const kb = opts.knock != null ? opts.knock : (e.boss ? .5 : 2.2);
    e.pos.x += dx / L * kb; e.pos.z += dz / L * kb;
    const B = S.B; e.pos.x = clamp(e.pos.x, B.x0, B.x1); e.pos.z = clamp(e.pos.z, B.z0, B.z1); pushCover(S, e.pos, .5, true, e);
    /* المؤثر يُثبَّت على عظم الجسم (صدر/رأس) فيتحرك معه، لا ملصقًا في الهواء */
    const hitBone = bodyBone(e.A, opts.hitPart || 'chest');
    /* بند 11: وميض صغير على العظم + شرارات قصيرة بدل كرة بيضاء كبيرة */
    const hcol = opts.col || '#ffe9a8';
    const hip = hitBone ? boneWorld(hitBone).clone() : new V3(e.pos.x, e.pos.y + 1.25, e.pos.z);
    impactFx(S, hip, hcol, clamp((opts.size || .6) / .6, .7, 2.2) * (opts.tier === 'ult' ? 1.35 : 1) * (opts.ally ? .8 : 1.3));
    if (!opts.ally) { try { navigator.vibrate && navigator.vibrate(lethal ? 60 : 22); } catch (er) { } }
    /* بند 12: وضعية العدو تعرف من أي جهة جاءت الضربة */
    if (e.A && e.A.p && e.hitDir) { const wy = e.yaw || 0; e.A.p.hitDir = Math.atan2(e.hitDir.x, e.hitDir.z) - wy; }
    if (!opts.ally) { floatText(S, '-' + Math.round(dmg), 'dmg'); S.cam.shake = Math.max(S.cam.shake, opts.shake || .5); AU.on && PH4._auBurst(opts.sound || 'hit', heroKey(S)); }
    if (PH4._auVoice && S.t - (e.vT || -9) > .6) { e.vT = S.t; PH4._auVoice(foeVoice(S, e), e.hp <= 0 ? (e.duel ? 'defeat' : 'painHeavy') : (dmg >= 150 ? 'painHeavy' : 'pain'), .8); }
    if (e.boss) maybeBossPhase(S, e);
    if (e.hp <= 0) { if (opts.killLaunch || opts.launch) { try { launchEnemy(S, e, opts.killLaunch || opts.launch); } catch (er) { } } killEnemy(S, e); }
    else if (opts.launch && !(e.downT > 0)) launchEnemy(S, e, opts.launch);
    else if (opts.knockdown && !(e.downT > 0)) knockdownEnemy(S, e);
    return dmg;
  }
  /* ===== السقوط والنهوض ===== */
  const KNOCK = { fall: .45, hold: 1.2, up: .95 };
  const LPHYS = { g: 24 };
  /* إطلاق الخصم في الهواء: اتجاه بعيدًا عن البطل + سرعة رأسية، ثم هبوط وانزلاق ثم نهوض */
  function launchEnemy(S, e, power) {
    if (!e || e.boss || e.launch) return;
    const H = S.hero; let dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z; const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    const pw = clamp(power || 1, .5, 2.2);
    e.launch = { vx: dx * (5.0 + 5.5 * pw), vz: dz * (5.0 + 5.5 * pw), vy: 4.8 + 3.6 * pw, t: 0, landed: 0, y: e.pos.y, y0: e.pos.y };
    e.downT = 0; e.invT = 0; e.stunT = 0; e.hitT = 0; e.windup = null; e.mood = null; e.atkCd = 2.2; e.thr = null;
    if (e.A.p) e.A.p.ko = null;
    e.A.holder.rotation.x = 0;
    floatText(S, 'طيران!', 'dmg'); S.cam.shake = Math.max(S.cam.shake, .55); AU.on && PH4._auBurst('boom');
  }
  /* سحب الخصم نحو البطل (شبكة/جاذبية): سرعة نحو البطل مع قفزة قصيرة */
  function pullEnemy(S, e, power) {
    if (!e || e.boss || e.hp <= 0 || e.launch) return;
    const H = S.hero; let dx = H.pos.x - e.pos.x, dz = H.pos.z - e.pos.z; const L = Math.hypot(dx, dz) || 1;
    const pw = clamp(power || 1, .5, 2);
    e.launch = { vx: dx / L * (7 + 4 * pw), vz: dz / L * (7 + 4 * pw), vy: 2.2, t: 0, landed: 0, pull: 1 };
    e.downT = 0; e.invT = 0; e.stunT = 0; e.hitT = 0; e.windup = null; e.mood = null; e.atkCd = 2.0;
    if (e.A.p) e.A.p.ko = null; e.A.holder.rotation.x = 0;
    floatText(S, 'سحب!', 'info');
  }
  function knockdownEnemy(S, e) {
    if (!e || e.boss || e.hp <= 0) return;
    const p = e.A.p; e.downT = KNOCK.fall + KNOCK.hold + KNOCK.up; e.invT = e.downT;
    e.windup = null; e.mv = null; e.stunT = 0; e.mood = null; e.atkCd = Math.max(e.atkCd || 0, 1.4);
    p.ko = { t: 0, id: 'death_from_the_front', fall: KNOCK.fall, hold: KNOCK.hold, up: KNOCK.up };
    p.act = null; p.spd = 0;
    floatText(S, 'سقوط!', 'info');
    S.cam.shake = Math.max(S.cam.shake, .5);
    AU.on && PH4._auBurst('boom');
  }
  function knockdownHero(S) {
    const H = S.hero; if (!H || H.hp <= 0) return;
    H.downT = KNOCK.fall + KNOCK.hold + KNOCK.up; H.invT = H.downT;
    H.strikeT = -1; H.pend = null; H.guard = false; H.guardT = 0; H.parryT = 0; H.vel.set(0, 0, 0);
    H.A.p.ko = { t: 0, id: 'death_from_the_front', fall: KNOCK.fall, hold: KNOCK.hold, up: KNOCK.up };
    H.A.p.act = null; floatText(S, 'سقطت!', 'info'); S.cam.shake = Math.max(S.cam.shake, .8);
  }
  /* الجثث بتاكل ذاكرة كارت الشاشة مع كل موجة: نسيب آخر ٦ ونشيل الأقدم */
  function pruneCorpses(S) {
    const dead = S.enemies.filter(x => x.duel && x.hp <= 0 && !x._gone);
    while (dead.length > 6) {
      const x = dead.shift(); x._gone = 1; x.active = false; const h = x.A && x.A.holder; if (!h) continue; h.visible = false; if (h.parent) h.parent.remove(h);
      try { h.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) { for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[k]) m[k].dispose(); m.dispose(); } if (o.skeleton && o.skeleton.boneTexture) o.skeleton.boneTexture.dispose(); }); } catch (er) { }
    }
  }
  function killEnemy(S, e) {
    S.score.def++;
    if (S.duelOn) later(S, 5, () => pruneCorpses(S));
    /* الموجة الجاية تظهر بس لما الموجة الحالية كلها تقع، والجثث تفضل مكانها */
    if (S.duelOn && S.duelQueue && S.duelQueue.length && !S.duelPending && S.enemies.every(x => !x.duel || x.hp <= 0)) {
      const batch = S.duelQueue.splice(0, S.duelWant || 1); S.duelPending = batch.length; try { flashMsg(S, '⚔ موجة جديدة داخلة الحلبة!'); } catch (er) { }
      later(S, 1.6, () => { batch.forEach((k, i) => { Promise.resolve(spawnDuelEnemy(S, k, i, S.duelTune)).catch(() => { }).then(() => { S.duelPending = Math.max(0, S.duelPending - 1); }); }); });
    }
    const c = e.cluster; if (c && c.enemies.every(x => x.hp <= 0)) { c.done = true; flashMsg(S, '✔ تم تأمين: ' + c.name); }
    if (e.boss) { if (e._fin) return; e._fin = 1; let d = 0; try { d = (PH4.gore && PH4.gore.finisher(S, e)) || 0; } catch (er) { } if (d > 0) { S.finishing = true; later(S, d + .3, () => endGame(S, true)); } else endGame(S, true); return; }
    checkBoss(S);
  }
  function damagePlayer(S, e) {
    const H = S.hero; if (H.hp <= 0) return;
    if (H.downT > 0 || H.invT > 0) return;                              /* ساقط أو في مناعة النهوض */
    if (H.dodgeT > 0) { floatText(S, 'مراوغة!', 'miss'); return; }
    if (H.shieldT > S.t) { floatText(S, 'الدرع صدّها!', 'miss'); return; }
    let dmg = Math.round((e.D.dmg || 10) * (BAL.enemyDmgK || 1));
    if (H.guard) {
      if (H.parryT > 0) {                                               /* صدّ مثالي: المهاجم يترنّح */
        H.parryT = 0; H.guardFlash = .3; H.counterT = S.t + CNT.win; S._hs = Math.max(S._hs || 0, .09);
        floatText(S, 'صدّ مثالي! اضرب للردّ', 'miss'); AU.on && PH4._auBurst('metal', heroKey(S));
        S.cam.shake = Math.max(S.cam.shake, .3);
        const bp = new V3(H.pos.x + Math.sin(H.yaw) * .85, H.pos.y + H.cfg.h * .62, H.pos.z + Math.cos(H.yaw) * .85);
        spawnFx(S, 'flash', bp, .26, '#cfefff', 1.0);
        if (e && e.D && !e.boss) { e.stunT = Math.max(e.stunT || 0, 1.5); e.windup = null; e.mv = null; e.atkCd = Math.max(e.atkCd || 0, 1.3); e.mood = null; if (e.A && e.A.p) { e.A.p.act = 'hit'; e.A.p.actT = .5; } }
        else if (e && e.D) { e.windup = null; e.atkCd = Math.max(e.atkCd || 0, 1); }
        return;
      }
      dmg = Math.max(1, Math.round(dmg * GUARD.reduce));                /* الدرع يمتص ~70% */
      H.en = Math.max(0, H.en - 5);
      floatText(S, 'صدّ -' + Math.round((1 - GUARD.reduce) * 100) + '%', 'info');
      S.cam.shake = Math.max(S.cam.shake, .28);
    }
    H.hp = Math.max(0, H.hp - dmg * (H.webShieldT > S.t ? .35 : 1)); H.A.p.act = 'hit'; H.A.p.actT = 0;
    /* بند 12: البطل يتفاعل مع اتجاه الضربة (أمام/خلف/جانب) بدل نفس الميلان دائمًا */
    { const src = e && e.pos ? e.pos : null; if (src) { let a = Math.atan2(src.x - H.pos.x, src.z - H.pos.z) - (H.yaw || 0); a = Math.atan2(Math.sin(a), Math.cos(a)); H.A.p.hitDir = a; } }
    H.hitTN = dmg >= 17 ? .40 : .28; H.hitT = H.hitTN; H.pend = null; H.strikeT = -1; H.guard = false; H.guardT = 0; S.flashT = 1; S.cam.shake = .8; S.cam.dmgT = .22; AU.on && PH4._auBurst('hit'); PH4._auVoice && S.t - (H.pvT || -9) > .7 && (H.pvT = S.t, PH4._auVoice(heroKey(S), dmg >= 18 ? 'painHeavy' : 'pain', .9)); updateHudLive(S);
    /* أثر الإصابة على جسم البطل (على العظم، لا ملصقًا في الشاشة) */
    if (!spawnFxBone(S, 'flash', bodyBone(H.A, 'chest'), .16, '#ff8a8a', .28)) spawnFx(S, 'flash', new V3(H.pos.x, H.pos.y + H.cfg.h * .6, H.pos.z), .2, '#ffb3b3', .5);
    goreOnHeroHit(S, e);
    if (H.hp <= 0) { S.hero.A.p.dead = 0; S.dying = 0; }
    else if (dmg >= 17 && !H.downT && !airborne(S, H)) knockdownHero(S);                   /* ضربة ثقيلة تُسقط البطل */
  }
  /* =====================================================================
     v8: نظام القتال المركزي — كل أرقام التوازن هنا فقط (PH4.BALANCE)
     ===================================================================== */
  const BAL = PH4.BALANCE = PH4.BALANCE || {
    cost: { punch: 10, kick: 10, heavy: 18, mid: 30, ult: 70 },      /* نسبة الطاقة؛ تتجاوزها قيم البطل إن وُجدت */
    strike: {
      punch: { base: 100, reach: 2.35, hitAt: .20, cd: .45, dur: .42 },   /* ملاحظة: يقتل الجندي (100) ويعطي ≈ 6–7% من الزعيم بعد المضاعف */
      kick: { base: 130, reach: 2.6, hitAt: .17, cd: .65, dur: .46 },
      heavy: { base: 210, reach: 2.75, hitAt: .34, cd: .95, dur: .78 }    /* اللكمة القوية: أبطأ وأثقل، بترفع الخصم في الهوا */
    },
    bossMult: { strike: .6, mid: .6, ult: 1 },                       /* مضاعف الضرر على الزعيم لكل طبقة */
    bossCapPct: .3,                                                  /* حد أقصى 30% من صحة الزعيم في الاستخدام الواحد */
    hitTolerance: .35,                                               /* مسافة تسامح لحظة التلامس */
    midHitAt: .28, ultHitAt: .5, ultMinEnergy: 70, chargeGain: 33, nudgeAfter: 8,
    punchHand: { salah: 'L' },                                       /* اللكمة باليد الأخرى لأن السيف في اليمنى */
    voiceGap: 1.3,
    enemyDmgK: .55, maxAttackers: 2, atkGap: .9, boltSpeed: 22
  };
  const costOf = (c, kind) => (c.costs && c.costs[kind] != null) ? c.costs[kind] : BAL.cost[kind];
  function calcDmg(e, raw, tier) { let d = raw; if (e.boss) d *= (BAL.bossMult[tier] != null ? BAL.bossMult[tier] : 1); return Math.max(1, Math.round(d)); }
  const heroKey = S => (S.hero && S.hero.A && S.hero.A.key) || '';
  const foeVoice = (S, e) => (e.duel && e.duel.key) ? e.duel.key : e.boss ? (S.map.story.villain || 'joker') : 'sold';
  function heroVoice(S, ev, gain) { const H = S.hero; if (!H) return; if (S.t - (H.vT || -9) < BAL.voiceGap && ev === 'effort') return; if (ev === 'effort') H.vT = S.t; PH4._auVoice && PH4._auVoice(heroKey(S), ev, gain); }

  /* هدف داخل المدى ومن الجهة الأمامية فقط (مع مساعدة بسيطة لتدوير البطل نحو أقرب عدو بجانبه) */
  function pickTarget(S, reach, assist) {
    const H = S.hero; let t = nearestEnemy(S, reach, true);
    if (!t && assist) {
      /* مساعدة التصويب (مثل PUBG): العدو المثبّت ثم الأقرب ضمن 6.4م وأمام الكاميرا — يلتفت البطل ويندفع نحوه تلقائيًا ثم يضرب */
      const lk = S.cam.lock; let m = (lk && lk.hp > 0 && lk.active && Math.hypot(lk.pos.x - H.pos.x, lk.pos.z - H.pos.z) < 12) ? lk : null;
      if (!m) { const cf = { x: -Math.sin(S.cam.yaw), z: -Math.cos(S.cam.yaw) }; let bs = 1e9; for (const e of S.enemies) { if (!e.active || e.hp <= 0 || !e.A.holder.visible || e.dead > .3 || (e.boss && !S.bossOn)) continue; const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz); if (d > 6.4 || Math.abs(e.pos.y - H.pos.y) > 2.6) continue; const cosA = (cf.x * dx + cf.z * dz) / (d || 1); if (cosA < -.2) continue; const sc = d * (1.6 - cosA * .6); if (sc < bs) { bs = sc; m = e; } } }
      if (m) { const dx = m.pos.x - H.pos.x, dz = m.pos.z - H.pos.z, d = Math.hypot(dx, dz); H.yaw = Math.atan2(dx, dz); if (d > reach * .85 && H.mode === 'ground') { H.dashT = clamp((d - reach * .75) / 24, .04, .2); H.dashDir = null; H.vel.x = Math.sin(H.yaw) * 24; H.vel.z = Math.cos(H.yaw) * 24; } t = d <= reach + 4 ? m : null; }
      else if (H.mode === 'ground' && !S.keys.jump) { H.yaw = ang(H.yaw, S.cam.yaw + PI, .85); }   /* بدون أعداء: يضرب باتجاه نظر الكاميرا */
    }
    return t;
  }
  function heroBusy(S) { const H = S.hero; return !!(H.pend || (H.strikeT != null && H.strikeT >= 0)); }
  function startPending(S, at, fn) { S.hero.pend = { t: 0, at, fn }; }
  function updatePending(S, dt) {
    const H = S.hero; if (!H || !H.pend) return; if (H.hp <= 0 || S.state !== 'play') { H.pend = null; return; }
    H.pend.t += dt; if (H.pend.t >= H.pend.at) { const P = H.pend; H.pend = null; try { P.fn(); } catch (e) { console.warn('pending fail', e); } }
  }

  const FIST_SKIP = { superman: 1, hulk: 1 };   /* هالك: ضربة واحدة ثقيلة بذراعين من فوق بدل سلسلة ٤ لكمات بتندفعه لجوه الهوا */
  const FIST_SEQ = [
    { act: 'fjab', nm: '👊 لكمة الاندفاع الخاطفة', base: 80, reach: 2.1, hitAt: .16, cd: .38, dur: .34, knock: .5 },
    { act: 'fcross', nm: '👊 كروس الخطوة الأمامية', base: 100, reach: 2.4, hitAt: .24, cd: .5, dur: .46, knock: .65 },
    { act: 'fheavy', nm: '👊 اللكمة الثقيلة والدفع', base: 150, reach: 2.5, hitAt: .42, cd: .85, dur: .7, knock: .8 },
    { act: 'flong', nm: '👊 لكمة المدى القريب الطويلة', base: 110, reach: 2.8, hitAt: .26, cd: .55, dur: .5, knock: 2.6 }];
  /* تتابع الأبطال المقاتلين بالسيف (محمد الفاتح/صلاح الدين): حركات FBX حقيقية بإيقاع أبطأ وأثقل — لكمة يد، ضربة سريعة، ضربة قاضية ثقيلة، ثم ركلة */
  const CLIP_FIST_SEQ = [
    { act: 'fjab', nm: '👊 لكمة اندفاع', base: 80, reach: 2.2, hitAt: .27, cd: .42, dur: .5, knock: .5, lunge: 4 },
    { act: 'fcross', nm: '👊 كروس', base: 100, reach: 2.5, hitAt: .3, cd: .5, dur: .56, knock: .65, lunge: 5 },
    { act: 'fheavy', nm: '👊 ضربة ثقيلة', base: 150, reach: 2.6, hitAt: .42, cd: .8, dur: .8, knock: .8, lunge: 7 },
    { act: 'flong', nm: '👊 لكمة طويلة', base: 110, reach: 2.8, hitAt: .3, cd: .55, dur: .6, knock: .75, lunge: 5 }];
  const SWORD_SEQ = {
    mehmed: [
      { act: 'fjab', nm: '👊 لكمة اليد', lunge: 4, base: 80, reach: 2.2, hitAt: .27, cd: .45, dur: .52, knock: 1.8, arc: 0 },
      { act: 'fcross', nm: '⚔ ضربة السيف الخاطفة', lunge: 5, base: 105, reach: 2.7, hitAt: .31, cd: .52, dur: .6, knock: 2.6, arc: 1 },
      { act: 'fheavy', nm: '⚔ ضربة الفتح الثقيلة', lunge: 8, base: 160, reach: 2.9, hitAt: .52, cd: .95, dur: .95, knock: 4.2, arc: 2 },
      { act: 'flong', nm: '🦶 ركلة القائد', lunge: 5, base: 110, reach: 2.5, hitAt: .4, cd: .7, dur: .78, knock: 3.4, arc: 0 }],
    salah: [
      { act: 'fjab', nm: '⚔ طعنة سريعة', lunge: 5, base: 80, reach: 2.4, hitAt: .24, cd: .4, dur: .5, knock: 1.8, arc: 1 },
      { act: 'fcross', nm: '⚔ ضربة مائلة', lunge: 5, base: 105, reach: 2.7, hitAt: .33, cd: .55, dur: .62, knock: 2.6, arc: 1 },
      { act: 'fheavy', nm: '⚔ ضربة الدرع والسيف', lunge: 7, base: 150, reach: 2.8, hitAt: .46, cd: .85, dur: .85, knock: 3.8, arc: 2 },
      { act: 'flong', nm: '🦶 ركلة', lunge: 4, base: 110, reach: 2.5, hitAt: .4, cd: .7, dur: .76, knock: 3, arc: 0 }],
    /* ثور: المطرقة هي السلاح الأساسي — نفس أرقام اللكمات الحالية بلا أي تغيير في التوازن، والحركة فقط تصير ضربة مطرقة */
    thor: [
      { act: 'hs_over', nm: '🔨 ضربة المطرقة العلوية', base: 80, reach: 2.1, hitAt: .16, cd: .38, dur: .42, knock: 1.6 },
      { act: 'hs_side', nm: '🔨 ضربة جانبية بالمطرقة', base: 100, reach: 2.4, hitAt: .24, cd: .5, dur: .5, knock: 2.4 },
      { act: 'hs_up', nm: '🔨 رفعة المطرقة', base: 150, reach: 2.5, hitAt: .42, cd: .85, dur: .74, knock: 3.8 },
      { act: 'hs_over', nm: '🔨 ضربة مطرقة ثقيلة', base: 110, reach: 2.8, hitAt: .26, cd: .55, dur: .56, knock: 2.6 }] };
  /* قوس أثر السيف (إضافي، لا يغيّر الضرر): يظهر لحظة الضرب باتجاه حسب نوع الضربة */
  const _arcGeo = new T.TorusGeometry(1, .03, 6, 28, 2.2);
  function swordArc(S, kind, col) {
    const H = S.hero; if (!H) return; const m = new T.Mesh(_arcGeo, new T.MeshBasicMaterial({ color: col || '#fff2c4', transparent: true, opacity: .6, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    m.position.set(H.pos.x + Math.sin(H.yaw) * .7, H.pos.y + 1.15, H.pos.z + Math.cos(H.yaw) * .7); m.rotation.order = 'YXZ'; m.rotation.y = H.yaw + PI / 2;
    m.rotation.x = kind === 2 ? 0 : .1; m.rotation.z = kind === 2 ? PI / 2 - .2 : -.6; m.scale.setScalar(kind === 2 ? 1.05 : .85); S.scene.add(m);
    S.fx.push({ m, t: 0, life: kind === 2 ? .3 : .22, size: kind === 2 ? 1.05 : .85, kind: 'arc' });
  }
  /* ===== المرحلة 1 من مرجع الحركات: الردّ المضاد وسلسلة اللكمات على أكتر من عدو ===== */
  const CNT = { win: 1.2, dmgK: 1.7 };   /* نافذة الردّ بعد الصدّ المثالي، ومضاعف ضرره */
  /* سلسلة لكمات بتتنقل بين الأعداء: الضربة الأولى على الهدف الأساسي، وبعدها البطل بيلف
     على أقرب عدو تاني في نفس المدى ويضرب ضربتين متابعتين (0.85× ثم 1.45×).
     توقف 40 مللي ث عند كل اصطدام، والكاميرا تلف ناحية العدو الجديد. */
  function chainStrike(S, first, dd, base) {
    const H = S.hero; if (!H) return;
    const used = new Set([first]);
    const steps = [{ k: .85, d: .14, act: 'fjab' }, { k: 1.45, d: .30, act: 'fcross' }];
    for (const st of steps) {
      later(S, st.d, () => {
        if (S.state !== 'play' || !H || H.hp <= 0) return;
        let best = null, bd = 1e9;
        for (const e of (S.enemies || [])) {
          if (!e || used.has(e) || e.hp <= 0 || !e.active || !e.A.holder.visible || (e.boss && !S.bossOn)) continue;
          const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz);
          if (d > 2.9 || Math.abs(e.pos.y - H.pos.y) > 2.2) continue;
          if (d < bd) { bd = d; best = e; }
        }
        if (!best) return;
        used.add(best);
        H.yaw = Math.atan2(best.pos.x - H.pos.x, best.pos.z - H.pos.z);
        try { S.cam.yaw = ang(S.cam.yaw, Math.atan2(-(best.pos.x - H.pos.x), -(best.pos.z - H.pos.z)), .55); } catch (e2) { }
        const pp = H.A.p; pp.act = st.act; pp.actT = 0; H.strikeT = 0; H.strikeDur = .3;
        lungeTo(S, H.A, H.pos, best.pos, contactOf(st.act, heroKey(S)), .09, 1.9);
        damageEnemy(S, best, calcDmg(best, base * st.k, 'strike'), { knock: .7, shake: .35, size: .55, hitstop: .04, hitPart: 'chest', sound: 'punch', tier: 'strike' });
        floatText(S, 'سلسلة ×' + used.size, 'info');
      });
    }
  }
  function heroStrike(S, kind) {
    if (S.state !== 'play' || S.res || S.paused || S.Q) return false; const H = S.hero; if (!H || H.hp <= 0) return false; const c = H.cfg;
    if (heroBusy(S) || S.t < (H.atkLockT || 0)) { H.buf = { kind, t: S.t }; return false; }
    if (airborne(S, H)) { H.buf = null; return airThrow(S, kind); }   /* Input Buffering: الضغطة بدري شوية بتتنفذ أول ما الضربة تخلص */
    H.buf = null;
    /* مفيش ضرب في الهوا: لو مفيش هدف في المدى ما يبدأش الضربة أصلاً (لكل الأبطال) */
    if (!nearestEnemy(S, (BAL.strike[kind] || BAL.strike.punch).reach + 1.0, false)) { H.airSwing = (H.airSwing || 0) + 1; return false; }
    const def = BAL.strike[kind], cost = costOf(c, kind);
    if (H.en <= 0) { flashMsg(S, 'الطاقة خلصت — اهرب أو اشحن ⚡ أو ارفع صحتك ❤'); denyBtn(S, cost, kind); if (S.t - (S._autoQLast || -99) > 6) S._autoQ = S.t + .3; return false; }   /* أي طاقة متبقية تكفي للضرب */
    pickTarget(S, def.reach, true);                                  /* مساعدة التصويب فقط — الحركة تبدأ فورًا بوجود عدو أو بدونه */
    const isCounter = !!(kind === 'punch' && H.counterT && S.t <= H.counterT);   /* ردّ مضاد بعد صدّ مثالي */
    if (isCounter) H.counterT = 0;
    let fv = null;                                                   /* ضربات اليد الأربع بالتتابع (ما عدا هالك وسوبرمان) */
    if (kind === 'punch' && !isCounter && !FIST_SKIP[heroKey(S)]) { if (S.t - (H.fistLast || -9) > 1.6) H.fistN = 0; fv = (SWORD_SEQ[heroKey(S)] || (PH4.clipsOn && window.__PH4_CLIPS && PH4.clipInfo && PH4.clipInfo.SETS[PH4.clipInfo.HEROSET[heroKey(S)]] && PH4.clipInfo.SETS[PH4.clipInfo.HEROSET[heroKey(S)]].fjab ? CLIP_FIST_SEQ : FIST_SEQ))[(H.fistN || 0) % 4]; H.fistN = ((H.fistN || 0) + 1) % 4; H.fistLast = S.t; try { flashMsg(S, fv.nm); } catch (e) { } }
    const d0f = fv || def, QK = .68;   /* تسريع الضربة: الحركة واللمس والتهدئة */
    const dd = { base: d0f.base, reach: d0f.reach, hitAt: d0f.hitAt * QK, cd: d0f.cd * QK, dur: d0f.dur * QK };
    const p = H.A.p; p.act = kind === 'kick' ? 'kick' : (kind === 'heavy' ? 'fheavy' : (fv ? fv.act : (isCounter ? 'fcross' : 'punch'))); p.hand = (kind === 'punch' && BAL.punchHand[heroKey(S)]) || null; H.strikeT = 0; H.strikeDur = dd.dur; H.atkLockT = S.t + dd.cd;
    /* خطوة داخول على الهدف لحد ما الإيد/الرجل تلمسه فعلًا */
    { const tg0 = nearestEnemy(S, dd.reach + 1.5, true) || nearestEnemy(S, dd.reach + 1.0, false);
      if (tg0) H.yaw = Math.atan2(tg0.pos.x - H.pos.x, tg0.pos.z - H.pos.z);
      if (tg0) lungeTo(S, H.A, H.pos, tg0.pos, contactOf(kind, heroKey(S)), Math.max(.07, (isCounter ? .06 : dd.hitAt) * .9), 2.2); }
    const push = heroKey(S) === 'hulk' ? .3 : .4;   /* دفعة بسيطة للوزن بس */
    H.vel.x += Math.sin(H.yaw) * push; H.vel.z += Math.cos(H.yaw) * push;
    AU.on && PH4._auBurst('whoosh'); heroVoice(S, 'effort', .8);
    if (fv && fv.lunge) { H.vel.x += Math.sin(H.yaw) * fv.lunge; H.vel.z += Math.cos(H.yaw) * fv.lunge; }   /* اندفاعة خطوة مع الضربة تعطي وزنًا */
    startPending(S, isCounter ? .06 : dd.hitAt, () => {              /* لحظة التلامس: أعد فحص الهدف */
      const tg = nearestEnemy(S, dd.reach + BAL.hitTolerance, true);
      if (!tg) { H.airSwing = (H.airSwing || 0) + 1; return; }         /* ضربة في الهواء: لا ضرر ولا خصم طاقة */
      if (H.en <= 0 || !consumeEnergy(S, Math.min(cost, H.en))) return;
      const heavy = kind === 'heavy' || !!(fv && fv.act === 'fheavy');
      const hs = heroKey(S) === 'hulk' && kind === 'punch';
      const base = dd.base * (H.dmgK || 1) * (isCounter ? CNT.dmgK : 1);
      damageEnemy(S, tg, calcDmg(tg, base, 'strike'), { knock: (heroKey(S) === 'doom' ? 2.2 : 1) * (isCounter ? 1.1 : (kind === 'heavy' ? 1.5 : (hs ? .6 : (fv ? fv.knock : .7)))), shake: isCounter ? .8 : (kind === 'heavy' ? .85 : (hs ? .9 : (heavy ? .8 : .45))), size: kind === 'heavy' ? 1 : (hs ? .85 : (heavy ? .9 : .62)), hitstop: isCounter ? .12 : (kind === 'heavy' ? .12 : (hs ? .12 : (heavy ? .10 : (kind === 'kick' ? .07 : .05)))), launch: kind === 'heavy' ? 1.15 : (hs ? 0 : (heavy ? 1.05 : 0)), knockdown: false, killLaunch: kind === 'heavy' ? 1.2 : (hs ? 1.15 : (heavy ? 1.1 : 1.0)), hitPart: hs ? 'chest' : (heavy ? 'chest' : 'head'), sound: kind === 'kick' ? 'kick' : 'punch', tier: 'strike' });
      if (heroKey(S) === 'doom') doomImpact(S, tg, kind !== 'punch');
      if (isCounter) { floatText(S, 'ردّ مضاد!', 'dmg'); spawnFx(S, 'flash', eCenter(tg), .26, '#dff4ff', 1); S.cam.shake = Math.max(S.cam.shake, .55); AU.on && PH4._auBurst('metal', heroKey(S)); }
      else if (kind === 'punch') chainStrike(S, tg, dd, dd.base * (H.dmgK || 1));   /* سلسلة على أكتر من عدو */
    });
    return true;
  }
  function heroDodge(S) {
    if (S.state !== 'play' || S.res || S.paused || S.Q) return false; const H = S.hero; if (!H || H.hp <= 0) return false; const c = H.cfg; const now = S.t;
    if ((S.cdt.dodge || 0) > now) return false;
    const cost = (c.costs && c.costs.dodge != null) ? c.costs.dodge : 5;
    if (H.en <= 0) { flashMsg(S, 'الطاقة لا تكفي للمراوغة'); return false; }
    if (!consumeEnergy(S, Math.min(cost, H.en))) return false;
    H.pend = null; H.strikeT = -1; H.A.p.act = null;                  /* المراوغة تقطع الضربة قبل أن تصيب */
    S.cdt.dodge = now + .9; H.dodgeT = .42; H.A.p.dge = .42; H.A.p.dgeN = .42;
    const ix = (KEYS.KeyD || KEYS.ArrowRight ? 1 : 0) - (KEYS.KeyA || KEYS.ArrowLeft ? 1 : 0), iz = (KEYS.KeyW || KEYS.ArrowUp ? 1 : 0) - (KEYS.KeyS || KEYS.ArrowDown ? 1 : 0);
    const camYaw = S.cam.yaw;
    _F.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)); _R.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const d = new V3().addScaledVector(_F, iz || (S.joy ? -S.joy.y : 0)).addScaledVector(_R, ix || (S.joy ? S.joy.x : 0));
    if (d.lengthSq() < .04) d.set(Math.sin(H.yaw), 0, Math.cos(H.yaw)); d.normalize();
    H.vel.x = d.x * 15; H.vel.z = d.z * 15; S.cam.shake = Math.max(S.cam.shake, .18); AU.on && PH4._auBurst('whoosh');
    return true;
  }
  /* ===== الصدّ (guard) والصدّ المثالي (parry) ===== */
  const GUARD = { reduce: .3, parry: .12, drain: 7, moveK: .42 };
  function startGuard(S) {
    const H = S.hero;
    if (!H || S.state !== 'play' || S.res || S.paused || S.Q || H.hp <= 0 || H.downT > 0) return false;
    if (H.guard) return true;
    if (H.en <= 0) { flashMsg(S, 'لا طاقة للصدّ — اشحن ⚡'); denyBtn(S, 1, 'punch'); return false; }
    H.guard = true; H.guardT = 0; H.parryT = GUARD.parry; heroVoice(S, 'challenge', .9);
    H.A.p.act = 'guard'; H.A.p.actT = 0; H.strikeT = -1; H.pend = null;
    AU.on && PH4._auBurst('whoosh');
    return true;
  }
  function endGuard(S) {
    const H = S.hero; if (!H || !H.guard) return false;
    H.guard = false; H.guardT = 0; H.parryT = 0;
    if (H.A.p.act === 'guard' || H.A.p.act === 'guardHold') H.A.p.act = null;
    return true;
  }
  function kitTargets(S, k) {
    const H = S.hero, fwd = { x: Math.sin(H.yaw), z: Math.cos(H.yaw) };
    const distTo = e => Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z);
    const dotOf = e => { const d = distTo(e) || 1; return (fwd.x * (e.pos.x - H.pos.x) + fwd.z * (e.pos.z - H.pos.z)) / d; };
    const alive = S.enemies.filter(e => e.active && e.hp > 0 && e.A.holder.visible && (!e.boss || S.bossOn) && Math.abs(e.pos.y - H.pos.y) < 6);
    if (k.aoe) return alive.filter(e => distTo(e) <= k.aoe);
    if (k.line) return alive.filter(e => distTo(e) <= k.line && dotOf(e) > .5);
    if (k.cone) return alive.filter(e => distTo(e) <= k.cone && dotOf(e) > .35);
    if (k.dash) return alive.filter(e => distTo(e) <= k.dash + 1.6 && dotOf(e) > -.2);
    const t = nearestEnemy(S, k.range || 3, true) || nearestEnemy(S, k.range || 3, false); return t ? [t] : [];
  }
  function heroAbilityKit(S, which) {
    if (S.state !== 'play' || S.res || S.paused || S.Q) return false; const H = S.hero; if (!H || H.hp <= 0) return false; const c = H.cfg;
    if (SKL[heroKey(S)] && SKL[heroKey(S)][which]) return useSkill(S, which);
    const k = which === 'ult' ? c.kitUlt : c.kitMid; if (!k) { flashMsg(S, 'لا توجد قدرة هنا'); return false; }
    if (heroBusy(S) || S.t < (H.atkLockT || 0)) return false;
    const now = S.t, cdLeft = (S.cdt[k.key] || 0) - now;
    if (cdLeft > 0) { flashMsg(S, '«' + k.n + '» في التبريد (' + Math.ceil(cdLeft) + ' ث)'); return false; }
    const cost = k.cost != null ? k.cost : BAL.cost[which], need = which === 'ult' ? Math.max(cost, BAL.ultMinEnergy) : cost;
    if (H.en < need) { flashMsg(S, 'الطاقة لا تكفي — «' + k.n + '» تحتاج ' + need + '% (اضغط «اشحن رصيدك» ⚡)'); denyBtn(S, need, which); return false; }
    if (!kitTargets(S, k).length) { flashMsg(S, 'لا يوجد هدف في المدى'); return false; }   /* لا تُخصم بدون تنفيذ */
    const p = H.A.p; p.act = k.pose || 'smash'; p.hand = null; H.strikeT = 0; H.strikeDur = which === 'ult' ? .95 : .6; H.atkLockT = now + .4;
    PH4._auVoice && (which === 'ult' ? heroVoice(S, 'special', 1) : heroVoice(S, 'effort', .9));
    AU.on && PH4._auBurst('whoosh');
    startPending(S, which === 'ult' ? BAL.ultHitAt : BAL.midHitAt, () => applyKit(S, k, which, cost));
    return true;
  }
  /* =====================================================================
     مؤثرات هجوم مبنية بالكود (لا حركات جاهزة): خيط شبكة من اليد، رؤية حرارية من العينين، موجة صدمة أرضية
     ===================================================================== */
  const CHARFX = { webshot: 1, webdome: 1, heat: 1, slam: 1, leap: 1, sp_shot: 1, sp_dome: 1, hk_slam: 1, hk_leap: 1 };
  function handW(S, side) {
    try { return boneW(S, side || 'R', 'hand'); } catch (e) { const H = S.hero; return new V3(H.pos.x, H.pos.y + H.cfg.h * .6, H.pos.z); }
  }
  function eyeW(S, sgn) {   /* موضع العين في العالم من عظم الرأس (يتبع دوران الرأس) */
    const H = S.hero, A = H.A, hb = bodyBone(A, 'head'), v = new V3();
    if (!hb) { v.set(H.pos.x, H.pos.y + H.cfg.h * .9, H.pos.z); return v; }
    hb.updateWorldMatrix(true, false); v.setFromMatrixPosition(hb.matrixWorld);
    const q = new T.Quaternion(); hb.getWorldQuaternion(q);
    return v.add(new V3(sgn * .075, .06, .14).applyQuaternion(q));
  }
  function webSplat(S, e, col) {   /* شبكة ملتصقة على صدر الهدف: خيوط متقاطعة على العظم نفسه */
    const bone = bodyBone(e.A, 'chest'); if (!bone) return;
    const grp = new T.Group();
    const mat2 = new T.MeshBasicMaterial({ color: col || '#f2f7ff', transparent: true, opacity: .92, depthWrite: false, fog: false, side: T.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * PI * 2 + .25;
      const g = new T.CylinderGeometry(.007, .007, .62, 4, 1, true);
      const m = new T.Mesh(g, mat2); m.position.set(Math.cos(a) * .26, Math.sin(a) * .26, 0); m.rotation.z = a + PI / 2; grp.add(m);
    }
    for (const rr of [.12, .22, .31]) { const r = new T.Mesh(new T.RingGeometry(rr - .012, rr, 16), mat2); grp.add(r); }
    const dot = new T.Mesh(new T.SphereGeometry(.05, 6, 5), mat2); grp.add(dot);
    grp.position.set(0, .05, .2); grp.scale.setScalar(.9);
    bone.add(grp);
    const o = { m: grp, t: 0, life: .85, update(dt) { const k = clamp(this.t / this.life, 0, 1); mat2.opacity = .92 * (1 - k * k); grp.scale.setScalar(.9 + k * .25); }, onEnd() { try { bone.remove(grp); } catch (e2) { } } };
    SK(S).obj.push(o);
  }
  function slamRing(S, x, y, z, col, maxR, life) {
    const m = new T.Mesh(new T.RingGeometry(.66, 1, 56), new T.MeshBasicMaterial({ color: col || '#ffd9a0', transparent: true, opacity: .9, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
    m.rotation.x = -PI / 2; m.position.set(x, y + .07, z); m.scale.set(.6, .6, 1);
    S.scene.add(m); S.fx.push({ m, t: 0, life: life || .55, size: .6, grow: maxR || 5.5, kind: 'slam' });
  }
  /* ===== أطقم مهارات لكل بطل: لكل بطل حركتان مميزتان (شكل + سلوك) ===== */
  const SIG = {
    spider:   { mid: { fx: 'web',      col: '#eef6ff', mod: 'pull' },   ult: { fx: 'dome',     col: '#eef6ff', mod: 'stun' } },
    superman: { mid: { fx: 'rush',     col: '#ffd166', mod: 'launch' }, ult: { fx: 'eyes',     col: '#ff3b30', mod: 'beam' } },
    hulk:     { mid: { fx: 'slam',     col: '#ffd9a0', mod: 'launch' }, ult: { fx: 'quake',    col: '#ffc09a', mod: 'launch' } },
    ironman:  { mid: { fx: 'palms',    col: '#7fe8ff', mod: 'launch' }, ult: { fx: 'missiles', col: '#9be8ff', mod: 'burst' } },
    flash:    { mid: { fx: 'rapid',    col: '#ffe95a', mod: 'multi' },  ult: { fx: 'cyclone',  col: '#ffe95a', mod: 'stun' } },
    batman:   { mid: { fx: 'rang',     col: '#c9ced6', mod: 'stun' },   ult: { fx: 'dark',     col: '#8a7dff', mod: 'launch' } },
    venom:    { mid: { fx: 'tendril',  col: '#7dff9a', mod: 'pull' },   ult: { fx: 'scream',   col: '#b967ff', mod: 'stun' } },
    goblin:   { mid: { fx: 'blade',    col: '#ff9f3c', mod: 'launch' }, ult: { fx: 'pumpkin',  col: '#ff7f2a', mod: 'burst' } },
    thanos:   { mid: { fx: 'power',    col: '#c77dff', mod: 'launch' }, ult: { fx: 'snap',     col: '#e0b0ff', mod: 'stun' } },
    salah:    { mid: { fx: 'cavalry',  col: '#ffd166', mod: 'launch' }, ult: { fx: 'storm',    col: '#ffd166', mod: 'multi' } },
    mehmed:   { mid: { fx: 'cannon',   col: '#d0d0d0', mod: 'launch' }, ult: { fx: 'barrage',  col: '#ffd9a0', mod: 'multi' } },
    joker:    { mid: { fx: 'gas',      col: '#8aff5a', mod: 'stun' },   ult: { fx: 'punchline',col: '#ff5a7a', mod: 'burst' } }
  };
  PH4.SIG = SIG;
  function sigFx(S, kind, t0, col, isUlt) {
    const H = S.hero, tgt = () => new V3(t0.pos.x, t0.pos.y + (t0.cfgH || 1.8) * .58, t0.pos.z);
    const at = new V3(H.pos.x, H.pos.y + H.cfg.h * .72, H.pos.z);
    const big = isUlt ? 1.5 : 1;
    switch (kind) {
      case 'web':   /* شبكة من اليد + لصقة على الصدر */
        strand(S, () => handW(S, 'R'), tgt, '#f4f8ff', .55, .032, { sag: 1 }); strand(S, () => handW(S, 'L'), tgt, '#dfe9ff', .48, .02, { sag: 1 });
        webSplat(S, t0, '#f2f7ff'); spawnFx(S, 'flash', tgt(), .26, '#ffffff', .8); sfx(S, 'web'); break;
      case 'dome':  /* قبة شبكات: خيوط إلى كل الأعداء القريبين */
        { let n = 0; for (const e of aliveEnemies(S)) { if (n >= 4) break; const d = Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z); if (d > 7) continue; n++;
            strand(S, () => handW(S, n % 2 ? 'R' : 'L'), () => new V3(e.pos.x, e.pos.y + (e.cfgH || 1.8) * .55, e.pos.z), '#f4f8ff', .6, .028, { sag: 1 }); webSplat(S, e, '#eef6ff'); } }
        slamRing(S, H.pos.x, S.ground, H.pos.z, '#dfe9ff', 6.5, .5); sfx(S, 'whoosh'); break;
      case 'eyes':  /* رؤية حرارية من العينين */
        for (const sg of [-1, 1]) { spawnFx(S, 'flash', eyeW(S, sg), .16, '#ff6a55', .2); strand(S, () => eyeW(S, sg), tgt, '#ff3b30', .5, .055); }
        spawnFx(S, 'flash', tgt(), .32, '#ff6b4a', 1.6 * big); S.cam.shake = Math.max(S.cam.shake, .35); sfx(S, 'beam'); break;
      case 'slam': case 'quake':   /* موجة صدمة أرضية */
        slamRing(S, H.pos.x, S.ground, H.pos.z, col, (isUlt ? 8.5 : 5.5), isUlt ? .75 : .55);
        slamRing(S, H.pos.x, S.ground, H.pos.z, '#fff2d0', (isUlt ? 5.6 : 3.6), .42);
        if (isUlt) slamRing(S, H.pos.x, S.ground, H.pos.z, col, 11, .95);
        for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; spawnFx(S, 'flash', new V3(H.pos.x + Math.cos(a) * 1.3, S.ground + .28, H.pos.z + Math.sin(a) * 1.3), .3, '#e8d3ae', .55); }
        S.cam.shake = Math.max(S.cam.shake, isUlt ? .95 : .6); sfx(S, 'boom'); break;
      case 'rush':  /* اندفاع النسر: أثر خلفي + اصطدام */
        spawnBeam(S, at, tgt(), col, .3, .16); spawnFx(S, 'flash', tgt(), .3, col, 1.3 * big); sfx(S, 'whoosh'); break;
      case 'palms': /* دافعتا اليدين */
        for (const sd of ['L', 'R']) strand(S, () => handW(S, sd), tgt, col, .34, .06);
        spawnFx(S, 'flash', tgt(), .3, col, 1.2 * big); sfx(S, 'beam'); break;
      case 'missiles': /* وابل صواريخ: ثلاث مسارات متقاربة */
        for (let i = 0; i < 3; i++) { const o = new V3(H.pos.x + (i - 1) * .5, H.pos.y + 1.6 + i * .15, H.pos.z); spawnBeam(S, o, tgt(), col, .28 + i * .05, .07); }
        for (let i = 0; i < 3; i++) later(S, i * .08, () => { spawnFx(S, 'flash', tgt(), .26, col, .9); }); sfx(S, 'boom'); break;
      case 'rapid':  /* وابل لكمات: ومضات سريعة متتابعة */
        for (let i = 0; i < 5; i++) later(S, i * .05, () => { spawnFx(S, 'flash', tgt(), .18, col, .55); strand(S, () => handW(S, i % 2 ? 'L' : 'R'), tgt, col, .12, .04); });
        sfx(S, 'hit'); break;
      case 'cyclone': /* لفة الإعصار */
        for (let i = 0; i < 3; i++) later(S, i * .1, () => { slamRing(S, H.pos.x, S.ground + .6 + i * .3, H.pos.z, col, 4.5, .5); });
        spawnFx(S, 'flash', tgt(), .3, col, 1.2); sfx(S, 'whoosh'); break;
      case 'rang':   /* باترانج: قوس طائر */
        { const m = batarangMesh(); m.position.copy(at); S.scene.add(m);
          const o = { m, t: 0, life: .45, update(dt) { const k = clamp(this.t / this.life, 0, 1); m.position.lerpVectors(at, tgt(), k); m.rotation.y += dt * 24; }, onEnd() { spawnFx(S, 'flash', tgt(), .22, col, .8); } };
          SK(S).obj.push(o); } sfx(S, 'whoosh'); break;
      case 'dark':   /* ضربة من الظلام */
        spawnFx(S, 'flash', tgt(), .45, col, 2.0 * big); slamRing(S, t0.pos.x, S.ground, t0.pos.z, col, 5, .55); sfx(S, 'boom'); break;
      case 'tendril': /* أذرع فينوم */
        for (const sd of ['L', 'R']) strand(S, () => handW(S, sd), tgt, col, .5, .05);
        webSplat(S, t0, col); sfx(S, 'whoosh'); break;
      case 'scream': /* صرخة الفوضى */
        for (let i = 0; i < 3; i++) later(S, i * .09, () => { slamRing(S, H.pos.x, S.ground + .5, H.pos.z, col, 6.5, .6); });
        spawnFx(S, 'flash', tgt(), .3, col, 1.4); S.cam.shake = Math.max(S.cam.shake, .6); sfx(S, 'boom'); break;
      case 'blade':  /* شفرة الشراع */
        try { swordArc(S, 1, col); } catch (e) { }
        spawnBeam(S, at, tgt(), col, .22, .09); spawnFx(S, 'flash', tgt(), .26, col, 1.0); sfx(S, 'slash'); break;
      case 'pumpkin': /* انفجار القرع */
        spawnFx(S, 'flash', tgt(), .4, col, 2.1 * big); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; spawnFx(S, 'flash', new V3(t0.pos.x + Math.cos(a) * 1.4, t0.pos.y + 1.0 + Math.sin(a) * .8, t0.pos.z), .35, col, .6); } sfx(S, 'boom'); break;
      case 'power':  /* لكمة القوة */
        spawnBeam(S, at, tgt(), col, .26, .2); spawnFx(S, 'flash', tgt(), .34, col, 1.6 * big); S.cam.shake = Math.max(S.cam.shake, .5); sfx(S, 'hit'); break;
      case 'snap':   /* طقطقة الأصبع */
        spawnFx(S, 'flash', tgt(), .5, col, 2.4 * big); slamRing(S, t0.pos.x, S.ground, t0.pos.z, col, 7, .7); sfx(S, 'boom'); break;
      case 'cavalry': /* اندفاع الفرسان */
        slamRing(S, H.pos.x, S.ground, H.pos.z, col, 5, .45); spawnBeam(S, at, tgt(), col, .3, .18); sfx(S, 'whoosh'); break;
      case 'storm':  /* عاصفة الفرسان: أعمدة ضوء */
        for (let i = 0; i < 4; i++) later(S, i * .07, () => { const x = t0.pos.x + (Math.random() - .5) * 2.4, z = t0.pos.z + (Math.random() - .5) * 2.4; spawnBeam(S, new V3(x, t0.pos.y + 9, z), new V3(x, t0.pos.y + .3, z), col, .3, .12); spawnFx(S, 'flash', new V3(x, t0.pos.y + .5, z), .3, col, 1.1); });
        sfx(S, 'boom'); break;
      case 'cannon': /* قذيفة المدفع */
        spawnFx(S, 'flash', at, .18, '#ffffff', .9); spawnBeam(S, at, tgt(), col, .34, .22); spawnFx(S, 'flash', tgt(), .34, col, 1.5 * big); sfx(S, 'boom'); break;
      case 'barrage': /* وابل الفتح */
        for (let i = 0; i < 5; i++) later(S, i * .09, () => { const p = tgt().add(new V3((Math.random() - .5) * 2, (Math.random() - .5) * 1.4, (Math.random() - .5) * 2)); spawnBeam(S, new V3(p.x, p.y + 8, p.z), p, col, .26, .12); spawnFx(S, 'flash', p, .3, col, 1.2); });
        sfx(S, 'boom'); break;
      case 'gas':    /* غاز الضحك */
        for (let i = 0; i < 3; i++) later(S, i * .1, () => { slamRing(S, t0.pos.x, S.ground + .3 + i * .5, t0.pos.z, col, 3.2, .8); });
        spawnFx(S, 'flash', tgt(), .4, col, 1.3); sfx(S, 'whoosh'); break;
      case 'punchline': /* قفشة الجوكر */
        spawnFx(S, 'flash', tgt(), .45, col, 2.2 * big); slamRing(S, t0.pos.x, S.ground, t0.pos.z, col, 5.5, .6); sfx(S, 'boom'); break;
      default:
        spawnFx(S, 'flash', tgt(), .28, col || '#ffffff', 1.1);
    }
  }
  function charHitFx(S, k, targets, isUlt, slot) {
    const t0 = targets && targets[0]; if (!t0) return;
    const key = String((k && k.key) || '');
    const sig = SIG[heroKey(S)] || {};
    let mv = (slot === 'ult' ? sig.ult : slot === 'mid' ? sig.mid : null);
    /* توافق مع المهارات المبنية على المفتاح (sp_shot / hk_slam …) */
    if (!mv) { if (/web|shot|bind/.test(key)) mv = { fx: 'web', col: '#f4f8ff', mod: 'pull' }; else if (/dome/.test(key)) mv = { fx: 'dome', col: '#eef6ff', mod: 'stun' }; else if (/heat|solar|laser|vision|kame/.test(key)) mv = { fx: 'eyes', col: '#ff3b30', mod: 'beam' }; else if (/slam|leap|rock|quake|pound/.test(key)) mv = { fx: 'slam', col: '#ffd9a0', mod: 'launch' }; }
    if (!mv) return;
    try { sigFx(S, mv.fx, t0, mv.col, !!isUlt); } catch (e) { console.warn('sigFx', mv.fx, e); }
    try {
      if (mv.mod === 'launch') launchEnemy(S, t0, isUlt ? 1.6 : .95);
      else if (mv.mod === 'pull') pullEnemy(S, t0, isUlt ? 1.4 : 1);
      else if (mv.mod === 'stun') { t0.stunT = Math.max(t0.stunT || 0, isUlt ? 1.8 : 1.3); floatText(S, 'مذهول', 'miss'); }
      else if (mv.mod === 'multi') later(S, .22, () => { if (t0.hp > 0 && !t0.launch) damageEnemy(S, t0, calcDmg(t0, (isUlt ? 120 : 80), isUlt ? 'ult' : 'mid'), { knock: 1.4, hitstop: .05, size: .7, col: mv.col, sound: 'hit', tier: isUlt ? 'ult' : 'mid' }); });
    } catch (e) { console.warn('sigMod', e); }
  }
  function applyKit(S, k, which, cost) {
    const H = S.hero; if (!H || H.hp <= 0) return;
    const fwd = { x: Math.sin(H.yaw), z: Math.cos(H.yaw) }; const isUlt = which === 'ult', tier = which;
    const targets = kitTargets(S, k);
    if (!targets.length) { flashMsg(S, 'فاتت القدرة — لم تُخصم الطاقة'); return; }
    if (!consumeEnergy(S, cost)) return;
    S.cdt[k.key] = S.t + k.cd;
    try { charHitFx(S, k, targets, isUlt, which); } catch (e) { console.warn('charFx', e); }
    const dm = e => calcDmg(e, k.dmg, tier);
    if (k.aoe || k.cone) {
      spawnFx(S, 'flash', new V3(H.pos.x, H.pos.y + 1.0, H.pos.z), .38, k.col || '#ffffff', isUlt ? 2.4 : 1.6);
      if (isUlt) S.cam.shake = Math.max(S.cam.shake, .9);
      AU.on && PH4._auBurst(isUlt ? 'boom' : 'hit', heroKey(S));
      for (const e of targets) { if (k.stun) e.stunT = Math.max(e.stunT || 0, k.stun); damageEnemy(S, e, dm(e), { knock: 3, size: .85, col: k.col, shake: isUlt ? .7 : .4, sound: isUlt ? 'boom' : 'hit', tier, hitstop: isUlt ? .10 : .06, launch: isUlt ? 1.6 : 0 }); }
    } else if (k.line) {
      const a = new V3(H.pos.x, H.pos.y + H.cfg.h * .78, H.pos.z), b = new V3(H.pos.x + fwd.x * k.line, a.y, H.pos.z + fwd.z * k.line);
      if (!CHARFX[k.key]) spawnBeam(S, a, b, k.col || '#ff4040', .34, .14); AU.on && PH4._auBurst('beam'); spawnFx(S, 'flash', a, .16, k.col || '#ff4040', 1.1);
      try { if (k.key === 'hammer') PH4._hamThrow(S, a, b); else if (k.key === 'storm') PH4._thorStorm(S, targets); } catch (e) { }
      for (const e of targets) damageEnemy(S, e, dm(e), { knock: 1.3, col: k.col, shake: .5, sound: 'hit', tier, hitstop: isUlt ? .10 : .06, launch: isUlt ? 1.6 : 0 });
    } else if (k.dash) {
      H.dashT = .3; H.dashDir = { x: fwd.x, z: fwd.z }; AU.on && PH4._auBurst('whoosh');
      for (const e of targets) { if (k.stun) e.stunT = Math.max(e.stunT || 0, k.stun); if (k.slow) e.slowT = Math.max(e.slowT || 0, k.slow); damageEnemy(S, e, dm(e), { knock: 2.2, col: k.col, shake: .45, sound: 'hit', tier, hitstop: isUlt ? .10 : .06, launch: isUlt ? 1.6 : 0 }); }
    } else if (k.beam) {
      const t = targets[0], a = new V3(H.pos.x, H.pos.y + H.cfg.h * .78, H.pos.z), b = new V3(t.pos.x, t.pos.y + 1.2, t.pos.z);
      if (!CHARFX[k.key]) spawnBeam(S, a, b, k.col || '#ffffff', .26, k.thin ? .05 : .1); AU.on && PH4._auBurst('beam'); spawnFx(S, 'flash', a, .13, k.col || '#ffffff', .8);
      if (k.stun) t.stunT = Math.max(t.stunT || 0, k.stun); if (k.slow) t.slowT = Math.max(t.slowT || 0, k.slow);
      if (k.teleport) { const d = new V3(t.pos.x - H.pos.x, 0, t.pos.z - H.pos.z); const L = d.length() || 1; H.pos.x = t.pos.x + d.x / L * 1.9; H.pos.z = t.pos.z + d.z / L * 1.9; flashMsg(S, 'ضربة من الظلام!'); }
      damageEnemy(S, t, dm(t), { knock: 1.6, col: k.col, shake: .45, sound: 'hit', tier, hitstop: isUlt ? .10 : .06, launch: isUlt ? 1.6 : 0 });
    } else {
      const t = targets[0];
      if (k.slow) t.slowT = Math.max(t.slowT || 0, k.slow); if (k.stun) t.stunT = Math.max(t.stunT || 0, k.stun);
      spawnFx(S, 'flash', new V3(t.pos.x, t.pos.y + 1.3, t.pos.z), .3, k.col || '#ffffff', 1.1);
      damageEnemy(S, t, dm(t), { knock: 2.6, col: k.col, size: .8, shake: .5, sound: isUlt ? 'boom' : 'hit', tier, hitstop: isUlt ? .10 : .06, launch: isUlt ? 1.6 : 0 });
    }
  }
  /* شحن الطاقة بسؤال: زر «اشحن رصيدك» */
  PH4.charge = function (kind) {
    const S = PH4.session(); if (!S || S.state !== 'play' || S.Q || S.res || !S.hero || S.hero.hp <= 0) return false;
    if (kind === 'hp') { startQuestion(S, nearestEnemy(S, 80, false), true); if (S.Q) S.Q.reward = 'hp'; return true; }
    startQuestion(S, nearestEnemy(S, 80, false), true); return true;
  };
  /* ---------------- الأعداء ---------------- */
  function redEye(e) {
    try {
      const B = e.A && e.A.B; const head = B && B.head; if (!head) return;
      /* النقطة الحمراء اللي كانت بتتحط قدام وش الخصم اتشالت — كانت بتتحسب مؤثر عالق */
      e.redEye = null;
    } catch (er) { }
  }
  /* خصم مصارعة واحد بإعدادات الصعوبة (يستخدم كمان للخصوم اللي بيتوالوا) */
  async function spawnDuelEnemy(S, k, i, TUNE) {
    TUNE = TUNE || S.duelTune || {};
    let A = null; try { A = await PH4.loadHero(k); } catch (er) { A = null; }
    if (!A) { try { A = PH4.makePuppet({ h: 1.9, shirt: '#2b2b3a', pants: '#1c1c26', skin: '#d8b08a' }); } catch (er) { } }
    const slot = Math.abs(i || 0) % 6;
    const sx = slot === 0 ? 0 : (slot % 2 ? 2.2 : -2.2), sz = 4.4 - Math.floor(slot / 2) * 1.6;
    const e = makeEnemy(S, 'duelist', sx, sz, null, A);
    e.duelSlot = slot;
    e.duel = { key: k, difficulty: S.duelDiff || 'medium', useMid: true, useUlt: TUNE.ult !== false, abilityPct: TUNE.abil == null ? 1 : TUNE.abil, col: '#ff5a4a' };
    e.boss = false; e.state = 'combat'; e.active = true; e.detect = 60; e.aggro = 60;
    e.D = Object.assign({}, e.D, { hp: TUNE.hp || 480, dmg: TUNE.dmg || 14, kind: 'melee', range: 2.3, atkCd: .7, windup: .32, detect: 60 });
    e.hp = e.hpMax = e.D.hp; e.duelStats = { dodges: 0, hits: 0, abilities: [] }; e.energy = 55;
    redEye(e); S.enemies.push(e);
    return e;
  }
  /* زملاء الفريق: ذكاء بسيط — يقربوا من أقرب خصم ويضربوه */
  /* ===== ذكاء زملاء الفريق: كل واحد يختار خصمه، يلف حواليه، يبعد عن الزحمة، يتفادى، ويستخدم قدرات بطله ===== */
  const ALLY = { gap: [3.2, 5.2], ultGap: 15 };
  function allyHit(S, t, dmg, knock) { if (!t || t.hp <= 0) return; try { damageEnemy(S, t, dmg, { ally: 1, knock: knock || .25, hitstop: 0, size: .5, hitPart: 'chest', sound: 'punch', tier: 'strike' }); } catch (e) { console.warn('ally', e); } }
  function allyRelease(S, m, t, slot, mv) {
    if (!t || t.hp <= 0 || S.state !== 'play') return;
    const dmg = slot === 'ult' ? 45 : 24, alive = () => t.hp > 0 && t.A.holder.visible;
    const hand = s => { const v = boneA(m.A, s || 'R', 'hand'); return v.lengthSq() ? v : new V3(m.pos.x, m.pos.y + 1.2, m.pos.z); };
    const area = (at, R, leapDmg) => { shockwave(S, at, R, mv.col, .5, { dust: 8, cracks: 4 }); sfx(S, 'boom'); for (const e of S.enemies) if (e.active && e.hp > 0 && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) <= R) allyHit(S, e, leapDmg, .5); };
    if (mv.t === 'beam') {
      const srcs = mv.from === 'eyes' ? [() => { const v = new V3(); const b = m.A.B && m.A.B.head; if (b) { b.updateWorldMatrix(true, false); v.setFromMatrixPosition(b.matrixWorld); } else v.set(m.pos.x, m.pos.y + 1.6, m.pos.z); return v; }] : [() => hand('L')];
      const g = new T.Group(), b = beamMesh(mv.col); g.add(b); let done = false;
      addObj(S, { m: g, t: 0, life: .6, kind: 'abeam', update() { if (!alive()) { g.visible = false; return; } setBeam(b, srcs[0](), eCenter(t), .075); if (!done && this.t > .12) { done = true; allyHit(S, t, dmg); } } });
      sfx(S, 'beam');
    } else if (mv.t === 'shot' || mv.t === 'cloud' || mv.t === 'pull') {
      const bat = (m.duel || m.kit || {}).key === 'batman'; const ball = bat ? batarangMesh() : new T.Mesh(_sphGeo, mat(mv.col, false, 1)); if (!bat) ball.scale.setScalar(mv.size || .3); ball.position.copy(hand('R')); let done = false;
      addObj(S, { m: ball, t: 0, life: 1.4, kind: 'ashot', update(dt) {
        if (done || !alive()) { ball.visible = false; return; }
        if (bat) ball.rotation.y += dt * 22; const to = eCenter(t).sub(ball.position), d = to.length(); if (d < .6) { done = true; ball.visible = false; spawnFx(S, 'flash', eCenter(t), .22, mv.col, 1); allyHit(S, t, dmg, .5);
          if (mv.t === 'pull') { const dx = m.pos.x - t.pos.x, dz = m.pos.z - t.pos.z, l = Math.hypot(dx, dz) || 1, k = Math.max(0, l - 2); t.pos.x += dx / l * k * .7; t.pos.z += dz / l * k * .7; } return; }
        ball.position.addScaledVector(to.normalize(), Math.min(d, 16 * dt));
      } });
      if (mv.t === 'pull' || mv.web) strand(S, () => hand('R'), () => ball.position.clone(), mv.col, .45, .03, { sag: .4 });
      sfx(S, 'whoosh');
    } else if (mv.t === 'slam') { const at = m.pos.clone(); at.y = S.ground; area(at, Math.min(5, mv.R || 4.5), dmg); }
    else if (mv.t === 'leap') {
      const a = m.pos.clone(), b = t.pos.clone(); m.flyT = .55;
      addObj(S, { m: new T.Group(), t: 0, life: .65, kind: 'watch', update() { const q = clamp(this.t / .5, 0, 1); m.pos.x = lerp(a.x, b.x - Math.sin(m.yaw) * 1.4, q); m.pos.z = lerp(a.z, b.z - Math.cos(m.yaw) * 1.4, q); m.pos.y = a.y + Math.sin(q * PI) * 2.6; if (q >= 1 && !this.hit) { this.hit = 1; m.pos.y = a.y; const at = b.clone(); at.y = S.ground; area(at, Math.min(4.5, mv.R || 4), dmg); } } });
    } else {   /* اندفاع / انتقال خاطف: يظهر ورا الخصم ويضرب */
      const from = new V3(m.pos.x, m.pos.y + 1, m.pos.z); spawnFx(S, 'flash', from, .2, mv.col, 1);
      const sa = t.yaw + PI + (Math.random() - .5); m.pos.x = clamp(t.pos.x + Math.sin(sa) * 1.6, S.B.x0 + .5, S.B.x1 - .5); m.pos.z = clamp(t.pos.z + Math.cos(sa) * 1.6, S.B.z0 + .5, S.B.z1 - .5);
      spawnFx(S, 'flash', new V3(m.pos.x, m.pos.y + 1, m.pos.z), .25, mv.col, 1.2); sfx(S, 'whoosh'); m.strikeT = .3; m.hitDone = 1; allyHit(S, t, dmg, .6);
    }
  }
  function updateMates(S, dt) {
    const ms = S.mates; if (!ms || !ms.length || S.state !== 'play') return;
    const H = S.hero, B = S.B, foes = (S.enemies || []).filter(e => e.active && e.hp > 0 && e.A.holder.visible);
    const mine = nearestEnemy(S, 80, false);
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i], p = m.A.p;
      if (m.hp == null) m.hp = m.hpMax = S.hero.hpMax;
      if (m.dead) {   /* الجثة تفضل في الحلبة */
        m.dead = Math.min(1, m.dead + dt * (PH4.clipsOn && window.__PH4_CLIPS ? .48 : 1.6)); p.dead = m.dead; p.spd = 0; p.act = null; try { PH4.applyPose(m.A); } catch (er) { } continue; }
      if (m.flinch > 0) { m.flinch -= dt; if (!m.cast) { p.spd = 0; p.act = 'hit'; p.actT = clamp(1 - m.flinch / .22, 0, 1); try { PH4.applyPose(m.A); } catch (er) { } continue; } }
      if (m.side == null) { m.side = i % 2 ? 1 : -1; m.orb = (i + 1) * 2.1; m.castAt = S.t + 1.8 + i * 1.3; m.ultAt = S.t + 9 + i * 3; m.think = 0; m.atkCd = .4 + i * .3; }
      let spd = 0;
      if (S.Q || S.res || !foes.length) { p.spd = 0; p.act = null; m.cast = null; try { PH4.applyPose(m.A); } catch (er) { } continue; }
      m.think -= dt;
      if (!m.tg || m.tg.hp <= 0 || !m.tg.active || m.think <= 0) {
        m.think = 1.4 + Math.random() * 1.2; let best = null, bs = 1e9;
        for (const e of foes) { let sc = Math.hypot(e.pos.x - m.pos.x, e.pos.z - m.pos.z); for (const o of ms) if (o !== m && o.tg === e) sc += 7; if (e === mine && foes.length > 1) sc += 5; if (e.tgt === m) sc -= 4; if (sc < bs) { bs = sc; best = e; } }
        m.tg = best;
      }
      const t = m.tg, dx = t.pos.x - m.pos.x, dz = t.pos.z - m.pos.z, d = Math.hypot(dx, dz) || 1;
      let want = Math.atan2(dx, dz);
      if (m.flyT > 0) { m.flyT -= dt; p.act = 'smash'; p.actT = .6; }
      else if (m.cast) {
        const c = m.cast; c.t += dt; p.act = c.mv.pose; p.actT = clamp(c.t / c.wind, 0, 1);
        if (c.t >= c.wind) { m.cast = null; p.actT = 1; try { allyRelease(S, m, t, c.slot, c.mv); } catch (er) { console.warn('ally ability', er); } }
      } else if (m.dodgeT > 0) {
        m.dodgeT -= dt; m.pos.x += -dz / d * m.side * 7 * dt; m.pos.z += dx / d * m.side * 7 * dt; spd = 1.5; p.act = null;
      } else {
        if (t.cast && d < 7 && m.saw !== t.cast) { m.saw = t.cast; if (Math.random() < .55) { m.dodgeT = .3; m.side = -m.side; } }
        if (S.t >= m.castAt && d < 13 && m.strikeT <= 0) {
          const k = m.key, set = DUEL_MOVES[k] || DUEL_MOVES_DEF; let slot;
          if (S.t >= m.ultAt) { slot = 'ult'; m.ultAt = S.t + ALLY.ultGap; } else { const pool = ['mid', 's2', 's3'].filter(x => x !== m.lastSlot); slot = pool[Math.floor(Math.random() * pool.length)]; }
          m.lastSlot = slot; m.castAt = S.t + rnd(ALLY.gap[0], ALLY.gap[1]); m.cast = { t: 0, wind: slot === 'ult' ? .75 : .45, mv: set[slot], slot };
          spawnFx(S, 'flash', new V3(m.pos.x, m.pos.y + 1, m.pos.z), m.cast.wind, set[slot].col, 1.1);
        }
        if (m.strikeT > 0) {
          m.strikeT -= dt; p.actT = clamp(1 - m.strikeT / .34, 0, 1);
          if (m.strikeT < .17 && !m.hitDone) { m.hitDone = 1; if (d < 2.7) allyHit(S, t, 16 + Math.round(Math.random() * 10)); }
        } else {
          p.act = null; m.orb += m.side * dt * .8;
          const gx = t.pos.x + Math.sin(m.orb) * 1.9, gz = t.pos.z + Math.cos(m.orb) * 1.9, gd = Math.hypot(gx - m.pos.x, gz - m.pos.z);
          if (gd > .25) { const v = d > 4 ? 5.2 : 2.6, st = Math.min(gd, v * dt); m.pos.x += (gx - m.pos.x) / gd * st; m.pos.z += (gz - m.pos.z) / gd * st; spd = d > 4 ? 1.2 : .7; if (d > 4) want = Math.atan2(gx - m.pos.x, gz - m.pos.z); }
          m.atkCd -= dt;
          if (m.atkCd <= 0 && d < 2.6) { m.atkCd = .9 + Math.random() * 1.1; m.strikeT = .34; m.hitDone = 0; p.act = ['punch', 'punch', 'kick'][Math.floor(Math.random() * 3)]; p.actT = 0; }
        }
      }
      /* ما يلزقوش في بعض ولا في البطل، وما يقفوش قدام الكاميرا */
      const push = (ox, oz, min) => { const ax = m.pos.x - ox, az = m.pos.z - oz, l = Math.hypot(ax, az); if (l < min) { const u = l > .01 ? (min - l) / l : 0, s = Math.min(1, dt * 10); if (l > .01) { m.pos.x += ax * u * s; m.pos.z += az * u * s; } else m.pos.x += m.side * min * s; } };
      for (const o of ms) if (o !== m && !o.dead) push(o.pos.x, o.pos.z, 2.2);
      push(H.pos.x, H.pos.z, 1.8);
      for (const e of foes) push(e.pos.x, e.pos.z, 1.2);
      const cp = S.camera && S.camera.position; if (cp) { push(cp.x, cp.z, 3.2); push((cp.x + H.pos.x) / 2, (cp.z + H.pos.z) / 2, 2.2); }
      m.pos.x = clamp(m.pos.x, B.x0 + .4, B.x1 - .4); m.pos.z = clamp(m.pos.z, B.z0 + .4, B.z1 - .4);
      m.yaw = ang(m.yaw, want, 1 - Math.exp(-12 * dt)); m.A.holder.rotation.y = m.yaw;
      p.spd = spd; if (spd) p.ph = (p.ph || 0) + dt * 9;
      try { PH4.applyPose(m.A); } catch (er) { }
    }
  }
  PH4._updateMates = updateMates;
  /* ===== نظام المعركة: كل خصم يختار هدفه من فريقك (انت أو زمايلك) بالعدل ===== */
  const fUp = (S, f) => !!f && (f === S.hero ? f.hp > 0 : (f.hp > 0 && !f.dead));
  const friends = S => [S.hero].concat(S.mates || []).filter(f => fUp(S, f));
  function pickFoeTarget(S, e) {
    const list = friends(S); if (!list.length) return S.hero;
    if (fUp(S, e.tgt) && S.t < (e.tgtAt || 0)) return e.tgt;
    const foes = S.enemies.filter(o => o.duel && o !== e && o.hp > 0);
    let best = null, bs = 1e9;
    for (const f of list) {
      let sc = Math.random() * 3 + Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z);
      for (const o of foes) if (o.tgt === f) sc += 20;          /* متكدّسوش على واحد والباقي واقف */
      if (f === e.tgt) sc += (!foes.length && list.length > 1) ? 30 : -1.5;   /* خصم لوحده ضد فريق: يلف عليكم كلكم */
      if (sc < bs) { bs = sc; best = f; }
    }
    e.tgtAt = S.t + rnd(2.6, 4.2); return (e.tgt = best);
  }
  function hurtFriend(S, e, f, dmg) {
    if (f === S.hero) { const old = e.D.dmg; if (dmg != null) e.D.dmg = dmg; try { damagePlayer(S, e); if (dmg != null) floatText(S, '-' + dmg, 'dmg'); } finally { e.D.dmg = old; } return; }
    if (!fUp(S, f) || f.dodgeT > 0) return;
    f.hp = Math.max(0, f.hp - Math.round((dmg != null ? dmg : (e.D.dmg || 14)) * (BAL.enemyDmgK || 1)));
    f.flinch = .22; spawnFx(S, 'flash', new V3(f.pos.x, f.pos.y + 1.2, f.pos.z), .18, '#ffb0a0', .8); AU.on && PH4._auBurst('hit');
    if (f.hp <= 0) { f.dead = .001; f.cast = null; f.strikeT = 0; flashMsg(S, '✖ ' + ((PH4.HERO[f.key] || {}).n || 'زميلك') + ' وقع!'); }
  }
  PH4._friends = friends;
  /* زعيم المغامرة: يستخدم قدرات شخصيته (نفس طقم المصارعة) */
  function bossSkill(S, e, dt, H, dx, dz, dist, frozen, p) {
    if (e.backT > 0) { e.backT -= dt; const B = S.B, d = dist || 1; e.pos.x = clamp(e.pos.x - dx / d * 11 * dt, B.x0 + .4, B.x1 - .4); e.pos.z = clamp(e.pos.z - dz / d * 11 * dt, B.z0 + .4, B.z1 - .4); p.act = null; return true; }
    if (e.cast) {
      if (frozen) return true;
      const c = e.cast; c.t += dt; p.act = c.mv.pose; p.actT = clamp(c.t / c.wind, 0, 1); e.yaw = Math.atan2(dx, dz);
      if (c.t >= c.wind) { e.cast = null; p.actT = 1; try { duelRelease(S, e, c); } catch (er) { console.warn('boss ability', er); } }
      return true;
    }
    if (!e.kit) { const k = S.map.story && S.map.story.villain; if (!DUEL_MOVES[k]) return false; e.kit = { key: k }; e.castAt = S.t + 3; }
    const L = DUEL_LEVEL.medium;
    if (!frozen && S.t >= e.castAt && dist < 15 && e.windup == null && H.hp > 0) { e.tgt = H; duelCast(S, e, L, dist); return true; }
    return false;
  }
  /* ===== ذكاء خصم المصارعة: يقرب، يحافظ على المدى، يتفادى الـwindup، يهجم بعد ضربة البطل، يستخدم قدراته ===== */
  function duelAI(S, e, dt, H, dx, dz, dist, frozen, p) {
    if (frozen) return 0;
    const D = e.duel; let ux = dx / (dist || 1), uz = dz / (dist || 1);
    if (window.PHX && dist > 2.2) { const nv = PHX.steer(S, e, S.hero.pos); if (nv) { ux = nv.ux; uz = nv.uz; } }   /* يلفّ حوالين الحاجز */
    e.energy = Math.min(100, (e.energy == null ? 55 : e.energy) + dt * 5.5);
    const st = e.duelStats || (e.duelStats = { dodges: 0, hits: 0, abilities: [] });
    if (e.backT > 0) {   /* قفزة لورا قبل القدرة علشان اللاعب يشوفها جاية */
      e.backT -= dt; const B = S.B;
      e.pos.x = clamp(e.pos.x - ux * 11 * dt, B.x0 + .4, B.x1 - .4); e.pos.z = clamp(e.pos.z - uz * 11 * dt, B.z0 + .4, B.z1 - .4);
      p.act = null; e.yaw = Math.atan2(dx, dz); return 1.5;
    }
    if (e.cast) {
      const c = e.cast; c.t += dt; p.act = c.mv.pose; p.actT = clamp(c.t / c.wind, 0, 1); e.yaw = Math.atan2(dx, dz);
      if (c.t >= c.wind) { e.cast = null; p.actT = 1; try { duelRelease(S, e, c); } catch (er) { console.warn('duel ability', er); } }
      return 0;
    }
    if (airborne(S, H)) {   /* مش طايله باليد: يستنى ويحدف عليه */
      const L0 = DUEL_LEVEL[D.difficulty] || DUEL_LEVEL.medium; e.windup = null; e.atkCd = .5; e.dodgeT = 0;
      if (e.castAt == null) e.castAt = S.t + L0.first;
      if (e.throwAt == null) e.throwAt = S.t + 1.2;
      if (S.t >= e.throwAt && fUp(S, H)) { e.throwAt = S.t + (D.difficulty === 'easy' ? 4 : D.difficulty === 'hard' ? 1.6 : 2.5) + Math.random(); p.act = 'shoot'; p.actT = 1; try { duelRelease(S, e, { mv: DM('shot', { n: 1, col: '#d9b27a', size: .22, fast: 1 }), dmg: Math.round(L0.dmg * .6) }); } catch (er) { } }
      if (S.t >= e.castAt && S.t >= (S.duelCastLock || 0) && fUp(S, H)) duelCast(S, e, L0, dist);
      if (dist > 8) { e.pos.x += ux * 3.5 * dt; e.pos.z += uz * 3.5 * dt; return 1; }
      return 0;
    }
    /* تفادي رد فعل على بداية ضربة البطل */
    if (e.dodgeT > 0) {
      e.dodgeT -= dt; const dd = e.dodgeDir || { x: 0, z: 1 };
      e.pos.x += dd.x * 8.2 * dt; e.pos.z += dd.z * 8.2 * dt;
      p.act = 'hit'; p.actT = .3; return 1.5;
    }
    const mine = H === S.hero;   /* H هنا هو هدف الخصم الحالي */
    const swing = mine ? (H.strikeT >= 0 && H.strikeDur && H.strikeT < H.strikeDur * .8) : H.strikeT > .17;
    if (swing && dist < 3.1 && S.t > (e.dodgeCd || 0)) {
      const side = Math.random() < .6 ? 1 : -1;
      let vx2 = -uz * side - ux * .45, vz2 = ux * side - uz * .45;
      const L2 = Math.hypot(vx2, vz2) || 1; e.dodgeDir = { x: vx2 / L2, z: vz2 / L2 };
      e.dodgeT = .28; e.dodgeCd = S.t + 1.7; e.atkCd = 0; st.dodges++; floatText(S, 'تفادى!', 'miss');
      return 1.5;
    }
    /* حافظ على مسافة الضربة */
    const want = 1.4; let spd = 0;
    if (dist > want + .3) { const v = 3.9; e.pos.x += ux * v * dt; e.pos.z += uz * v * dt; spd = 1.1; }
    else if (dist < want - .35) { const v = 2.7; e.pos.x -= ux * v * dt; e.pos.z -= uz * v * dt; spd = .8; }
    /* ضربة في الـwindup */
    if (e.windup != null) {
      e.windup -= dt; p.act = e.mv || 'stab'; p.actT = clamp(1 - e.windup / (e.D.windup || .5), 0, .95);
      if (e.windup < .22 && dist > 1.1 && dist < 2.85) { const st2 = Math.min(dist - 1.1, 8 * dt); e.pos.x += ux * st2; e.pos.z += uz * st2; }
      if (e.windup <= 0) {
        e.windup = null; p.actT = 1; e.atkCd = .5; st.sw = (st.sw||0)+1; st.lastD = +dist.toFixed(2);
        if (dist < 2.85 && !(H.dodgeT > 0) && Math.abs(H.pos.y - e.pos.y) < 2.4) { hurtFriend(S, e, H); st.hits++; }
        else floatText(S, 'أخطأك', 'miss');
      }
      return spd;
    }
    const exposed = !mine || !(H.strikeT >= 0 && H.strikeDur && H.strikeT < H.strikeDur * .55);
    if (e.atkCd <= 0 && exposed && dist < 2.75) { e.mv = Math.random() < .5 ? 'jab' : 'stab'; e.windup = (e.D.windup || .32); e.atkCd = 999; st.st = (st.st||0)+1; return spd; }
    e.atkCd -= dt;
    /* القدرات: نفس طقم البطل (٤ مهارات) بنسبة استخدام حسب الصعوبة */
    const L = DUEL_LEVEL[D.difficulty] || DUEL_LEVEL.medium;
    if (e.castAt == null) e.castAt = S.t + L.first;
    if (S.t >= e.castAt && S.t >= (S.duelCastLock || 0) && dist < 15 && e.windup == null && fUp(S, H)) duelCast(S, e, L, dist);
    return spd;
  }
  PH4.duelStats = function () {
    const S = PH4.session(); if (!S || !S.duelOn) return null;
    const es = (S.enemies || []).filter(e => e.duel);
    return { hero: { hp: Math.round(S.hero.hp), hpMax: S.hero.hpMax }, enemies: es.map(e => ({ key: e.duel.key, hp: Math.round(e.hp), hpMax: e.hpMax, ...(e.duelStats || {}) })), state: S.state };
  };
  /* وقعة الخصم المهزوم (فيزياء لو متاحة، وإلا الحركة) — بتشتغل كمان بعد نهاية الجولة */
  /* الجثة بعد ما تستقر بتتحوّل لمجسم ثابت (زي أسلوب ألعاب العالم المفتوح): نفس الشكل، من غير عضم ولا حركة ولا حساب كل فريم */
  function freezeCorpse(e) {
    e._frozen = 1; const h = e.A.holder, list = [];
    h.traverse(o => { if (o.isMesh) o.castShadow = false; if (o.isSkinnedMesh && o.visible && o.geometry.attributes.position.count < 60000) list.push(o); });
    h.updateMatrixWorld(true); list.forEach(o => o.skeleton.update()); e._bake = list;
  }
  function bakeOne(e) {   /* جزء واحد في الفريم عشان ما يحصلش تهنيجة */
    const o = e._bake.shift();
    try {
      const src = o.geometry, n = src.attributes.position.count, pos = new Float32Array(n * 3), v = new T.Vector3();
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i); o.applyBoneTransform(i, v); v.toArray(pos, i * 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); for (const k of ['uv', 'uv1', 'color']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]);
      if (src.index) g.setIndex(src.index); src.groups.forEach(q => g.addGroup(q.start, q.count, q.materialIndex)); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new T.Mesh(g, o.material); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.renderOrder = o.renderOrder; m.receiveShadow = o.receiveShadow; m.name = o.name;
      o.parent.add(m); o.parent.remove(o); m.updateMatrixWorld(true);
    } catch (er) { console.warn('bake', er); }
    if (!e._bake.length) e.A.holder.traverse(q => { q.matrixAutoUpdate = false; q.matrixWorldAutoUpdate = false; });   /* ثابتة: من غير أي حساب */
  }
  function corpseTick(S, e, dt) {
    if (e._frozen) { if (e._bake && e._bake.length) bakeOne(e); return; } const A = e.A, p = A.p, H = S.hero;
        if (e.rag === undefined) { const bx = e.pos.x - H.pos.x, bz = e.pos.z - H.pos.z, bl = Math.hypot(bx, bz) || 1; e.rag = (window.PHX && !e.thr && PHX.ragdoll(S, A, { x: bx / bl, z: bz / bl }, e.boss ? 1.5 : 1)) || null; if (e.rag) e.deadFor = 0; window.PHX && PHX.debris(S, e.pos, 6, 1); }
        if (e.rag) { e.dead = Math.min(1, e.dead + dt); p.spd = 0; p.act = null; if ((e.deadFor += dt) > 4) { freezeCorpse(e); } return; }
        if (e.dead >= 1 && (e.deadFor = (e.deadFor || 0) + dt) > 4 && !e.thr) { freezeCorpse(e); return; } const CK = PH4.clipsOn && window.__PH4_CLIPS; if (CK && !(e.dead > 0)) { const bx = Math.sin(e.yaw), bz = Math.cos(e.yaw); p.deathBack = ((H.pos.x - e.pos.x) * bx + (H.pos.z - e.pos.z) * bz) < 0; } e.dead = Math.min(1, e.dead + dt * (CK ? .48 : 1.6)); p.dead = CK ? e.dead : sstep(e.dead); p.spd = 0; p.act = null; A.holder.rotation.y = e.yaw; PH4.applyPose(A); 
  }
  function updateEnemies(S, dt) {
    const H = S.hero;
    for (const e of S.enemies) {
      if (!e.active || !e.A.holder.visible) continue; const A = e.A, p = A.p;
      if (e.launch) {   /* إطلاق حقيقي: سرعة أفقية ورأسية، قوس، هبوط، ثم انزلاق */
        const L = e.launch; L.t += dt;
        if (L.y == null) { L.y = e.pos.y; L.y0 = e.pos.y; }
        L.y += L.vy * dt; L.vy -= LPHYS.g * dt;
        e.pos.x += L.vx * dt; e.pos.z += L.vz * dt; e.pos.y = L.y;
        const B3 = S.B; e.pos.x = clamp(e.pos.x, B3.x0 + .4, B3.x1 - .4); e.pos.z = clamp(e.pos.z, B3.z0 + .4, B3.z1 - .4);
        if (L.t > .16 && L.y <= L.y0 + .02) {
          L.y = L.y0; e.pos.y = L.y; L.vy = 0;
          if (!L.landed) { L.landed = 1; L.vx *= .34; L.vz *= .34; S.cam.shake = Math.max(S.cam.shake, .5); spawnFx(S, 'flash', new V3(e.pos.x, S.ground + .1, e.pos.z), .3, '#e8d3ae', 1.2); AU.on && PH4._auBurst('boom'); floatText(S, 'ارتدّ!', 'info'); }
          L.vx -= L.vx * 5.2 * dt; L.vz -= L.vz * 5.2 * dt;
          if (Math.abs(L.vx) + Math.abs(L.vz) < 1.0 || L.t > 2.6) { e.launch = null; e.A.holder.rotation.x = 0; knockdownEnemy(S, e); }
        }
        p.spd = 0; p.act = null; p.air = L.landed ? 0 : 1;
        A.holder.position.copy(e.pos); A.holder.rotation.y = e.yaw;
        A.holder.rotation.x = L.landed ? 0 : -clamp(L.t * 2.8, 0, 1.1);   /* دوران الجسم في الهواء */
        if (A.shadow) { A.shadow.position.y = (L.y0 - L.y) + .03; A.shadow.scale.setScalar(clamp(1 - Math.max(0, L.y - L.y0) * .22, .45, 1)); }
        PH4.applyPose(A);
        A.holder.position.y = L.y;   /* ارتفاع الطيران بعد الوضعية: لا يُدهس */
        continue;
      }
      if (e.hitT > 0) {   /* رد فعل الإصابة: ميل بحسب اتجاه الضربة، ويقطع استعداد العدو */
        e.hitT -= dt;
        p.spd = 0; p.act = 'hit'; p.actT = clamp(1 - e.hitT / (e.hitTN || .34), 0, 1);
        A.holder.position.lerp(e.pos, 1 - Math.exp(-20 * dt));   /* الارتداد يظهر وقت الإصابة كانزلاق، بدل ما الخصم يقف مكانه وبعدين يقفز */
        A.holder.rotation.y = e.yaw; PH4.applyPose(A);
        const hd = e.hitDir || { x: 0, z: 1 }, fwx = Math.sin(e.yaw), fwz = Math.cos(e.yaw);
        const fwd = hd.x * fwx + hd.z * fwz;               /* +1 من الأمام · -1 من الخلف */
        const side = hd.x * fwz - hd.z * fwx;
        const u = 1 - clamp(e.hitT / (e.hitTN || .34), 0, 1), k = u < .18 ? u / .18 : Math.pow(1 - (u - .18) / .82, 1.6);   /* صدمة سريعة ثم رجوع */
        if (A.tilt) { A.tilt.rotation.x += -fwd * .55 * k; A.tilt.rotation.z += -side * .36 * k; }
        else if (A.body) { A.body.rotation.x = -fwd * .26 * k; A.body.rotation.z = side * .22 * k; }
        continue;
      } else if (A.body && (A.body.rotation.x || A.body.rotation.z)) { A.body.rotation.x *= .75; A.body.rotation.z *= .75; if (Math.abs(A.body.rotation.x) < .003) { A.body.rotation.x = 0; A.body.rotation.z = 0; } }
      if (e.thr && e.hp > 0 && goreThrowUpdate(S, e, dt)) { PH4.applyPose(A); continue; }
      if (e.hp <= 0) { corpseTick(S, e, dt); continue; }
      if (e.downT > 0) {   /* ساقط ← ثبات ← نهوض: لا هجوم ولا حركة، ومناعة أثناء النهوض */
        e.downT -= dt; e.invT = Math.max(0, e.invT - dt); p.spd = 0; p.act = null;
        A.holder.rotation.y = e.yaw; if (A.shadow) A.shadow.position.y = .03;
        A.holder.position.lerp(e.pos, 1 - Math.exp(-20 * dt)); PH4.applyPose(A); continue;
      }
      e.t += dt; const dx = H.pos.x - e.pos.x, dz = H.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
      /* v6-3d: حالات العدو — خامل ← تنبيه ← قتال */
      const frozen = !!(S.Q || S.res);   /* تجميد الهجمات أثناء سؤال — لا إصابة وأنت تجيب */
      let spd = 0;
      /* حالات سلوك إضافية: ارتباك بعد التجميد، انسحاب عند ضعف الصحة، واستسلام قرب النهاية (الأعداء العاديون فقط) */
      if (!e.boss && !e.duel && e.state === 'combat' && !e.mood) {
        e._hp0 = e._hp0 || e.hp; const r = e.hp / e._hp0; const idx = S.enemies.indexOf(e);
        if (e.stunT > 0) e._stunMax = Math.max(e._stunMax || 0, e.stunT);
        else if (e._stunMax > 1.1) { e._stunMax = 0; e.mood = { k: 'confuse', t: 1.5 }; e.windup = null; floatText(S, '؟', 'miss'); }
        else if (r < .2 && !e.didSur && idx % 2 === 0) { e.didSur = true; e.mood = { k: 'surrender', t: 3 }; e.windup = null; floatText(S, 'استسلام', 'miss'); }
        else if (r < .45 && !e.didRet) { e.didRet = true; e.mood = { k: 'retreat', t: 2.2 }; e.windup = null; floatText(S, 'ينسحب', 'miss'); }
      }
      if (e.stunT > 0) {
        e.stunT -= dt; spd = 0; p.act = 'hit'; p.actT = clamp((e.stunT % .9) / .9 + .1, .1, 1);
      } else if (e.mood && e.mood.t > 0) {
        const M = e.mood; M.t -= dt; const slowM = e.slowT > 0 ? .5 : 1;
        if (M.k === 'retreat') { e.yaw = ang(e.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-8 * dt)); const v = 3.3 * slowM; e.pos.x -= dx / (dist || 1) * v * dt; e.pos.z -= dz / (dist || 1) * v * dt; spd = 1; p.act = null; }
        else if (M.k === 'surrender') { e.yaw = ang(e.yaw, Math.atan2(dx, dz), 1 - Math.exp(-6 * dt)); spd = 0; p.act = 'surrender'; p.actT = 1; }
        else { e.cdir = (e.cdir == null ? e.yaw : e.cdir) + Math.sin(e.t * 3.1) * dt * 5; e.yaw = ang(e.yaw, e.cdir, 1 - Math.exp(-6 * dt)); e.pos.x += Math.sin(e.cdir) * 1.3 * dt; e.pos.z += Math.cos(e.cdir) * 1.3 * dt; spd = .5; p.act = 'hit'; p.actT = .35 + (Math.sin(e.t * 7) + 1) * .15; }
        if (M.t <= 0) { e.mood = null; e.atkCd = rnd(.7, 1.3); e.fireT = rnd(1, 1.8); e.windup = null; }
      } else if (e.state === 'idle') {
        if (dist < (e.detect || 15) && H.hp > 0) {
          e.state = 'alert'; e.alertT = .95; spawnAlert(S, e); AU.on && PH4._auBurst('tick');
          if (e.D.leader) for (const o of S.enemies) { if (o !== e && o.active && o.state === 'idle' && o.hp > 0) { const d2 = Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z); if (d2 < 14) { o.state = 'alert'; o.alertT = 1.25; spawnAlert(S, o); } } }
        }
        if (dist < 30) e.yaw = ang(e.yaw, Math.atan2(dx, dz), 1 - Math.exp(-3 * dt)); else e.yaw += Math.sin(e.t * .4) * dt * .3;
        spd = e.boss ? 0 : (Math.sin(e.t * .7) > .85 ? .25 : 0);
        p.act = e.boss ? (((Math.floor(e.t * .5) % 2) === 0) ? 'laugh' : null) : null; if (e.boss) p.actT = 1;
      } else if (e.state === 'alert') {
        e.yaw = ang(e.yaw, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt)); spd = 0;
        e.alertT -= dt; if (e.alertT <= 0) { e.state = 'combat'; e.atkCd = rnd(.4, 1.1); e.fireT = rnd(.8, 1.6); }
      } else { /* combat */
        const slow = e.slowT > 0 ? .38 : 1;
        const aim = e.duel && fUp(S, e.tgt) ? e.tgt.pos : H.pos;
        e.yaw = ang(e.yaw, Math.atan2(aim.x - e.pos.x, aim.z - e.pos.z), 1 - Math.exp(-10 * dt));
        if (e.duel) { const T0 = pickFoeTarget(S, e), tx = T0.pos.x - e.pos.x, tz = T0.pos.z - e.pos.z; spd = duelAI(S, e, dt, T0, tx, tz, Math.hypot(tx, tz), frozen, p); }
        else if (e.boss && bossSkill(S, e, dt, H, dx, dz, dist, frozen, p)) { spd = 0; }
        else if (e.D.kind === 'melee') {
          const reach = e.D.range || 2.3;
          if (e.windup != null) {
            if (!frozen) e.windup -= dt;
            p.act = e.mv || 'stab'; p.hand = e.mv === 'jab' ? 'L' : null; p.actT = clamp(1 - e.windup / (e.D.windup || .6), 0, .95);
            if (!frozen && e.windup < .25 && dist > 1.15 && dist < reach + .4) { const st2 = Math.min(dist - 1.15, 7 * dt); e.pos.x += dx / dist * st2; e.pos.z += dz / dist * st2; }
            if (e.windup <= 0) { e.windup = null; p.actT = 1; e.atkCd = e.D.atkCd || 1.5;
              if (dist < reach + .12 && Math.abs(H.pos.y - e.pos.y) < 2.4 && !(H.dodgeT > 0)) { if (H.mode === 'fly' && H.pos.y - e.pos.y > 2.6) floatText(S, 'خارج المتناول', 'miss'); else damagePlayer(S, e); } else floatText(S, 'أخطأك', 'miss'); }
          } else if (dist > reach) {
            const v = (frozen ? 0 : (dist > 6 ? 4.6 : 3.1)) * slow; if (v > 0) { const nv = window.PHX && PHX.steer(S, e, H.pos); e.pos.x += (nv ? nv.ux : dx / dist) * v * dt; e.pos.z += (nv ? nv.uz : dz / dist) * v * dt; spd = clamp(v / 3, .4, 1.5); }
          } else if (!frozen) {
            e.atkCd = (e.atkCd == null ? rnd(.4, 1.1) : e.atkCd - dt);
            p.act = 'guard'; p.actT = 1; p.hand = null;
            if (e.atkCd <= 0 && (S.enemies.filter(o => o !== e && o.windup != null && o.hp > 0 && o.D.kind === 'melee').length >= BAL.maxAttackers || S.t - (S._lastAtk || -9) < BAL.atkGap * .5)) e.atkCd = rnd(.3, .7);
            if (e.atkCd <= 0) { S._lastAtk = S.t; e.mv = e.D.leader ? 'smash' : (Math.random() < .4 ? 'jab' : 'stab'); e.windup = (e.D.windup || .6) * (e.mv === 'jab' ? .8 : 1); e.atkCd = 999; spawnFx(S, 'flash', new V3(e.pos.x, e.pos.y + 1.5, e.pos.z), .14, '#ffe08a', .45); }
          }
        } else {
          const want = 8.5;
          if (!frozen) {
            if (dist > want + 1) { const v = 3.4 * slow; e.pos.x += dx / dist * v * dt; e.pos.z += dz / dist * v * dt; spd = .6; }
            else if (dist < 5.5) { const v = 2.4 * slow; e.pos.x -= dx / dist * v * dt; e.pos.z -= dz / dist * v * dt; spd = .4; }
          }
          if (e.windup != null) {
            if (!frozen) e.windup -= dt;
            p.act = 'raise'; p.aimHand = 'both'; p.actT = clamp(1 - e.windup / (e.D.raiseTime || 1.1), 0, 1);
            if (e.windup <= 0) { e.windup = null; p.act = 'shoot'; p.actT = 1;
              const a = new V3(e.pos.x, e.pos.y + 1.35, e.pos.z), b = new V3(H.pos.x, H.pos.y + H.cfg.h * .6, H.pos.z);
              spawnFx(S, 'flash', a, .12, '#ffe08a', .8); AU.on && PH4._auBurst('shot');
              fireBolt(S, e, a, b); }
          } else if (!frozen) {
            e.fireT = (e.fireT == null ? rnd(.8, 1.6) : e.fireT - dt);
            if (e.fireT <= 0 && dist < (e.D.range || 16)) { e.windup = e.D.raiseTime || 1.1; e.fireT = (e.D.fireCd || 2.7) * (e.boss ? (S.bossPace || 1) : 1); }
          }
        }
      }
      for (const o of S.enemies) { if (o === e || !o.active || o.hp <= 0) continue; const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, od = Math.hypot(ox, oz); if (od < .9 && od > .001) { e.pos.x += ox / od * (0.9 - od) * .5; e.pos.z += oz / od * (0.9 - od) * .5; } }
      const B2 = S.B; e.pos.x = clamp(e.pos.x, B2.x0, B2.x1); e.pos.z = clamp(e.pos.z, B2.z0, B2.z1); pushCover(S, e.pos, .5, true, e);
      p.spd = lerp(p.spd, spd, .2); p.ph += dt * (PH4.gait ? PH4.gait.omega((A.cfg && A.cfg.h) || (e.cfgH) || 1.8, p.spd, p.spd * 3) : 3 + 6 * p.spd); A.holder.rotation.y = e.yaw; if (A.shadow) A.shadow.position.y = .03;
      PH4.applyPose(A);
      /* حركة وقوف بسيطة: التفات الرأس وتمايل الجذع حتى لا يبدو العدو مجمّدًا */
      e._ph0 = e._ph0 == null ? Math.random() * 6.28 : e._ph0;
      if (e.state === 'idle' && !e.mood && !(e.hitT > 0)) {
        if (A.hd) A.hd.rotation.y = Math.sin(S.t * .9 + e._ph0) * .16;
        if (A.body) A.body.rotation.y = Math.sin(S.t * .55 + e._ph0 * 1.7) * .05;
      } else { if (A.hd && A.hd.rotation.y) A.hd.rotation.y *= .9; if (A.body && A.body.rotation.y) A.body.rotation.y *= .9; }
    }
  }

  /* ---------------- الأسئلة والمواجهات ---------------- */
  function nextRow(S) {
    if (!S.rows.length) return { prompt: 'لا توجد أسئلة في النطاق.', options: ['حسنًا', 'تخطي'], answerKey: 0, explanation: '' };
    if (S.ptr >= S.order.length) { S.order = S.rows.map((_, i) => i); for (let i = S.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [S.order[i], S.order[j]] = [S.order[j], S.order[i]]; } S.ptr = 0; }
    return S.rows[S.order[S.ptr++]];
  }
  function updateEncounter(S, dt) {
    if (S.hero.hp <= 0) return;
    if (S.res) { runRes(S, dt); return; }
    if (S.Q && S.Q.keep) { S.hold -= dt; if (S.hold <= 0) { S.Q = null; S.face = null; $('#ph4q', S.root).style.display = 'none'; } return; }
    if (S.Q) { runQ(S, dt); return; }
    if (S.hold > 0) { S.hold -= dt; return; }
    const H = S.hero;
    /* أول سؤال عند بدء الاشتباك الفعلي */
    let best = null, bd = 1e9;
    for (const e of S.enemies) { if (!e.active || e.hp <= 0 || !e.A.holder.visible) continue; if (e.boss && !S.bossOn) continue; if (e.state !== 'combat' || e.qDone) continue; const d = Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z); if (d < bd) { best = e; bd = d; } }
    if (best) { best.qDone = true; }   /* لا سؤال عند الاشتباك: الضرب مباشرة بالطاقة المشحونة مسبقًا */
    /* v8: الشحن بزر «اشحن رصيدك» — لا أسئلة إجبارية متكررة؛ تنبيه فقط عند نفاد الطاقة أثناء القتال */
    const anyCombat = S.enemies.some(e => e.active && e.hp > 0 && e.state === 'combat' && (!e.boss || S.bossOn));
    if (!S.duelOn && anyCombat && H.en < 10) { S.nudgeT = (S.nudgeT || 0) + dt; if (S.nudgeT >= BAL.nudgeAfter) { S.nudgeT = 0; flashMsg(S, '⚡ طاقتك منخفضة — اضغط «اشحن رصيدك» وأجب سؤالًا'); } } else S.nudgeT = 0;
  }
  function __v6_unused_encounter(S, dt) {
    if (S.hero.hp <= 0) return;
    if (S.res) { runRes(S, dt); return; }
    if (S.Q && S.Q.keep) { S.hold -= dt; if (S.hold <= 0) { S.Q = null; S.face = null; $('#ph4q', S.root).style.display = 'none'; } return; }
    if (S.Q) { runQ(S, dt); return; }
    if (S.hold > 0) { S.hold -= dt; return; }
    const H = S.hero; let best = null, bd = 1e9;
    for (const e of S.enemies) { if (!e.active || e.hp <= 0 || !e.A.holder.visible) continue; if (e.boss && !S.bossOn) continue; const d = Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z); if (d < e.aggro && d < bd) { best = e; bd = d; } }
    if (best) startQuestion(S, best);
  }
  function startQuestion(S, e, charge) {
    const row = nextRow(S), D = e ? e.D : { time: 20, kind: 'melee' }; const total = charge ? 30 : (D && D.time ? D.time : 22);
    S.Q = { e: e || null, row, tLeft: total, total, done: false, picked: -1, charge: !!charge }; S.face = e ? e.pos.clone() : null;
    const pq = $('#ph4q', S.root); pq.style.display = 'block'; $('#ph4qt', S.root).textContent = row.prompt; $('#ph4qx', S.root).textContent = '';
    const idx = row.options.map((_, i) => i); /* ترتيب الخيارات كما هي */
    $('#ph4qo', S.root).innerHTML = idx.map(i => `<button class="ph4-o" data-i="${i}" type="button"><b>${i + 1}.</b> ${esc(row.options[i])}</button>`).join('');
    $('#ph4qo', S.root).querySelectorAll('.ph4-o').forEach(b => b.onclick = () => PH4.answer(+b.dataset.i));
    $('#ph4tm', S.root).classList.remove('late'); AU.on && PH4._auBurst('tick');
  }
  function runQ(S, dt) {
    const Q = S.Q; if (Q.done) return; Q.tLeft -= dt; const k = clamp(Q.tLeft / Q.total, 0, 1); const bar = $('#ph4tm i', S.root); bar.style.width = (k * 100).toFixed(1) + '%'; $('#ph4tm', S.root).classList.toggle('late', k < .25);
    if (Q.tLeft <= 0) { Q.done = true; resolveWrong(S, true); }
  }
  PH4.answer = function (i) {
    const S = PH4.session(); if (!S || !S.Q || S.Q.done || S.state !== 'play') return false; const Q = S.Q; if (i < 0 || i >= Q.row.options.length) return false;
    Q.done = true; Q.picked = i; const ok = i === Q.row.answerKey; const btns = $('#ph4qo', S.root).querySelectorAll('.ph4-o'); btns.forEach(b => { b.disabled = true; if (+b.dataset.i === Q.row.answerKey) b.classList.add('ok'); });
    if (!ok) btns[i] && btns[i].classList.add('no');
    const les = Q.row.lesson || Q.row.lessonId || 'درس'; const bl = S.score.byLesson[les] || (S.score.byLesson[les] = { c: 0, w: 0 });
    if (ok) { S.score.c++; bl.c++; AU.on && PH4._auBurst('ok'); resolveCorrect(S); } else { S.score.w++; bl.w++; AU.on && PH4._auBurst('bad'); resolveWrong(S, false); }
    return ok;
  };
  function showExplain(S, ok) { const Q = S.Q; if (!Q) return; const ex = Q.row.explanation ? ' ' + Q.row.explanation : ''; $('#ph4qx', S.root).textContent = (ok ? '✓ إجابة صحيحة.' : '✕ الإجابة الصحيحة: ' + Q.row.options[Q.row.answerKey] + '.') + ex; }
  function grantEnergy(S, n) { const H = S.hero; const before = H.en; H.en = clamp(H.en + n, 0, H.enMax || 100); const gain = Math.round(H.en - before); floatText(S, (gain >= 0 ? '+' : '') + gain + ' ⚡', 'energy'); AU.on && PH4._auBurst('en'); updateHudLive(S); }
  function floatText(S, txt, kind) { const host = S.root.querySelector('#ph4floats') || S.root; const f = document.createElement('div'); f.className = 'ph4-float ' + (kind || ''); f.textContent = txt; host.appendChild(f); setTimeout(() => { try { f.remove(); } catch (e) { } }, 1150); }
  function resolveCorrect(S) {
    const Q = S.Q, e = Q.e; showExplain(S, true);
    /* الإجابة الصحيحة تشحن المورد فقط: لا ضرر ولا ضربة ولا أي هجوم على الخصم */
    if (Q.reward === 'hp') { const H = S.hero, b = H.hp; H.hp = Math.min(H.hpMax, H.hp + H.hpMax * .3); window.PHX && PHX.fx(S, 'Cure1', H.pos, .5, .4); floatText(S, '+' + Math.round(H.hp - b) + ' ❤', 'energy'); updateHudLive(S); } else grantEnergy(S, BAL.chargeGain); if (e && !e.qDone) e.qDone = true;
    Q.keep = true; Q.done = true; S.hold = 1.7;
  }
  function resolveWrong(S, timeout) {
    const Q = S.Q; Q.timeout = timeout;
    try{const _r=(Q&&Q.row)||{};window.__bmRecordWrong&&window.__bmRecordWrong({q:_r.prompt||'',wrong:(_r.options&&Q.picked!=null)?_r.options[Q.picked]:'',correct:(_r.options&&_r.answerKey!=null)?_r.options[_r.answerKey]:'',e:_r.explanation||'',u:_r.unit||'مغامرة 3D',unit:_r.unit||'',subject:_r.subject||'',grade:_r.grade||window.__bmGrade||'',lesson:_r.lesson||'',lessonId:_r.lessonId||'',qid:_r.id||'',opts:_r.options,mode:window.__bmMode||'solo',at:Date.now()})}catch(_){}
    floatText(S, timeout ? 'انتهى الوقت — بدون شحن' : '✕ إجابة خاطئة — بدون شحن', 'info');
    /* الإجابة الخاطئة: المورد ما يتشحنش. مفيش ضربة ولا هجوم على البطل ولا عقاب */
    showExplain(S, false); Q.keep = true; Q.done = true; S.hold = 1.6;
  }
  function runRes(S, dt) {
    const R = S.res, e = R.e, H = S.hero, hp = H.A.p, ep = e.A.p; R.t += dt; const k = clamp(R.t / R.dur, 0, 1);
    if (R.kind === 'heroAtk') {
      const to = new V3(e.pos.x - H.pos.x, 0, e.pos.z - H.pos.z), d = to.length(); const face = Math.atan2(to.x, to.z); H.yaw = ang(H.yaw, face, 1 - Math.exp(-18 * dt));
      if (!R.ranged && d > 1.7) { const mv = Math.min(d - 1.6, dt * 26); H.pos.x += to.x / d * mv; H.pos.z += to.z / d * mv; H.A.p.spd = 1.4; H.A.p.ph += dt * 14; } else H.A.p.spd = 0;
      hp.act = R.atk === 'web' || R.atk === 'laser' || R.atk === 'blast' ? 'shoot' : (R.atk === 'smash' ? 'smash' : R.atk === 'slash' ? 'slash' : R.atk === 'claw' ? 'claw' : 'punch'); hp.actT = R.ranged ? clamp(R.t / R.dur * 1.2, 0, 1) : clamp((R.t - .1) / (R.dur - .1), 0, 1);
      H.A.holder.position.copy(H.pos); H.A.holder.rotation.y = H.yaw;
      if (!R.hit && R.t >= R.hitAt) {
        R.hit = true; const hc = new V3(H.pos.x, H.pos.y + H.cfg.h * .7, H.pos.z), ec = new V3(e.pos.x, e.pos.y + 1.2, e.pos.z);
        const col = { web: '#ffffff', laser: '#ff4040', blast: '#7fe8ff' }[R.atk]; if (R.ranged) { spawnBeam(S, hc.clone().addScaledVector(new V3(Math.sin(H.yaw), 0, Math.cos(H.yaw)), .5), ec, col, .28, .09); }
        spawnFx(S, 'flash', ec, .22, '#fff2b0', .55); S.cam.shake = .5; AU.on && PH4._auBurst('hit'); e.hp -= 1; e.flash = .3;
        if (e.hp > 0) { ep.act = 'hit'; ep.actT = 0; e.hitT = 0; } else { S.score.def++; e.dead = 0; }
        const dirKnock = to.clone().normalize(); e.knock = dirKnock;
      }
      if (e.hp > 0 && ep.act === 'hit') { e.hitT = (e.hitT || 0) + dt; ep.actT = clamp(e.hitT / .6, 0, 1); }
      if (R.hit && e.knock) { const kb = (e.hp <= 0 ? 4 : 1.8) * dt * (1 - k); e.pos.x += e.knock.x * kb; e.pos.z += e.knock.z * kb; }
      if (k >= 1) endRes(S, true);
    } else {
      /* هجوم العدو */
      const to = new V3(H.pos.x - e.pos.x, 0, H.pos.z - e.pos.z), d = to.length(); e.yaw = Math.atan2(to.x, to.z);
      if (e.D.kind === 'melee') {
        if (d > 1.6) { const mv = Math.min(d - 1.5, dt * 14); e.pos.x += to.x / d * mv; e.pos.z += to.z / d * mv; ep.spd = 1.4; ep.ph += dt * 12; } else ep.spd = 0;
        ep.act = 'stab'; ep.actT = clamp(.5 + R.t / R.dur * .5, .5, 1);
        if (!R.hit && R.t >= R.hitAt && d < 2.3) { R.hit = true; hitHero(S, e); }
        else if (!R.hit && R.t >= R.hitAt) { R.hit = true; hitHero(S, e); }
      } else {
        ep.act = R.t < .5 ? 'raise' : 'shoot'; ep.actT = R.t < .5 ? clamp(R.t / .5, 0, 1) : clamp((R.t - .5) / .5, 0, 1); ep.aimHand = 'both'; ep.spd = 0;
        if (!R.hit && R.t >= R.hitAt) { R.hit = true; const a = new V3(e.pos.x, e.pos.y + 1.35, e.pos.z), b = new V3(H.pos.x, H.pos.y + H.cfg.h * .6, H.pos.z); spawnBeam(S, a, b, '#ffd27a', .14, .035); spawnFx(S, 'flash', a, .12, '#ffe08a', .8); AU.on && PH4._auBurst('shot'); hitHero(S, e); }
      }
      e.A.holder.rotation.y = e.yaw;
      if (k >= 1) endRes(S, false);
    }
  }
  function hitHero(S, e) { damagePlayer(S, e); }
  function __v6_old_hitHero(S, e) {
    const H = S.hero; H.hp = Math.max(0, H.hp - e.D.dmg * (H.webShieldT > S.t ? .35 : 1)); H.A.p.act = 'hit'; S.flashT = 1; S.cam.shake = .8; AU.on && PH4._auBurst('hit'); S.hitT = 0; updateHudLive(S);
    if (H.hp <= 0) { S.hero.A.p.dead = 0; S.dying = 0; }
  }
  function endRes(S, heroWon) {
    const R = S.res, e = R.e; S.res = null; const Q = S.Q;
    if (S.hero.hp <= 0) { endGame(S, false); return; }
    S.hero.A.p.act = null; e.A.p.act = null;
    if (heroWon && e.hp <= 0) {
      const c = e.cluster; if (c && c.enemies.every(x => x.hp <= 0)) { c.done = true; flashMsg(S, '✔ تم تأمين: ' + c.name); }
      if (e.boss) { endGame(S, true); return; }
      checkBoss(S);
    }
    /* أبقِ نافذة الشرح لحظة ثم أغلقها (بزمن اللعبة لا بزمن الساعة) */
    S.Q.keep = true; S.Q.done = true; S.hold = 2.2;
  }
  function checkBoss(S) {
    if (S.duelOn) { if (S.enemies.every(e => e.hp <= 0) && !(S.duelQueue && S.duelQueue.length) && !S.duelPending) endGame(S, true); return; }
    if (S.bossOn) return; if (S.clusters.every(c => c.enemies.every(x => x.hp <= 0))) {
      S.bossOn = true; const b = S.boss; b.A.holder.visible = true; b.active = true; const M = S.map, ezb = M.entry ? M.entry[1] : -44; b.A.holder.position.set(0, S.ground, ezb); b.pos = b.A.holder.position; b.walkTo = new V3(0, S.ground, ezb + (M.walk || 25) * .8); flashMsg(S, S.map.story.bossIn); S.bossWalk = true; AU.on && PH4._auBurst('boom'); hudObj(S);
    }
  }
  /* مشي الجوكر لمكانه */
  const _origUpdateEnemies = updateEnemies;
  function bossWalkUpdate(S, dt) { if (!S.bossWalk) return; const b = S.boss; const dx = b.walkTo.x - b.pos.x, dz = b.walkTo.z - b.pos.z, d = Math.hypot(dx, dz); if (d > .8) { b.pos.x += dx / d * 5 * dt; b.pos.z += dz / d * 5 * dt; b.yaw = Math.atan2(dx, dz); b.A.p.spd = .8; } else { S.bossWalk = false; b.A.p.spd = 0; } }

  /* ---------------- نهاية اللعبة ---------------- */
  function endGame(S, win) {
    if (S.state === 'end') return; S.state = 'end'; try { if (S.duelTimer) { clearInterval(S.duelTimer); S.duelTimer = null; } } catch (e) { } S.Q = null; try { const hh = S.hero; if (win && hh && hh.hp > 0 && /^(salah|qutuz|baybars|mehmed|osman|alparslan|tariq|tashfin)$/.test(heroKey(S))) { S.sheath = 0; hh.A.p.act = 'sheath'; hh.A.p.actT = 0; hh.A.p.spd = 0; } } catch (e) { } $('#ph4q', S.root).style.display = 'none'; AU.on && PH4._auCrowd(win ? 'cheer' : 'off'); try { heroVoice(S, win ? 'victory' : 'defeat', 1); } catch (e) { } try { if (window.Sfx || typeof Sfx !== 'undefined') { if (win) { Sfx.fx('win'); Sfx.fx('crowd'); } else Sfx.fx('lose'); } } catch (e) { }
    const sc = S.score, tot = sc.c + sc.w, acc = tot ? Math.round(sc.c / tot * 100) : 0;
    let xp = 0; try { const P = window.PH3_PROG; if (!S.duelOn && P && P.addXP) { xp = sc.c * 10 + (win ? 120 : 15); P.addXP(xp, 'مغامرة 3D'); P.mode && P.mode('story3d'); } } catch (e) { }
    const weak = Object.entries(sc.byLesson).filter(([k, v]) => v.w > 0).sort((a, b) => b[1].w - a[1].w).slice(0, 4);
    const el = $('#ph4endc', S.root);
    el.innerHTML = `<h2>${win ? '🏆 انتصرت! ' + esc(S.map.story.vname) + ' هُزم' : '💔 سقط البطل'}</h2><p>${win ? esc(S.map.story.win) : 'الأعداء تغلّبوا هذه المرة، جرّب مرة أخرى بعد مراجعة الدروس.'}</p>
<p>إجابات صحيحة: <b>${sc.c}</b> · خاطئة: <b>${sc.w}</b> · الدقة: <b>${acc}%</b> · أعداء هُزموا: <b>${sc.def}</b></p>${xp ? `<p>خبرة مكتسبة: <b>+${xp}</b></p>` : ''}
${weak.length ? '<p>دروس تحتاج مراجعة: ' + weak.map(([k, v]) => esc(k) + ' (' + v.w + ')').join('، ') + '</p>' : ''}
<div class="ph4-row"><button class="ph4-gbtn" id="ph4re">إعادة المغامرة</button><button class="ph4-gbtn" id="ph4bk" style="background:#2a3a6a;color:#fff">رجوع</button></div>`;
    if (S.duelOn) {
      $('h2', el).textContent = win ? '🏆 كسبت النزال!' : '💔 خسرت النزال';
      $('p', el).textContent = win ? 'هزمت خصمك في الحلبة.' : 'جرّب تاني.';
      $('#ph4re', el).textContent = 'إعادة النزال';
    }
    $('#ph4end', S.root).style.display = 'flex'; $('#ph4re', S.root).onclick = () => { const o = S.opts; PH4.stop(true); PH4.start(o); }; $('#ph4bk', S.root).onclick = () => PH4.stop();
    if (win) { PH4._crowdMode(S, 'cheer'); if (S.crowd) S.crowd.P.forEach(p => { p.st = 0; p.k = 1; }); }
    S.result = { win, c: sc.c, w: sc.w, acc, def: sc.def, xp };
  }

  /* ---------------- الكاميرا ---------------- */
  const _cp = new V3(), _ct = new V3();
  function cameraUpdate(S, dt) {
    const H = S.hero, cam = S.camera, C = S.cam, k = 1 - Math.exp(-14 * dt), sc = clamp(H.cfg.h / 1.8, .85, 1.7), yaw = C.yaw, pit = C.pitch;
    const F = _F.set(-Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)), R = _R.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const head = new V3(H.pos.x, H.pos.y + H.cfg.h * .92, H.pos.z); if (H.mode === 'fly' && H.A.p.flyK > .6) head.y -= H.cfg.h * .3;
    /* تثبيت الهدف: تدوير الكاميرا بسلاسة نحو العدو المثبّت، وإلا ابقِ العدو الأقرب في الإطار */
    { const L = C.lock; if (L && (L.hp <= 0 || !L.active || L.dead > .3)) C.lock = null; const tg = C.lock || null;
      if (tg && C.mode !== 'first') { const dx = tg.pos.x - H.pos.x, dz = tg.pos.z - H.pos.z; const want = Math.atan2(-dx, -dz); let df = want - C.yaw; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; C.yaw += df * (1 - Math.exp(-5 * dt)); C.pitch += ((-.12) - C.pitch) * (1 - Math.exp(-3 * dt)); } }
    /* إعادة التأطير للمهارات الكبيرة */
    { const rf = (S.sk && S.sk.last && S.t - S.sk.last.t < 1.4 && /ult|_dome|_cyclone|_leap|_sweep|_burst|_cav|_barrage|_storm|_snap|_scream|_dark|_punch/.test(S.sk.last.key)) ? 1.32 : 1; C.zoomK = (C.zoomK || 1) + (rf - (C.zoomK || 1)) * (1 - Math.exp(-3 * dt)); }
    let want = new V3(), look = new V3(); const zk = C.zoomK || 1;
    if (C.mode === 'first') { want.copy(head).addScaledVector(F, .25); look.copy(want).addScaledVector(F, 10); }
    else if (C.mode === 'third') { const d = 6.2 * sc * C.dist * zk; want.copy(head).addScaledVector(F, -d); want.y += 1.2 * sc; look.copy(head).addScaledVector(F, 4); }
    else {
      /* منظور الكتف: 4.2–5 م خلف البطل وارتفاع فوق رأسه، والمحور بميل ١٢° لأسفل فيقع البطل في الثلث السفلي.
         تقريب خفيف عند تلقي الضرر، ونقطة النظر تقع بين البطل والعدو المثبّت. */
      const dmgZoom = 1 - .09 * clamp((S.cam.dmgT || 0) / .22, 0, 1);
      const d = clamp(4.6 * sc, 4.2, 5.0) * C.dist * zk * dmgZoom;
      _camB.set(Math.sin(yaw), 0, Math.cos(yaw));
      want.copy(head).addScaledVector(_camB, d).addScaledVector(R, .55 * sc);
      want.y = head.y + 1.3 * sc;
      look.copy(want).addScaledVector(F, 9);
      const L = C.lock;
      if (L && L.hp > 0 && L.active && L.A && L.A.holder.visible) {
        const ec = new V3(L.pos.x, L.pos.y + (L.cfgH || 1.8) * .6, L.pos.z);
        const fwx = -Math.sin(yaw), fwz = -Math.cos(yaw), dx2 = ec.x - head.x, dz2 = ec.z - head.z, dl = Math.hypot(dx2, dz2) || 1;
        if ((fwx * dx2 + fwz * dz2) / dl > .15) look.lerp(ec, .42);   /* الهدف بين البطل والعدو */
      }
    }
    /* إبقاء البطل والعدو معًا في الإطار (بدون تثبيت): ميل خفيف نحو أقرب عدو */
    if (C.mode !== 'first' && !C.lock) { let bn = null, bd = 14; for (const e of S.enemies) { if (!e.active || e.hp <= 0 || !e.A.holder.visible || e.dead > .3 || (e.boss && !S.bossOn)) continue; const d = Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z); if (d < bd) { bd = d; bn = e; } } if (bn) { const tp = new V3(bn.pos.x, bn.pos.y + 1.2, bn.pos.z); look.lerp(tp, .2); } }
    const B = S.B; want.x = clamp(want.x, B.x0 - 8, B.x1 + 8); want.z = clamp(want.z, B.z0 - 6, B.z1 + 6); want.y = clamp(want.y, S.ground + .35, S.map.ceil + 12);
    /* منع دخول الكاميرا في الجدران والأجسام، ومنع اختباء البطل خلف عائق */
    if (C.mode !== 'first') { const kk = camClear(S, head, want); if (kk < 1) want.copy(head).lerp(want, kk); }
    /* متعلّق/برّه الحلبة: الكاميرا ما تدخلش جوّه المدرج */
    if (C.mode !== 'first' && (H.mode === 'climb' || H.mode === 'zip' || H.pos.x < S.B.x0 || H.pos.x > S.B.x1 || H.pos.z < S.B.z0 || H.pos.z > S.B.z1)) {
      const o = new V3(H.pos.x, H.pos.y + 1.3, H.pos.z);
      if (H.mode === 'climb') { o.addScaledVector(H.wallN, .6); want.copy(o).addScaledVector(H.wallN, 8).y += 2.2; look.copy(o); C.yaw = Math.atan2(H.wallN.x, H.wallN.z); }
      const d = want.clone().sub(o), L = d.length(); if (L > .5) { d.divideScalar(L); const h = wallHit(S, o.x, o.y, o.z, d); if (h && h.distance < L + .4) want.copy(o).addScaledVector(d, Math.max(.8, h.distance - .4)); }
    }
    cam.position.lerp(want, C.mode === 'first' ? 1 : k); cam.lookAt(look);
  }

  /* ---------------- واجهة مباشرة ---------------- */
  function updateHudStatic(S) { const H = S.hero; $('#ph4hn', S.root).textContent = H.cfg.n; $('#ph4bn', S.root).textContent = '👑 ' + S.map.story.vname;
    const b = $('#ph4ta', S.root); if (b) b.innerHTML = (H.cfg.ico || '✨') + '<span>' + (H.cfg.mvN || 'قدرة') + '</span>';
    const mb = $('#ph4mid', S.root); if (mb && H.cfg.kitMid && !(SKL[heroKey(S)] && SKL[heroKey(S)].mid)) mb.innerHTML = H.cfg.kitMid.ico + '<span>' + esc(H.cfg.kitMid.n) + '</span>';
    { const K = SKL[heroKey(S)]; ['mid','s2','s3','ult'].forEach(sl => { const id = sl === 'mid' ? '#ph4mid' : sl === 'ult' ? '#ph4ult' : '#ph4' + sl; const b = $(id, S.root); if (!b) return; if (K && K[sl]) { b.style.display = ''; b.innerHTML = K[sl].ico + '<span>' + esc(K[sl].n) + '</span><span class="cdov"></span>'; } else if (sl === 's2' || sl === 's3') b.style.display = 'none'; }); }
    { const o = midOpts(heroKey(S)), mb2 = $('#ph4mid', S.root); if (o && o.length > 1 && mb2) { if (!document.getElementById('midswcss')) { const st2 = document.createElement('style'); st2.id = 'midswcss'; st2.textContent = '.ph4-b{position:relative}.midsw{position:absolute;top:-7px;inset-inline-end:-7px;width:24px;height:24px;border-radius:50%;background:#ffd166;color:#1a1a1a;font:700 14px/24px sans-serif;text-align:center;font-style:normal;box-shadow:0 1px 4px #0008;pointer-events:auto}'; document.head.appendChild(st2); } mb2.insertAdjacentHTML('beforeend', '<i class="midsw" title="تبديل المهارة المتوسطة">⇄</i>'); if (!S.__mswB) { S.__mswB = 1; S.root.addEventListener('pointerdown', ev => { const b = ev.target.closest && ev.target.closest('.midsw'); if (b) { ev.stopPropagation(); ev.preventDefault(); cycleMid(S); } }, true); } } }
    const ub = $('#ph4ult', S.root); if (ub && H.cfg.kitUlt && !(SKL[heroKey(S)] && SKL[heroKey(S)].ult)) ub.innerHTML = H.cfg.kitUlt.ico + '<span>' + esc(H.cfg.kitUlt.n) + '</span>';
    const sb = (id, ico, name, cost) => { const b = $(id, S.root); if (b) b.innerHTML = ico + '<span>' + name + (cost != null ? ' ' + cost + '%' : '') + '</span><span class="cdov"></span>'; };
    sb('#ph4punch', '👊', 'لكمة', costOf(H.cfg, 'punch')); sb('#ph4kick', '🦵', 'ركلة', costOf(H.cfg, 'kick')); sb('#ph4dodge', '💨', 'مراوغة', (H.cfg.costs && H.cfg.costs.dodge != null) ? H.cfg.costs.dodge : 5);
    $('#ph4snd', S.root).textContent = AU.on ? '🔊' : '🔇'; hudObj(S); }
  function hudObj(S) {
    const left = S.enemies.filter(e => e.hp > 0 && !e.boss).length; const o = $('#ph4obj', S.root);
    if (S.duelOn) { o.textContent = '🏛 المصارعة الرومانية'; return; }
    if (S.state === 'intro') o.innerHTML = '<b>' + esc(S.map.story.title) + '</b>'; else if (S.bossOn) o.innerHTML = '<b>⚔ واجه ' + esc(S.map.story.vname) + '!</b><small>قلّص طاقته بالضربات والقدرات — القاضية تُحدث 30% كحد أقصى</small>'; else o.innerHTML = '<b>حرّر ' + esc(S.map.story.place) + ': ' + left + ' من أتباع ' + esc(S.map.story.vname) + '</b><small>تحرّك نحو الأعداء الحمر في الخريطة الصغيرة</small>';
  }
  function updateKitBtn(S, btn, k, H, which) {
    if (!k) { btn.style.display = 'none'; return; }
    const now = S.t, cdLeft = Math.max(0, (S.cdt[k.key] || 0) - now), locked = H.en < k.cost;
    btn.classList.toggle('locked', locked); btn.classList.toggle('ready', !locked && cdLeft <= 0 && which === 'ult');
    const sub = cdLeft > 0 ? Math.ceil(cdLeft) + 'ث' : (k.cost + '%');
    btn.innerHTML = (k.ico || (which === 'ult' ? '💥' : '⭐')) + '<span>' + esc(k.n) + '</span><span class="cdov">' + sub + '</span>';
  }
  /* رقم صحة العدو كبيرًا فوق رأسه (بدل قراءة صغيرة في الزاوية) */
  function updateFoeHp(S) {
    if (S.duelOn && S.mates && S.mates.length) {
      let tm = S.root.querySelector('#ph4team');
      if (!tm) { tm = document.createElement('div'); tm.id = 'ph4team'; tm.style.cssText = 'position:absolute;right:8px;top:190px;z-index:4;pointer-events:none;font-size:11px;color:#fff;display:flex;flex-direction:column;gap:3px;direction:rtl;text-shadow:0 1px 2px #000'; S.root.appendChild(tm); }
      const h = S.mates.map(m => { const k = m.hpMax ? Math.max(0, m.hp / m.hpMax) : 1; return '<div style="background:rgba(10,14,32,.6);border-radius:8px;padding:2px 7px;width:92px">' + (m.dead ? '✖ ' : '') + esc((PH4.HERO[m.key] || {}).n || m.key) + '<div style="height:4px;background:#333;border-radius:3px"><div style="height:4px;border-radius:3px;background:#4ade80;width:' + Math.round(k * 100) + '%"></div></div></div>'; }).join('');
      if (tm._h !== h) tm.innerHTML = tm._h = h;
    }
    const el = $('#ph4foehp', S.root); if (!el) return; const H = S.hero; if (!H) { el.style.display = 'none'; return; }
    let t = S.cam.lock;
    if (!t || t.hp <= 0 || !t.active || !t.A || !t.A.holder.visible) {
      t = null; let bd = 9.5;
      for (const e of S.enemies) { if (!e.active || e.hp <= 0 || !e.A.holder.visible || e.dead > .3 || (e.boss && !S.bossOn)) continue; const d = Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z); if (d < bd) { bd = d; t = e; } }
    }
    if (!t || S.state !== 'play' || S.res || S.Q) { el.style.display = 'none'; return; }   /* ما يغطيش شاشة النتيجة أو السؤال */
    const p = new V3(t.pos.x, t.pos.y + (t.cfgH || 1.8) + .5, t.pos.z).project(S.camera);
    const w = S._vw || innerWidth, h = S._vh || innerHeight;   /* من غير قراءة تخطيط الصفحة كل فريم */
    if (p.z > 1 || p.z < -1 || p.x < -1.3 || p.x > 1.3) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.style.left = ((p.x * .5 + .5) * w).toFixed(0) + 'px';
    el.style.top = ((-p.y * .5 + .5) * h).toFixed(0) + 'px';
    const b = el.querySelector('b'), sm = el.querySelector('small'), bar = el.querySelector('.bar i');
    const hp = Math.max(0, Math.round(t.hp)), mx = t.hpMax || 100;
    b.textContent = hp; b.classList.toggle('hurt', hp < mx * .35);
    sm.textContent = t.downT > 0 ? 'ساقط' : ((t.D && t.D.name) || 'الهدف');
    bar.style.width = clamp(hp / mx * 100, 0, 100) + '%';
  }
  /* اللوحة (أرقام وأزرار) بتتحدّث ١٠ مرات في الثانية بدل كل فريم؛ شريط الخصم بس هو اللي بيتحرك كل فريم. الضربة نفسها بتحدّث اللوحة فورًا */
  function hudTick(S) { if (S.t < (S._hudT || 0) && !!S.Q === S._hudQ) { updateFoeHp(S); return; } S._hudT = S.t + .1; S._hudQ = !!S.Q; updateHudLive(S); }
  function updateHudLive(S) { const H = S.hero; if (!H) return;
    updateFoeHp(S);
    { const enp = $('#ph4energy', S.root); if (enp) { enp.classList.toggle('compact', S.state === 'play' && !S.Q); enp.classList.toggle('low', H.en < 30); }
      const gb = $('#ph4guard', S.root); if (gb) { gb.style.display = S.state === 'play' ? 'flex' : 'none'; gb.classList.toggle('on', !!H.guard); gb.classList.toggle('locked', H.en <= 0); } }
    const b = $('#ph4hb', S.root); b.style.width = clamp(H.hp / H.hpMax * 100, 0, 100) + '%';
    $('#ph4st', S.root).textContent = 'صح ' + S.score.c + ' · خطأ ' + S.score.w;
    const enb = $('#ph4en', S.root); if (enb) {
      enb.style.width = clamp(H.en / H.enMax * 100, 0, 100) + '%'; $('#ph4enT', S.root).textContent = Math.round(H.en) + '%';
      if (S._lastEn != null && H.en > S._lastEn + .5) { enb.classList.remove('gain'); void enb.offsetWidth; enb.classList.add('gain'); } S._lastEn = H.en;
      const chb = $('#ph4charge', S.root); if (chb) { const full = H.en >= H.enMax - .01; chb.classList.toggle('pulse', H.en < 10 && !S.Q); chb.disabled = !!S.Q || !!S.res || full; const hbb = $('#ph4heal', S.root); if (hbb) { const hf = H.hp >= H.hpMax - .01; hbb.disabled = !!S.Q || !!S.res || hf; hbb.style.opacity = (S.Q || S.res || hf) ? .5 : 1; } chb.style.opacity = (S.Q || S.res || full) ? .5 : 1; }
    }
    { const now = S.t, lockLeft = Math.max(0, (H.atkLockT || 0) - now);
      const simple = (id, cost, cdLeft) => { const b = $(id, S.root); if (!b) return; const locked = H.en < cost; b.classList.toggle('locked', locked); b.classList.toggle('cd', !locked && cdLeft > 0); const o = b.querySelector('.cdov'); if (o) o.textContent = cdLeft > 0 ? cdLeft.toFixed(1) + 'ث' : ''; };
      simple('#ph4punch', costOf(H.cfg, 'punch'), lockLeft); simple('#ph4kick', costOf(H.cfg, 'kick'), lockLeft);
      simple('#ph4dodge', (H.cfg.costs && H.cfg.costs.dodge != null) ? H.cfg.costs.dodge : 5, Math.max(0, (S.cdt.dodge || 0) - now)); }
    const left = S.enemies.filter(e => e.hp > 0 && !e.boss).length; if (!S._lastLeft || S._lastLeft !== left) { S._lastLeft = left; hudObj(S); }
    if (S.bossOn && S.boss) { const bb = $('#ph4boss', S.root); if (bb) { bb.style.display = 'block'; $('#ph4bb', S.root).style.width = clamp(S.boss.hp / S.boss.hpMax * 100, 0, 100) + '%'; } }
    { const K = SKL[heroKey(S)]; const kb = (sl, id, fb) => { const b = $(id, S.root); if (!b) return; const sk = K && K[sl]; if (!sk) { if (fb !== undefined) updateKitBtn(S, b, fb, H, sl); return; } const cdLeft = Math.max(0, (S.cdt[sk.key] || 0) - S.t), need = sl === 'ult' ? Math.max(sk.cost, BAL.ultMinEnergy) : sk.cost, locked = H.en < need; b.classList.toggle('locked', locked); b.classList.toggle('cd', !locked && cdLeft > 0); b.classList.toggle('ready', !locked && cdLeft <= 0 && sl === 'ult'); const o = b.querySelector('.cdov'); if (o) o.textContent = cdLeft > 0 ? Math.ceil(cdLeft) + 'ث' : need + '%'; };
      kb('mid', '#ph4mid', H.cfg.kitMid); kb('ult', '#ph4ult', H.cfg.kitUlt); kb('s2', '#ph4s2'); kb('s3', '#ph4s3'); }
    if (H.mode === 'fly') $('#ph4td', S.root).style.display = S.touch ? 'flex' : 'none'; else $('#ph4td', S.root).style.display = 'none';
  }
  function drawMini(S) {
    const cv = $('#ph4mini', S.root); if (!cv) return; const x = cv.getContext('2d'), W = cv.width, Hh = cv.height, B = S.B; x.clearRect(0, 0, W, Hh); x.fillStyle = S.map.id === 'stadium' ? 'rgba(40,120,60,.55)' : 'rgba(170,120,70,.55)'; x.fillRect(6, 6, W - 12, Hh - 12);
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.5; x.strokeRect(6, 6, W - 12, Hh - 12); if (S.map.id === 'stadium') { x.beginPath(); x.moveTo(W / 2, 6); x.lineTo(W / 2, Hh - 6); x.stroke(); x.beginPath(); x.arc(W / 2, Hh / 2, 14, 0, 6.3); x.stroke(); }
    const mx = px => 6 + (px - B.x0) / (B.x1 - B.x0) * (W - 12), mz = pz => 6 + (pz - B.z0) / (B.z1 - B.z0) * (Hh - 12);
    for (const e of S.enemies) { if (!e.active || e.hp <= 0 || !e.A.holder.visible) continue; if (e.boss && !S.bossOn) continue; x.fillStyle = e.boss ? '#c77dff' : '#ff5a5a'; x.beginPath(); x.arc(mx(e.pos.x), mz(e.pos.z), e.boss ? 7 : 4.5, 0, 6.3); x.fill(); }
    const H = S.hero; x.save(); x.translate(mx(H.pos.x), mz(H.pos.z)); x.rotate(-H.yaw + PI); x.fillStyle = '#ffd166'; x.beginPath(); x.moveTo(0, -8); x.lineTo(5.5, 6); x.lineTo(-5.5, 6); x.closePath(); x.fill(); x.restore();
  }

  /* ---------------- الإيقاف ---------------- */
  PH4.stop = function (silent) {
    const S = PH4.session(); if (!S) return; S.ended = true; cancelAnimationFrame(S.raf); unbind(S); AU.crowd && PH4._auCrowd('off'); PH4.gfx && PH4.gfx.dispose(S); window.PHX && PHX.dispose(S);
    try { S.scene.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose && o.geometry.dispose(); }); S.renderer.dispose(); S.renderer.forceContextLoss && S.renderer.forceContextLoss(); } catch (e) { }
    S.root.remove(); document.body.classList.remove('ph4-on'); PH4._setS(null);
    if (!silent && S.opts.onExit) { try { S.opts.onExit(S.result || null); } catch (e) { } }
  };
  /* ربط مشي الجوكر داخل حلقة اللعب */
  const _pf = playFrame; playFrame = function (S, dt) { bossWalkUpdate(S, dt); try { PH4._updateMates && PH4._updateMates(S, dt); } catch (e) { } if (S.hero.hp <= 0 && S.state === 'play') { S.dying = (S.dying || 0) + dt; const CK = PH4.clipsOn && window.__PH4_CLIPS; S.hero.A.p.dead = CK ? clamp(S.dying / 2.2, 0, 1) : sstep(S.dying / .8); S.hero.A.p.spd = 0; PH4.applyPose(S.hero.A); if (S.dying > (CK ? 3.2 : 1.6)) endGame(S, false); return; } _pf(S, dt); };

/* =====================================================================
   نظام المهارات الفريدة لكل بطل (PH4 Skills) — يُدمج داخل وحدة القتال
   كل مهارة: حركة استعداد + إطلاق + مقذوف/منطقة إصابة حقيقية + مؤثر خاص + صوت + تبريد
   الطاقة لا تُخصم إلا عند التنفيذ الفعلي (لحظة الإطلاق)، والضرر يُحسب عند التصادم لا عند الضغط.
   ===================================================================== */
const SKL = {}; PH4.SKILLS = SKL;
const _wrapGeo = new T.TorusGeometry(.55, .035, 6, 22), _rockGeo = new T.IcosahedronGeometry(.55, 0), _cylGeo = new T.CylinderGeometry(1, 1, 1, 5, 1, true), _ringGeo = new T.RingGeometry(.9, 1, 48), _sphGeo = new T.SphereGeometry(1, 10, 8), _capGeo = new T.CapsuleGeometry(.28, 1.0, 3, 8);
function SK(S) { return S.sk || (S.sk = { proj: [], obj: [], seq: [], drive: null, t: 0 }); }
function mat(color, add, op) { return new T.MeshBasicMaterial({ color, transparent: true, opacity: op == null ? .95 : op, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending, side: T.DoubleSide }); }
function boneW(S, side, part) { const A = S.hero.A, b = A.B && A.B[side] && A.B[side][part]; const v = new V3(); if (b) { b.updateWorldMatrix(true, false); v.setFromMatrixPosition(b.matrixWorld); } else { v.copy(S.hero.pos); v.y += S.hero.cfg.h * .65; } return v; }
function headW(S) { const A = S.hero.A, b = A.B && A.B.head; const v = new V3(); if (b) { b.updateWorldMatrix(true, false); v.setFromMatrixPosition(b.matrixWorld); } else { v.copy(S.hero.pos); v.y += S.hero.cfg.h * .92; } return v; }
function fwdOf(S) { return new V3(Math.sin(S.hero.yaw), 0, Math.cos(S.hero.yaw)); }
function eCenter(e) { return new V3(e.pos.x, e.pos.y + (e.boss ? 1.8 : 1.0), e.pos.z); }
function eRad(e) { return e.boss ? 1.25 : .62; }
function aliveEnemies(S) { return (S.enemies || []).filter(e => e.active && e.hp > 0 && e.A.holder.visible && e.dead < .3 && !(e.boss && !S.bossOn)); }
/* اختيار هدف المهارة: أقرب عدو أمامي ضمن المدى، ثم أقرب عدو، وإلا لا شيء (المقذوف يخرج في اتجاه البطل) */
function skTarget(S, range) { const H = S.hero; let best = null, bd = 1e9; for (const e of aliveEnemies(S)) { const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz); if (d > range) continue; const dot = (Math.sin(H.yaw) * dx + Math.cos(H.yaw) * dz) / (d || 1); const score = d - dot * 3; if (dot > .25 && score < bd) { bd = score; best = e; } } return best; }
function faceTo(S, p) { const H = S.hero; H.yaw = Math.atan2(p.x - H.pos.x, p.z - H.pos.z); }
function addObj(S, o) { SK(S).obj.push(o); S.scene.add(o.m); return o; }
function sfx(S, kind, extra) { try { AU.on && PH4._auBurst(kind, heroKey(S)); } catch (e) { } }
function dmgTo(S, e, raw, tier, o) {
  let dm = calcDmg(e, raw * (S.hero.dmgK || 1), tier || 'mid');
  if (e.boss && tier === 'ult') {      /* سقف تراكمي: مجموع ضرر القاضية الواحدة ≤ 30% من صحة الزعيم مهما تعددت الضربات */
    const A = e.__ultAcc && S.t - e.__ultAcc.t < 3 ? e.__ultAcc : (e.__ultAcc = { t: S.t, sum: 0 }); const room = Math.max(0, .3 * (e.hpMax || 100) - A.sum); dm = Math.max(room > 0 ? 1 : 0, Math.min(dm, Math.floor(room))); A.sum += dm; A.t = S.t; if (dm <= 0) return;
  }
  return damageEnemy(S, e, dm, Object.assign({ knock: 1.8, shake: .35, size: .7, sound: 'hit', hitstop: (tier === 'ult') ? .10 : .06, tier: tier || 'mid' }, o || {})); }

/* ------ خيط (شبكة/خطاف): خط رفيع يتدلّى ويهتزّ، مش ماسورة ------ */
function strand(S, aFn, bFn, color, life, r, opts) {
  opts = opts || {};
  /* خيط حقيقي: خط 1 بكسل (Line) بنقط كتير + تدلٍّ + اهتزاز بسيط، وشعرة تانية أخف جنبه تدّي إحساس بالسُمك */
  const N = 18;
  const mkLine = (op) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3));
    const m = new T.LineBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false });
    const l = new T.Line(g, m); l.frustumCulled = false; l.renderOrder = 6;
    return l;
  };
  const core = mkLine(opts.op == null ? .95 : opts.op), halo = mkLine(.3);
  const grp = new T.Group(); grp.add(halo, core);
  const a = new V3(), b = new V3(), p = new V3(), perp = new V3(), up = new V3(0, 1, 0);
  const o = { m: grp, t: 0, life, kind: 'strand', update(dt) {
    a.copy(aFn()); b.copy(bFn());
    const L = a.distanceTo(b);
    if (L < .01) { grp.visible = false; return; }
    grp.visible = true;
    const sag = (opts.sag === true ? .09 : (opts.sag || 0)) * L;
    const d = b.clone().sub(a).normalize();
    perp.copy(d).cross(up); if (perp.lengthSq() < 1e-4) perp.set(1, 0, 0); perp.normalize();
    const pa = core.geometry.attributes.position.array, pb = halo.geometry.attributes.position.array;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      p.copy(a).lerp(b, u);
      p.y -= sag * 4 * u * (1 - u);                                  /* تدلٍّ */
      const w = Math.sin(u * 9 - this.t * 26) * .012 * (opts.wob == null ? 1 : opts.wob) * (1 - u * .5);
      p.addScaledVector(perp, w);
      pa[i * 3] = p.x; pa[i * 3 + 1] = p.y; pa[i * 3 + 2] = p.z;
      pb[i * 3] = p.x + perp.x * .012; pb[i * 3 + 1] = p.y + .012; pb[i * 3 + 2] = p.z + perp.z * .012;
    }
    core.geometry.attributes.position.needsUpdate = true; halo.geometry.attributes.position.needsUpdate = true;
    core.geometry.computeBoundingSphere();
    const k = clamp(1 - this.t / this.life, 0, 1);
    core.material.opacity = .95 * k; halo.material.opacity = .3 * k;
  } };
  return addObj(S, o);
}
/* ------ برق متعرّج بين نقطتين (يتغير شكله كل 0.05ث) ------ */
function bolt(S, a, b, color, life, r, segs) {
  /* ===== برق أزرق متفرّع (كهربا) =====
     قناة رئيسية بانحرافات متكررة (midpoint displacement) + 3-5 فروع جانبية + هالة،
     يتغيّر شكله كل 45 مللي ثانية فيبان كأنه كهربا حيّة مش خط ثابت. */
  const glowCol = color || '#0a2bff', coreCol = color === '#00e05a' ? '#b9ffd2' : '#5b9dff', solid = color === '#00e05a';
  const MAXS = 72, grp = new T.Group(), pool = [];
  const mk = (col, op, add) => { const m = new T.Mesh(_cylGeo, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending })); m.renderOrder = 7; m.visible = false; grp.add(m); return m; };
  for (let i = 0; i < MAXS; i++) pool.push({ core: mk(coreCol, solid ? .95 : .38, false), glow: mk(glowCol, .62, !solid) });
  /* نور واحد ثابت للبرق: إضافة وحذف الأنوار وسط المعركة بيخلّي المتصفح يعيد تجهيز كل الشيدرات (تهنيجة) */
  const shared = S.perf && S.boltL, light = shared || new T.PointLight(glowCol, 1.1, 13, 2); light.color.set(glowCol); light.intensity = 1.1; light.position.copy(b); if (!shared) grp.add(light);
  const A = a.clone(), B = b.clone();
  const UP = new V3(0, 1, 0);
  const o = { m: grp, t: 0, life, kind: 'bolt', acc: 99, update(dt) {
    o.acc += dt;
    if (o.acc >= .045) {
      o.acc = 0;
      const dir = B.clone().sub(A), L = dir.length() || 1, n = dir.clone().normalize();
      let side = new V3().crossVectors(n, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
      const up2 = new V3().crossVectors(n, side).normalize();
      const segsList = [];
      const jag = (p0, p1, depth, amp, out) => {
        if (depth <= 0) { out.push([p0.clone(), p1.clone()]); return; }
        const mid = p0.clone().lerp(p1, .5), k = amp * Math.min(1, p1.distanceTo(p0) / Math.max(.6, L));
        mid.addScaledVector(side, (Math.random() - .5) * k).addScaledVector(up2, (Math.random() - .5) * k).addScaledVector(n, (Math.random() - .5) * k * .25);
        jag(p0, mid, depth - 1, amp * .58, out); jag(mid, p1, depth - 1, amp * .58, out);
      };
      const mainAmp = Math.min(1.5, Math.max(.4, L * .11));
      jag(A, B, 4, mainAmp, segsList);
      const NB = 3 + (Math.random() < .5 ? 1 : 2);
      for (let i = 0; i < NB; i++) {
        const u = .15 + Math.random() * .7;
        const from = A.clone().lerp(B, u);
        const outDir = side.clone().multiplyScalar(Math.random() < .5 ? -1 : 1).addScaledVector(up2, (Math.random() - .7) * .8).addScaledVector(n, (Math.random() - .5) * .4).normalize();
        const len = L * (.16 + Math.random() * .22);
        const to = from.clone().addScaledVector(outDir, len);
        jag(from, to, 3, mainAmp * .7, segsList);
        if (Math.random() < .5) {
          const u2 = .3 + Math.random() * .4, f2 = from.clone().lerp(to, u2);
          const d2 = outDir.clone().addScaledVector(side, (Math.random() - .5) * 1.4).addScaledVector(up2, -.6).normalize();
          jag(f2, f2.clone().addScaledVector(d2, len * .5), 2, mainAmp * .5, segsList);
        }
      }
      const rr = (r || .08);
      for (let i = 0; i < pool.length; i++) {
        const it = pool[i], sgm = segsList[i];
        if (!sgm) { it.core.visible = false; it.glow.visible = false; continue; }
        const p0 = sgm[0], p1 = sgm[1], len = p0.distanceTo(p1) || .001;
        const q = new V3(0, 1, 0), d = p1.clone().sub(p0).normalize();
        for (const [m, rad] of [[it.core, rr * .30], [it.glow, rr * .85]]) {
          m.visible = true; m.position.copy(p0).lerp(p1, .5); m.scale.set(rad, len, rad);
          m.quaternion.setFromUnitVectors(q, d);
        }
      }
      if (!shared || light.owner === o) light.intensity = .9 + Math.random() * 1.1;
    }
    const k = clamp(1 - o.t / o.life, 0, 1);
    for (const it of pool) { it.core.material.opacity = (solid ? .95 : .38) * k; it.glow.material.opacity = .62 * k; }
    if (!shared || light.owner === o) { light.intensity *= (1 - dt * 6); if (shared && o.t + dt * 2 >= o.life) light.intensity = 0; }
  } };
  if (shared) light.owner = o;
  return addObj(S, o);
}
/* ------ موجة صدمة أرضية + غبار + شقوق ------ */
/* ------ أرض مشقّقة: ديكال واحد مرسوم على القماش يتلاشى (بدل قضبان سوداء ملقاة) ------ */
function crackDecal(S, pos, R, n) {
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.clearRect(0, 0, 256, 256); x.translate(128, 128);
    const arms = Math.max(5, n || 8);
    for (let i = 0; i < arms; i++) {
      let a = i / arms * PI * 2 + rnd(-.18, .18), r = 12 + rnd(0, 10), px = Math.cos(a) * r, py = Math.sin(a) * r;
      x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < 5; s++) { a += rnd(-.32, .32); r += 22 + rnd(0, 16); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      x.lineWidth = 3.2 + rnd(0, 1.6); x.strokeStyle = 'rgba(32,22,14,.95)'; x.stroke();
      x.lineWidth = 1.2; x.strokeStyle = 'rgba(96,78,58,.8)'; x.stroke();
    }
    for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(0, 0, 14 + i * 15, 0, PI * 2); x.lineWidth = 2; x.strokeStyle = 'rgba(40,28,18,.55)'; x.stroke(); }
    const tex = new T.CanvasTexture(cv); if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(R * 2.1, R * 2.1), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: .95, depthWrite: false, fog: false }));
    m.rotation.x = -PI / 2; m.position.set(pos.x, S.ground + .035, pos.z); m.renderOrder = 2;
    addObj(S, { m, t: 0, life: 2.6, kind: 'crack', update(dt) { m.material.opacity = .95 * clamp(1 - this.t / this.life, 0, 1); }, onEnd() { try { tex.dispose(); m.material.dispose(); m.geometry.dispose(); } catch (e) { } } });
  } catch (e) { }
}
function shockwave(S, pos, R, color, life, o2) {
  o2 = o2 || {}; const m = new T.Mesh(_ringGeo, mat(color, color !== '#00e05a' && color !== '#00c853' && color !== '#7dffb0', .9)); m.rotation.x = -Math.PI / 2; m.position.set(pos.x, S.ground + .08, pos.z); m.scale.setScalar(.3); m.renderOrder = 4;
  if (R >= 2 && window.PHX) PHX.fx(S, 'Blow1', pos, Math.min(.5, .1 + R * .06), .6);
    if (R >= 2 && window.PHX) PHX.debris(S, pos, Math.min(12, Math.round(R * 2)), Math.min(1.6, R / 4));
    const ob = { m, t: 0, life, kind: 'shock', R, update(dt) { const k = clamp(ob.t / life, 0, 1); const r = lerp(.3, R, 1 - Math.pow(1 - k, 2)); m.scale.setScalar(r); m.material.opacity = (1 - k) * .9; ob.r = r; } }; addObj(S, ob);
  for (let i = 0; i < (o2.dust == null ? 14 : o2.dust); i++) { const a = Math.random() * PI * 2, sp = rnd(2.5, 6) * (R / 5); const d = new T.Mesh(_sphGeo, mat(o2.dustCol || '#b9a98a', false, .75)); d.scale.setScalar(rnd(.14, .34)); d.position.set(pos.x, S.ground + .2, pos.z); addObj(S, { m: d, t: 0, life: rnd(.5, .95), kind: 'dust', vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: rnd(1.5, 4.2), update(dt) { d.position.x += this.vx * dt; d.position.z += this.vz * dt; this.vy -= 9 * dt; d.position.y = Math.max(S.ground + .1, d.position.y + this.vy * dt); d.material.opacity = clamp(.75 * (1 - this.t / this.life), 0, 1); } }); }
  if (o2.cracks) crackDecal(S, pos, R, o2.cracks);
  return ob;
}
/* ------ مقذوف حقيقي في العالم ------ */
function proj(S, o) {
  const m = o.mesh; m.position.copy(o.pos); S.scene.add(m);
  const p = Object.assign({ vel: new V3(), grav: 0, r: .6, life: 3, t: 0, hit: new Set(), trailCol: null, pierce: false, kind: 'proj' }, o, { m }); SK(S).proj.push(p); return p;
}
function projUpdate(S, dt) {
  const st = SK(S);
  for (let i = st.proj.length - 1; i >= 0; i--) {
    const p = st.proj[i]; p.t += dt; let done = false;
    if (p.homing && p.target && p.target.hp > 0) { const want = eCenter(p.target).sub(p.pos).normalize().multiplyScalar(p.vel.length()); p.vel.lerp(want, clamp(p.homing * dt, 0, 1)); }
    p.vel.y -= p.grav * dt; p.pos.addScaledVector(p.vel, dt); p.m.position.copy(p.pos); if (p.spin) { p.m.rotation.x += p.spin * dt; p.m.rotation.z += p.spin * .7 * dt; }
    if (p.orient) p.m.quaternion.setFromUnitVectors(new V3(0, 0, 1), p.vel.clone().normalize());
    if (p.trailCol && (p.trailAcc = (p.trailAcc || 0) + dt) > .03) { p.trailAcc = 0; spawnFx(S, 'flash', p.pos.clone(), .22, p.trailCol, p.trailSize || .28); }
    if (p.onTick) p.onTick(p, dt);
    for (const e of aliveEnemies(S)) { if (p.hit.has(e)) continue; const c = eCenter(e); const dx = c.x - p.pos.x, dz = c.z - p.pos.z; if (Math.hypot(dx, dz) < p.r + eRad(e) && Math.abs(p.pos.y - c.y) < (e.boss ? 2.4 : 1.5)) { p.hit.add(e); p.onHit && p.onHit(e, p); if (!p.pierce) { done = true; break; } } }
    if (!done && p.pos.y <= S.ground + (p.groundY || .12)) { p.onGround && p.onGround(p); done = true; }
    if (!done && (p.t > p.life || Math.abs(p.pos.x) > 200 || Math.abs(p.pos.z) > 200)) { p.onEnd && p.onEnd(p); done = true; }
    if (done) { S.scene.remove(p.m); p.m.traverse && p.m.traverse(c => { if (c.material && !c.material.__shared) c.material.dispose && c.material.dispose(); }); st.proj.splice(i, 1); }
  }
}
function objUpdate(S, dt) {
  const st = SK(S);
  for (let i = st.obj.length - 1; i >= 0; i--) { const o = st.obj[i]; o.t += dt; if (o.t >= o.life) { S.scene.remove(o.m); o.m.traverse && o.m.traverse(c => { if (c.material && c.material.dispose) c.material.dispose(); }); st.obj.splice(i, 1); o.onEnd && o.onEnd(o); continue; } try { o.update && o.update(dt); } catch (e) { } }
  st.t += dt; for (let i = st.seq.length - 1; i >= 0; i--) { const q = st.seq[i]; if (st.t >= q.at) { st.seq.splice(i, 1); try { q.fn(); } catch (e) { console.warn('skill seq', e); } } }
}
function later(S, sec, fn) { const st = SK(S); st.seq.push({ at: st.t + sec, fn }); }
PH4._skUpdate = function (S, dt) { try { PH4.web && PH4.web.update(S, dt); } catch (e) { } try { PH4._swordTick && PH4._swordTick(S); } catch (e) { } try { PH4._hamTick && PH4._hamTick(S, dt); } catch (e) { } if (!S.sk) return; projUpdate(S, dt); objUpdate(S, dt); if (S.sk.drive) { const d = S.sk.drive; d.t += dt; if (d.t >= d.dur) { S.sk.drive = null; d.end && d.end(); } } };
function driveHero(S, dur, step, end) { SK(S).drive = { t: 0, dur, step, end }; }
PH4._skDrive = function (S, dt) { const d = S.sk && S.sk.drive; if (d) d.step(dt, clamp(d.t / d.dur, 0, 1)); };

/* ------ وضعية الإطلاق: ننتظر اللحظة ثم ننفّذ ------ */
function pose(S, act, dur, hand) { const H = S.hero, p = H.A.p; p.act = act; p.hand = hand || null; H.strikeT = 0; H.strikeDur = dur; }
function restartAct(S, act, hand) { const H = S.hero, p = H.A.p; p.act = act; p.hand = hand || null; H.strikeT = 0; }

/* =========================== سبايدرمان ===========================
   المهارات القديمة (الكلاسيكي): webShot، webBall، webBind، webPull، webYank، webSwing، webZip، webSpray، الهجمات الجوية
   في 3D: رمية الشبكة (webShot)، تقييد (webBind)، تأرجح (webSwing)، قبة الشبكة (جديدة) */
SKL.spider = {
  mid: {
    key: 'sp_shot', n: 'رمية الشبكة', ico: '🕸️', cost: 30, cd: 4, pose: 'shoot', hit: .28, dur: .6, need: 'none',
    run(S) {
      const H = S.hero, tgt = skTarget(S, 22); if (tgt) faceTo(S, tgt.pos);
      const from = boneW(S, 'R', 'hand'); const dir = tgt ? eCenter(tgt).sub(from).normalize() : fwdOf(S).setY(.05).normalize();
      sfx(S, 'web'); const web = new T.Mesh(_sphGeo, mat('#ffffff', false, 1)); web.scale.setScalar(.3);
      let hand = () => boneW(S, 'R', 'hand'); const head = { v: from.clone() };
      const p = proj(S, { pos: from.clone(), vel: dir.clone().multiplyScalar(27), r: .55, life: .9, mesh: web, trailCol: '#ffffff', trailSize: .12, target: tgt, homing: tgt ? 3 : 0,
        onHit(e, pr) { const st = strand(S, hand, () => eCenter(e), '#f4f8ff', 3, .045); st.life = 3; e.slowT = Math.max(e.slowT || 0, 3.2); dmgTo(S, e, 100, 'mid', { knock: .8, col: '#ffffff', size: .3 }); spawnFx(S, 'flash', pr.pos.clone(), .18, '#ffffff', .35); sfx(S, 'hit'); },
        onEnd(pr) { /* لم تلمس شيئًا — لا ضرر */ } });
      strand(S, hand, () => p.pos, '#ffffff', .9, .035); /* خيط ظاهر بين المعصم والمقذوف أثناء الطيران */
    }
  },
  s2: {
    key: 'sp_bind', n: 'تقييد شبكي', ico: '🧵', cost: 30, cd: 7, pose: 'shoot', hit: .32, dur: .7, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 18); if (tgt) faceTo(S, tgt.pos); sfx(S, 'whoosh');
      const f = fwdOf(S); const hits = [];
      for (const [side, ang] of [['L', -.22], ['R', .22], ['R', 0]]) { const from = boneW(S, side, 'hand'); const d = new V3(f.x * Math.cos(ang) + f.z * Math.sin(ang), .02, -f.x * Math.sin(ang) + f.z * Math.cos(ang)).normalize(); const web = new T.Mesh(_sphGeo, mat('#ffffff', false, 1)); web.scale.setScalar(.14); const hand = () => boneW(S, side, 'hand');
        const pr = proj(S, { pos: from.clone(), vel: d.multiplyScalar(30), r: .7, life: .7, mesh: web, trailCol: '#ffffff', trailSize: .1, pierce: false, onHit(e, p) { if (hits.includes(e)) return; hits.push(e); wrapEnemy(S, e, 2.4); dmgTo(S, e, 85, 'mid', { knock: .3, col: '#ffffff' }); sfx(S, 'hit'); } });
        strand(S, hand, () => pr.pos, '#ffffff', .7, .018); }
    }
  },
  s3: {
    key: 'sp_swing', n: 'تأرجح الشبكة', ico: '🕷️', cost: 30, cd: 6, pose: 'shoot', hit: .22, dur: .5, need: 'none',
    run(S) {
      const H = S.hero; const f = fwdOf(S); const tgt = skTarget(S, 16); if (tgt) faceTo(S, tgt.pos);
      const f2 = fwdOf(S); const anchor = new V3(H.pos.x + f2.x * 7, H.pos.y + 11, H.pos.z + f2.z * 7);   /* نقطة ارتكاز حقيقية في الفضاء أمام البطل */
      const hand = () => boneW(S, 'R', 'hand'); const rope = strand(S, hand, () => anchor, '#ffffff', 1.25, .03);
      spawnFx(S, 'flash', anchor.clone(), .3, '#ffffff', .6); sfx(S, 'whoosh'); { const hk = new T.Mesh(_sphGeo, mat('#ffffff', false, 1)); hk.scale.setScalar(.35); hk.position.copy(anchor); addObj(S, { m: hk, t: 0, life: 1.25, update() { } }); for (let i = 0; i < 6; i++) puff(S, anchor.clone().add(new V3(rnd(-.4, .4), rnd(-.4, .4), rnd(-.4, .4))), '#ffffff', .25, .6, 2); }
      const start = H.pos.clone(); const goal = tgt ? new V3(tgt.pos.x - f2.x * 1.5, S.ground, tgt.pos.z - f2.z * 1.5) : new V3(H.pos.x + f2.x * 11, S.ground, H.pos.z + f2.z * 11);
      H.onGround = false; H.mode = 'ground'; H.A.p.act = 'jumpkick';
      driveHero(S, 1.1, (dt, k) => { /* مسار البندول: قوس حول نقطة الارتكاز */ const x = lerp(start.x, goal.x, k), z = lerp(start.z, goal.z, k); const arc = Math.sin(k * PI) * 6.5; H.pos.x = x; H.pos.z = z; H.pos.y = Math.max(S.ground, lerp(start.y, goal.y, k) + arc); H.vel.set(0, 0, 0); H.onGround = false; H.A.p.act = k < .85 ? 'shoot' : 'kick'; H.A.p.actT = k; H.strikeT = 0; H.strikeDur = 1.2; }, () => {
        H.onGround = true; H.A.p.act = null; H.strikeT = -1; const c = H.pos; shockwave(S, c, 2.8, '#ffffff', .45, { dust: 6 }); sfx(S, 'hit');
        for (const e of aliveEnemies(S)) { if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 2.9) { dmgTo(S, e, 120, 'mid', { knock: 3, col: '#ffffff' }); } }
      });
    }
  },
  ult: {
    key: 'sp_dome', n: 'قبة الشبكة', ico: '🌐', cost: 70, cd: 12, pose: 'smash', hit: .5, dur: .95, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 14); if (tgt) faceTo(S, tgt.pos); const f = fwdOf(S);
      const c = tgt ? new V3(tgt.pos.x, S.ground, tgt.pos.z) : new V3(H.pos.x + f.x * 5, S.ground, H.pos.z + f.z * 5); const R = 5.2;
      const g = new T.Group(); const dome = new T.Mesh(new T.SphereGeometry(1, 18, 10, 0, PI * 2, 0, PI / 2), new T.MeshBasicMaterial({ color: '#f4faff', wireframe: true, transparent: true, opacity: .9, depthWrite: false, fog: false })); const floor = new T.Mesh(new T.CircleGeometry(1, 28), mat('#e6f0ff', false, .28)); floor.rotation.x = -PI / 2; floor.position.y = .05; g.add(dome, floor); g.position.copy(c); g.scale.setScalar(.2); S.scene.add(g);
      const hasHit = new Set(); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .6);
      const ob = { m: g, t: 0, life: 3.4, kind: 'dome', update(dt) { const k = clamp(ob.t / .4, 0, 1); g.scale.setScalar(lerp(.2, R, 1 - Math.pow(1 - k, 3))); dome.material.opacity = ob.t > 2.6 ? clamp((3.4 - ob.t) / .8, 0, 1) * .9 : .9; for (const e of aliveEnemies(S)) { if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < g.scale.x) { e.slowT = Math.max(e.slowT || 0, .6); if (!hasHit.has(e)) { hasHit.add(e); e.stunT = Math.max(e.stunT || 0, 2.5); wrapEnemy(S, e, 2.5); dmgTo(S, e, 270, 'ult', { knock: .6, col: '#ffffff', shake: .6, size: 1 }); } } } } };
      addObj(S, ob); shockwave(S, c, R, '#ffffff', .6, { dust: 10, dustCol: '#e6f0ff' });
    }
  }
};
function wrapEnemy(S, e, dur) { /* حلقات شبكية تلتف حول العدو وتتبعه */ const g = new T.Group(); for (let i = 0; i < 5; i++) { const r = new T.Mesh(_wrapGeo, mat('#ffffff', false, .95)); r.position.y = .3 + i * .32; r.rotation.set(PI / 2 + rnd(-.35, .35), rnd(-.4, .4), rnd(0, PI)); r.scale.setScalar(1 - Math.abs(i - 2) * .08); g.add(r); } e.stunT = Math.max(e.stunT || 0, dur); const ob = { m: g, t: 0, life: dur, kind: 'wrap', update(dt) { g.position.set(e.pos.x, e.pos.y, e.pos.z); g.rotation.y += dt * 1.2; const k = clamp(ob.t / .25, 0, 1); g.scale.setScalar(.4 + .6 * k); } }; addObj(S, ob); }

/* =========================== فلاش ===========================
   قديم: لكمات متتابعة وسرعة خارقة وإعصار (V6_KITS rapid/cyclone) — في 3D: وابل لكمات حقيقي متتابع، اندفاع خاطف، موجة كهربائية، إعصار السرعة */
function afterimage(S, pos, yaw, col, life) { const m = new T.Mesh(_capGeo, mat(col || '#ffe95a', true, .55)); m.position.set(pos.x, pos.y + .95, pos.z); m.rotation.y = yaw; addObj(S, { m, t: 0, life: life || .35, kind: 'ghost', update(dt) { m.material.opacity = clamp(.55 * (1 - this.t / this.life), 0, .55); } }); }
function speedLines(S, pos, dir, col, n) { for (let i = 0; i < (n || 6); i++) { const a = pos.clone().add(new V3(rnd(-.9, .9), rnd(.2, 1.7), rnd(-.9, .9))); const b = a.clone().addScaledVector(dir, -rnd(1.4, 3.2)); const g = new T.Mesh(_cylGeo, mat(col || '#fff7a0', true, .9)); addObj(S, { m: g, t: 0, life: .22, kind: 'line', update(dt) { const l = a.distanceTo(b); g.position.copy(a).lerp(b, .5); g.scale.set(.025, l, .025); g.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); g.material.opacity = clamp(.9 * (1 - this.t / this.life), 0, .9); } }); } }
SKL.flash = {
  mid: {
    key: 'fl_barrage', n: 'وابل اللكمات', ico: '👊', cost: 30, cd: 5, reach: 7, pose: 'punch', hit: .18, dur: 1.25, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 7); if (tgt) { faceTo(S, tgt.pos); const d = tgt.pos.clone().sub(H.pos).setY(0); const L = d.length(); if (L > 1.7) { const step = L - 1.6; afterimage(S, H.pos, H.yaw, '#ffe95a', .4); H.pos.addScaledVector(d.normalize(), step); speedLines(S, H.pos, d.clone(), '#fff7a0', 8); } }
      const N = 8; for (let i = 0; i < N; i++) later(S, i * .11, () => {
        if (S.state !== 'play' || H.hp <= 0) return; restartAct(S, 'punch', i % 2 ? 'L' : null); H.strikeDur = 1.0; sfx(S, 'hit');
        const hand = boneW(S, i % 2 ? 'L' : 'R', 'hand'); spawnFx(S, 'flash', hand, .14, '#ffe95a', .55); const f = fwdOf(S);
        for (const e of aliveEnemies(S)) { const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz); if (d < 2.6 && (f.x * dx + f.z * dz) / (d || 1) > .4) { dmgTo(S, e, 20, 'mid', { knock: .35, col: '#ffe95a', size: .42, shake: .12 }); spawnFx(S, 'flash', eCenter(e).add(new V3(rnd(-.3, .3), rnd(-.2, .4), rnd(-.3, .3))), .12, '#fff7a0', .5); } }
      });
    }
  },
  s2: {
    key: 'fl_dash', n: 'اندفاع خاطف', ico: '⚡', cost: 30, cd: 5, pose: 'kick', hit: .12, dur: .6, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 14); if (tgt) faceTo(S, tgt.pos); const f = fwdOf(S); const D = tgt ? clamp(tgt.pos.clone().sub(H.pos).setY(0).length() + 2, 6, 15) : 11; const start = H.pos.clone(); const hit = new Set(); sfx(S, 'whoosh');
      driveHero(S, .32, (dt, k) => { H.pos.x = start.x + f.x * D * k; H.pos.z = start.z + f.z * D * k; H.pos.y = S.ground; H.vel.set(0, 0, 0); H.A.p.act = 'kick'; H.A.p.actT = .55; H.strikeT = 0; H.strikeDur = .5; if (Math.random() < .6) afterimage(S, H.pos, H.yaw, '#ffe95a', .3); speedLines(S, H.pos, f, '#fff7a0', 2);
        for (const e of aliveEnemies(S)) { if (hit.has(e)) continue; if (Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z) < 1.7) { hit.add(e); e.stunT = Math.max(e.stunT || 0, .7); dmgTo(S, e, 110, 'mid', { knock: 3.2, col: '#ffe95a', shake: .5 }); bolt(S, H.pos.clone().add(new V3(0, 1, 0)), eCenter(e), '#ffe95a', .25, .05, 6); sfx(S, 'shot'); } } }, () => { H.A.p.act = null; H.strikeT = -1; });
    }
  },
  s3: {
    key: 'fl_wave', n: 'موجة كهربائية', ico: '🌩️', cost: 30, cd: 6, pose: 'smash', hit: .3, dur: .65, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 16); if (tgt) faceTo(S, tgt.pos); const f = fwdOf(S); const from = H.pos.clone().addScaledVector(f, 1.2); from.y = S.ground + .55; sfx(S, 'shot');
      const g = new T.Group(); const core = new T.Mesh(_sphGeo, mat('#fff7a0', true, .9)); core.scale.setScalar(.7); g.add(core);
      const pr = proj(S, { pos: from, vel: f.clone().multiplyScalar(17), r: 1.5, life: 1.05, mesh: g, pierce: true, groundY: -9, onHit(e) { e.slowT = Math.max(e.slowT || 0, 2); dmgTo(S, e, 100, 'mid', { knock: 2, col: '#ffe95a', shake: .45 }); sfx(S, 'hit'); },
        onTick(p, dt) { p.acc2 = (p.acc2 || 0) + dt; if (p.acc2 > .06) { p.acc2 = 0; const a = p.pos.clone(), b = p.pos.clone().add(new V3(rnd(-1.4, 1.4), rnd(.1, 1.6) - .5, rnd(-1.4, 1.4))); bolt(S, a, b, '#ffe95a', .16, .045, 5); } } });
    }
  },
  ult: {
    key: 'fl_cyclone', n: 'إعصار السرعة', ico: '🌪️', cost: 70, cd: 12, pose: 'smash', hit: .35, dur: 2.9, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 12); if (tgt) faceTo(S, tgt.pos); const f = fwdOf(S); const c = tgt ? tgt.pos.clone().setY(S.ground) : H.pos.clone().addScaledVector(f, 4).setY(S.ground);
      const R0 = 3.3, DUR = 2.5; sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .5);
      const g = new T.Group(); const rings = []; for (let i = 0; i < 6; i++) { const r = new T.Mesh(new T.TorusGeometry(1, .07, 6, 30), mat(i % 2 ? '#fff7a0' : '#ffd23a', true, .5)); r.rotation.x = PI / 2; r.position.y = .35 + i * .5; r.scale.setScalar(.9 + i * .17); g.add(r); rings.push(r); } g.position.copy(c); S.scene.add(g);
      let tick = 0; const ob = { m: g, t: 0, life: DUR + .4, kind: 'vortex', update(dt) { rings.forEach((r, i) => { r.rotation.z += dt * (6 + i * 2.2); }); g.rotation.y += dt * 4; const k = clamp(ob.t / .3, 0, 1); g.scale.set(k, 1, k); if (ob.t > DUR) g.scale.set(clamp((DUR + .4 - ob.t) / .4, 0, 1), 1, clamp((DUR + .4 - ob.t) / .4, 0, 1)); tick += dt;
        for (const e of aliveEnemies(S)) { const dx = c.x - e.pos.x, dz = c.z - e.pos.z, d = Math.hypot(dx, dz); if (d < 5.2 && d > .5) { e.pos.x += dx / d * 2.2 * dt; e.pos.z += dz / d * 2.2 * dt; e.slowT = Math.max(e.slowT || 0, .4); } }
        if (tick >= .33) { tick = 0; for (const e of aliveEnemies(S)) { if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 5.2) { dmgTo(S, e, 270 / 7, 'ult', { knock: .8, col: '#ffe95a', shake: .25, size: .5 }); } } const a = c.clone(); a.y += 3.5; const b = c.clone().add(new V3(rnd(-4, 4), rnd(.2, 2), rnd(-4, 4))); bolt(S, a, b, '#fff7a0', .2, .06, 6); } } };
      addObj(S, ob);
      driveHero(S, DUR, (dt, k) => { const ang = k * PI * 2 * 5; const r = R0; H.pos.x = c.x + Math.cos(ang) * r; H.pos.z = c.z + Math.sin(ang) * r; H.pos.y = S.ground; H.yaw = Math.atan2(-Math.sin(ang), Math.cos(ang)); H.vel.set(0, 0, 0); H.A.p.act = null; H.A.p.spd = 1.9; H.A.p.ph += dt * 26; H.strikeT = -1; afterimage(S, H.pos, H.yaw, '#ffe95a', .28); if (Math.random() < .5) speedLines(S, H.pos, new V3(-Math.sin(ang), 0, Math.cos(ang)), '#fff7a0', 1); }, () => { H.A.p.spd = 0; });
    }
  }
};

/* =========================== هالك ===========================
   قديم: لكمة الكتلة، تحطيم بكلتا اليدين، القفزة الثقيلة، إمساك ورمي، تصفيق، رمي الصخرة (ALT_ATTACKS.hulk) — في 3D: رمي الصخرة، صفعة الأرض، لكمة مزدوجة، القفزة العملاقة */
SKL.hulk = {
  mid: {
    key: 'hk_rock', n: 'رمي الصخرة', ico: '🪨', cost: 30, cd: 6, pose: 'smash', hit: .62, dur: 1.1, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 26); if (tgt) faceTo(S, tgt.pos); const f = fwdOf(S);
      const rock = new T.Mesh(_rockGeo, new T.MeshStandardMaterial({ color: '#7d746a', roughness: 1, flatShading: true })); rock.scale.setScalar(.18); rock.__shared = false;
      const startAt = H.pos.clone().addScaledVector(f, 1.6); startAt.y = S.ground + .3; rock.position.copy(startAt); S.scene.add(rock);
      shockwave(S, startAt, 2, '#8b7f6a', .35, { dust: 8, cracks: 5 }); sfx(S, 'boom');
      /* هالك ينحني ويضرب الأرض قبل أن تقلع الصخرة (٠.٥٥ ث) */
      H.A.p.crouch = .65; H.A.p.act = 'smash'; H.A.p.actT = .3;
      const hand = () => headW(S).addScaledVector(fwdOf(S), .5).add(new V3(0, 1.05, 0));   /* الصخرة فوق رأس هالك ليراها اللاعب */
      const grab = { m: rock, t: 0, life: .55, kind: 'rock-grab', update(dt) { const k = clamp(grab.t / .55, 0, 1); rock.position.lerpVectors(startAt, hand(), k); rock.scale.set(.18 + 1.72 * k, .18 + 1.32 * k, .18 + 1.52 * k); rock.rotation.y += dt * 2; } }; SK(S).obj.push(grab); /* الصخرة ترتفع من الأرض إلى يد هالك */
      later(S, .55, () => { H.A.p.crouch = 0; H.A.p.act = 'raise'; H.A.p.aimHand = 'both'; const hold = { m: rock, t: 0, life: .3, kind: 'rock-hold', update(dt) { rock.position.copy(hand()); } }; SK(S).obj.push(hold); });
      later(S, .85, () => { H.A.p.act = 'smash'; H.A.p.aimHand = null;
        S.scene.remove(rock); const from = hand(); const t2 = skTarget(S, 26); const aim = t2 ? eCenter(t2) : H.pos.clone().addScaledVector(f, 16).setY(S.ground + .5); if (t2) faceTo(S, t2.pos);
        const dist = Math.hypot(aim.x - from.x, aim.z - from.z); const T0 = clamp(dist / 20, .45, 1.1); const vx = (aim.x - from.x) / T0, vz = (aim.z - from.z) / T0, G = 22; const vy = (aim.y - from.y + .5 * G * T0 * T0) / T0;
        const thrown = new T.Mesh(_rockGeo, rock.material); thrown.scale.copy(rock.scale);
        const boom = pos => { shockwave(S, pos, 3.4, '#8b7f6a', .5, { dust: 14, cracks: 4 }); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .45); for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < 3.2) dmgTo(S, e, 170, 'mid', { knock: 3.4, col: '#c9b79c', shake: .5, size: .9 }); };
        proj(S, { pos: from.clone(), vel: new V3(vx, vy, vz), grav: G, r: .8, life: 3, mesh: thrown, spin: 9, trailCol: '#a89c8a', trailSize: .3, onHit(e, p) { boom(p.pos.clone().setY(S.ground)); }, onGround(p) { boom(p.pos.clone()); } });
      });
    }
  },
  s2: {
    key: 'hk_slam', n: 'صفعة الأرض', ico: '🖐️', cost: 30, cd: 6, pose: 'smash', hit: .55, dur: .95, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 8); if (tgt) faceTo(S, tgt.pos); const f = fwdOf(S); const at = H.pos.clone().addScaledVector(f, 2.0); const R = 6.2; sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .7);
      const hitSet = new Set(); const sw = shockwave(S, at, R, '#d9c9a8', .65, { dust: 18, cracks: 9 });
      const watcher = { m: new T.Group(), t: 0, life: .7, kind: 'watch', update(dt) { const r = sw.r || 0; for (const e of aliveEnemies(S)) { if (hitSet.has(e)) continue; const d = Math.hypot(e.pos.x - at.x, e.pos.z - at.z); if (d <= r + .6) { hitSet.add(e); dmgTo(S, e, 150, 'mid', { knock: 4, col: '#d9c9a8', shake: .6, size: 1 }); e.stunT = Math.max(e.stunT || 0, .8); } } } }; SK(S).obj.push(watcher);
    }
  },
  s3: {
    key: 'hk_double', n: 'لكمة مزدوجة', ico: '👊', cost: 30, cd: 5, reach: 3.3, pose: 'punch', hit: .22, dur: 1.05, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 5); if (tgt) faceTo(S, tgt.pos); H.vel.x += Math.sin(H.yaw) * 5; H.vel.z += Math.cos(H.yaw) * 5;
      const blow = (side, dmg) => { restartAct(S, 'punch', side); H.strikeDur = .5; sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .35); const f = fwdOf(S); const h = boneW(S, side === 'L' ? 'L' : 'R', 'hand'); spawnFx(S, 'flash', h, .2, '#ffd9a0', 1.1);
        for (const e of aliveEnemies(S)) { const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz); if (d < 3.1 && (f.x * dx + f.z * dz) / (d || 1) > .45 && Math.abs(e.pos.y - H.pos.y) < 2.4) dmgTo(S, e, dmg, 'mid', { knock: 3.2, col: '#ffd9a0', shake: .5, size: .95 }); } };
      blow(null, 95); later(S, .42, () => { if (S.state === 'play' && H.hp > 0) blow('L', 110); });
    }
  },
  ult: {
    key: 'hk_leap', n: 'قفزة عملاقة', ico: '🦍', cost: 70, cd: 14, pose: 'smash', hit: .3, dur: 1.9, need: 'none',
    run(S) {
      const H = S.hero; const tgt = skTarget(S, 18); if (tgt) faceTo(S, tgt.pos); const f = fwdOf(S); const start = H.pos.clone(); const goal = tgt ? new V3(tgt.pos.x, S.ground, tgt.pos.z) : new V3(H.pos.x + f.x * 10, S.ground, H.pos.z + f.z * 10); const dist = Math.hypot(goal.x - start.x, goal.z - start.z); const DUR = clamp(.7 + dist / 22, .85, 1.35);
      sfx(S, 'boom'); spawnFx(S, 'flash', H.pos.clone().setY(S.ground + .3), .3, '#d9c9a8', 2.2); shockwave(S, start, 2.6, '#8b7f6a', .4, { dust: 10 });
      driveHero(S, DUR, (dt, k) => { H.pos.x = lerp(start.x, goal.x, k); H.pos.z = lerp(start.z, goal.z, k); H.pos.y = S.ground + Math.sin(k * PI) * 9; H.vel.set(0, 0, 0); H.onGround = false; H.A.p.act = k < .75 ? 'jumpkick' : 'smash'; H.A.p.actT = k < .75 ? k / .75 : (k - .75) / .25; H.strikeT = 0; H.strikeDur = 2; H.A.p.air = 1; }, () => {
        H.pos.y = S.ground; H.onGround = true; H.A.p.act = null; H.strikeT = -1; H.A.p.air = 0; const c = H.pos.clone(); S.cam.shake = Math.max(S.cam.shake, 1); sfx(S, 'boom'); const sw = shockwave(S, c, 7.5, '#e9d9b8', .75, { dust: 24, cracks: 12 }); const hitSet = new Set();
        SK(S).obj.push({ m: new T.Group(), t: 0, life: .8, kind: 'watch', update(dt) { const r = sw.r || 0; for (const e of aliveEnemies(S)) { if (hitSet.has(e)) continue; if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) <= r + .6) { hitSet.add(e); dmgTo(S, e, 320, 'ult', { knock: 5, col: '#e9d9b8', shake: .9, size: 1.2 }); e.stunT = Math.max(e.stunT || 0, 1.4); } } } });
      });
    }
  }
};

/* ================== أدوات مشتركة للدفعة الثانية ================== */
function puff(S, pos, col, size, life, grow) { const m = new T.Mesh(_sphGeo, mat(col || '#888', false, .6)); m.position.copy(pos); m.scale.setScalar(size || .3); addObj(S, { m, t: 0, life: life || .7, kind: 'puff', update(dt) { const k = this.t / this.life; m.scale.setScalar((size || .3) * (1 + (grow || 2) * k)); m.position.y += dt * .6; m.material.opacity = clamp(.6 * (1 - k), 0, .6); } }); }
function blast(S, pos, R, col, dmg, tier, o) { o = o || {}; spawnFx(S, 'flash', pos.clone(), .3, col, R * .45); shockwave(S, new V3(pos.x, S.ground, pos.z), R, col, .5, { dust: o.dust == null ? 8 : o.dust, dustCol: o.dustCol }); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, o.shake || .4); for (const e of aliveEnemies(S)) { if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < R + eRad(e) * .5 && Math.abs(e.pos.y - pos.y) < 4.5) { dmgTo(S, e, dmg, tier || 'mid', { knock: o.knock || 2.5, col, shake: .4, size: .8 }); if (o.stun) e.stunT = Math.max(e.stunT || 0, o.stun); if (o.slow) e.slowT = Math.max(e.slowT || 0, o.slow); } } }
function meleeCone(S, reach, dmg, tier, o) { o = o || {}; const H = S.hero, f = fwdOf(S); let n = 0; for (const e of aliveEnemies(S)) { const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz); if (d <= reach + eRad(e) * .4 && (d < 1.1 || (f.x * dx + f.z * dz) / (d || 1) > (o.cos == null ? .35 : o.cos)) && Math.abs(e.pos.y - H.pos.y) < 3) { n++; dmgTo(S, e, dmg, tier, { knock: o.knock || 1.6, col: o.col, shake: o.shake || .3, size: o.size || .6 }); if (o.stun) e.stunT = Math.max(e.stunT || 0, o.stun); if (o.fx) o.fx(e); } } return n; }
function dashHero(S, dist, dur, o) { o = o || {}; const H = S.hero, f = fwdOf(S), st = H.pos.clone(), hit = new Set(); driveHero(S, dur, (dt, k) => { H.pos.x = st.x + f.x * dist * k; H.pos.z = st.z + f.z * dist * k; H.pos.y = S.ground + (o.lift || 0) * Math.sin(k * PI); H.vel.set(0, 0, 0); H.onGround = !(o.lift); H.A.p.act = o.act || 'kick'; H.A.p.actT = o.actT == null ? .55 : o.actT; H.strikeT = 0; H.strikeDur = dur + .3; o.tick && o.tick(dt, k); for (const e of aliveEnemies(S)) { if (hit.has(e)) continue; if (Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z) < (o.rad || 1.7) && Math.abs(e.pos.y - H.pos.y) < 3) { hit.add(e); o.onHit && o.onHit(e); } } }, () => { H.pos.y = S.ground; H.onGround = true; H.A.p.act = null; H.strikeT = -1; o.end && o.end(); }); }
function orbProj(S, from, dir, o) { const g = new T.Group(); const core = new T.Mesh(_sphGeo, mat(o.core || '#fff', true, 1)); core.scale.setScalar(o.size || .3); if (o.mesh) g.add(o.mesh); else g.add(core); if (o.halo) { const h = new T.Mesh(_sphGeo, mat(o.col, true, .35)); h.scale.setScalar((o.size || .3) * 2); g.add(h); } if (o.len) core.scale.set(o.size * .6, o.size * .6, o.len);
  return proj(S, { pos: from.clone(), vel: dir.clone().normalize().multiplyScalar(o.speed || 24), r: o.r || .6, life: o.life || 1.2, mesh: g, orient: !!o.len, trailCol: o.col, trailSize: (o.size || .3) * .7, grav: o.grav || 0, target: o.target, homing: o.homing || 0, spin: o.spin, onHit: (e, p) => { dmgTo(S, e, o.dmg, o.tier || 'mid', { knock: o.knock || 1.8, col: o.col, size: .6 }); spawnFx(S, 'flash', p.pos.clone(), .2, o.col, .6); sfx(S, 'hit'); o.then && o.then(e, p); }, onGround: p => { o.ground && o.ground(p); } }); }
function aimDir(S, from, tgt) { return tgt ? eCenter(tgt).sub(from).normalize() : fwdOf(S).setY(.03).normalize(); }
function eyeW(S, side) { const h = headW(S), f = fwdOf(S); return h.add(new V3(f.z * .09 * side, -.02, -f.x * .09 * side)).addScaledVector(f, .22); }
/* باتارانج بشكل الخفاش (بدل الكورة) */
const _batGeo = (() => { let g; return () => { if (g) return g; const s = new T.Shape(); s.moveTo(0, .09); s.lineTo(.05, .17); s.lineTo(.09, .08); s.quadraticCurveTo(.3, .2, .52, .06); s.quadraticCurveTo(.36, 0, .34, -.13); s.quadraticCurveTo(.23, -.03, .14, -.13); s.quadraticCurveTo(.08, -.05, 0, -.2); s.quadraticCurveTo(-.08, -.05, -.14, -.13); s.quadraticCurveTo(-.23, -.03, -.34, -.13); s.quadraticCurveTo(-.36, 0, -.52, .06); s.quadraticCurveTo(-.3, .2, -.09, .08); s.lineTo(-.05, .17); s.closePath(); g = new T.ExtrudeGeometry(s, { depth: .04, bevelEnabled: false }); g.center(); return g; }; })();
function batarangMesh(k) {
  const g = new T.Group(), m = new T.Mesh(_batGeo(), mat('#14161c', false, 1)), rim = new T.Mesh(_batGeo(), mat('#8a7dff', true, .45));
  m.rotation.x = PI / 2; rim.rotation.x = PI / 2; rim.scale.set(1.18, 1.25, .6); g.add(rim, m); g.scale.setScalar(k || 1.15); return g;
}
/* انزلاق سريع لحد مسافة التلامس عشان الضربة تلمس فعلًا */
function lungeTo(S, A, pos, tp, contact, dur, max) {
  const dx = tp.x - pos.x, dz = tp.z - pos.z, d = Math.hypot(dx, dz) || 1, go = Math.min(max, d - contact); if (go <= .04) return;
  const ux = dx / d, uz = dz / d; let done = 0;
  addObj(S, { m: new T.Group(), t: 0, life: dur + .05, kind: 'lunge', update() { const k = clamp(this.t / dur, 0, 1), st = go * k - done; done += st; if (Math.hypot(tp.x - pos.x, tp.z - pos.z) > contact) { pos.x += ux * st; pos.z += uz * st; try { A.holder.position.copy(pos); } catch (e) { } } } });
}
const contactOf = (kind, hk) => (kind === 'kick' ? 1.2 : 1.0) + (SWORD_SEQ[hk] ? .3 : 0) + (hk === 'hulk' ? .3 : 0);
/* سطح حقيقي من مجسم الساحة (حائط أو مدرج) */
const _wrc = new T.Raycaster();
function wallHit(S, x, y, z, dir) {
  if (!S.mapObj) return null; _wrc.set(new V3(x, y, z), dir); _wrc.far = 90;
  const h = _wrc.intersectObject(S.mapObj, true).find(q => q.distance > .6 && q.object.visible); return h || null;
}
/* أقرب سطح لجسم البطل كله (رجل/صدر/راس) عشان ما يغطسش جوه بروز */
function bodyHit(S, x, feet, z, dir) { let best = null; for (const dy of [.3, 1.1, 1.8]) { const h = wallHit(S, x, feet + dy, z, dir); if (h && (!best || h.distance < best.distance)) best = h; } return best; }
function beamMesh(col, r) { const m = new T.Mesh(_cylGeo, mat(col, false, .95)); m.renderOrder = 6; return m; }
function setBeam(m, a, b, r) { const L = a.distanceTo(b); m.position.copy(a).lerp(b, .5); m.scale.set(r, L, r); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); }
function missileMesh(col) { const g = new T.Group(); const b = new T.Mesh(new T.CylinderGeometry(.09, .09, .6, 8), new T.MeshStandardMaterial({ color: '#c9ced6', metalness: .8, roughness: .35 })); b.rotation.x = PI / 2; const n = new T.Mesh(new T.ConeGeometry(.09, .22, 8), new T.MeshStandardMaterial({ color: col || '#e23', metalness: .5, roughness: .4 })); n.rotation.x = PI / 2; n.position.z = .4; const fl = new T.Mesh(_sphGeo, mat('#ffb347', true, .9)); fl.scale.set(.1, .1, .25); fl.position.z = -.38; g.add(b, n, fl); return g; }
function horseMesh(col) { const g = new T.Group(), M = c => new T.MeshStandardMaterial({ color: c, roughness: .85 }); const body = new T.Mesh(new T.CapsuleGeometry(.4, 1.1, 3, 8), M(col)); body.rotation.x = PI / 2; body.position.y = 1.25; const neck = new T.Mesh(new T.CapsuleGeometry(.18, .6, 3, 6), M(col)); neck.position.set(0, 1.75, .85); neck.rotation.x = -.6; const head = new T.Mesh(new T.CapsuleGeometry(.15, .38, 3, 6), M(col)); head.position.set(0, 2.05, 1.2); head.rotation.x = 1.0; const rider = new T.Mesh(new T.CapsuleGeometry(.22, .7, 3, 6), M('#7a1e1e')); rider.position.set(0, 2.15, -.05); g.add(body, neck, head, rider); g.legs = []; for (const [x, z] of [[-.22, .7], [.22, .7], [-.22, -.7], [.22, -.7]]) { const p = new T.Group(); const l = new T.Mesh(new T.CylinderGeometry(.07, .06, 1.0, 6), M(col)); l.position.y = -.5; p.add(l); p.position.set(x, 1.0, z); g.add(p); g.legs.push(p); } return g; }
function bannerBuff(S, col, secs) { /* رايات القيادة: ثلاث رايات حول البطل + رفع الضرر 15% لمدة قصيرة (لا يتراكم) */ const H = S.hero; if (H.__bannerT > 0) { H.__bannerT = secs; return; } H.__bannerT = secs; const base = H.dmgK || 1; H.dmgK = base * 1.15; const g = new T.Group(); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; const pole = new T.Mesh(new T.CylinderGeometry(.03, .03, 2.6, 6), new T.MeshStandardMaterial({ color: '#6b4a2b' })); pole.position.set(Math.cos(a) * 1.7, 1.3, Math.sin(a) * 1.7); const cloth = new T.Mesh(new T.PlaneGeometry(.9, .6), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide })); cloth.position.set(pole.position.x + .45, 2.3, pole.position.z); g.add(pole, cloth); } S.scene.add(g); addObj(S, { m: g, t: 0, life: secs, kind: 'banner', update(dt) { g.position.set(H.pos.x, H.pos.y, H.pos.z); g.rotation.y += dt * .8; H.__bannerT = secs - this.t; }, onEnd() { H.dmgK = base; H.__bannerT = 0; } }); flashMsg(S, '🚩 رايات القيادة: +15% ضرر'); }
function cannonMesh() { const g = new T.Group(), M = new T.MeshStandardMaterial({ color: '#3b3f46', metalness: .7, roughness: .5 }), W = new T.MeshStandardMaterial({ color: '#6b4a2b', roughness: .9 }); const tube = new T.Mesh(new T.CylinderGeometry(.26, .34, 1.9, 12), M); tube.rotation.x = PI / 2 - .12; tube.position.set(0, .85, .2); const base = new T.Mesh(new T.BoxGeometry(.9, .35, 1.3), W); base.position.y = .55; for (const sx of [-.55, .55]) { const w = new T.Mesh(new T.CylinderGeometry(.5, .5, .18, 14), W); w.rotation.z = PI / 2; w.position.set(sx, .5, -.1); g.add(w); } g.add(tube, base); return g; }

/* =========================== سوبرمان =========================== */
SKL.superman = {
  mid: { key: 'su_dash', n: 'اندفاع جوي', ico: '🦅', cost: 30, cd: 6, pose: 'smash', hit: .2, dur: .7, reach: 9, run(S) { const H = S.hero; const t = skTarget(S, 12); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const hit = new Set(); dashHero(S, t ? clamp(Math.hypot(t.pos.x - H.pos.x, t.pos.z - H.pos.z), 4, 12) : 8, .38, { lift: 1.2, act: 'smash', actT: .5, rad: 1.8, tick: () => { speedLines(S, H.pos, fwdOf(S), '#aee0ff', 2); }, onHit: e => { dmgTo(S, e, 150, 'mid', { knock: 3.5, col: '#aee0ff', shake: .5, size: .9 }); const p = eCenter(e); shockwave(S, p.setY(S.ground), 3, '#aee0ff', .4, { dust: 6 }); sfx(S, 'boom'); } }); } },
  s2: { key: 'su_heat', n: 'رؤية الحرارة', ico: '👁️', cost: 30, cd: 6, pose: 'shoot', hit: .3, dur: 1.0, run(S) { const H = S.hero; const t = skTarget(S, 18); if (t) faceTo(S, t.pos); const bl = beamMesh('#ff3b2f'), br = beamMesh('#ff3b2f'), glow = new T.Mesh(_sphGeo, mat('#ffb04a', true, .9)); const g = new T.Group(); g.add(bl, br, glow); const DUR = .9; sfx(S, 'shot'); let tk = 0; const ob = { m: g, t: 0, life: DUR, kind: 'heat', update(dt) { const tg = skTarget(S, 18) || t; const a1 = eyeW(S, 1), a2 = eyeW(S, -1); const end = tg ? eCenter(tg) : a1.clone().addScaledVector(fwdOf(S), 14); const aim = end.clone().sub(a1).normalize(); const far = a1.clone().addScaledVector(aim, Math.min(a1.distanceTo(end), 18)); setBeam(bl, a1, far, .075); setBeam(br, a2, far, .075); glow.position.copy(far); glow.scale.setScalar(.35 + Math.random() * .15); tk += dt; if (tk > .15) { tk = 0; for (const e of aliveEnemies(S)) { const c = eCenter(e), ab = far.clone().sub(a1), L = ab.length(), ap = c.clone().sub(a1), u = clamp(ap.dot(ab) / (L * L), 0, 1), q = a1.clone().addScaledVector(ab, u); if (q.distanceTo(c) < .9 + eRad(e) * .5) dmgTo(S, e, 24, 'mid', { knock: .2, col: '#ff6a3a', size: .45, shake: .1 }); } } } }; addObj(S, ob); H.A.p.act = 'shoot'; H.strikeT = 0; H.strikeDur = DUR; } },
  s3: { key: 'su_land', n: 'هبوط مدوٍّ', ico: '💫', cost: 30, cd: 7, pose: 'smash', hit: .2, dur: 1.2, run(S) { const H = S.hero, st = H.pos.clone(); sfx(S, 'whoosh'); driveHero(S, .95, (dt, k) => { H.pos.y = S.ground + Math.sin(Math.min(k / .6, 1) * PI / 2) * 7 * (k < .6 ? 1 : 1 - (k - .6) / .4); H.pos.x = st.x; H.pos.z = st.z; H.vel.set(0, 0, 0); H.onGround = false; H.A.p.act = k < .6 ? 'raise' : 'smash'; H.A.p.actT = k < .6 ? k / .6 : (k - .6) / .4; H.strikeT = 0; H.strikeDur = 1.2; if (k > .6) speedLines(S, H.pos, new V3(0, -1, 0), '#aee0ff', 2); }, () => { H.pos.y = S.ground; H.onGround = true; blast(S, H.pos.clone(), 6.5, '#aee0ff', 190, 'mid', { knock: 4, shake: .9, stun: .9 }); }); } },
  ult: { key: 'su_sweep', n: 'عاصفة الحرارة', ico: '🔥', cost: 70, cd: 13, pose: 'shoot', hit: .4, dur: 2.2, run(S) { const H = S.hero; const t = skTarget(S, 18); if (t) faceTo(S, t.pos); const bl = beamMesh('#ff2a1a'), br = beamMesh('#ff2a1a'), glow = new T.Mesh(_sphGeo, mat('#ffd27a', true, .9)); const g = new T.Group(); g.add(bl, br, glow); const DUR = 1.9; const base = H.yaw; sfx(S, 'beam'); S.cam.shake = Math.max(S.cam.shake, .5); let tk = 0, n = 0; driveHero(S, DUR, (dt, k) => { H.yaw = base + Math.sin(k * PI * 2) * .55; H.vel.set(0, 0, 0); H.A.p.act = 'shoot'; H.A.p.actT = .6; H.strikeT = 0; H.strikeDur = DUR + .3; }, () => { }); const ob = { m: g, t: 0, life: DUR, kind: 'heat', update(dt) { const a1 = eyeW(S, 1), a2 = eyeW(S, -1), f = fwdOf(S); const far = a1.clone().addScaledVector(f, 15); far.y = S.ground + .3; setBeam(bl, a1, far, .12); setBeam(br, a2, far, .12); glow.position.copy(far); glow.scale.setScalar(.7); tk += dt; if (Math.random() < .5) spawnFx(S, 'flash', far.clone(), .2, '#ff7a2a', .8); if (tk > .2) { tk = 0; for (const e of aliveEnemies(S)) { const c = eCenter(e), ab = far.clone().sub(a1), L = ab.length(), ap = c.clone().sub(a1), u = clamp(ap.dot(ab) / (L * L), 0, 1), q = a1.clone().addScaledVector(ab, u); if (Math.hypot(q.x - c.x, q.z - c.z) < 1.2 + eRad(e) * .5) { dmgTo(S, e, 270 / 9, 'ult', { knock: .3, col: '#ff6a3a', size: .55, shake: .15 }); } } } } }; addObj(S, ob); } }
};
/* =========================== آيرون مان =========================== */
SKL.ironman = {
  mid: { key: 'im_palms', n: 'دافعتا الكفين', ico: '🖐️', cost: 30, cd: 5, pose: 'shoot', hit: .25, dur: .6, run(S) { const t = skTarget(S, 20); if (t) faceTo(S, t.pos); sfx(S, 'shot'); for (const side of ['L', 'R']) { const from = boneW(S, side, 'hand'); orbProj(S, from, aimDir(S, from, t), { speed: 32, col: '#58d6ff', core: '#e8fbff', size: .26, len: 1.1, halo: 1, dmg: 85, r: .55, life: .8, target: t, homing: 2 }); spawnFx(S, 'flash', from, .2, '#58d6ff', .7); } } },
  s2: { key: 'im_missile', n: 'صاروخ موجّه', ico: '🚀', cost: 30, cd: 6, pose: 'raise', hit: .3, dur: .7, run(S) { const H = S.hero; const t = skTarget(S, 24); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const from = boneW(S, 'R', 'up').add(new V3(0, .35, 0)); const m = missileMesh('#e23'); const boom = p => blast(S, p.pos.clone(), 3.6, '#ffae42', 170, 'mid', { knock: 3.2, shake: .55 }); proj(S, { pos: from, vel: aimDir(S, from, t).add(new V3(0, .5, 0)).normalize().multiplyScalar(20), r: .7, life: 2, mesh: m, orient: true, target: t, homing: 3.5, trailCol: '#dddddd', trailSize: .22, onHit: (e, p) => boom(p), onGround: p => boom(p) }); } },
  s3: { key: 'im_barrage', n: 'وابل الصواريخ', ico: '🎆', cost: 30, cd: 8, pose: 'raise', hit: .3, dur: 1.1, run(S) { const H = S.hero; const t = skTarget(S, 24); if (t) faceTo(S, t.pos); for (let i = 0; i < 5; i++) later(S, i * .14, () => { if (S.state !== 'play' || H.hp <= 0) return; sfx(S, 'whoosh'); const from = boneW(S, i % 2 ? 'L' : 'R', 'up').add(new V3(0, .4, 0)); const tg = skTarget(S, 26) || t; const d = (tg ? eCenter(tg).sub(from) : fwdOf(S).multiplyScalar(14)).normalize().add(new V3((i - 2) * .22, .55, 0)).normalize(); const boom = p => blast(S, p.pos.clone(), 2.4, '#ffae42', 46, 'mid', { knock: 1.4, shake: .3, dust: 4 }); proj(S, { pos: from, vel: d.multiplyScalar(18), r: .6, life: 2, mesh: missileMesh('#e23'), orient: true, target: tg, homing: 3, trailCol: '#dddddd', trailSize: .18, onHit: (e, p) => boom(p), onGround: p => boom(p) }); }); } },
  ult: { key: 'im_burst', n: 'انفجار الطاقة', ico: '💠', cost: 70, cd: 13, pose: 'smash', hit: .5, dur: 1.6, run(S) { const H = S.hero; const c = H.pos.clone(); sfx(S, 'boom'); const ring = []; for (let i = 0; i < 3; i++) later(S, i * .22, () => { shockwave(S, c, 5.5 + i * 1.2, '#58d6ff', .6, { dust: 0 }); sfx(S, 'shot'); }); const orb = new T.Mesh(_sphGeo, mat('#9fe8ff', true, .9)); orb.position.copy(boneW(S, 'R', 'hand')); S.scene.add(orb); addObj(S, { m: orb, t: 0, life: .45, update(dt) { orb.position.set(H.pos.x, H.pos.y + 1.3, H.pos.z); orb.scale.setScalar(.2 + this.t * 2.5); } }); later(S, .5, () => { blast(S, c, 6.2, '#58d6ff', 270, 'ult', { knock: 4, shake: .8, stun: 1.2 }); const A = H.pos.clone().setY(S.ground + 1); for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 6.4) bolt(S, A.clone().add(new V3(0, .8, 0)), eCenter(e), '#9fe8ff', .3, .05, 6); }); } }
};
/* =========================== باتمان =========================== */
SKL.batman = {
  mid: { key: 'bt_rang', n: 'باترانج مرتد', ico: '🦇', cost: 30, cd: 5, pose: 'shoot', hit: .25, dur: .55, run(S) { const H = S.hero; const t = skTarget(S, 20); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const from = boneW(S, 'R', 'hand'); const g = batarangMesh(), m = g; let back = false; const pr = proj(S, { pos: from.clone(), vel: aimDir(S, from, t).multiplyScalar(26), r: .6, life: 1.6, mesh: g, spin: 0, pierce: true, groundY: -9, onHit: (e) => { dmgTo(S, e, 60, 'mid', { knock: .6, col: '#c9ced6', size: .45 }); e.stunT = Math.max(e.stunT || 0, 1.0); }, onTick(p, dt) { m.rotation.z += dt * 30; if (!back && p.t > .55) { back = true; p.hit.clear(); } if (back) { const to = boneW(S, 'R', 'hand').sub(p.pos); p.vel.copy(to.normalize().multiplyScalar(26)); if (to.length() < 1) p.t = 99; } } }); } },
  s2: { key: 'bt_smoke', n: 'قنبلة دخان وهجوم خلفي', ico: '💨', cost: 30, cd: 7, pose: 'smash', hit: .15, dur: .8, need: 'none', run(S) { const H = S.hero; const t = skTarget(S, 12); sfx(S, 'whoosh'); for (let i = 0; i < 8; i++) puff(S, H.pos.clone().add(new V3(rnd(-.6, .6), .6 + rnd(0, 1), rnd(-.6, .6))), '#4a4e57', .7, 1.1, 3); if (t) { const f = new V3(Math.sin(t.yaw || 0), 0, Math.cos(t.yaw || 0)); const to = t.pos.clone().addScaledVector(f, -1.5); H.pos.set(to.x, S.ground, to.z); faceTo(S, t.pos); } for (let i = 0; i < 6; i++) puff(S, H.pos.clone().add(new V3(rnd(-.5, .5), .5 + rnd(0, 1.2), rnd(-.5, .5))), '#4a4e57', .6, .9, 3); H.A.p.act = 'punch'; H.strikeT = 0; H.strikeDur = .5; later(S, .15, () => { meleeCone(S, 3.2, 140, 'mid', { knock: 2.4, col: '#8a7dff', stun: .8 }); sfx(S, 'hit'); }); } },
  s3: { key: 'bt_grapple', n: 'خطّاف السحب', ico: '🪝', cost: 30, cd: 7, pose: 'shoot', hit: .25, dur: .8, run(S) { const H = S.hero; const t = skTarget(S, 18); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const hand = () => boneW(S, 'R', 'hand'); const hookM = new T.Mesh(new T.OctahedronGeometry(.2), mat('#cfd3da', false, 1)); const pr = proj(S, { pos: hand(), vel: aimDir(S, hand(), t).multiplyScalar(30), r: .6, life: .7, mesh: hookM, trailCol: '#aaaaaa', trailSize: .12, onHit: (e, p) => { dmgTo(S, e, 80, 'mid', { knock: 0, col: '#cfd3da', size: .5 }); const rope = strand(S, hand, () => eCenter(e), '#222', .55, .04); const st = e.pos.clone(); const tgt = H.pos.clone().addScaledVector(fwdOf(S), 1.7); addObj(S, { m: new T.Group(), t: 0, life: .5, kind: 'pull', update(dt) { const k = clamp(this.t / .45, 0, 1); e.pos.x = lerp(st.x, tgt.x, k); e.pos.z = lerp(st.z, tgt.z, k); } }); e.stunT = Math.max(e.stunT || 0, 1.2); later(S, .5, () => { restartAct(S, 'punch'); H.strikeDur = .4; meleeCone(S, 3, 90, 'mid', { knock: 2, col: '#cfd3da' }); sfx(S, 'hit'); }); } }); strand(S, hand, () => pr.pos, '#222', .7, .035); } },
  ult: { key: 'bt_dark', n: 'سلسلة الظلام', ico: '🌑', cost: 70, cd: 14, reach: 14, pose: 'punch', hit: .2, dur: 2.0, run(S) { const H = S.hero; const t = skTarget(S, 14); if (!t) { return; } sfx(S, 'boom'); for (let i = 0; i < 4; i++) later(S, i * .42, () => { if (S.state !== 'play' || H.hp <= 0 || t.hp <= 0) return; const a = i * PI / 2 + rnd(0, .6); for (let k = 0; k < 6; k++) puff(S, H.pos.clone().add(new V3(rnd(-.4, .4), .5 + rnd(0, 1.2), rnd(-.4, .4))), '#2a2540', .55, .7, 3); H.pos.set(t.pos.x + Math.cos(a) * 1.6, S.ground, t.pos.z + Math.sin(a) * 1.6); faceTo(S, t.pos); restartAct(S, i % 2 ? 'kick' : 'punch', i % 2 ? null : 'L'); H.strikeDur = .5; sfx(S, 'hit'); dmgTo(S, t, i === 3 ? 100 : 55, 'ult', { knock: i === 3 ? 4 : .5, col: '#8a7dff', size: .7, shake: .3 }); spawnFx(S, 'flash', eCenter(t), .2, '#8a7dff', .55); }); } }
};
/* =========================== الجوكر =========================== */
SKL.joker = {
  mid: { key: 'jk_gas', n: 'قنبلة الضحك', ico: '🎈', cost: 30, cd: 6, pose: 'shoot', hit: .3, dur: .6, run(S) { const H = S.hero; const t = skTarget(S, 16); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const from = boneW(S, 'R', 'hand'); const can = new T.Mesh(new T.CylinderGeometry(.14, .14, .4, 8), new T.MeshStandardMaterial({ color: '#8a2be2' })); const cloud = c => { const g = new T.Group(); for (let i = 0; i < 7; i++) { const s = new T.Mesh(_sphGeo, mat('#7dff4a', false, .45)); s.position.set(rnd(-1.4, 1.4), rnd(.3, 1.4), rnd(-1.4, 1.4)); s.scale.setScalar(rnd(.8, 1.3)); g.add(s); } g.position.set(c.x, S.ground, c.z); addObj(S, { m: g, t: 0, life: 3.6, kind: 'gas', update(dt) { g.children.forEach((s, i) => { s.position.y += Math.sin(this.t * 2 + i) * dt * .3; }); g.rotation.y += dt * .5; if (Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 2.6) { dmgTo(S, e, 12, 'mid', { knock: 0, col: '#7dff4a', size: .35, shake: .05 }); e.slowT = Math.max(e.slowT || 0, .8); } } }); }; const d = aimDir(S, from, t); const dist = t ? Math.hypot(t.pos.x - from.x, t.pos.z - from.z) : 9; proj(S, { pos: from, vel: new V3(d.x, 0, d.z).normalize().multiplyScalar(Math.max(4, dist) / .7).setY(7), grav: 20, r: .6, life: 2, mesh: can, spin: 10, onHit: (e, p) => cloud(p.pos), onGround: p => cloud(p.pos) }); } },
  s2: { key: 'jk_box', n: 'علبة المفاجآت', ico: '🎁', cost: 30, cd: 8, pose: 'smash', hit: .3, dur: .7, run(S) { const H = S.hero; const f = fwdOf(S), t = skTarget(S, 14); if (t) faceTo(S, t.pos); const at = t ? t.pos.clone() : H.pos.clone().addScaledVector(f, 6); const box = new T.Mesh(new T.BoxGeometry(.7, .7, .7), new T.MeshStandardMaterial({ color: '#d02a8a' })); box.position.set(at.x, S.ground + .35, at.z); S.scene.add(box); sfx(S, 'whoosh'); addObj(S, { m: box, t: 0, life: 1.1, kind: 'jack', update(dt) { box.scale.setScalar(1 + Math.sin(this.t * 20) * .08 * this.t); box.rotation.y += dt * 6; }, onEnd() { blast(S, at, 3.8, '#d06bff', 160, 'mid', { knock: 3, stun: 1.6, shake: .5 }); for (let i = 0; i < 14; i++) spawnFx(S, 'flash', at.clone().add(new V3(rnd(-2, 2), rnd(.3, 2.2), rnd(-2, 2))), .5, ['#ff3b8d', '#ffd23a', '#3bd0ff'][i % 3], .3); } }); } },
  s3: { key: 'jk_cards', n: 'ورق اللعب', ico: '🃏', cost: 30, cd: 5, pose: 'shoot', hit: .25, dur: .6, run(S) { const t = skTarget(S, 16); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); for (let i = -1; i <= 1; i++) { const from = boneW(S, 'R', 'hand'); const d = aimDir(S, from, t); const a = i * .22, dd = new V3(d.x * Math.cos(a) + d.z * Math.sin(a), d.y, -d.x * Math.sin(a) + d.z * Math.cos(a)); const card = new T.Mesh(new T.BoxGeometry(.32, .02, .46), new T.MeshBasicMaterial({ color: ['#ff3b3b', '#ffffff', '#222222'][i + 1] })); orbProj(S, from, dd, { speed: 27, col: '#d06bff', size: .1, dmg: 55, r: .55, life: .8 }); const lastP = SK(S).proj[SK(S).proj.length - 1]; if (lastP) { lastP.m.add(card); lastP.spin = 18; } } } },
  ult: { key: 'jk_punch', n: 'قفشة الضحك', ico: '🎪', cost: 70, cd: 13, pose: 'smash', hit: .4, dur: 1.5, run(S) { const H = S.hero; const c = H.pos.clone().addScaledVector(fwdOf(S), 3); const cols = ['#ff3b8d', '#ffd23a', '#3bd0ff', '#7dff4a']; sfx(S, 'boom'); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, r = 2 + (i % 3) * 1.2; const p = new V3(c.x + Math.cos(a) * r, S.ground, c.z + Math.sin(a) * r); const b = new T.Mesh(_sphGeo, mat(cols[i % 4], false, .95)); b.scale.set(.35, .45, .35); b.position.set(p.x, S.ground + 1, p.z); S.scene.add(b); addObj(S, { m: b, t: 0, life: .35 + i * .12, kind: 'balloon', update(dt) { b.position.y += dt * 1.6; b.scale.multiplyScalar(1 + dt * 1.5); }, onEnd() { blast(S, p.clone().setY(S.ground + 1), 2.4, cols[i % 4], 27, 'ult', { dust: 2, knock: 1.5, shake: .2, stun: .5 }); } }); } } }
};
/* =========================== فينوم =========================== */
SKL.venom = {
  mid: { key: 'vn_lunge', n: 'انقضاض الفكوك', ico: '🦷', cost: 30, cd: 6, pose: 'claw', hit: .2, dur: .7, reach: 8, run(S) { const t = skTarget(S, 10); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); dashHero(S, t ? clamp(Math.hypot(t.pos.x - S.hero.pos.x, t.pos.z - S.hero.pos.z) - 1, 2, 8) : 5, .3, { act: 'claw', actT: .5, rad: 1.6, onHit: e => { dmgTo(S, e, 150, 'mid', { knock: 2, col: '#7dff9a', size: .8, shake: .4 }); spawnFx(S, 'flash', eCenter(e), .3, '#101010', 1.2); sfx(S, 'hit'); } }); } },
  s2: { key: 'vn_lash', n: 'سوط الزوائد', ico: '🐙', cost: 30, cd: 6, pose: 'shoot', hit: .28, dur: .7, run(S) { const H = S.hero; const t = skTarget(S, 14); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const sh = () => boneW(S, 'R', 'up').add(new V3(0, .2, 0)); const hit = new Set(); for (let i = 0; i < 3; i++) { const off = new V3(rnd(-.8, .8), rnd(-.3, .6), rnd(-.8, .8)); const tipT = { v: sh() }; const dirT = aimDir(S, sh(), t); const tip = new T.Mesh(_sphGeo, mat('#0a0a0a', false, 1)); tip.scale.setScalar(.16); const pr = proj(S, { pos: sh(), vel: dirT.clone().multiplyScalar(26).add(off), r: .7, life: .55, mesh: tip, trailCol: '#222', trailSize: .15, onHit: e => { if (hit.has(e)) return; hit.add(e); dmgTo(S, e, 60, 'mid', { knock: 0, col: '#7dff9a', size: .5 }); e.slowT = Math.max(e.slowT || 0, 2.5); const st = e.pos.clone(); const tg = H.pos.clone().addScaledVector(fwdOf(S), 1.8); addObj(S, { m: new T.Group(), t: 0, life: .45, update(dt) { const k = clamp(this.t / .4, 0, 1); e.pos.x = lerp(st.x, tg.x, k * .7); e.pos.z = lerp(st.z, tg.z, k * .7); } }); strand(S, sh, () => eCenter(e), '#0a0a0a', .6, .06); } }); strand(S, sh, () => pr.pos, '#0a0a0a', .55, .06); } } },
  s3: { key: 'vn_slam', n: 'ضربة الزوائد', ico: '🕷️', cost: 30, cd: 7, pose: 'smash', hit: .5, dur: 1.0, run(S) { const H = S.hero; const f = fwdOf(S); const at = H.pos.clone().addScaledVector(f, 2.5); sfx(S, 'boom'); for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + .4, tip = at.clone().add(new V3(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4)); const from = H.pos.clone().add(new V3(0, 1.8, 0)); strand(S, () => from, () => tip.clone().setY(S.ground + .1), '#0a0a0a', .5, .1); } blast(S, at, 4.4, '#3a3a3a', 150, 'mid', { knock: 3, shake: .6, slow: 2 }); } },
  ult: { key: 'vn_scream', n: 'صرخة الفوضى', ico: '😱', cost: 70, cd: 13, pose: 'smash', hit: .45, dur: 1.4, run(S) { const H = S.hero; const c = H.pos.clone(); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .8); for (let i = 0; i < 4; i++) later(S, i * .18, () => shockwave(S, c, 5.5 + i * .8, i % 2 ? '#b967ff' : '#111', .55, { dust: 0 })); later(S, .1, () => blast(S, c, 6.2, '#b967ff', 270, 'ult', { knock: 4.5, stun: 1.5, shake: .9 })); } }
};
/* =========================== الشرير الأخضر =========================== */
SKL.goblin = {
  mid: { key: 'gb_dive', n: 'انقضاض المزلجة', ico: '🎃', cost: 30, cd: 6, pose: 'slash', hit: .2, dur: .95, reach: 7, run(S) { const H = S.hero, t = skTarget(S, 12); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const f = fwdOf(S), st = H.pos.clone(); const dist = t ? clamp(Math.hypot(t.pos.x - st.x, t.pos.z - st.z) - .8, 2, 8) : 5; const RISE = .30, DIVE = .55, TOP = 3.4, TR = RISE / (RISE + DIVE); const hit = new Set(); driveHero(S, RISE + DIVE, (dt, k) => { const A = H.A.p; H.vel.set(0, 0, 0); H.onGround = false; H.strikeT = 0; H.strikeDur = RISE + DIVE + .3; if (k < TR) { const u = k / TR; H.pos.y = S.ground + TOP * Math.sin(u * PI / 2); A.act = 'raise'; A.actT = .4; A.flyK = .85; if (Math.random() < .5) speedLines(S, H.pos, new V3(0, 1, 0), '#8affc0', 2); } else { const u = (k - TR) / (1 - TR), e = u * u; H.pos.x = st.x + f.x * dist * u; H.pos.z = st.z + f.z * dist * u; H.pos.y = S.ground + TOP * (1 - e); A.act = 'slash'; A.actT = .55; A.flyK = .8; H.vel.y = -2 * TOP * u / DIVE; speedLines(S, H.pos, new V3(f.x * .35, -1, f.z * .35), '#8affc0', 3); for (const en of aliveEnemies(S)) { if (hit.has(en)) continue; if (Math.hypot(en.pos.x - H.pos.x, en.pos.z - H.pos.z) < 2.1 && Math.abs(en.pos.y - H.pos.y) < 3.4) { hit.add(en); dmgTo(S, en, 140, 'mid', { knock: 2.4, col: '#ff9f3c', size: .6, shake: .45 }); spawnFx(S, 'flash', eCenter(en), .2, '#ff9f3c', .5); sfx(S, 'hit'); } } } }, () => { H.pos.y = S.ground; H.onGround = true; H.A.p.act = null; H.A.p.flyK = 0; H.strikeT = -1; shockwave(S, H.pos.clone().setY(S.ground), 3.6, '#8affc0', .5, { dust: 9 }); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .5); }); } },
  s2: { key: 'gb_bomb', n: 'قنبلة القرع', ico: '🎃', cost: 30, cd: 6, pose: 'shoot', hit: .3, dur: .6, run(S) { const t = skTarget(S, 18); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const from = boneW(S, 'R', 'hand'); const pk = pumpkinMesh(); pk.scale.setScalar(1.05); const aim = t ? eCenter(t) : from.clone().addScaledVector(fwdOf(S), 10).setY(S.ground); const T0 = clamp(Math.hypot(aim.x - from.x, aim.z - from.z) / 16, .4, 1); const G = 20; const boom = p => blast(S, p.pos.clone(), 3.3, '#ff7a1a', 150, 'mid', { knock: 3, shake: .5 }); proj(S, { pos: from, vel: new V3((aim.x - from.x) / T0, (aim.y - from.y + .5 * G * T0 * T0) / T0, (aim.z - from.z) / T0), grav: G, r: .8, life: 3, mesh: pk, spin: 8, trailCol: '#ff9f3c', trailSize: .2, onHit: (e, p) => boom(p), onGround: p => boom(p) }); } },
  s3: { key: 'gb_trail', n: 'قنابل متتابعة', ico: '💣', cost: 30, cd: 8, pose: 'shoot', hit: .25, dur: 1.0, run(S) { const H = S.hero; const f = fwdOf(S); for (let i = 0; i < 3; i++) later(S, i * .22, () => { if (S.state !== 'play') return; sfx(S, 'whoosh'); const from = boneW(S, 'R', 'hand'); const at = H.pos.clone().addScaledVector(f, 3 + i * 2.6); const pk = new T.Mesh(_sphGeo, new T.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#aa3300', emissiveIntensity: .6 })); pk.scale.set(.24, .2, .24); const T0 = .5, G = 20; proj(S, { pos: from, vel: new V3((at.x - from.x) / T0, (S.ground - from.y + .5 * G * T0 * T0) / T0, (at.z - from.z) / T0), grav: G, r: .6, life: 1.4, mesh: pk, spin: 9, trailCol: '#ff9f3c', trailSize: .15, onHit: (e, p) => blast(S, p.pos.clone(), 2.6, '#ff7a1a', 70, 'mid', { knock: 2, shake: .35, dust: 4 }), onGround: p => blast(S, p.pos.clone(), 2.6, '#ff7a1a', 70, 'mid', { knock: 2, shake: .35, dust: 4 }) }); }); } },
  ult: { key: 'gb_storm', n: 'عاصفة القرع', ico: '🎃', cost: 70, cd: 13, pose: 'smash', hit: .4, dur: 1.8, run(S) { const H = S.hero; const c = H.pos.clone().addScaledVector(fwdOf(S), 5); sfx(S, 'boom'); for (let i = 0; i < 8; i++) later(S, i * .16, () => { const en = aliveEnemies(S); const p = (i % 2 && en.length) ? en[i % en.length].pos.clone().add(new V3(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5))) : c.clone().add(new V3(rnd(-4, 4), 0, rnd(-4, 4))); const pk = pumpkinMesh(); pk.scale.setScalar(1.15); pk.position.set(p.x, S.ground + 12, p.z); S.scene.add(pk); const mk = new T.Mesh(_ringGeo, mat('#ff7a1a', true, .5)); mk.rotation.x = -PI / 2; mk.position.set(p.x, S.ground + .06, p.z); mk.scale.setScalar(1.6); addObj(S, { m: mk, t: 0, life: .7, update() { } }); proj(S, { pos: new V3(p.x, S.ground + 12, p.z), vel: new V3(0, -26, 0), r: .6, life: 1.2, mesh: pk, spin: 6, trailCol: '#ff9f3c', trailSize: .25, groundY: .15, onHit: (e, q) => blast(S, q.pos.clone(), 3.0, '#ff7a1a', 270 / 8 * 1.4, 'ult', { knock: 2.2, shake: .4, dust: 4 }), onGround: q => blast(S, q.pos.clone(), 3.0, '#ff7a1a', 270 / 8 * 1.4, 'ult', { knock: 2.2, shake: .4, dust: 4 }) }); }); } }
};
/* =========================== ثانوس =========================== */
SKL.thanos = {
  mid: { key: 'th_punch', n: 'لكمة القوة', ico: '💜', cost: 30, cd: 6, pose: 'punch', hit: .24, dur: .8, reach: 3.2, run(S) { const H = S.hero; const t = skTarget(S, 5); if (t) faceTo(S, t.pos); H.vel.x += Math.sin(H.yaw) * 4; H.vel.z += Math.cos(H.yaw) * 4; sfx(S, 'boom'); const n = meleeCone(S, 3.3, 190, 'mid', { knock: 5, col: '#c77dff', shake: .8, size: 1.1 }); const h = boneW(S, 'R', 'hand'); spawnFx(S, 'flash', h, .3, '#c77dff', 1.4); shockwave(S, H.pos.clone().addScaledVector(fwdOf(S), 1.5), 2.6, '#c77dff', .4, { dust: 4 }); } },
  s2: { key: 'th_orb', n: 'كرة القوة', ico: '🔮', cost: 30, cd: 6, pose: 'shoot', hit: .3, dur: .7, run(S) { const t = skTarget(S, 20); if (t) faceTo(S, t.pos); sfx(S, 'shot'); const from = boneW(S, 'R', 'hand'); const d = aimDir(S, from, t); const o = orbProj(S, from, d, { speed: 18, col: '#c77dff', core: '#ffffff', size: .55, halo: 1, dmg: 150, r: .9, life: 1.6, target: t, homing: 1.2, knock: 3, then: (e, p) => blast(S, p.pos.clone(), 3, '#c77dff', 60, 'mid', { dust: 3, shake: .4 }) }); } },
  s3: { key: 'th_gravity', n: 'سحب الجاذبية', ico: '🌌', cost: 30, cd: 8, pose: 'raise', hit: .3, dur: 1.0, run(S) { const H = S.hero; const c = H.pos.clone().addScaledVector(fwdOf(S), 5); const g = new T.Group(); for (let i = 0; i < 3; i++) { const r = new T.Mesh(new T.TorusGeometry(1 + i * .8, .06, 6, 28), mat('#8a2be2', true, .7)); r.rotation.x = PI / 2; g.add(r); } g.position.set(c.x, S.ground + .5, c.z); sfx(S, 'boom'); addObj(S, { m: g, t: 0, life: 2.2, kind: 'grav', update(dt) { g.children.forEach((r, i) => { r.rotation.z += dt * (2 + i); r.scale.setScalar(1 - ((this.t * .6 + i * .3) % 1) * .6); }); for (const e of aliveEnemies(S)) { const dx = c.x - e.pos.x, dz = c.z - e.pos.z, d = Math.hypot(dx, dz); if (d < 6 && d > .4) { e.pos.x += dx / d * 3.5 * dt; e.pos.z += dz / d * 3.5 * dt; e.slowT = Math.max(e.slowT || 0, .4); } } if (Math.floor(this.t * 3) !== Math.floor((this.t - dt) * 3)) for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 3) dmgTo(S, e, 28, 'mid', { knock: 0, col: '#8a2be2', size: .4, shake: .1 }); } }); } },
  ult: { key: 'th_snap', n: 'طقطقة الفناء', ico: '🫰', cost: 70, cd: 16, pose: 'raise', hit: .55, dur: 1.9, run(S) { const H = S.hero; const c = H.pos.clone(); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .9); const hit = new Set(); const sw = shockwave(S, c, 9, '#e0b0ff', 1.3, { dust: 0 }); for (const e of aliveEnemies(S)) { /* غبار يتلاشى فوق الأعداء */ } addObj(S, { m: new T.Group(), t: 0, life: 1.4, update(dt) { const r = sw.r || 0; for (const e of aliveEnemies(S)) { if (hit.has(e)) continue; if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) <= r + .5) { hit.add(e); dmgTo(S, e, 270, 'ult', { knock: .5, col: '#e0b0ff', shake: .7, size: 1.1 }); e.stunT = Math.max(e.stunT || 0, 1.2); for (let k = 0; k < 14; k++) { const d = new T.Mesh(_sphGeo, mat('#e0b0ff', true, .8)); d.scale.setScalar(rnd(.06, .14)); d.position.copy(eCenter(e)).add(new V3(rnd(-.5, .5), rnd(-.8, .8), rnd(-.5, .5))); addObj(S, { m: d, t: 0, life: 1.1, update(dt2) { d.position.y += dt2 * 1.6; d.position.x += dt2 * .8; d.material.opacity = clamp(.8 * (1 - this.t / this.life), 0, .8); } }); } } } } }); } }
};
/* =========================== صلاح الدين =========================== */
SKL.salah = {
  mid: { key: 'sl_combo', n: 'ثلاثية السيف', ico: '⚔️', cost: 30, cd: 5, pose: 'slash', hit: .15, dur: 1.4, reach: 3.4, run(S) { const H = S.hero; const t = skTarget(S, 5); if (t) faceTo(S, t.pos); [[0, 55], [.42, 55], [.84, 95]].forEach(([d, dm], i) => later(S, d, () => { if (S.state !== 'play' || H.hp <= 0) return; restartAct(S, 'slash'); H.strikeDur = .5; sfx(S, 'whoosh'); const h = boneW(S, 'R', 'hand'); spawnFx(S, 'flash', h.clone().addScaledVector(fwdOf(S), .6), .18, '#ffe9a0', .9); meleeCone(S, 3.3, dm, 'mid', { knock: i === 2 ? 3.2 : .6, col: '#ffe9a0', size: .6 }); sfx(S, 'hit'); })); } },
  s2: { key: 'sl_shield', n: 'الدرع والرد', ico: '🛡️', cost: 30, cd: 8, pose: 'raise', hit: .05, dur: 1.5, need: 'none', run(S) { const H = S.hero; H.dodgeT = Math.max(H.dodgeT, 1.1); sfx(S, 'whoosh'); const dome = new T.Mesh(new T.SphereGeometry(1.5, 14, 10, 0, PI * 2, 0, PI / 2), new T.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .25, depthWrite: false, side: T.DoubleSide })); dome.position.copy(H.pos); S.scene.add(dome); addObj(S, { m: dome, t: 0, life: 1.1, update() { dome.position.set(H.pos.x, H.pos.y, H.pos.z); dome.material.opacity = .25 + Math.sin(this.t * 14) * .08; } }); later(S, 1.1, () => { if (S.state !== 'play' || H.hp <= 0) return; restartAct(S, 'slash'); H.strikeDur = .5; sfx(S, 'hit'); meleeCone(S, 3.4, 150, 'mid', { knock: 3.4, col: '#ffd166', stun: .7, size: .9 }); spawnFx(S, 'flash', H.pos.clone().addScaledVector(fwdOf(S), 1.6).setY(H.pos.y + 1.2), .25, '#ffd166', 1.3); }); } },
  s3: { key: 'sl_arrows', n: 'وابل السهام', ico: '🏹', cost: 30, cd: 7, pose: 'shoot', hit: .3, dur: .9, run(S) { const H = S.hero; const t = skTarget(S, 22); if (t) faceTo(S, t.pos); for (let i = 0; i < 5; i++) later(S, i * .12, () => { if (S.state !== 'play') return; sfx(S, 'whoosh'); const from = boneW(S, 'L', 'hand').add(new V3(0, .2, 0)); const tg = skTarget(S, 24) || t; const aim = tg ? eCenter(tg) : from.clone().addScaledVector(fwdOf(S), 14).setY(S.ground + 1); aim.add(new V3(rnd(-1, 1), 0, rnd(-1, 1))); const T0 = clamp(Math.hypot(aim.x - from.x, aim.z - from.z) / 28, .3, .9), G = 14; const ar = new T.Group(); const sh = new T.Mesh(new T.CylinderGeometry(.018, .018, 1.1, 5), new T.MeshStandardMaterial({ color: '#8b5a2b' })); sh.rotation.x = PI / 2; const hd = new T.Mesh(new T.ConeGeometry(.05, .15, 6), new T.MeshStandardMaterial({ color: '#cfd3da' })); hd.rotation.x = PI / 2; hd.position.z = .6; ar.add(sh, hd); proj(S, { pos: from, vel: new V3((aim.x - from.x) / T0, (aim.y - from.y + .5 * G * T0 * T0) / T0, (aim.z - from.z) / T0), grav: G, r: .5, life: 1.5, mesh: ar, orient: true, onHit: (e, p) => { dmgTo(S, e, 38, 'mid', { knock: .5, col: '#cfd3da', size: .4 }); } }); }); } },
  ult: { key: 'sl_cav', n: 'اندفاع الفرسان', ico: '🐎', cost: 70, cd: 14, pose: 'raise', hit: .4, dur: 1.2, run(S) { const H = S.hero; bannerBuff(S, '#c0392b', 7); const f = fwdOf(S), side = new V3(-f.z, 0, f.x); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .5); for (let i = -2; i <= 2; i++) { const start = H.pos.clone().addScaledVector(side, i * 2.6).addScaledVector(f, -10 - Math.abs(i)); const hm = horseMesh(['#7a5230', '#4a3220', '#c9b99a', '#2b2b2b', '#6b4a2b'][i + 2]); hm.rotation.y = H.yaw; const pr = proj(S, { pos: new V3(start.x, S.ground, start.z), vel: f.clone().multiplyScalar(21), r: 1.3, life: 2.6, mesh: hm, pierce: true, groundY: -9, onHit: e => { dmgTo(S, e, 270 / 3, 'ult', { knock: 4, col: '#ffd166', shake: .6, size: .9 }); e.stunT = Math.max(e.stunT || 0, 1); }, onTick(p) { const w = p.t * 16; hm.legs.forEach((l, k) => { l.rotation.x = Math.sin(w + (k % 2 ? PI : 0) + (k > 1 ? PI / 2 : 0)) * .7; }); hm.position.y = Math.abs(Math.sin(w)) * .12; if (Math.random() < .35) puff(S, p.pos.clone().setY(S.ground + .15), '#b9a98a', .3, .6, 3); } }); } } }
};
/* =========================== محمد الفاتح =========================== */
SKL.mehmed = {
  mid: { key: 'mh_mace', n: 'دوران الدبوس', ico: '🔨', cost: 30, cd: 6, pose: 'smash', hit: .45, dur: 1.2, reach: 3.6, run(S) { const H = S.hero; const t = skTarget(S, 5); if (t) faceTo(S, t.pos); sfx(S, 'whoosh'); const base = H.yaw; driveHero(S, .5, (dt, k) => { H.yaw = base + k * PI * 2; H.vel.set(0, 0, 0); H.A.p.act = 'slash'; H.A.p.actT = (k * 2) % 1; H.strikeT = 0; H.strikeDur = .8; }, () => { H.yaw = base; restartAct(S, 'smash'); H.strikeDur = .5; sfx(S, 'boom'); const hit = meleeCone(S, 3.7, 190, 'mid', { knock: 4, col: '#d0d0d0', shake: .8, size: 1 }); shockwave(S, H.pos.clone().addScaledVector(fwdOf(S), 2), 2.8, '#b9a98a', .45, { dust: 8 }); }); } },
  s2: { key: 'mh_wall', n: 'سور القلعة', ico: '🧱', cost: 30, cd: 9, pose: 'raise', hit: .1, dur: 1.2, need: 'none', run(S) { const H = S.hero; const f = fwdOf(S), side = new V3(-f.z, 0, f.x); H.dodgeT = Math.max(H.dodgeT, 1.6); sfx(S, 'boom'); const g = new T.Group(); for (let i = -3; i <= 3; i++) { const b = new T.Mesh(new T.BoxGeometry(.9, 2.6, .8), new T.MeshStandardMaterial({ color: '#a89878', roughness: 1 })); b.position.copy(side).multiplyScalar(i * .95); b.position.y = -1.5; g.add(b); const m = new T.Mesh(new T.BoxGeometry(.5, .4, .8), new T.MeshStandardMaterial({ color: '#a89878' })); m.position.set(b.position.x, 1.5, 0); if (i % 2 === 0) g.add(m); } g.position.set(H.pos.x + f.x * 1.8, S.ground, H.pos.z + f.z * 1.8); g.rotation.y = H.yaw; S.scene.add(g); const bs = g.children.filter(c => c.geometry.parameters.height === 2.6); addObj(S, { m: g, t: 0, life: 3.0, kind: 'wall', update(dt) { const k = clamp(this.t / .35, 0, 1), out = this.t > 2.6 ? (this.t - 2.6) / .4 : 0; bs.forEach(b => { b.position.y = lerp(-1.5, 1.3, k) - out * 2.8; }); for (const e of aliveEnemies(S)) { const dx = e.pos.x - g.position.x, dz = e.pos.z - g.position.z; const along = dx * side.x + dz * side.z, depth = dx * f.x + dz * f.z; if (Math.abs(along) < 3.4 && Math.abs(depth) < .9 && this.t < 2.6) { e.pos.x += f.x * (depth < 0 ? -1 : 1) * 4 * dt; e.pos.z += f.z * (depth < 0 ? -1 : 1) * 4 * dt; } } } }); shockwave(S, g.position, 3, '#b9a98a', .4, { dust: 10 }); } },
  s3: { key: 'mh_cannon', n: 'مدفع الحصار', ico: '💣', cost: 30, cd: 8, pose: 'shoot', hit: .5, dur: 1.2, run(S) { const H = S.hero; const t = skTarget(S, 26); if (t) faceTo(S, t.pos); const f = fwdOf(S), side = new V3(-f.z, 0, f.x); const cp = H.pos.clone().addScaledVector(side, 1.8).addScaledVector(f, 1.2); const cm = cannonMesh(); cm.position.set(cp.x, S.ground, cp.z); cm.rotation.y = H.yaw; S.scene.add(cm); sfx(S, 'whoosh'); addObj(S, { m: cm, t: 0, life: 2.2, update() { } }); later(S, .55, () => { const mouth = cp.clone().addScaledVector(f, 1.2).setY(S.ground + 1.1); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .6); for (let i = 0; i < 10; i++) puff(S, mouth.clone().add(new V3(rnd(-.3, .3), rnd(0, .6), rnd(-.3, .3))).addScaledVector(f, rnd(0, 1.2)), '#d8d8d8', .45, 1.2, 3); spawnFx(S, 'flash', mouth, .2, '#ffb347', 1.6); const aim = t ? eCenter(t) : mouth.clone().addScaledVector(f, 16).setY(S.ground); const T0 = clamp(Math.hypot(aim.x - mouth.x, aim.z - mouth.z) / 26, .45, 1.1), G = 16; const ball = new T.Mesh(_sphGeo, new T.MeshStandardMaterial({ color: '#202225', metalness: .8, roughness: .35 })); ball.scale.setScalar(.34); const boom = p => { blast(S, p.pos.clone().setY(S.ground), 4.2, '#c9b99a', 200, 'mid', { knock: 4, shake: .9, dust: 16, dustCol: '#9c8d72' }); for (let i = 0; i < 8; i++) puff(S, p.pos.clone().setY(S.ground + .3).add(new V3(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5))), '#8a8272', .6, 1.4, 3); }; proj(S, { pos: mouth, vel: new V3((aim.x - mouth.x) / T0, (aim.y - mouth.y + .5 * G * T0 * T0) / T0, (aim.z - mouth.z) / T0), grav: G, r: .8, life: 3, mesh: ball, trailCol: '#cfcfcf', trailSize: .4, onHit: (e, p) => boom(p), onGround: p => boom(p) }); }); } },
  ult: { key: 'mh_barrage', n: 'وابل الفتح', ico: '🏰', cost: 70, cd: 14, pose: 'raise', hit: .4, dur: 1.8, run(S) { const H = S.hero; bannerBuff(S, '#b3261e', 7); const f = fwdOf(S); const c = H.pos.clone().addScaledVector(f, 8); sfx(S, 'boom'); for (let i = 0; i < 6; i++) later(S, i * .22, () => { if (S.state !== 'play') return; const p = c.clone().add(new V3(rnd(-4.5, 4.5), 0, rnd(-4, 4))); const mk = new T.Mesh(_ringGeo, mat('#ffb347', true, .5)); mk.rotation.x = -PI / 2; mk.position.set(p.x, S.ground + .06, p.z); mk.scale.setScalar(1.8); addObj(S, { m: mk, t: 0, life: .75, update() { } }); const ball = new T.Mesh(_sphGeo, new T.MeshStandardMaterial({ color: '#202225', metalness: .8, roughness: .35 })); ball.scale.setScalar(.38); proj(S, { pos: new V3(p.x - f.x * 6, S.ground + 16, p.z - f.z * 6), vel: new V3(f.x * 8, -24, f.z * 8), r: .7, life: 1.6, mesh: ball, trailCol: '#cfcfcf', trailSize: .35, groundY: .15, onHit: (e, q) => blast(S, q.pos.clone(), 3.4, '#c9b99a', 270 / 6 * 1.3, 'ult', { knock: 3, shake: .6, dust: 10, dustCol: '#9c8d72' }), onGround: q => { blast(S, q.pos.clone(), 3.4, '#c9b99a', 270 / 6 * 1.3, 'ult', { knock: 3, shake: .6, dust: 10, dustCol: '#9c8d72' }); } }); }); } }
};

/* ================== مؤثرات المواجهة الجماعية (محلي/أونلاين) ==================
   نفس مهارات البطل المرئية (شبكة/صاعقة/صخرة/حرارة/صاروخ…) تُعرض عند الهجوم الناجح؛ الضرر والنتيجة تأتيان من قواعد المواجهة المتزامنة كما هي،
   وكل جهاز يعرض المؤثر نفسه لأنه مشتق من (البطل المهاجم، الضحية) فقط — لا يتغير النظام الأونلاين. */
function boneA(A, side, part) { const b = A.B && A.B[side] && A.B[side][part]; const v = new V3(); if (b) { b.updateWorldMatrix(true, false); v.setFromMatrixPosition(b.matrixWorld); } return v; }
PH4.duelFx = function (S, att, vic, flightT) {
  try {
    S.cam = S.cam || { shake: 0 }; const A = att.A, key = (att.pl && att.pl.hero) || A.key || ''; const hand = s => boneA(A, s || 'R', 'hand'); const head = () => { const b = A.B && A.B.head; const v = new V3(); if (b) { b.updateWorldMatrix(true, false); v.setFromMatrixPosition(b.matrixWorld); } return v; };
    const to = new V3(vic.pos.x, S.ground + 1.2, vic.pos.z); const from = hand('R'); const FT = flightT || .45; const L = from.distanceTo(to); const dir = to.clone().sub(from).normalize(); const spd = L / FT;
    const ghost = (col, size) => { const m = new T.Mesh(_sphGeo, mat(col, true, .9)); m.scale.setScalar(size); return m; };
    const hit = (col, R, dust) => { const m = new T.Mesh(_sphGeo, mat(col, true, .85)); m.scale.setScalar(.4); m.position.copy(to); addObj(S, { m, t: 0, life: .3, update() { m.scale.setScalar(.4 + this.t * 5); m.material.opacity = clamp(.85 * (1 - this.t / this.life), 0, .85); } }); shockwave(S, new V3(vic.pos.x, S.ground, vic.pos.z), R || 2.6, col, .5, { dust: dust == null ? 6 : dust }); S.shake = Math.max(S.shake || 0, .5); };
    const arc = (mesh, G, spin, onEnd) => { const a = from.clone(); const vy = (to.y - a.y + .5 * G * FT * FT) / FT; proj(S, { pos: a, vel: new V3((to.x - a.x) / FT, vy, (to.z - a.z) / FT), grav: G, r: .01, life: FT, mesh, spin, groundY: -9, onEnd }); };
    const line = (mesh, onEnd, orient) => proj(S, { pos: from.clone(), vel: dir.clone().multiplyScalar(spd), r: .01, life: FT, mesh, groundY: -9, orient, onEnd });
    switch (key) {
      case 'black': case 'spider': if (PH4.web && PH4.web.ready) { PH4.web.duel(S, att, vic, FT, false); break; } { const web = ghost('#ffffff', .22); web.material = mat('#ffffff', false, 1); const p = line(web, () => { wrapEnemy(S, vic, 1.4); hit('#ffffff', 2.2, 3); }); strand(S, () => hand('R'), () => p.pos, '#ffffff', FT, .03); later(S, FT, () => strand(S, () => hand('R'), () => new V3(vic.pos.x, S.ground + 1.2, vic.pos.z), '#ffffff', 1.2, .035)); break; }
      case 'flash': { for (let i = 0; i < 4; i++) later(S, i * .08, () => { afterimage(S, att.pos, att.yaw, '#ffe95a', .3); bolt(S, att.pos.clone().setY(S.ground + 1), to, '#ffe95a', .2, .05, 6); }); later(S, FT * .6, () => hit('#ffe95a', 3, 2)); break; }
      case 'hulk': { const r = new T.Mesh(_rockGeo, new T.MeshStandardMaterial({ color: '#7d746a', roughness: 1, flatShading: true })); arc(r, 22, 9, () => hit('#c9b79c', 3.6, 14)); break; }
      case 'superman': { const bl = beamMesh('#ff3b2f'), br = beamMesh('#ff3b2f'), g = new T.Group(); g.add(bl, br); addObj(S, { m: g, t: 0, life: .7, update() { const h = head(), f = new V3(Math.sin(att.yaw), 0, Math.cos(att.yaw)); const a1 = h.clone().add(new V3(f.z * .09, -.02, -f.x * .09)), a2 = h.clone().add(new V3(-f.z * .09, -.02, f.x * .09)); setBeam(bl, a1, to, .07); setBeam(br, a2, to, .07); } }); later(S, .15, () => hit('#ff6a3a', 2.4, 2)); break; }
      case 'ironman': { const m = missileMesh('#e23'); line(m, () => hit('#ffae42', 3.2, 8), true); break; }
      case 'batman': { const g = new T.Group(), m = batarangMesh(); g.add(m); const pr = line(g, () => hit('#8a7dff', 2.2, 2)); pr.spin = 0; addObj(S, { m: new T.Group(), t: 0, life: FT, update(dt) { m.rotation.y += dt * 24; } }); break; }
      case 'joker': { const can = new T.Mesh(new T.CylinderGeometry(.14, .14, .4, 8), new T.MeshStandardMaterial({ color: '#8a2be2' })); arc(can, 18, 10, () => { hit('#7dff4a', 2.4, 2); for (let i = 0; i < 7; i++) puff(S, to.clone().add(new V3(rnd(-1, 1), rnd(-.5, .6), rnd(-1, 1))), '#7dff4a', .8, 1.4, 2); }); break; }
      case 'venom': { for (let i = 0; i < 3; i++) { const tip = new T.Mesh(_sphGeo, mat('#0a0a0a', false, 1)); tip.scale.setScalar(.16); const off = new V3(rnd(-1, 1), rnd(-.4, .8), rnd(-1, 1)); const p = proj(S, { pos: from.clone(), vel: dir.clone().multiplyScalar(spd).add(off), r: .01, life: FT, mesh: tip, groundY: -9, onEnd: () => { if (i === 0) hit('#7dff9a', 2.4, 3); } }); strand(S, () => from.clone(), () => p.pos, '#0a0a0a', FT, .06); } break; }
      case 'goblin': { const pk = new T.Mesh(_sphGeo, new T.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#aa3300', emissiveIntensity: .6 })); pk.scale.set(.28, .24, .28); arc(pk, 20, 8, () => hit('#ff7a1a', 3.2, 6)); break; }
      case 'thanos': { const o = ghost('#c77dff', .5); const h2 = ghost('#c77dff', 1); h2.material.opacity = .3; const g = new T.Group(); g.add(o, h2); line(g, () => hit('#c77dff', 3, 4)); break; }
      case 'salah': { for (let i = 0; i < 3; i++) later(S, i * .1, () => { const ar = new T.Group(); const sh = new T.Mesh(new T.CylinderGeometry(.018, .018, 1.1, 5), new T.MeshStandardMaterial({ color: '#8b5a2b' })); sh.rotation.x = PI / 2; const hd = new T.Mesh(new T.ConeGeometry(.05, .15, 6), new T.MeshStandardMaterial({ color: '#cfd3da' })); hd.rotation.x = PI / 2; hd.position.z = .6; ar.add(sh, hd); const a = from.clone(), T0 = FT, G = 12; proj(S, { pos: a, vel: new V3((to.x - a.x) / T0, (to.y - a.y + .5 * G * T0 * T0) / T0, (to.z - a.z) / T0), grav: G, r: .01, life: T0, mesh: ar, orient: true, groundY: -9, onEnd: () => { if (i === 2) hit('#ffd166', 2.4, 2); } }); }); break; }
      case 'mehmed': { const f = new V3(Math.sin(att.yaw), 0, Math.cos(att.yaw)); const cm = cannonMesh(); cm.position.set(att.pos.x + f.z * 1.6, S.ground, att.pos.z - f.x * 1.6); cm.rotation.y = att.yaw; S.scene.add(cm); addObj(S, { m: cm, t: 0, life: 1.6, update() { } }); const mouth = cm.position.clone().addScaledVector(f, 1.2).setY(S.ground + 1.1); for (let i = 0; i < 8; i++) puff(S, mouth.clone().add(new V3(rnd(-.3, .3), rnd(0, .5), rnd(-.3, .3))), '#d8d8d8', .45, 1.1, 3); const ball = new T.Mesh(_sphGeo, new T.MeshStandardMaterial({ color: '#202225', metalness: .8, roughness: .35 })); ball.scale.setScalar(.34); const a = mouth.clone(), G = 14; proj(S, { pos: a, vel: new V3((to.x - a.x) / FT, (to.y - a.y + .5 * G * FT * FT) / FT, (to.z - a.z) / FT), grav: G, r: .01, life: FT, mesh: ball, groundY: -9, onEnd: () => { hit('#c9b99a', 3.8, 14); for (let i = 0; i < 6; i++) puff(S, to.clone().add(new V3(rnd(-1.2, 1.2), -.8, rnd(-1.2, 1.2))), '#8a8272', .6, 1.4, 3); } }); break; }
      default: hit('#ffe08a', 2.4, 3);
    }
  } catch (e) { console.warn('duelFx', e); }
};

/* ================== قدرات خصم المصارعة ==================
   كل خصم عنده ٤ قدرات بنفس أسماء مهارات اللاعب. قبل كل قدرة بيظهر اسمها ووقت تحضير،
   واللاعب يقدر يهرب منها: يتحرك، يراوغ، يصد، أو ينط فوق الموجة الأرضية.
   سهل: قدرة واحدة وكل فين وفين · متوسط: ٣ قدرات والقاضية أحيانًا · صعب: الأربعة وبسرعة */
const DUEL_LEVEL = {
  easy:   { first: 9, gap: [13, 17], slots: ['mid'], ultGap: 1e9, dmg: 9,  wind: 1.15 },
  medium: { first: 2.5, gap: [5, 7], slots: ['mid', 's2', 's3'], ultGap: 22, dmg: 20, wind: .85, poise: 1.2 },
  hard:   { first: .8, gap: [2.4, 3.4], slots: ['mid', 's2', 's3'], ultGap: 11, dmg: 32, wind: .65, poise: 2.4 }
};
const DM = (t, o) => Object.assign({ t, pose: t === 'slam' || t === 'leap' ? 'smash' : (t === 'dash' || t === 'teleport' ? 'punch' : 'shoot') }, o || {});
const DUEL_MOVES = {
  superman: { mid: DM('dash', { col: '#ffd166' }), s2: DM('beam', { from: 'eyes', col: '#ff2a1a' }), s3: DM('leap', { R: 3.8, col: '#ffd9a0' }), ult: DM('beam', { from: 'eyes', col: '#ff2a1a', long: 1 }) },
  ironman:  { mid: DM('beam', { from: 'hands', col: '#7fe8ff' }), s2: DM('shot', { n: 1, col: '#ff7a3c', size: .28 }), s3: DM('shot', { n: 4, col: '#ffae42', size: .2 }), ult: DM('slam', { R: 7, col: '#9be8ff' }) },
  batman:   { mid: DM('shot', { n: 1, col: '#2b2f38', size: .22, spin: 1 }), s2: DM('teleport', { col: '#6b7280' }), s3: DM('pull', { col: '#d7dbe2' }), ult: DM('teleport', { col: '#8a7dff', hits: 3 }) },
  thanos:   { mid: DM('dash', { col: '#c77dff' }), s2: DM('shot', { n: 1, col: '#c77dff', size: .5 }), s3: DM('pull', { col: '#b06bff' }), ult: DM('beam', { from: 'glove', col: '#c14bff', long: 1 }) },
  hulk:     { mid: DM('slam', { R: 4.8, col: '#d9c9a8' }), s2: DM('shot', { n: 1, col: '#8b7f6a', size: .55 }), s3: DM('dash', { col: '#7dff6a' }), ult: DM('leap', { R: 5.6, col: '#c9e8a0' }) },
  flash:    { mid: DM('dash', { col: '#ffe95a' }), s2: DM('shot', { n: 3, col: '#ffe95a', size: .2, fast: 1 }), s3: DM('teleport', { col: '#ffe95a', hits: 2 }), ult: DM('slam', { R: 5.5, col: '#ffe95a' }) },
  venom:    { mid: DM('dash', { col: '#7dff9a' }), s2: DM('pull', { col: '#111111' }), s3: DM('shot', { n: 3, col: '#1a1a22', size: .26, web: 1 }), ult: DM('slam', { R: 6.5, col: '#b967ff' }) },
  spider:   { mid: DM('shot', { n: 1, col: '#ffffff', size: .26, web: 1 }), s2: DM('pull', { col: '#ffffff' }), s3: DM('shot', { n: 3, col: '#ffffff', size: .2, web: 1 }), ult: DM('slam', { R: 6, col: '#eef6ff' }) },
  goblin:   { mid: DM('dash', { col: '#ff9f3c' }), s2: DM('shot', { n: 1, col: '#ff7a1a', size: .34 }), s3: DM('shot', { n: 3, col: '#ff7a1a', size: .24 }), ult: DM('cloud', { n: 4, col: '#ff7a1a' }) },
  doom:     { mid: DM('beam', { from: 'hands', col: '#46ff8a' }), s2: DM('shot', { n: 3, col: '#3dff8a', size: .24 }), s3: DM('slam', { R: 5.2, col: '#8dffc0' }), ult: DM('beam', { from: 'hands', col: '#2bff77', long: 1 }) },
  thor:     { mid: DM('shot', { n: 1, col: '#8fd8ff', size: .36, spin: 1 }), s2: DM('beam', { from: 'hands', col: '#bfe9ff' }), s3: DM('slam', { R: 5, col: '#8fd8ff' }), ult: DM('leap', { R: 6, col: '#dff4ff' }) },
  black:    { mid: DM('shot', { n: 1, col: '#1a1a22', size: .26, web: 1 }), s2: DM('pull', { col: '#1a1a22' }), s3: DM('shot', { n: 3, col: '#1a1a22', size: .2, web: 1 }), ult: DM('slam', { R: 6, col: '#8a90a0' }) },
  goku:     { mid: DM('beam', { from: 'hands', col: '#6fd3ff' }), s2: DM('teleport', { col: '#ffe95a' }), s3: DM('shot', { n: 3, col: '#6fd3ff', size: .26 }), ult: DM('beam', { from: 'hands', col: '#6fd3ff', long: 1 }) },
  vegeta:   { mid: DM('beam', { from: 'hands', col: '#c58bff' }), s2: DM('shot', { n: 4, col: '#c58bff', size: .2 }), s3: DM('dash', { col: '#ffe95a' }), ult: DM('beam', { from: 'hands', col: '#ffe95a', long: 1 }) },
  joker:    { mid: DM('cloud', { n: 1, col: '#7dff4a' }), s2: DM('shot', { n: 1, col: '#8a2be2', size: .34 }), s3: DM('shot', { n: 3, col: '#ffffff', size: .18 }), ult: DM('slam', { R: 6, col: '#ff5a7a' }) }
};
for (const k of ['salah', 'mehmed', 'qutuz', 'baybars', 'osman', 'alparslan', 'tariq', 'tashfin']) DUEL_MOVES[k] = { mid: DM('dash', { col: '#ffd166' }), s2: DM('shot', { n: 3, col: '#c9a86a', size: .14, fast: 1 }), s3: DM('slam', { R: 4.4, col: '#ffd9a0' }), ult: DM('shot', { n: 6, col: '#ffd166', size: .16, fast: 1 }) };
const DUEL_MOVES_DEF = { mid: DM('dash', { col: '#ffd166' }), s2: DM('shot', { n: 1, col: '#ffd166', size: .3 }), s3: DM('slam', { R: 4.5, col: '#ffd9a0' }), ult: DM('slam', { R: 6.5, col: '#ff8a3c' }) };
function duelMoveName(k, slot) { const K = SKL[k] && SKL[k][slot]; return K ? K.ico + ' ' + K.n : (slot === 'ult' ? '🔥 القاضية' : '✨ قدرة خاصة'); }
function duelWarn(S, name, big) {   /* اسم القدرة أعلى الشاشة (مش تحت الأزرار) */
  let w = S.root.querySelector('#ph4warn');
  if (!w) { w = document.createElement('div'); w.id = 'ph4warn'; w.setAttribute('role', 'status'); w.style.cssText = 'position:absolute;top:27%;left:50%;transform:translateX(-50%);z-index:6;white-space:nowrap;pointer-events:none;direction:rtl;font-weight:900;font-size:19px;color:#fff;padding:6px 16px;border-radius:99px;border:2px solid #ff6b5a;background:rgba(120,16,10,.82);transition:opacity .25s'; S.root.appendChild(w); }
  w.textContent = '⚠ ' + name + (big ? ' — اهرب!' : ''); w.style.opacity = '1'; clearTimeout(S.warnT); S.warnT = setTimeout(() => { w.style.opacity = '0'; }, 1400);
}
function duelCast(S, e, L, dist) {
  const k = (e.duel || e.kit).key, set = DUEL_MOVES[k] || DUEL_MOVES_DEF;
  let slot;
  if (S.t >= (e.ultAt == null ? (e.ultAt = S.t + L.ultGap * .6) : e.ultAt)) { slot = 'ult'; e.ultAt = S.t + L.ultGap; }
  else { let pool = L.slots.filter(x => x !== e.lastSlot); if (!pool.length) pool = L.slots; slot = pool[Math.floor(Math.random() * pool.length)]; }
  e.lastSlot = slot;
  const gap = L.gap[0] + Math.random() * (L.gap[1] - L.gap[0]);
  e.castAt = S.t + gap; S.duelCastLock = S.t + L.wind + 1.1;   /* خصم واحد بس يستخدم قدرة في نفس اللحظة */
  let mv = set[slot];
  if (airborne(S, fUp(S, e.tgt) ? e.tgt : S.hero) && !/beam|shot|pull/.test(mv.t)) mv = DM('shot', { n: slot === 'ult' ? 3 : 1, col: mv.col, size: .4 });   /* هدف في الهوا: لازم حاجة بتتحدف */
  e.cast = { t: 0, wind: L.wind + (slot === 'ult' ? .35 : 0), mv, slot, dmg: Math.round(L.dmg * (slot === 'ult' ? 1.7 : 1)) };
  const st = e.duelStats; if (st) { st.abilities.push(slot); }
  duelWarn(S, duelMoveName(k, slot), slot === 'ult');
  if (dist < 4.5 && L.poise && (mv.t === 'beam' || mv.t === 'shot' || mv.t === 'pull' || mv.t === 'cloud' || mv.t === 'dash')) e.backT = .4;
  e.windup = null; e.dodgeT = 0; if (e.atkCd > 90) e.atkCd = .6;
  const c = eCenter(e); spawnFx(S, 'flash', c, e.cast.wind, mv.col, 1.3);
}
function duelHit(S, e, dmg, v) { v = v || S.hero; if (S.state !== 'play' || S.Q || e.hp <= 0) return; if (v === S.hero && S.hero.hp <= 0) return; hurtFriend(S, e, v, dmg); updateHudLive(S); }
function duelRelease(S, e, c) {
  const H = fUp(S, e.tgt) ? e.tgt : S.hero, m = c.mv, k = (e.duel || e.kit).key;   /* هدف القدرة */
  if (!fUp(S, H) || S.state !== 'play') return;
  const tall = f => (f.cfg && f.cfg.h) || 1.85;
  const hc = () => new V3(H.pos.x, H.pos.y + tall(H) * .55, H.pos.z);
  const fwd = () => new V3(Math.sin(e.yaw), 0, Math.cos(e.yaw));
  const hand = s => { const v = boneA(e.A, s || 'R', 'hand'); return v.lengthSq() ? v : eCenter(e); };
  const head = sg => { const b = e.A.B && e.A.B.head; const v = new V3(); if (b) { b.updateWorldMatrix(true, false); v.setFromMatrixPosition(b.matrixWorld); } else v.copy(eCenter(e)).y += .8; const f = fwd(); return v.add(new V3(f.z * .08 * sg, .02, -f.x * .08 * sg)).addScaledVector(f, .18); };
  const alive = () => e.hp > 0 && e.A.holder.visible;
  if (m.t === 'beam') {
    const dur = m.long ? 1.5 : .75, srcs = m.from === 'eyes' ? [() => head(-1), () => head(1)] : (m.from === 'glove' ? [() => hand('L')] : [() => hand('L'), () => hand('R')]);
    const r = m.from === 'glove' ? .13 : (m.from === 'eyes' ? .05 : .085);
    const g = new T.Group(), beams = srcs.map(() => { const b = beamMesh(m.col); g.add(b); return b; }), tip = new T.Mesh(_sphGeo, mat(m.col, true, .85)); g.add(tip);
    /* الشعاع بيلحق اللاعب ببطء: لو فضلت بتجري بتهرب منه */
    const aim = hc(); let hits = 0, next = .12;
    addObj(S, { m: g, t: 0, life: dur, kind: 'ebeam', update(dt) {
      if (!alive()) { g.visible = false; return; }
      const want = hc(), d = want.clone().sub(aim), step = (m.long ? 3.4 : 2.6) * dt; if (d.length() > step) d.setLength(step); aim.add(d);
      beams.forEach((b, i) => setBeam(b, srcs[i](), aim, r * (1 + Math.sin(this.t * 40) * .18))); tip.position.copy(aim); tip.scale.setScalar(r * 1.7);
      if (this.t >= next && hits < (m.long ? 2 : 1) && aim.distanceTo(want) < .75) { hits++; next = this.t + .6; duelHit(S, e, c.dmg, H); }
    } });
    sfx(S, 'beam'); S.cam.shake = Math.max(S.cam.shake, .35);
  } else if (m.t === 'shot') {
    const n = m.n || 1;
    for (let i = 0; i < n; i++) later(S, i * .16, () => {
      if (!alive() || S.state !== 'play') return;
      const from = hand(i % 2 ? 'L' : 'R'), spd = m.fast ? 17 : 11.5;
      const to = hc(); if (n > 1) { to.x += (Math.random() - .5) * 1.4; to.z += (Math.random() - .5) * 1.4; }
      const vel = to.sub(from).normalize().multiplyScalar(spd);
      const bat = (e.duel || e.kit || {}).key === 'batman'; PH4._auVoice && e.duel && PH4._auVoice(e.duel.key, 'effort', .8);
      const ball = bat ? batarangMesh() : new T.Mesh(_sphGeo, mat(m.col, false, 1));
      if (!bat) { ball.scale.setScalar(m.size); if (m.spin) ball.scale.set(m.size * 1.8, m.size * .3, m.size); const halo = new T.Mesh(_sphGeo, mat(m.col === '#1a1a22' ? '#8a7dff' : m.col, true, .35)); halo.scale.setScalar(2); ball.add(halo); }
      ball.position.copy(from);
      let done = false;
      addObj(S, { m: ball, t: 0, life: 1.7, kind: 'eshot', update(dt) {
        if (done) return; ball.position.addScaledVector(vel, dt); if (m.spin || bat) ball.rotation.y += dt * 22;
        for (const f of friends(S)) { if (Math.hypot(ball.position.x - f.pos.x, ball.position.z - f.pos.z) < .7 && Math.abs(ball.position.y - (f.pos.y + tall(f) * .55)) < 1.15) { done = true; ball.visible = false; spawnFx(S, 'flash', ball.position.clone(), .25, m.col, 1.2); duelHit(S, e, Math.round(c.dmg * (n > 1 ? .5 : 1)), f); break; } }
      } });
      if (m.web) strand(S, () => hand(i % 2 ? 'L' : 'R'), () => ball.position.clone(), m.col, .5, .03, { sag: .5 });
      sfx(S, m.web ? 'web' : 'whoosh');
    });
  } else if (m.t === 'slam' || m.t === 'leap') {
    const wave = () => {
      const at = e.pos.clone(); at.y = S.ground; const sw = shockwave(S, at, m.R, m.col, .6, { dust: 12, cracks: 6 }); const got = new Set(); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .7);
      addObj(S, { m: new T.Group(), t: 0, life: .6, kind: 'watch', update() { for (const f of friends(S)) { if (got.has(f)) continue; const d = Math.hypot(f.pos.x - at.x, f.pos.z - at.z); if (d <= (sw.r || 0) + .4 && d <= m.R) { got.add(f); if (f === S.hero && f.pos.y - S.ground > .75) floatText(S, 'نطّيت فوقها!', 'miss'); else duelHit(S, e, c.dmg, f); } } } });
    };
    if (m.t === 'leap') {
      const a = e.pos.clone(), b = H.pos.clone(); b.y = a.y; const mark = shockwave(S, b, m.R * .6, '#ff3b30', .7, { dust: 0 });
      addObj(S, { m: new T.Group(), t: 0, life: .7, kind: 'watch', update() { if (!alive()) return; const q = clamp(this.t / .65, 0, 1); e.pos.x = lerp(a.x, b.x, q); e.pos.z = lerp(a.z, b.z, q); e.pos.y = a.y + Math.sin(q * Math.PI) * 4.5; }, onEnd() { e.pos.y = a.y; if (alive()) wave(); } });
    } else wave();
  } else if (m.t === 'dash') {
    const a = e.pos.clone(), dir = fwd(), len = Math.min(9, Math.hypot(H.pos.x - a.x, H.pos.z - a.z) + 1.5); const got = new Set(); let gh = 0; sfx(S, 'whoosh');
    addObj(S, { m: new T.Group(), t: 0, life: .42, kind: 'watch', update() {
      if (!alive()) return; const q = clamp(this.t / .38, 0, 1); e.pos.x = a.x + dir.x * len * q; e.pos.z = a.z + dir.z * len * q; e.A.p.act = 'punch'; e.A.p.actT = q;
      if (this.t > gh) { gh = this.t + .07; afterimage(S, e.pos, e.yaw, m.col, .25); }
      for (const f of friends(S)) if (!got.has(f) && Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z) < 1.3 && Math.abs(f.pos.y - e.pos.y) < 2.2) { got.add(f); duelHit(S, e, c.dmg, f); }
    } });
  } else if (m.t === 'teleport') {
    const n = m.hits || 1;
    for (let i = 0; i < n; i++) later(S, i * .55, () => {
      if (!alive() || S.state !== 'play') return;
      for (let j = 0; j < 6; j++) puff(S, e.pos.clone().add(new V3((Math.random() - .5), .6 + Math.random(), (Math.random() - .5))), m.col, .3, .5, 1.5);
      const b = H.yaw + Math.PI + (i - 1) * .9; e.pos.x = H.pos.x + Math.sin(b) * 1.5; e.pos.z = H.pos.z + Math.cos(b) * 1.5; e.yaw = Math.atan2(H.pos.x - e.pos.x, H.pos.z - e.pos.z); sfx(S, 'whoosh');
      /* ومضة تحذير قبل الضربة: فرصة للمراوغة */
      spawnFx(S, 'flash', eCenter(e), .28, m.col, 1.1);
      later(S, .32, () => { if (alive() && Math.hypot(H.pos.x - e.pos.x, H.pos.z - e.pos.z) < 2.3 && !airborne(S, H)) { e.A.p.act = 'punch'; duelHit(S, e, Math.round(c.dmg * (n > 1 ? .55 : 1)), H); } else if (alive()) floatText(S, 'أخطأك', 'miss'); });
    });
  } else if (m.t === 'pull') {
    let got = false; const from = () => hand('R'); sfx(S, 'whoosh');
    strand(S, from, hc, m.col, .7, .05, { sag: .3 });
    const d0 = Math.hypot(H.pos.x - e.pos.x, H.pos.z - e.pos.z);
    if (H.dodgeT > 0 || H.guard) { floatText(S, 'فلتّ منها!', 'miss'); return; }
    addObj(S, { m: new T.Group(), t: 0, life: .5, kind: 'watch', update(dt) { if (!alive() || H.dodgeT > 0) return; const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz); if (d > 2) { const v = Math.min(d - 2, Math.max(8, d0 * 2) * dt); H.pos.x += dx / d * v; H.pos.z += dz / d * v; } if (!got && this.t > .3) { got = true; duelHit(S, e, Math.round(c.dmg * .8), H); } } });
  } else if (m.t === 'cloud') {
    for (let i = 0; i < (m.n || 1); i++) later(S, i * .25, () => {
      if (S.state !== 'play') return; const at = H.pos.clone(); if (i) { at.x += (Math.random() - .5) * 4; at.z += (Math.random() - .5) * 4; } at.y = S.ground;
      shockwave(S, at, 1.8, '#ff3b30', .75, { dust: 0 });
      later(S, .75, () => { if (S.state !== 'play') return; for (let j = 0; j < 8; j++) puff(S, at.clone().add(new V3((Math.random() - .5) * 2, .4 + Math.random() * 1.4, (Math.random() - .5) * 2)), m.col, .4, .8, 2); sfx(S, 'boom'); for (const f of friends(S)) if (!airborne(S, f) && Math.hypot(f.pos.x - at.x, f.pos.z - at.z) < 1.8) duelHit(S, e, Math.round(c.dmg * (m.n > 1 ? .7 : 1)), f); });
    });
  }
}

/* ------ التنفيذ المشترك ------ */
function slotKit(S, slot) { const k = SKL[heroKey(S)]; return k && k[slot]; }
function useSkill(S, slot) {
  if (S.state !== 'play' || S.res || S.paused || S.Q) return false; const H = S.hero; if (!H || H.hp <= 0) return false;
  const sk = slotKit(S, slot); if (!sk) return false;
  if (heroBusy(S) || S.t < (H.atkLockT || 0) || (S.sk && S.sk.drive)) return false;
  const cdLeft = (S.cdt[sk.key] || 0) - S.t; if (cdLeft > 0) { flashMsg(S, '«' + sk.n + '» في التبريد (' + Math.ceil(cdLeft) + ' ث)'); return false; }
  const need = slot === 'ult' ? Math.max(sk.cost, BAL.ultMinEnergy) : sk.cost; if (H.en < need) { flashMsg(S, 'الطاقة لا تكفي — «' + sk.n + '» تحتاج ' + need + '% (اضغط «اشحن رصيدك» ⚡)'); denyBtn(S, need, slot); return false; }
  const p = H.A.p; p.act = sk.pose || 'smash'; p.hand = null; H.strikeT = 0; H.strikeDur = sk.dur || .8; H.atkLockT = S.t + (sk.dur || .8) * .6;
  PH4._auVoice && (slot === 'ult' ? heroVoice(S, 'special', 1) : heroVoice(S, 'effort', .9)); sfx(S, 'whoosh');
  startPending(S, sk.hit || .3, () => {
    if (S.state !== 'play' || H.hp <= 0) return;
    if (sk.reach) { const f = fwdOf(S); const near = aliveEnemies(S).some(e => { const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz); return d <= sk.reach + BAL.hitTolerance && (d < 1.2 || (f.x * dx + f.z * dz) / (d || 1) > .2); }); if (!near) { H.airSwing = (H.airSwing || 0) + 1; return; } }   /* مهارة قريبة المدى: حركة في الهواء بلا ضرر ولا خصم طاقة */
    if (!consumeEnergy(S, sk.cost)) return;                      /* الخصم لحظة الإطلاق الفعلي فقط */
    S.cdt[sk.key] = S.t + sk.cd; S.curSkill = { key: sk.key, t: S.t }; if (slot === 'ult') { const xs = aliveEnemies(S).sort((a, b) => Math.hypot(a.pos.x - H.pos.x, a.pos.z - H.pos.z) - Math.hypot(b.pos.x - H.pos.x, b.pos.z - H.pos.z)); if (xs.length && Math.hypot(xs[0].pos.x - H.pos.x, xs[0].pos.z - H.pos.z) < 7) goreXray(S, xs); } try { sk.run(S); } catch (e) { console.warn('skill fail', sk.key, e); }
    try { const tg0 = skTarget(S, 30) || aliveEnemies(S)[0]; charHitFx(S, sk, tg0 ? [tg0] : [], slot === 'ult', slot); } catch (e) { console.warn('charFx', e); }
    S.sk && (S.sk.last = { key: sk.key, t: S.t });
  });
  return true;
}
PH4.useSkill = function (slot) { const S = PH4.session(); return S ? useSkill(S, slot) : false; };

/* =====================================================================
   مهارات متوسطة قتالية بحركات FBX — يختار الطالب بينها وبين مهارة البطل الأصلية
   (متاحة لكل الأبطال عدا سوبرمان وهالك وثانوس؛ لكمتهم القوية تطيّر الخصم أصلًا)
   ===================================================================== */
const KUNG_NO = { hulk: 1, thanos: 1, superman: 1 };
function kungDash(S, d, steps) { const H = S.hero, f = fwdOf(S), B = S.B; for (let i = 0; i < steps; i++) later(S, i * .035, () => { if (S.state !== 'play' || H.hp <= 0) return; H.pos.x = clamp(H.pos.x + f.x * d / steps, B.x0, B.x1); H.pos.z = clamp(H.pos.z + f.z * d / steps, B.z0, B.z1); }); }
function kungMk(key, n, ico, pose, dur, hits, reach, dash, part) {
  return { key, n, ico, cost: 30, cd: 6, pose, hit: .12, dur, reach, kung: 1, run(S) {
    const H = S.hero; const t = skTarget(S, reach + 2.5); if (t) faceTo(S, t.pos); if (dash) kungDash(S, dash, 8);
    hits.forEach(([f, dm, kn], i) => later(S, f * dur, () => { if (S.state !== 'play' || H.hp <= 0) return; sfx(S, 'whoosh'); let h; try { h = boneW(S, i % 2 ? 'L' : 'R', part); } catch (e) { h = H.pos.clone().setY(H.pos.y + 1); } spawnFx(S, 'flash', h.clone().addScaledVector(fwdOf(S), .5), .2, '#ffe9a0', .9); meleeCone(S, reach, dm, 'mid', { knock: kn, col: '#ffe9a0', size: .7, shake: .5 }); sfx(S, 'hit'); }));
  } };
}
const KUNG_LIST = [
  kungMk('km_hurricane', 'إعصار الركلات', '🌪️', 'hurr', 1.5, [[.19, 40, .6], [.38, 40, .6], [.57, 45, .8], [.76, 70, 3.2]], 3.2, 0, 'foot'),
  kungMk('km_chapa', 'كابويرا دوّارة', '🤸', 'chapa', 1.6, [[.22, 55, .6], [.42, 55, .6], [.7, 90, 3]], 3.0, 0, 'foot'),
  kungMk('km_flykick', 'الركلة الطائرة', '🦶', 'fkick', 1.1, [[.45, 150, 4.5]], 3.4, 4.5, 'foot'),
  kungMk('km_knee', 'ركبة ثم لكمات', '👊', 'knee', 1.2, [[.33, 70, .8], [.8, 100, 2.6]], 2.8, 2.2, 'hand')
];
function midOpts(hk) { const K = SKL[hk]; if (!K || !K.mid) return null; if (!K.__opts) { K.__opts = [K.mid].concat(K.__webList ? K.__webList.map(x => Object.assign({}, x)) : [], KUNG_NO[hk] ? [] : KUNG_LIST.map(x => Object.assign({}, x))); } return K.__opts; }
PH4.midOptions = hk => { const o = midOpts(hk); return o ? o.map(x => ({ n: x.n, ico: x.ico })) : []; };
function applyMidSel(S, idx) { const hk = heroKey(S), o = midOpts(hk); if (!o) return; S.midIdx = ((idx | 0) % o.length + o.length) % o.length; SKL[hk].mid = o[S.midIdx]; }
function cycleMid(S) { const hk = heroKey(S), o = midOpts(hk); if (!o || o.length < 2 || S.state !== 'play') return; if (heroBusy(S)) return; applyMidSel(S, (S.midIdx || 0) + 1); updateHudStatic(S); flashMsg(S, 'المهارة المتوسطة: «' + SKL[hk].mid.n + '»'); }
PH4.cycleMid = () => { const S = PH4.session(); S && cycleMid(S); };


/*THOR*/
/* ===== مطرقة ثور (mjolnir GLB حقيقي): في اليد اليمنى، تُرمى وتعود عند مهارة «رمية المطرقة»، وصواعق «عاصفة الرعد» ===== */
const HAM_S = .055, HAM_PIV = new V3(0, -5.0, 0);   /* أصل الـGLB الأصلي لمطرقة ثور */
const HAM_K = HAM_S * 1.5;   /* الـGLB الأصلي بتاع ثور زي ما هو، مكبّر ١.٥× بس */
let _hamP = null;
/* المطرقة = الـGLB الأصلي بتاع ثور (window.__GLB_B64.hammer) — مفيش أي ميش إجرائي */
function hammerLoad() {
  if (_hamP) return _hamP;
  _hamP = new Promise(res => { try { const G = window.__GLB_B64, b64 = G && G.hammer; if (!b64 || !PH4.parseGLB) return res(null);
    PH4.parseGLB(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer).then(g => { const sc = g.scene; sc.traverse(o => { if (o.isMesh && o.material) { o.frustumCulled = false; const m = o.material; if (m.metalness != null) { m.metalness = Math.min(m.metalness, .55); m.roughness = Math.max(m.roughness == null ? .5 : m.roughness, .38); } m.needsUpdate = true; } }); res(sc); }, () => res(null)); } catch (e) { res(null); } });
  return _hamP;
}
function mkHammer(src) { const w = new T.Group(), inner = src.clone(true); inner.position.copy(HAM_PIV).multiplyScalar(-1); w.add(inner); return w; }
async function attachHammer(A) {
  if (!A || A.__ham || A.key !== 'thor' || !A.B || !A.B.R || !A.B.R.hand || !A.B.R.fore) return;
  const src = await hammerLoad(); if (!src || A.__ham) return;
  A.holder.updateMatrixWorld(true); const hand = A.B.R.hand, fore = A.B.R.fore;
  const hq = new T.Quaternion(), hq2 = new T.Quaternion(), hs = new V3(), hp = new V3(), fp = new V3();
  hand.matrixWorld.decompose(hp, hq, hs); fp.setFromMatrixPosition(fore.matrixWorld); A.holder.getWorldQuaternion(hq2);
  const ldW = hp.clone().sub(fp).normalize(), ld = ldW.clone().applyQuaternion(hq.clone().invert());
  const dY = new V3(0, -.88, .48).normalize().applyQuaternion(hq2), fw = new V3(0, 0, 1).applyQuaternion(hq2); fw.addScaledVector(dY, -fw.dot(dY)).normalize();
  const dZ = new V3().crossVectors(fw, dY).normalize(), M = new T.Matrix4().makeBasis(fw, dY, dZ), qw = new T.Quaternion().setFromRotationMatrix(M);
  const wrap = mkHammer(src); wrap.quaternion.copy(hq.clone().invert().multiply(qw));
  const kk = HAM_K / (hs.x || 1);
  wrap.scale.setScalar(kk); wrap.position.copy(ld).multiplyScalar(.055 / (hs.x || 1));
  hand.add(wrap); A.__ham = { wrap, src, hand };
}
PH4.attachHammer = attachHammer;
if (PH4.loadHero && !PH4.__hamHook) { PH4.__hamHook = 1; const _lh2 = PH4.loadHero; PH4.loadHero = async function () { const A = await _lh2.apply(this, arguments); try { await attachHammer(A); } catch (e) { console.warn('hammer', e); } return A; }; }
PH4._hamThrow = function (S, a, b) {
  const A = S.hero && S.hero.A, w = A && A.__ham; if (!w || S.__hamT || !w.hand) return;
  /* نفس المطرقة التي في يده تنطلق للهدف ثم ترجع إلى نفس اليد (لا نسخة أخرى ولا مقياس مختلف) */
  try { w.saved = { p: w.wrap.position.clone(), q: w.wrap.quaternion.clone(), s: w.wrap.scale.clone(), parent: w.hand }; S.scene.attach(w.wrap); } catch (e) { return; }
  S.__hamT = { t: 0, dur: .74, a: a.clone(), b: b.clone(), m: w.wrap, yaw: Math.atan2(b.x - a.x, b.z - a.z), hit: 0 };
};
PH4._hamTick = function (S, dt) {
  try { PH4._gobTick && PH4._gobTick(S, dt); } catch (e) { }
  try { const A0 = S.hero && S.hero.A, w0 = A0 && A0.__ham; if (w0 && !S.__hamT) w0.wrap.visible = true; } catch (e) { }   /* المطرقة تبقى في اليد دائمًا؛ لا تُخفى إلا أثناء الطيران */
  const st = S.__hamT; if (!st) return; const A = S.hero && S.hero.A, w = A && A.__ham;
  const fin = () => { if (w && w.saved) { try { w.saved.parent.attach(st.m); st.m.position.copy(w.saved.p); st.m.quaternion.copy(w.saved.q); st.m.scale.copy(w.saved.s); } catch (e) { } w.saved = null; } S.__hamT = null; };
  if (!w || S.state !== 'play') { fin(); return; }
  st.t += dt; const u = st.t / st.dur; if (u >= 1) { fin(); return; }
  const hp = new V3(); w.hand.updateWorldMatrix(true, false); hp.setFromMatrixPosition(w.hand.matrixWorld);
  let k, from, to; if (u < .46) { k = u / .46; from = st.a; to = st.b; k = 1 - Math.pow(1 - k, 2); } else if (u < .56) { k = 1; from = st.a; to = st.b; } else { k = (u - .56) / .44; k = k * k; from = st.b; to = hp; }
  st.m.position.copy(from).lerp(to, k); st.m.rotation.y = st.yaw; st.m.rotation.x = -u * 6.2832 * 3.2; st.m.rotation.z = 0;
  if (u >= .46 && !st.hit) { st.hit = 1; try { spawnFx(S, 'flash', st.b.clone(), .35, '#bfe3ff', 1.9); spawnBeam(S, st.b.clone().add(new V3(0, 9, 0)), st.b.clone(), '#dff1ff', .3, .12); } catch (e) { } }
};
PH4._thorStorm = function (S, targets) {
  const th = () => { try { AU.on && PH4._auBurst('thunder'); } catch (e) { } try { if (window.Sfx && Sfx.play) Sfx.play('thorThunder', .9); } catch (e) { } };
  (targets || []).slice(0, 8).forEach((e, i) => later(S, i * .09, () => { if (S.state !== 'play') return; const p = e.pos, top = new V3(p.x + (Math.random() - .5) * 1.4, p.y + 15, p.z + (Math.random() - .5) * 1.4), mid = new V3(p.x + (Math.random() - .5) * 1.2, p.y + 7, p.z + (Math.random() - .5) * 1.2), bot = new V3(p.x, S.ground + .2, p.z);
    try {
      bolt(S, top, mid, '#2f7bff', .42, .22, 12);     /* برق أزرق متفرّع زي الكهربا */
      bolt(S, mid, bot, '#3f8bff', .42, .26, 14);
      spawnFx(S, 'flash', top.clone(), .16, '#a8ccff', 1.6);   /* وميض أزرق في السماء */
      spawnFx(S, 'flash', bot.clone().setY(bot.y + .9), .30, '#7cb8ff', 1.2);
      slamRing(S, bot.x, S.ground, bot.z, '#6fb6ff', 3.0, .45);  /* الضربة على الأرض لا في الهواء */
      th(); S.cam.shake = Math.max(S.cam.shake, .45);   /* وميض الشاشة يُحذف: كان يتراكم مع كل صاعقة فيبيّض الإطار */
    } catch (er) { } }));
};
PH4.kit = function (which) { const S = PH4.session(); return S ? heroAbilityKit(S, which) : false; };
PH4.strike = function (kind) { const S = PH4.session(); return S ? heroStrike(S, kind || 'punch') : false; };
/*ENDTHOR*/
/*GOBLIN*/
/* ===== الجوبلين: شراع حقيقي تحت قدميه + قنابل قرع مجسّمة بدل الفلاش ===== */
function pumpkinMesh() {
  const g = new T.Group();
  const orange = new T.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#7a2400', emissiveIntensity: .85, roughness: .55 });
  const body = new T.Mesh(new T.SphereGeometry(.24, 14, 10), orange); body.scale.set(1, .86, 1); g.add(body);
  const ribM = new T.MeshStandardMaterial({ color: '#c4520a', roughness: .7 });
  for (let i = 0; i < 6; i++) { const rib = new T.Mesh(new T.TorusGeometry(.235, .017, 5, 16), ribM); rib.rotation.y = i / 6 * PI; rib.scale.set(1, .87, 1); g.add(rib); }
  const stem = new T.Mesh(new T.CylinderGeometry(.028, .042, .12, 6), new T.MeshStandardMaterial({ color: '#3d2a12' })); stem.position.y = .22; g.add(stem);
  const glow = new T.Mesh(new T.SphereGeometry(.30, 10, 8), new T.MeshBasicMaterial({ color: '#ffb04a', transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false })); g.add(glow);
  for (const sx of [-1, 1]) { const eye = new T.Mesh(new T.SphereGeometry(.042, 6, 5), new T.MeshBasicMaterial({ color: '#ffe066' })); eye.position.set(sx * .09, .03, .21); g.add(eye); }
  g.userData.glow = glow; return g;
}
PH4.pumpkinMesh = pumpkinMesh;
function gliderMesh() {
  const g = new T.Group();
  const dark = new T.MeshStandardMaterial({ color: '#20242b', metalness: .5, roughness: .5 });
  const green = new T.MeshStandardMaterial({ color: '#1f7a3a', metalness: .3, roughness: .55, emissive: '#0d2a16', emissiveIntensity: .5 });
  const board = new T.Mesh(new T.BoxGeometry(1.55, .09, .46), dark); g.add(board);
  for (const sx of [-1, 1]) {
    const w = new T.Mesh(new T.BoxGeometry(.95, .06, .40), green); w.position.set(sx * 1.12, .02, -.05); w.rotation.z = sx * .20; w.rotation.y = sx * -.14; g.add(w);
    const tip = new T.Mesh(new T.ConeGeometry(.09, .46, 4), dark); tip.position.set(sx * 1.62, .03, -.10); tip.rotation.z = sx * -1.57; g.add(tip);
    const fin = new T.Mesh(new T.BoxGeometry(.5, .30, .03), green); fin.position.set(sx * 1.15, .16, -.26); fin.rotation.z = sx * .20; g.add(fin);
  }
  const bar = new T.Mesh(new T.CylinderGeometry(.032, .032, .58, 8), dark); bar.rotation.z = PI / 2; bar.position.set(0, .40, .16); g.add(bar);
  for (const sx of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.026, .026, .40, 6), dark); p.position.set(sx * .26, .21, .16); g.add(p); }
  const jet = new T.Mesh(new T.SphereGeometry(.12, 8, 6), new T.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false })); jet.position.set(0, -.05, -.40); g.add(jet);
  g.userData.jet = jet; return g;
}
PH4.gliderMesh = gliderMesh;
PH4._gobTick = function (S, dt) {
  const A = S.hero && S.hero.A; if (!A || A.key !== 'goblin') return;
  if (!A.__glider) { try { A.__glider = gliderMesh(); S.scene.add(A.__glider); } catch (e) { return; } }
  const g = A.__glider, H = S.hero, fly = A.p.flyK || 0;
  g.visible = fly > .35; if (!g.visible) return;
  const low = .34 + (1 - fly) * .1;
  g.position.set(H.pos.x, H.pos.y + low, H.pos.z);
  g.rotation.set(-clamp((H.vel.y || 0) * .03, -.22, .22), H.yaw, Math.sin(S.t * 2.2) * .05 * fly);
  if (g.userData.jet) g.userData.jet.material.opacity = .55 + Math.sin(S.t * 17) * .25;
};
/*ENDGOBLIN*/
/*ANIME*/
/* ===== قسم الأنمي: غوكو وفيجيتا (دراغون بول) — كاميهاميها / نقل لحظي / سوبر سايان / قنبلة الروح — غاليك غن / وابل كي / بيغ بانغ / فاينال فلاش ===== */
function kiBeam(S, o) {
  const H = S.hero; const t = skTarget(S, 22); if (t) faceTo(S, t.pos);
  const outer = beamMesh(o.col, 1), core = beamMesh(o.core || '#ffffff', 1), glow = new T.Mesh(_sphGeo, mat(o.col, true, .8)), orb = new T.Mesh(_sphGeo, mat(o.core || '#fff', true, .95)); const g = new T.Group(); g.add(outer, core, glow, orb);
  const CH = o.charge || .35, DUR = o.dur, base = H.yaw; let tk = 0; S.cam.shake = Math.max(S.cam.shake, o.shake || .4);
  sfx(S, 'kicharge'); later(S, CH, () => sfx(S, 'kibeam'));
  driveHero(S, CH + DUR, (dt, k) => { H.vel.set(0, 0, 0); H.A.p.act = 'kibeam'; H.strikeDur = 100; H.strikeT = 98; }, () => { H.strikeT = -1; H.A.p.act = null; H.A.p.aimHand = 'R'; });
  const ob = { m: g, t: 0, life: CH + DUR, kind: 'kibeam', update(dt) {
    const hp = boneW(S, 'L', 'hand').add(boneW(S, 'R', 'hand')).multiplyScalar(.5), f = fwdOf(S); const aim = f.clone(); aim.y = 0;
    if (this.t < CH) { const k = this.t / CH; orb.position.copy(hp); orb.scale.setScalar(.1 + k * (o.orb || .6) * .45); glow.position.copy(hp); glow.scale.setScalar(.2 + k * (o.orb || .6) * .8); outer.visible = core.visible = false; return; }
    outer.visible = core.visible = true; const far = hp.clone().addScaledVector(aim.normalize(), o.range || 16); far.y = Math.max(hp.y - .15, S.ground + .5);
    const wob = 1 + Math.sin(this.t * 40) * .12; setBeam(outer, hp, far, (o.r || .35) * wob); setBeam(core, hp, far, (o.r || .35) * .45); orb.position.copy(hp); orb.scale.setScalar((o.orb || .6) * .5 * wob); glow.position.copy(far); glow.scale.setScalar((o.r || .35) * 3.5 * wob);
    if (Math.random() < .6) spawnFx(S, 'flash', far.clone(), .2, o.col, 1);
    tk += dt; if (tk >= .2) { tk = 0; const ab = far.clone().sub(hp), L = ab.length(); for (const e of aliveEnemies(S)) { const c = eCenter(e), u = clamp(c.clone().sub(hp).dot(ab) / (L * L), 0, 1), q = hp.clone().addScaledVector(ab, u); if (Math.hypot(q.x - c.x, q.z - c.z) < (o.r || .35) * 3 + eRad(e) * .8) { dmgTo(S, e, o.dmg / (DUR / .2), o.tier, { knock: .35, col: o.col, size: .6, shake: .15 }); if (o.stun) e.stunT = Math.max(e.stunT || 0, o.stun); } } if (o.end) { /* لا شيء */ } }
  }, onEnd() { H.A.p.aimHand = 'R'; if (o.fin) blast(S, H.pos.clone().addScaledVector(fwdOf(S), o.range || 16), o.fin, o.col, o.finDmg || 60, o.tier, { knock: 3, shake: .6 }); } };
  addObj(S, ob);
}
function ssAura(S, col, secs, label, dmgMul, burst) {
  const H = S.hero; if (H.__ssT > 0) { H.__ssT = secs; return; } H.__ssT = secs; const base = H.dmgK || 1; H.dmgK = base * dmgMul;
  const g = new T.Group(), a = new T.Mesh(_sphGeo, mat(col, true, .09)), b = new T.Mesh(_sphGeo, mat(col, true, .05)); a.scale.set(1.0, 1.7, 1.0); b.scale.set(1.35, 2.1, 1.35); g.add(a, b);
  const fl = []; for (let i = 0; i < 9; i++) { const f = new T.Mesh(_cylGeo, mat(col, true, .5)); f.scale.set(.05, .9, .05); g.add(f); fl.push(f); }
  S.scene.add(g); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .5); shockwave(S, new V3(H.pos.x, S.ground, H.pos.z), 4, col, .5, { dust: 6 });
  addObj(S, { m: g, t: 0, life: secs, kind: 'ssaura', update(dt) { g.position.set(H.pos.x, H.pos.y + (H.cfg.h || 1.9) * .5, H.pos.z); const s = 1 + Math.sin(this.t * 14) * .06; a.scale.set(1.0 * s, 1.7, 1.0 * s); b.scale.set(1.35 * s, 2.1, 1.35 * s);
    fl.forEach((f, i) => { const k = (this.t * 2.2 + i / fl.length) % 1, ang = i / fl.length * PI * 2 + this.t * 2; f.position.set(Math.cos(ang) * .55, -1 + k * 2.4, Math.sin(ang) * .55); f.material.opacity = .5 * (1 - k); });
    H.__ssT = secs - this.t; if (burst) H.burst = Math.max(H.burst || 0, .3); }, onEnd() { H.dmgK = base; H.__ssT = 0; } });
  flashMsg(S, label);
}
function kiBarrage(S, o) {
  const H = S.hero; const t = skTarget(S, 24); if (t) faceTo(S, t.pos);
  for (let i = 0; i < o.n; i++) later(S, i * o.gap, () => { if (S.state !== 'play' || H.hp <= 0) return; sfx(S, 'shot'); const from = boneW(S, i % 2 ? 'L' : 'R', 'hand'); const tg = skTarget(S, 26) || t; const d = aimDir(S, from, tg).add(new V3((Math.random() - .5) * .22, (Math.random() - .5) * .12, (Math.random() - .5) * .22)).normalize(); H.A.p.act = i % 2 ? 'jab' : 'punch'; H.A.p.actT = .2; spawnFx(S, 'flash', from, .15, o.col, .5); orbProj(S, from, d, { speed: 30, col: o.col, core: '#fff', size: .22, halo: 1, dmg: o.dmg, r: .55, life: 1.1, target: tg, homing: 1.4, knock: .5, then: (e, p) => blast(S, p.pos.clone(), 1.2, o.col, 0, 'mid', { dust: 1, shake: .1 }) }); });
}
function teleStrike(S, dmg) {
  const H = S.hero; const t = skTarget(S, 22) || aliveEnemies(S).sort((a, b) => Math.hypot(a.pos.x - H.pos.x, a.pos.z - H.pos.z) - Math.hypot(b.pos.x - H.pos.x, b.pos.z - H.pos.z))[0]; if (!t) return;
  const from = H.pos.clone(); spawnFx(S, 'flash', from.clone().setY(from.y + 1), .3, '#9fd8ff', 2.2); sfx(S, 'whoosh');
  const dx = t.pos.x - from.x, dz = t.pos.z - from.z, d = Math.hypot(dx, dz) || 1; const B = S.B; H.A.holder.visible = false;
  later(S, .12, () => { if (S.state !== 'play' || H.hp <= 0) { H.A.holder.visible = true; return; } const nx = clamp(t.pos.x + dx / d * 1.5, B.x0, B.x1), nz = clamp(t.pos.z + dz / d * 1.5, B.z0, B.z1); H.pos.x = nx; H.pos.z = nz; H.A.holder.visible = true; faceTo(S, t.pos); H.A.p.act = 'kick'; H.A.p.actT = .1; spawnFx(S, 'flash', H.pos.clone().setY(H.pos.y + 1), .3, '#9fd8ff', 2.2); });
  later(S, .3, () => { if (S.state !== 'play' || H.hp <= 0) return; H.A.p.act = 'kick'; H.A.p.actT = .5; sfx(S, 'boom'); dmgTo(S, t, dmg, 'mid', { knock: 4, col: '#9fd8ff', shake: .6, size: 1 }); t.stunT = Math.max(t.stunT || 0, .7); shockwave(S, new V3(t.pos.x, S.ground, t.pos.z), 3, '#9fd8ff', .4, { dust: 5 }); });
}
function solarFlare(S) {
  const H = S.hero; sfx(S, 'boom'); const c = H.pos.clone(); spawnFx(S, 'flash', c.clone().setY(c.y + 1.6), .5, '#fff9c4', 9); S.cam.shake = Math.max(S.cam.shake, .3);
  for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 11) { e.stunT = Math.max(e.stunT || 0, e.boss ? 1.6 : 3); dmgTo(S, e, 20, 'mid', { knock: 0, col: '#fff9c4', size: .5, shake: .1 }); }
}
function spiritBomb(S) {
  const H = S.hero; const t = skTarget(S, 24) || aliveEnemies(S)[0]; if (t) faceTo(S, t.pos); sfx(S, 'boom');
  const g = new T.Group(), core = new T.Mesh(_sphGeo, mat('#e8fbff', true, .95)), halo = new T.Mesh(_sphGeo, mat('#58b8ff', true, .45)), ring = new T.Mesh(new T.TorusGeometry(1, .04, 6, 32), mat('#bfe9ff', true, .7)); g.add(core, halo, ring); S.scene.add(g);
  const CH = 1.5; let phase = 0, vel = null; const st = { t: 0 };
  driveHero(S, CH + .4, (dt, k) => { H.vel.set(0, 0, 0); H.A.p.act = 'raise'; H.A.p.actT = Math.min(1, k / .4); H.strikeT = 0; H.strikeDur = CH + .7; });
  addObj(S, { m: g, t: 0, life: CH + 2.6, kind: 'spirit', update(dt) {
    if (this.t < CH) { const k = this.t / CH, r = .3 + k * 2.4; g.position.set(H.pos.x, H.pos.y + (H.cfg.h || 1.9) + 1 + r * .6, H.pos.z); core.scale.setScalar(r); halo.scale.setScalar(r * 1.5); ring.scale.setScalar(r * 2.2 * (1.2 - (this.t * 2 % 1) * .5)); ring.rotation.x = PI / 2; if (Math.random() < .5) spawnFx(S, 'flash', g.position.clone().add(new V3(rnd(-4, 4), rnd(-1, 4), rnd(-4, 4))), .3, '#bfe9ff', .4); return; }
    if (phase === 0) { phase = 1; sfx(S, 'shot'); const tg = skTarget(S, 26) || t; const target = tg ? eCenter(tg) : g.position.clone().addScaledVector(fwdOf(S), 14).setY(S.ground + .5); vel = target.sub(g.position).normalize().multiplyScalar(17); H.A.p.act = 'smash'; H.A.p.actT = .3; }
    g.position.addScaledVector(vel, dt); ring.rotation.z += dt * 4; let hit = g.position.y <= S.ground + 1.6;
    for (const e of aliveEnemies(S)) if (g.position.distanceTo(eCenter(e)) < 3.2) hit = true;
    if (hit && phase === 1) { phase = 2; const p = g.position.clone(); g.visible = false; blast(S, p.clone().setY(S.ground), 8, '#bfe9ff', 280, 'ult', { knock: 5, shake: 1, stun: 1.5 }); spawnFx(S, 'flash', p.clone(), .6, '#ffffff', 14); for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 8.5) { dmgTo(S, e, 30, 'ult', { knock: 0, col: '#bfe9ff', size: .5, shake: .1 }); } this.life = this.t + .05; }
  }, onEnd() { g.visible = false; } });
}
SKL.goku = {
  mid: { key: 'gk_kame', n: 'كاميهاميها', ico: '🌊', cost: 30, cd: 6, pose: 'shoot', hit: .15, dur: 1.5, run(S) { kiBeam(S, { col: '#4fc3ff', core: '#ffffff', dur: 1.0, charge: .35, dmg: 190, tier: 'mid', r: .38, orb: .55, range: 17, shake: .4, fin: 3, finDmg: 40 }); } },
  s2: { key: 'gk_tele', n: 'الانتقال اللحظي', ico: '💨', cost: 30, cd: 6, pose: 'kick', hit: .05, dur: .8, run(S) { teleStrike(S, 160); } },
  s3: { key: 'gk_ssj', n: 'سوبر سايان', ico: '⚡', cost: 30, cd: 16, pose: 'raise', hit: .15, dur: 1.0, run(S) { ssAura(S, '#ffd21a', 12, '⚡ سوبر سايان: +25% ضرر وسرعة', 1.25, true); } },
  ult: { key: 'gk_spirit', n: 'قنبلة الروح', ico: '🌐', cost: 70, cd: 15, pose: 'raise', hit: .1, dur: 2.2, run(S) { spiritBomb(S); } },
  __webList: [{ key: 'gk_solar', n: 'تاييوكين (وميض الشمس)', ico: '☀️', cost: 30, cd: 9, pose: 'raise', hit: .12, dur: .6, run(S) { solarFlare(S); } }]
};
SKL.vegeta = {
  mid: { key: 'vg_galick', n: 'غاليك غن', ico: '🟣', cost: 30, cd: 6, pose: 'shoot', hit: .15, dur: 1.5, run(S) { kiBeam(S, { col: '#b45cff', core: '#f3e0ff', dur: 1.0, charge: .35, dmg: 195, tier: 'mid', r: .38, orb: .55, range: 17, shake: .4, fin: 3, finDmg: 40 }); } },
  s2: { key: 'vg_barrage', n: 'وابل الكي', ico: '💥', cost: 30, cd: 6, pose: 'punch', hit: .1, dur: 1.4, run(S) { kiBarrage(S, { n: 10, gap: .09, dmg: 20, col: '#ffb347' }); } },
  s3: { key: 'vg_bigbang', n: 'بيغ بانغ', ico: '🟡', cost: 30, cd: 8, pose: 'shoot', hit: .3, dur: .9, run(S) { const t = skTarget(S, 24); if (t) faceTo(S, t.pos); sfx(S, 'shot'); const from = boneW(S, 'R', 'hand'); orbProj(S, from, aimDir(S, from, t), { speed: 24, col: '#ffe14a', core: '#ffffff', size: .6, halo: 1, dmg: 120, r: 1, life: 1.6, target: t, homing: 1.5, knock: 3, then: (e, p) => blast(S, p.pos.clone(), 4.2, '#ffe14a', 120, 'mid', { knock: 3.5, shake: .6 }) }); } },
  ult: { key: 'vg_final', n: 'فاينال فلاش', ico: '✨', cost: 70, cd: 14, pose: 'shoot', hit: .1, dur: 2.5, run(S) { kiBeam(S, { col: '#ffe14a', core: '#ffffff', dur: 1.6, charge: .6, dmg: 285, tier: 'ult', r: .75, orb: 1.1, range: 20, shake: .8, stun: .8, fin: 5, finDmg: 60 }); } },
  __webList: [{ key: 'vg_ssj', n: 'سوبر سايان', ico: '⚡', cost: 30, cd: 16, pose: 'raise', hit: .15, dur: 1.0, run(S) { ssAura(S, '#ffd21a', 12, '⚡ سوبر سايان: +25% ضرر وسرعة', 1.25, true); } }]
};
/*ENDANIME*/


/*SWORD*//* ===== سيف الأبطال التاريخيين (مجسم ثلاثي الأبعاد: نصل مقوّس + مقبض + حرس) + غمد على الوسط ===== */
const SW_HOLD_Q = new T.Quaternion().setFromAxisAngle(new V3(1, 0, 0), 2.0);   /* ميل النصل للأسفل والخلف أثناء الحمل */
const HIST_KEYS = { salah: 1, qutuz: 1, baybars: 1, mehmed: 1, osman: 1, alparslan: 1, tariq: 1, tashfin: 1 };
function mkScimitar() {
  const g = new T.Group(); const L = .86, N = 14, pts = [], back = [];
  for (let i = 0; i <= N; i++) { const y = .05 + L * i / N, u = i / N, cx = .16 * u * u, w = .028 * (1 - .55 * u * u) + (i === N ? 0 : .004); pts.push([cx + w * .6, y]); back.push([cx - w, y]); }
  const sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= N; i++) sh.lineTo(pts[i][0], pts[i][1]); const tip = pts[N]; sh.lineTo(tip[0] - .018, tip[1] + .05); for (let i = N; i >= 0; i--) sh.lineTo(back[i][0], back[i][1]); sh.closePath();
  const bg = new T.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: false }); bg.translate(0, 0, -.006);
  const blade = new T.Mesh(bg, new T.MeshStandardMaterial({ color: '#e8edf3', metalness: .25, roughness: .3, emissive: '#7d8896', emissiveIntensity: .7 })); g.add(blade);
  const gold = new T.MeshStandardMaterial({ color: '#c9a227', metalness: .8, roughness: .35, emissive: '#3a2c05', emissiveIntensity: .3 });
  const grip = new T.Mesh(new T.CylinderGeometry(.017, .017, .14, 8), new T.MeshStandardMaterial({ color: '#3a2412', roughness: .8 })); grip.position.set(-.004, -.04, 0); g.add(grip);
  const guard = new T.Mesh(new T.BoxGeometry(.13, .022, .03), gold); guard.position.set(.0, .045, 0); g.add(guard);
  const pom = new T.Mesh(new T.SphereGeometry(.026, 8, 6), gold); pom.position.set(-.004, -.12, 0); g.add(pom);
  return g;
}
function mkScabbard() {
  const g = new T.Group(); const L = .8, N = 10, sh = new T.Shape(), a = [], b = [];
  for (let i = 0; i <= N; i++) { const y = L * i / N, u = i / N, cx = .15 * u * u, w = .034 * (1 - .4 * u * u); a.push([cx + w, y]); b.push([cx - w, y]); }
  sh.moveTo(a[0][0], a[0][1]); for (let i = 1; i <= N; i++) sh.lineTo(a[i][0], a[i][1]); for (let i = N; i >= 0; i--) sh.lineTo(b[i][0], b[i][1]); sh.closePath();
  const geo = new T.ExtrudeGeometry(sh, { depth: .045, bevelEnabled: false }); geo.translate(0, 0, -.0225);
  g.add(new T.Mesh(geo, new T.MeshStandardMaterial({ color: '#2a1a10', roughness: .7, metalness: .2 })));
  const tipc = new T.Mesh(new T.BoxGeometry(.075, .03, .05), new T.MeshStandardMaterial({ color: '#c9a227', metalness: .8, roughness: .4 })); tipc.position.set(.15, L, 0); g.add(tipc); return g;
}
function swWorld(b, out) { b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); }
function attachSword(A) {
  if (!A || A.__sw || !HIST_KEYS[A.key] || !A.B || !A.B.R || !A.B.R.hand || !A.B.R.fore || !A.B.pelvis) return;
  A.holder.updateMatrixWorld(true); const hand = A.B.R.hand, fore = A.B.R.fore, q = new T.Quaternion(), Y = new V3(0, 1, 0);
  const hp = swWorld(hand, new V3()), fp = swWorld(fore, new V3()); const wd = hp.clone().sub(fp).normalize(); hand.getWorldQuaternion(q); const ld = wd.clone().applyQuaternion(q.clone().invert());
  const sw = mkScimitar(); const qa = new T.Quaternion().setFromUnitVectors(Y, ld); sw.quaternion.copy(qa); sw.position.copy(ld).multiplyScalar(.045); A.__swHold = { qa, ld };
  const pitch = new T.Quaternion().setFromAxisAngle(new V3(0, 0, 1), 0); sw.userData.base = sw.quaternion.clone(); hand.add(sw);
  /* الغمد على الخصر الأيسر */
  const pel = A.B.pelvis, tl = A.B.L && A.B.L.thigh, tr = A.B.R.thigh, cl = A.B.R.calf; const sc = mkScabbard(); const pp = swWorld(pel, new V3()), pq = new T.Quaternion(); pel.getWorldQuaternion(pq); const pqi = pq.clone().invert();
  let side = new V3(1, 0, 0); if (tl && tr) side = swWorld(tl, new V3()).sub(swWorld(tr, new V3())).normalize(); const down = swWorld(cl || tr, new V3()).sub(swWorld(tr, new V3())).normalize();
  const sideL = side.clone().applyQuaternion(pqi), downL = down.clone().applyQuaternion(pqi); const fwdL = new V3().crossVectors(sideL, downL).normalize();
  const dir = downL.clone().multiplyScalar(.6).addScaledVector(fwdL, -.8).normalize();     /* الغمد مايل لورا زي غمد السيف العربي، مش عمود تحت الرجل */
  const qs = new T.Quaternion().setFromUnitVectors(Y, dir); sc.quaternion.copy(qs); sc.position.copy(sideL).multiplyScalar(.2).addScaledVector(downL, .05).addScaledVector(fwdL, -.03); sc.scale.setScalar(.85); pel.add(sc);
  A.__sw = { sword: sw, sheath: sc, hand };
}
PH4.attachSword = attachSword;
if (PH4.loadHero && !PH4.__swHook) { PH4.__swHook = 1; const _lh = PH4.loadHero; PH4.loadHero = async function () { const A = await _lh.apply(this, arguments); try { attachSword(A); } catch (e) { console.warn('sword', e); } return A; }; }
/* أثر نصل السيف الحقيقي: شريط مضيء يتبع طرف السيف فعليًا أثناء الضربة (لا يغيّر الضرر ولا الحركة) */
function swordTrail(S) {
  const H = S.hero, A = H && H.A, w = A && A.__sw; if (!w) return; const p = A.p, N = 14;
  let T0 = S._trl; if (!T0) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(N * 6), 3));
    const ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide })); m.frustumCulled = false; m.visible = false; S.scene.add(m);
    T0 = S._trl = { m, g, pts: [], N };
  }
  const act = p && p.act, on = H.strikeT != null && H.strikeT >= 0 && /^f(jab|cross|heavy|long)$/.test(act || '') && w.sword.visible && H.strikeDur && (H.strikeT / H.strikeDur) > .18 && (H.strikeT / H.strikeDur) < .92;
  if (on) { w.sword.updateWorldMatrix(true, false); const a = w.sword.localToWorld(new V3(0, .3, 0)), b = w.sword.localToWorld(new V3(0, 1.05, 0)); T0.pts.unshift({ a, b }); if (T0.pts.length > N) T0.pts.pop(); }
  else if (T0.pts.length) { T0.pts.pop(); if (T0.pts.length) T0.pts.pop(); }
  const P = T0.pts; T0.m.visible = P.length > 1; if (!T0.m.visible) return;
  const pos = T0.g.attributes.position.array, col = T0.g.attributes.color.array, heavy = act === 'fheavy';
  for (let i = 0; i < N; i++) { const q = P[Math.min(i, P.length - 1)], k = i < P.length ? 1 - i / P.length : 0, c = k * k * (heavy ? 1 : .8);
    pos[i * 6] = q.a.x; pos[i * 6 + 1] = q.a.y; pos[i * 6 + 2] = q.a.z; pos[i * 6 + 3] = q.b.x; pos[i * 6 + 4] = q.b.y; pos[i * 6 + 5] = q.b.z;
    col[i * 6] = c * .35; col[i * 6 + 1] = c * .3; col[i * 6 + 2] = c * .22; col[i * 6 + 3] = c; col[i * 6 + 4] = c * .93; col[i * 6 + 5] = c * .7; }
  T0.g.attributes.position.needsUpdate = true; T0.g.attributes.color.needsUpdate = true;
}
PH4._swordTick = function (S) { try { if (!window.__NOOPT || true) swordTrail(S); } catch (e) { } const list = []; if (S.hero && S.hero.A) list.push(S.hero.A); if (S.P) S.P.forEach(p => p.A && list.push(p.A)); if (S.enemies) S.enemies.forEach(e => e.A && e.A.__sw && list.push(e.A));
  for (const A of list) { const w = A.__sw; if (!w) continue; const p = A.p; let vis = true;
    if (!w.fixed && p && !p.act && !p.ko && !p.dead) { w.n = (w.n || 0) + 1; if (w.n > 25) { w.fixed = 1; try { A.holder.updateMatrixWorld(true); const hq = new T.Quaternion(), hq2 = new T.Quaternion(); w.hand.getWorldQuaternion(hq); A.holder.getWorldQuaternion(hq2); const fw = new V3(0, 0, 1).applyQuaternion(hq2); const want = fw.multiplyScalar(.7).add(new V3(0, .7, 0)).normalize(); const ld = want.applyQuaternion(hq.clone().invert()); w.sword.quaternion.setFromUnitVectors(new V3(0, 1, 0), ld); const up = new V3(0, 1, 0).applyQuaternion(hq.clone().invert()); w.sword.userData.base = w.sword.quaternion.clone(); } catch (e) { } } } if (!w.grip) w.grip = w.sword.position.clone();
    if (p && p.act === 'draw') { const a = (p.actT == null ? 0 : p.actT), k = Math.min(1, Math.max(0, (a - .32) / .22)); vis = k > 0;
      if (vis) { try { const hp = new V3(); w.hand.updateWorldMatrix(true, false); A.B.pelvis.getWorldPosition(hp); hp.y -= .1; const hl = w.hand.worldToLocal(hp), e = 1 - Math.pow(1 - k, 3); w.sword.position.copy(hl).lerp(w.grip, e); w.sword.scale.setScalar(.7 + .3 * e); if (k >= 1 && !w.shing) { w.shing = 1; const wp = new V3(); w.sword.getWorldPosition(wp); wp.y += .3; spawnFx(S, 'flash', wp, .25, '#ffffff', .8); AU.on && PH4._auBurst && PH4._auBurst('whoosh'); } } catch (e) { } } }
    else { w.shing = 0; w.sword.position.copy(w.grip); w.sword.scale.setScalar(1); }
    if (p && p.act === 'sheath') { const k = Math.min(1, Math.max(0, ((p.actT == null ? 0 : p.actT) - .4) / .3)); vis = k < 1; if (vis) { try { const hp = new V3(); w.hand.updateWorldMatrix(true, false); A.B.pelvis.getWorldPosition(hp); hp.y -= .1; const hl = w.hand.worldToLocal(hp), e = k * k * (3 - 2 * k); w.sword.position.copy(w.grip).lerp(hl, e); w.sword.scale.setScalar(1 - .3 * e); } catch (e) { } } }
    if (p && /^f(jab|cross|heavy|long)$/.test(p.act || '')) { const CI = PH4.clipInfo, st = CI && CI.SETS[CI.HEROSET[A.key]]; if (!(st && st[p.act])) vis = false; }   /* السيف يختفي فقط مع اللكمات الإجرائية؛ حركات محمد/صلاح الحقيقية يبقى معها */
    w.sword.visible = vis;
    /* في الجري والوقوف: النصل للأسفل والخلف بزاوية ~٤٥° بدل أن يكون أفقيًا كذيل */
    if (vis && w.sword && w.sword.userData && w.sword.userData.base && !p.act) { w.sword.quaternion.copy(w.sword.userData.base).multiply(SW_HOLD_Q); }
  } };
/*ENDSWORD*/
/*SWSYS*/
/* ======================================================================
   SpiderWebSystem — نظام الشبكة المركزي (Spider Web – Ultimate Rig v1)
   كل أوضاع 3D (فردي/مبارزة محلية/أونلاين بالفرق) تمر من هنا: PH4.web
   - يحمّل GLB المدمج (حبل مضفور بـ9 عظام + 21 حركة) ويصحّح قنوات الحركة المنزاحة.
   - الشكل (المسار) يُحسب وقت التشغيل: تمديد/شدّ/التفاف/قبة/شبكة…، والحركات الـ21 تُضاف طبقةً حيّة فوقه.
   ====================================================================== */
const SW_B64 = 'Z2xURgIAAAAYfwMALLUAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJPcGVuQUkgUHJvY2VkdXJhbCBXZWIgQXNzZXQgQnVpbGRlciJ9LCJzY2VuZSI6MCwic2NlbmVzIjpbeyJub2RlcyI6WzAsMV19XSwibm9kZXMiOlt7Im5hbWUiOiJXZWJfUmlnX1Jvb3QiLCJjaGlsZHJlbiI6WzJdLCJ0cmFuc2xhdGlvbiI6WzAsMCwwXX0seyJuYW1lIjoiV2ViX01lc2giLCJtZXNoIjowLCJza2luIjowfSx7Im5hbWUiOiJXZWJfSm9pbnRfMDAiLCJjaGlsZHJlbiI6WzNdLCJ0cmFuc2xhdGlvbiI6Wy0xLjIsMCwwXX0seyJuYW1lIjoiV2ViX0pvaW50XzAxIiwiY2hpbGRyZW4iOls0XSwidHJhbnNsYXRpb24iOlswLjMsMCwwXX0seyJuYW1lIjoiV2ViX0pvaW50XzAyIiwiY2hpbGRyZW4iOls1XSwidHJhbnNsYXRpb24iOlswLjMsMCwwXX0seyJuYW1lIjoiV2ViX0pvaW50XzAzIiwiY2hpbGRyZW4iOls2XSwidHJhbnNsYXRpb24iOlswLjMsMCwwXX0seyJuYW1lIjoiV2ViX0pvaW50XzA0IiwiY2hpbGRyZW4iOls3XSwidHJhbnNsYXRpb24iOlswLjMsMCwwXX0seyJuYW1lIjoiV2ViX0pvaW50XzA1IiwiY2hpbGRyZW4iOls4XSwidHJhbnNsYXRpb24iOlswLjMsMCwwXX0seyJuYW1lIjoiV2ViX0pvaW50XzA2IiwiY2hpbGRyZW4iOls5XSwidHJhbnNsYXRpb24iOlswLjMsMCwwXX0seyJuYW1lIjoiV2ViX0pvaW50XzA3IiwiY2hpbGRyZW4iOlsxMF0sInRyYW5zbGF0aW9uIjpbMC4zLDAsMF19LHsibmFtZSI6IldlYl9Kb2ludF8wOCIsInRyYW5zbGF0aW9uIjpbMC4zLDAsMF19XSwibWVzaGVzIjpbeyJuYW1lIjoiQnJhaWRlZF9XZWJfUm9wZSIsInByaW1pdGl2ZXMiOlt7ImF0dHJpYnV0ZXMiOnsiUE9TSVRJT04iOjAsIk5PUk1BTCI6MSwiSk9JTlRTXzAiOjIsIldFSUdIVFNfMCI6M30sImluZGljZXMiOjQsIm1hdGVyaWFsIjowLCJtb2RlIjo0fV19XSwibWF0ZXJpYWxzIjpbeyJuYW1lIjoiUGVhcmxfV2hpdGVfV2ViX1NpbGsiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JGYWN0b3IiOlswLjg4LDAuOTUsMS4wLDEuMF0sIm1ldGFsbGljRmFjdG9yIjowLjE4LCJyb3VnaG5lc3NGYWN0b3IiOjAuMjR9fV0sInNraW5zIjpbeyJuYW1lIjoiV2ViX1NwbGluZV9Ta2luIiwiaW52ZXJzZUJpbmRNYXRyaWNlcyI6NSwiam9pbnRzIjpbMiwzLDQsNSw2LDcsOCw5LDEwXSwic2tlbGV0b24iOjJ9XSwiYW5pbWF0aW9ucyI6W3sibmFtZSI6IldlYl9JZGxlIiwic2FtcGxlcnMiOlt7ImlucHV0Ijo2LCJvdXRwdXQiOjcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo2LCJvdXRwdXQiOjgsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo2LCJvdXRwdXQiOjksImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo2LCJvdXRwdXQiOjEwLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6Niwib3V0cHV0IjoxMSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjYsIm91dHB1dCI6MTIsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo2LCJvdXRwdXQiOjEzLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6Niwib3V0cHV0IjoxNCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjYsIm91dHB1dCI6MTUsImludGVycG9sYXRpb24iOiJMSU5FQVIifV0sImNoYW5uZWxzIjpbeyJzYW1wbGVyIjowLCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MSwidGFyZ2V0Ijp7Im5vZGUiOjIsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjIsInRhcmdldCI6eyJub2RlIjozLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjozLCJ0YXJnZXQiOnsibm9kZSI6NCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NCwidGFyZ2V0Ijp7Im5vZGUiOjUsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjUsInRhcmdldCI6eyJub2RlIjo2LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo2LCJ0YXJnZXQiOnsibm9kZSI6NywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NywidGFyZ2V0Ijp7Im5vZGUiOjgsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjgsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoidHJhbnNsYXRpb24ifX1dfSx7Im5hbWUiOiJXZWJfU2hvb3QiLCJzYW1wbGVycyI6W3siaW5wdXQiOjE2LCJvdXRwdXQiOjE3LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTYsIm91dHB1dCI6MTgsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNiwib3V0cHV0IjoxOSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE2LCJvdXRwdXQiOjIwLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTYsIm91dHB1dCI6MjEsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNiwib3V0cHV0IjoyMiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE2LCJvdXRwdXQiOjIzLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTYsIm91dHB1dCI6MjQsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNiwib3V0cHV0IjoyNSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9JbXBhY3QiLCJzYW1wbGVycyI6W3siaW5wdXQiOjI2LCJvdXRwdXQiOjI3LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MjYsIm91dHB1dCI6MjgsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoyNiwib3V0cHV0IjoyOSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjI2LCJvdXRwdXQiOjMwLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MjYsIm91dHB1dCI6MzEsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoyNiwib3V0cHV0IjozMiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjI2LCJvdXRwdXQiOjMzLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MjYsIm91dHB1dCI6MzQsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoyNiwib3V0cHV0IjozNSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9BdHRhY2giLCJzYW1wbGVycyI6W3siaW5wdXQiOjM2LCJvdXRwdXQiOjM3LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MzYsIm91dHB1dCI6MzgsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjozNiwib3V0cHV0IjozOSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjM2LCJvdXRwdXQiOjQwLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MzYsIm91dHB1dCI6NDEsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjozNiwib3V0cHV0Ijo0MiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjM2LCJvdXRwdXQiOjQzLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MzYsIm91dHB1dCI6NDQsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjozNiwib3V0cHV0Ijo0NSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9ZYW5rIiwic2FtcGxlcnMiOlt7ImlucHV0Ijo0Niwib3V0cHV0Ijo0NywiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjQ2LCJvdXRwdXQiOjQ4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NDYsIm91dHB1dCI6NDksImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo0Niwib3V0cHV0Ijo1MCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjQ2LCJvdXRwdXQiOjUxLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NDYsIm91dHB1dCI6NTIsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo0Niwib3V0cHV0Ijo1MywiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjQ2LCJvdXRwdXQiOjU0LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NDYsIm91dHB1dCI6NTUsImludGVycG9sYXRpb24iOiJMSU5FQVIifV0sImNoYW5uZWxzIjpbeyJzYW1wbGVyIjowLCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MSwidGFyZ2V0Ijp7Im5vZGUiOjIsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjIsInRhcmdldCI6eyJub2RlIjozLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjozLCJ0YXJnZXQiOnsibm9kZSI6NCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NCwidGFyZ2V0Ijp7Im5vZGUiOjUsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjUsInRhcmdldCI6eyJub2RlIjo2LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo2LCJ0YXJnZXQiOnsibm9kZSI6NywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NywidGFyZ2V0Ijp7Im5vZGUiOjgsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjgsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoidHJhbnNsYXRpb24ifX1dfSx7Im5hbWUiOiJXZWJfV3JhcCIsInNhbXBsZXJzIjpbeyJpbnB1dCI6NTYsIm91dHB1dCI6NTcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo1Niwib3V0cHV0Ijo1OCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjU2LCJvdXRwdXQiOjU5LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NTYsIm91dHB1dCI6NjAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo1Niwib3V0cHV0Ijo2MSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjU2LCJvdXRwdXQiOjYyLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NTYsIm91dHB1dCI6NjMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo1Niwib3V0cHV0Ijo2NCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjU2LCJvdXRwdXQiOjY1LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn1dLCJjaGFubmVscyI6W3sic2FtcGxlciI6MCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjEsInRhcmdldCI6eyJub2RlIjoyLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoyLCJ0YXJnZXQiOnsibm9kZSI6MywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MywidGFyZ2V0Ijp7Im5vZGUiOjQsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjQsInRhcmdldCI6eyJub2RlIjo1LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo1LCJ0YXJnZXQiOnsibm9kZSI6NiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NiwidGFyZ2V0Ijp7Im5vZGUiOjcsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjcsInRhcmdldCI6eyJub2RlIjo4LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo4LCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InRyYW5zbGF0aW9uIn19XX0seyJuYW1lIjoiV2ViX0NvY29vbiIsInNhbXBsZXJzIjpbeyJpbnB1dCI6NjYsIm91dHB1dCI6NjcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo2Niwib3V0cHV0Ijo2OCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjY2LCJvdXRwdXQiOjY5LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NjYsIm91dHB1dCI6NzAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo2Niwib3V0cHV0Ijo3MSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjY2LCJvdXRwdXQiOjcyLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NjYsIm91dHB1dCI6NzMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo2Niwib3V0cHV0Ijo3NCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjY2LCJvdXRwdXQiOjc1LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn1dLCJjaGFubmVscyI6W3sic2FtcGxlciI6MCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjEsInRhcmdldCI6eyJub2RlIjoyLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoyLCJ0YXJnZXQiOnsibm9kZSI6MywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MywidGFyZ2V0Ijp7Im5vZGUiOjQsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjQsInRhcmdldCI6eyJub2RlIjo1LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo1LCJ0YXJnZXQiOnsibm9kZSI6NiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NiwidGFyZ2V0Ijp7Im5vZGUiOjcsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjcsInRhcmdldCI6eyJub2RlIjo4LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo4LCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InRyYW5zbGF0aW9uIn19XX0seyJuYW1lIjoiV2ViX05ldCIsInNhbXBsZXJzIjpbeyJpbnB1dCI6NzYsIm91dHB1dCI6NzcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo3Niwib3V0cHV0Ijo3OCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjc2LCJvdXRwdXQiOjc5LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NzYsIm91dHB1dCI6ODAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo3Niwib3V0cHV0Ijo4MSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjc2LCJvdXRwdXQiOjgyLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6NzYsIm91dHB1dCI6ODMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo3Niwib3V0cHV0Ijo4NCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjc2LCJvdXRwdXQiOjg1LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn1dLCJjaGFubmVscyI6W3sic2FtcGxlciI6MCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjEsInRhcmdldCI6eyJub2RlIjoyLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoyLCJ0YXJnZXQiOnsibm9kZSI6MywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MywidGFyZ2V0Ijp7Im5vZGUiOjQsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjQsInRhcmdldCI6eyJub2RlIjo1LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo1LCJ0YXJnZXQiOnsibm9kZSI6NiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NiwidGFyZ2V0Ijp7Im5vZGUiOjcsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjcsInRhcmdldCI6eyJub2RlIjo4LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo4LCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InRyYW5zbGF0aW9uIn19XX0seyJuYW1lIjoiV2ViX1N3aW5nIiwic2FtcGxlcnMiOlt7ImlucHV0Ijo4Niwib3V0cHV0Ijo4NywiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjg2LCJvdXRwdXQiOjg4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6ODYsIm91dHB1dCI6ODksImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo4Niwib3V0cHV0Ijo5MCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjg2LCJvdXRwdXQiOjkxLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6ODYsIm91dHB1dCI6OTIsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo4Niwib3V0cHV0Ijo5MywiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjg2LCJvdXRwdXQiOjk0LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6ODYsIm91dHB1dCI6OTUsImludGVycG9sYXRpb24iOiJMSU5FQVIifV0sImNoYW5uZWxzIjpbeyJzYW1wbGVyIjowLCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MSwidGFyZ2V0Ijp7Im5vZGUiOjIsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjIsInRhcmdldCI6eyJub2RlIjozLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjozLCJ0YXJnZXQiOnsibm9kZSI6NCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NCwidGFyZ2V0Ijp7Im5vZGUiOjUsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjUsInRhcmdldCI6eyJub2RlIjo2LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo2LCJ0YXJnZXQiOnsibm9kZSI6NywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NywidGFyZ2V0Ijp7Im5vZGUiOjgsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjgsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoidHJhbnNsYXRpb24ifX1dfSx7Im5hbWUiOiJXZWJfWmlwIiwic2FtcGxlcnMiOlt7ImlucHV0Ijo5Niwib3V0cHV0Ijo5NywiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjk2LCJvdXRwdXQiOjk4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6OTYsIm91dHB1dCI6OTksImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo5Niwib3V0cHV0IjoxMDAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo5Niwib3V0cHV0IjoxMDEsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo5Niwib3V0cHV0IjoxMDIsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo5Niwib3V0cHV0IjoxMDMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo5Niwib3V0cHV0IjoxMDQsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0Ijo5Niwib3V0cHV0IjoxMDUsImludGVycG9sYXRpb24iOiJMSU5FQVIifV0sImNoYW5uZWxzIjpbeyJzYW1wbGVyIjowLCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MSwidGFyZ2V0Ijp7Im5vZGUiOjIsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjIsInRhcmdldCI6eyJub2RlIjozLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjozLCJ0YXJnZXQiOnsibm9kZSI6NCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NCwidGFyZ2V0Ijp7Im5vZGUiOjUsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjUsInRhcmdldCI6eyJub2RlIjo2LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo2LCJ0YXJnZXQiOnsibm9kZSI6NywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NywidGFyZ2V0Ijp7Im5vZGUiOjgsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjgsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoidHJhbnNsYXRpb24ifX1dfSx7Im5hbWUiOiJXZWJfQ2xpbWIiLCJzYW1wbGVycyI6W3siaW5wdXQiOjEwNiwib3V0cHV0IjoxMDcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMDYsIm91dHB1dCI6MTA4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTA2LCJvdXRwdXQiOjEwOSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjEwNiwib3V0cHV0IjoxMTAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMDYsIm91dHB1dCI6MTExLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTA2LCJvdXRwdXQiOjExMiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjEwNiwib3V0cHV0IjoxMTMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMDYsIm91dHB1dCI6MTE0LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTA2LCJvdXRwdXQiOjExNSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9SYXBwZWwiLCJzYW1wbGVycyI6W3siaW5wdXQiOjExNiwib3V0cHV0IjoxMTcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMTYsIm91dHB1dCI6MTE4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTE2LCJvdXRwdXQiOjExOSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjExNiwib3V0cHV0IjoxMjAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMTYsIm91dHB1dCI6MTIxLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTE2LCJvdXRwdXQiOjEyMiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjExNiwib3V0cHV0IjoxMjMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMTYsIm91dHB1dCI6MTI0LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTE2LCJvdXRwdXQiOjEyNSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9TaGllbGQiLCJzYW1wbGVycyI6W3siaW5wdXQiOjEyNiwib3V0cHV0IjoxMjcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMjYsIm91dHB1dCI6MTI4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTI2LCJvdXRwdXQiOjEyOSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjEyNiwib3V0cHV0IjoxMzAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMjYsIm91dHB1dCI6MTMxLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTI2LCJvdXRwdXQiOjEzMiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjEyNiwib3V0cHV0IjoxMzMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMjYsIm91dHB1dCI6MTM0LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTI2LCJvdXRwdXQiOjEzNSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9Eb21lIiwic2FtcGxlcnMiOlt7ImlucHV0IjoxMzYsIm91dHB1dCI6MTM3LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTM2LCJvdXRwdXQiOjEzOCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjEzNiwib3V0cHV0IjoxMzksImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMzYsIm91dHB1dCI6MTQwLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTM2LCJvdXRwdXQiOjE0MSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjEzNiwib3V0cHV0IjoxNDIsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxMzYsIm91dHB1dCI6MTQzLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTM2LCJvdXRwdXQiOjE0NCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjEzNiwib3V0cHV0IjoxNDUsImludGVycG9sYXRpb24iOiJMSU5FQVIifV0sImNoYW5uZWxzIjpbeyJzYW1wbGVyIjowLCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MSwidGFyZ2V0Ijp7Im5vZGUiOjIsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjIsInRhcmdldCI6eyJub2RlIjozLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjozLCJ0YXJnZXQiOnsibm9kZSI6NCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NCwidGFyZ2V0Ijp7Im5vZGUiOjUsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjUsInRhcmdldCI6eyJub2RlIjo2LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo2LCJ0YXJnZXQiOnsibm9kZSI6NywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NywidGFyZ2V0Ijp7Im5vZGUiOjgsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjgsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoidHJhbnNsYXRpb24ifX1dfSx7Im5hbWUiOiJXZWJfUmVzY3VlIiwic2FtcGxlcnMiOlt7ImlucHV0IjoxNDYsIm91dHB1dCI6MTQ3LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTQ2LCJvdXRwdXQiOjE0OCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE0Niwib3V0cHV0IjoxNDksImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNDYsIm91dHB1dCI6MTUwLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTQ2LCJvdXRwdXQiOjE1MSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE0Niwib3V0cHV0IjoxNTIsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNDYsIm91dHB1dCI6MTUzLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTQ2LCJvdXRwdXQiOjE1NCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE0Niwib3V0cHV0IjoxNTUsImludGVycG9sYXRpb24iOiJMSU5FQVIifV0sImNoYW5uZWxzIjpbeyJzYW1wbGVyIjowLCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MSwidGFyZ2V0Ijp7Im5vZGUiOjIsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjIsInRhcmdldCI6eyJub2RlIjozLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjozLCJ0YXJnZXQiOnsibm9kZSI6NCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NCwidGFyZ2V0Ijp7Im5vZGUiOjUsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjUsInRhcmdldCI6eyJub2RlIjo2LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo2LCJ0YXJnZXQiOnsibm9kZSI6NywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NywidGFyZ2V0Ijp7Im5vZGUiOjgsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjgsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoidHJhbnNsYXRpb24ifX1dfSx7Im5hbWUiOiJXZWJfQm91bmNlIiwic2FtcGxlcnMiOlt7ImlucHV0IjoxNTYsIm91dHB1dCI6MTU3LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTU2LCJvdXRwdXQiOjE1OCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE1Niwib3V0cHV0IjoxNTksImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNTYsIm91dHB1dCI6MTYwLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTU2LCJvdXRwdXQiOjE2MSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE1Niwib3V0cHV0IjoxNjIsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNTYsIm91dHB1dCI6MTYzLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTU2LCJvdXRwdXQiOjE2NCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE1Niwib3V0cHV0IjoxNjUsImludGVycG9sYXRpb24iOiJMSU5FQVIifV0sImNoYW5uZWxzIjpbeyJzYW1wbGVyIjowLCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MSwidGFyZ2V0Ijp7Im5vZGUiOjIsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjIsInRhcmdldCI6eyJub2RlIjozLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjozLCJ0YXJnZXQiOnsibm9kZSI6NCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NCwidGFyZ2V0Ijp7Im5vZGUiOjUsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjUsInRhcmdldCI6eyJub2RlIjo2LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo2LCJ0YXJnZXQiOnsibm9kZSI6NywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NywidGFyZ2V0Ijp7Im5vZGUiOjgsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjgsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoidHJhbnNsYXRpb24ifX1dfSx7Im5hbWUiOiJXZWJfR2xpZGUiLCJzYW1wbGVycyI6W3siaW5wdXQiOjE2Niwib3V0cHV0IjoxNjcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNjYsIm91dHB1dCI6MTY4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTY2LCJvdXRwdXQiOjE2OSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE2Niwib3V0cHV0IjoxNzAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNjYsIm91dHB1dCI6MTcxLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTY2LCJvdXRwdXQiOjE3MiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE2Niwib3V0cHV0IjoxNzMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNjYsIm91dHB1dCI6MTc0LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTY2LCJvdXRwdXQiOjE3NSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9SZXRyYWN0Iiwic2FtcGxlcnMiOlt7ImlucHV0IjoxNzYsIm91dHB1dCI6MTc3LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTc2LCJvdXRwdXQiOjE3OCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE3Niwib3V0cHV0IjoxNzksImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNzYsIm91dHB1dCI6MTgwLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTc2LCJvdXRwdXQiOjE4MSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE3Niwib3V0cHV0IjoxODIsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxNzYsIm91dHB1dCI6MTgzLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTc2LCJvdXRwdXQiOjE4NCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE3Niwib3V0cHV0IjoxODUsImludGVycG9sYXRpb24iOiJMSU5FQVIifV0sImNoYW5uZWxzIjpbeyJzYW1wbGVyIjowLCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MSwidGFyZ2V0Ijp7Im5vZGUiOjIsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjIsInRhcmdldCI6eyJub2RlIjozLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjozLCJ0YXJnZXQiOnsibm9kZSI6NCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NCwidGFyZ2V0Ijp7Im5vZGUiOjUsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjUsInRhcmdldCI6eyJub2RlIjo2LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo2LCJ0YXJnZXQiOnsibm9kZSI6NywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NywidGFyZ2V0Ijp7Im5vZGUiOjgsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjgsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoidHJhbnNsYXRpb24ifX1dfSx7Im5hbWUiOiJXZWJfU3BsaXQiLCJzYW1wbGVycyI6W3siaW5wdXQiOjE4Niwib3V0cHV0IjoxODcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxODYsIm91dHB1dCI6MTg4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTg2LCJvdXRwdXQiOjE4OSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE4Niwib3V0cHV0IjoxOTAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxODYsIm91dHB1dCI6MTkxLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTg2LCJvdXRwdXQiOjE5MiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE4Niwib3V0cHV0IjoxOTMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxODYsIm91dHB1dCI6MTk0LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTg2LCJvdXRwdXQiOjE5NSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9NdWx0aVNob3QiLCJzYW1wbGVycyI6W3siaW5wdXQiOjE5Niwib3V0cHV0IjoxOTcsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxOTYsIm91dHB1dCI6MTk4LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTk2LCJvdXRwdXQiOjE5OSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE5Niwib3V0cHV0IjoyMDAsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxOTYsIm91dHB1dCI6MjAxLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTk2LCJvdXRwdXQiOjIwMiwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjE5Niwib3V0cHV0IjoyMDMsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoxOTYsIm91dHB1dCI6MjA0LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MTk2LCJvdXRwdXQiOjIwNSwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9XSwiY2hhbm5lbHMiOlt7InNhbXBsZXIiOjAsInRhcmdldCI6eyJub2RlIjoxLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoxLCJ0YXJnZXQiOnsibm9kZSI6MiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MiwidGFyZ2V0Ijp7Im5vZGUiOjMsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjMsInRhcmdldCI6eyJub2RlIjo0LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo0LCJ0YXJnZXQiOnsibm9kZSI6NSwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NSwidGFyZ2V0Ijp7Im5vZGUiOjYsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjYsInRhcmdldCI6eyJub2RlIjo3LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo3LCJ0YXJnZXQiOnsibm9kZSI6OCwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6OCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJ0cmFuc2xhdGlvbiJ9fV19LHsibmFtZSI6IldlYl9SaWNvY2hldCIsInNhbXBsZXJzIjpbeyJpbnB1dCI6MjA2LCJvdXRwdXQiOjIwNywiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjIwNiwib3V0cHV0IjoyMDgsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoyMDYsIm91dHB1dCI6MjA5LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MjA2LCJvdXRwdXQiOjIxMCwiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjIwNiwib3V0cHV0IjoyMTEsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoyMDYsIm91dHB1dCI6MjEyLCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn0seyJpbnB1dCI6MjA2LCJvdXRwdXQiOjIxMywiaW50ZXJwb2xhdGlvbiI6IkxJTkVBUiJ9LHsiaW5wdXQiOjIwNiwib3V0cHV0IjoyMTQsImludGVycG9sYXRpb24iOiJMSU5FQVIifSx7ImlucHV0IjoyMDYsIm91dHB1dCI6MjE1LCJpbnRlcnBvbGF0aW9uIjoiTElORUFSIn1dLCJjaGFubmVscyI6W3sic2FtcGxlciI6MCwidGFyZ2V0Ijp7Im5vZGUiOjEsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjEsInRhcmdldCI6eyJub2RlIjoyLCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjoyLCJ0YXJnZXQiOnsibm9kZSI6MywicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6MywidGFyZ2V0Ijp7Im5vZGUiOjQsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjQsInRhcmdldCI6eyJub2RlIjo1LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo1LCJ0YXJnZXQiOnsibm9kZSI6NiwicGF0aCI6InJvdGF0aW9uIn19LHsic2FtcGxlciI6NiwidGFyZ2V0Ijp7Im5vZGUiOjcsInBhdGgiOiJyb3RhdGlvbiJ9fSx7InNhbXBsZXIiOjcsInRhcmdldCI6eyJub2RlIjo4LCJwYXRoIjoicm90YXRpb24ifX0seyJzYW1wbGVyIjo4LCJ0YXJnZXQiOnsibm9kZSI6MSwicGF0aCI6InRyYW5zbGF0aW9uIn19XX1dLCJhY2Nlc3NvcnMiOlt7ImJ1ZmZlclZpZXciOjAsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50IjoyMzI4LCJ0eXBlIjoiVkVDMyIsIm1pbiI6Wy0xLjIwMDAwMDA0NzY4MzcxNTgsLTAuMDU2OTk5NzcyNzg3MDk0MTE2LC0wLjA1Njk5OTcwNTczMTg2ODc0NF0sIm1heCI6WzEuMjAwMDAwMDQ3NjgzNzE1OCwwLjA1NzAwMDAwMDAyOTgwMjMyLDAuMDU2OTk5NzA1NzMxODY4NzQ0XX0seyJidWZmZXJWaWV3IjoxLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6MjMyOCwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjIsImNvbXBvbmVudFR5cGUiOjUxMjMsImNvdW50IjoyMzI4LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjIzMjgsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo0LCJjb21wb25lbnRUeXBlIjo1MTI1LCJjb3VudCI6MTM4MjQsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjUsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo5LCJ0eXBlIjoiTUFUNCJ9LHsiYnVmZmVyVmlldyI6NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjcsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6OCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEwLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjExLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEzLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE0LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjE2LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlNDQUxBUiJ9LHsiYnVmZmVyVmlldyI6MTcsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTksImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjAsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjIsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjMsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjUsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDMyJ9LHsiYnVmZmVyVmlldyI6MjYsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiU0NBTEFSIn0seyJidWZmZXJWaWV3IjoyNywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoyOCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoyOSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjozMCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjozMSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjozMiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjozMywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjozNCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjozNSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUMzIn0seyJidWZmZXJWaWV3IjozNiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjM3LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjM4LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjM5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjQwLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjQxLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjQyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjQzLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjQ0LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjQ1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjQ2LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlNDQUxBUiJ9LHsiYnVmZmVyVmlldyI6NDcsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NDgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NDksImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NTAsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NTEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NTIsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NTMsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NTQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NTUsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDMyJ9LHsiYnVmZmVyVmlldyI6NTYsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiU0NBTEFSIn0seyJidWZmZXJWaWV3Ijo1NywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo1OCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo1OSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo2MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo2MSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo2MiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo2MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo2NCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo2NSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUMzIn0seyJidWZmZXJWaWV3Ijo2NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjY3LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjY4LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjY5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjcwLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjcxLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjcyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjczLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjc0LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjc1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjc2LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlNDQUxBUiJ9LHsiYnVmZmVyVmlldyI6NzcsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NzgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6NzksImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6ODAsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6ODEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6ODIsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6ODMsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6ODQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6ODUsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDMyJ9LHsiYnVmZmVyVmlldyI6ODYsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiU0NBTEFSIn0seyJidWZmZXJWaWV3Ijo4NywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo4OCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo4OSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo5MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo5MSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo5MiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo5MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo5NCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3Ijo5NSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUMzIn0seyJidWZmZXJWaWV3Ijo5NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjk3LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjk4LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjk5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEwMCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMDEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTAyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEwMywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMDQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTA1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjEwNiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjEwNywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMDgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTA5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjExMCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMTEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTEyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjExMywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMTQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTE1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjExNiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjExNywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMTgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTE5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEyMCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMjEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTIyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEyMywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMjQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTI1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjEyNiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjEyNywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMjgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTI5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEzMCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMzEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTMyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjEzMywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMzQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTM1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjEzNiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjEzNywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxMzgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTM5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE0MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNDEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTQyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE0MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNDQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTQ1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjE0NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjE0NywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNDgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTQ5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE1MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNTEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTUyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE1MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNTQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTU1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjE1NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjE1NywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNTgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTU5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE2MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNjEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTYyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE2MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNjQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTY1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjE2NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjE2NywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNjgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTY5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE3MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNzEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTcyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE3MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNzQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTc1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjE3NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjE3NywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxNzgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTc5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE4MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxODEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTgyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE4MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxODQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTg1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjE4NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjE4NywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxODgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTg5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE5MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxOTEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTkyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjE5MywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxOTQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTk1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjE5NiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjE5NywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoxOTgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MTk5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjIwMCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoyMDEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjAyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjIwMywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoyMDQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjA1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjIwNiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJTQ0FMQVIifSx7ImJ1ZmZlclZpZXciOjIwNywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoyMDgsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjA5LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjIxMCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoyMTEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjEyLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzQifSx7ImJ1ZmZlclZpZXciOjIxMywiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjUsInR5cGUiOiJWRUM0In0seyJidWZmZXJWaWV3IjoyMTQsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo1LCJ0eXBlIjoiVkVDNCJ9LHsiYnVmZmVyVmlldyI6MjE1LCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NSwidHlwZSI6IlZFQzMifV0sImJ1ZmZlclZpZXdzIjpbeyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjAsImJ5dGVMZW5ndGgiOjI3OTM2LCJ0YXJnZXQiOjM0OTYyfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6Mjc5MzYsImJ5dGVMZW5ndGgiOjI3OTM2LCJ0YXJnZXQiOjM0OTYyfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6NTU4NzIsImJ5dGVMZW5ndGgiOjE4NjI0LCJ0YXJnZXQiOjM0OTYyfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6NzQ0OTYsImJ5dGVMZW5ndGgiOjM3MjQ4LCJ0YXJnZXQiOjM0OTYyfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTExNzQ0LCJieXRlTGVuZ3RoIjo1NTI5NiwidGFyZ2V0IjozNDk2M30seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2NzA0MCwiYnl0ZUxlbmd0aCI6NTc2fSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY3NjE2LCJieXRlTGVuZ3RoIjoyMH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2NzYzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjc3MTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY3Nzk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2Nzg3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjc5NTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY4MDM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2ODExNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjgxOTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY4Mjc2LCJieXRlTGVuZ3RoIjo2MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2ODMzNiwiYnl0ZUxlbmd0aCI6MjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjgzNTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY4NDM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2ODUxNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjg1OTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY4Njc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2ODc1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjg4MzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY4OTE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2ODk5NiwiYnl0ZUxlbmd0aCI6NjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjkwNTYsImJ5dGVMZW5ndGgiOjIwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY5MDc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2OTE1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjkyMzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY5MzE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2OTM5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjk0NzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY5NTU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2OTYzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjk3MTYsImJ5dGVMZW5ndGgiOjYwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY5Nzc2LCJieXRlTGVuZ3RoIjoyMH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE2OTc5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNjk4NzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTY5OTU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MDAzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzAxMTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcwMTk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MDI3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzAzNTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcwNDM2LCJieXRlTGVuZ3RoIjo2MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MDQ5NiwiYnl0ZUxlbmd0aCI6MjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzA1MTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcwNTk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MDY3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzA3NTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcwODM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MDkxNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzA5OTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcxMDc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MTE1NiwiYnl0ZUxlbmd0aCI6NjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzEyMTYsImJ5dGVMZW5ndGgiOjIwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcxMjM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MTMxNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzEzOTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcxNDc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MTU1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzE2MzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcxNzE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MTc5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzE4NzYsImJ5dGVMZW5ndGgiOjYwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcxOTM2LCJieXRlTGVuZ3RoIjoyMH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MTk1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzIwMzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcyMTE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MjE5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzIyNzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcyMzU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MjQzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzI1MTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcyNTk2LCJieXRlTGVuZ3RoIjo2MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MjY1NiwiYnl0ZUxlbmd0aCI6MjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzI2NzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcyNzU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MjgzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzI5MTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTcyOTk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MzA3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzMxNTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTczMjM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MzMxNiwiYnl0ZUxlbmd0aCI6NjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzMzNzYsImJ5dGVMZW5ndGgiOjIwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTczMzk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MzQ3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzM1NTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTczNjM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3MzcxNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzM3OTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTczODc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3Mzk1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzQwMzYsImJ5dGVMZW5ndGgiOjYwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc0MDk2LCJieXRlTGVuZ3RoIjoyMH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NDExNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzQxOTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc0Mjc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NDM1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzQ0MzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc0NTE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NDU5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzQ2NzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc0NzU2LCJieXRlTGVuZ3RoIjo2MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NDgxNiwiYnl0ZUxlbmd0aCI6MjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzQ4MzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc0OTE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NDk5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzUwNzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc1MTU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NTIzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzUzMTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc1Mzk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NTQ3NiwiYnl0ZUxlbmd0aCI6NjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzU1MzYsImJ5dGVMZW5ndGgiOjIwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc1NTU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NTYzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzU3MTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc1Nzk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NTg3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzU5NTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc2MDM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NjExNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzYxOTYsImJ5dGVMZW5ndGgiOjYwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc2MjU2LCJieXRlTGVuZ3RoIjoyMH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NjI3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzYzNTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc2NDM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NjUxNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzY1OTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc2Njc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3Njc1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzY4MzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc2OTE2LCJieXRlTGVuZ3RoIjo2MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3Njk3NiwiYnl0ZUxlbmd0aCI6MjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzY5OTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc3MDc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NzE1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzcyMzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc3MzE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NzM5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzc0NzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc3NTU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3NzYzNiwiYnl0ZUxlbmd0aCI6NjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzc2OTYsImJ5dGVMZW5ndGgiOjIwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc3NzE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3Nzc5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzc4NzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc3OTU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3ODAzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzgxMTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc4MTk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3ODI3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzgzNTYsImJ5dGVMZW5ndGgiOjYwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc4NDE2LCJieXRlTGVuZ3RoIjoyMH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3ODQzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzg1MTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc4NTk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3ODY3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzg3NTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc4ODM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3ODkxNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzg5OTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc5MDc2LCJieXRlTGVuZ3RoIjo2MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3OTEzNiwiYnl0ZUxlbmd0aCI6MjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzkxNTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc5MjM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3OTMxNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzkzOTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc5NDc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3OTU1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzk2MzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc5NzE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3OTc5NiwiYnl0ZUxlbmd0aCI6NjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNzk4NTYsImJ5dGVMZW5ndGgiOjIwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTc5ODc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE3OTk1NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODAwMzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgwMTE2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MDE5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODAyNzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgwMzU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MDQzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODA1MTYsImJ5dGVMZW5ndGgiOjYwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgwNTc2LCJieXRlTGVuZ3RoIjoyMH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MDU5NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODA2NzYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgwNzU2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MDgzNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODA5MTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgwOTk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MTA3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODExNTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgxMjM2LCJieXRlTGVuZ3RoIjo2MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MTI5NiwiYnl0ZUxlbmd0aCI6MjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODEzMTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgxMzk2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MTQ3NiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODE1NTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgxNjM2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MTcxNiwiYnl0ZUxlbmd0aCI6ODB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxODE3OTYsImJ5dGVMZW5ndGgiOjgwfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MTgxODc2LCJieXRlTGVuZ3RoIjo4MH0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjE4MTk1NiwiYnl0ZUxlbmd0aCI6NjB9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0Ijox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8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAAAAAIA/AAAAAAAAAADzBDU/8wQ1PwAAAAAyMY0kAACAPwAAAADzBDW/8wQ1PwAAAAAAAIC/MjENJQAAAADzBDW/8wQ1vwAAAADKyVOlAACAvwAAAADzBDU/8wQ1vwAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAgACAAAAAAACAAIAAAAAAAIAAgAAAAAAAgACAAAAAAACAAIAAAAAAAIAAgAAAAAAAgACAAAAAAACAAIAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAIAAgAAAAAAAgACAAAAAAACAAIAAAAAAAIAAgAAAAAAAgACAAAAAAACAAIAAAAAAAIAAgAAAAAAAgACAAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAgADAAAAAAACAAMAAAAAAAIAAwAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAAAwAEAAAAAAADAAQAAAAAAAMABAAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABAAFAAAAAAAEAAUAAAAAAAQABQAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABQAGAAAAAAAFAAYAAAAAAAUABgAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABgAHAAAAAAAGAAcAAAAAAAYABwAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAABwAIAAAAAAAHAAgAAAAAAAcACAAAAAAACAAIAAAAAAAIAAgAAAAAAAgACAAAAAAACAAIAAAAAAAIAAgAAAAAAAgACAAAAAAACAAIAAAAAAAIAAgAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAACrqqo+q6oqPwAAAAAAAAAAq6qqPquqKj8AAAAAAAAAAKuqqj6rqio/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAAAAgD4AAEA/AAAAAAAAAAAAAIA+AABAPwAAAAAAAAAAAACAPgAAQD8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6oqPlVVVT8AAAAAAAAAAKuqKj5VVVU/AAAAAAAAAACrqio+VVVVPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAACrqqo9q6pqPwAAAAAAAAAAq6qqPauqaj8AAAAAAAAAAKuqqj2rqmo/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAq6pqP6uqqj0AAAAAAAAAAKuqaj+rqqo9AAAAAAAAAACrqmo/q6qqPQAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAABVVVU/q6oqPgAAAAAAAAAAVVVVP6uqKj4AAAAAAAAAAFVVVT+rqio+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAAAAQD8AAIA+AAAAAAAAAAAAAEA/AACAPgAAAAAAAAAAAABAPwAAgD4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAq6oqP6uqqj4AAAAAAAAAAKuqKj+rqqo+AAAAAAAAAACrqio/q6qqPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAABVVRU/VVXVPgAAAAAAAAAAVVUVP1VV1T4AAAAAAAAAAFVVFT9VVdU+AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAAAAAD8AAAA/AAAAAAAAAAAAAAA/AAAAPwAAAAAAAAAAAAAAPwAAAD8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+VVUVPwAAAAAAAAAAVVXVPlVVFT8AAAAAAAAAAFVV1T5VVRU/AAAAAAAAAABVVdU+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XQAAAFYAAABeAAAAXQAAAFYAAABXAAAAXgAAAFcAAABfAAAAXgAAAFcAAABQAAAAXwAAAFAAAABYAAAAXwAAAFgAAABZAAAAYAAAAFkAAABhAAAAYAAAAFkAAABaAAAAYQAAAFoAAABiAAAAYQAAAFoAAABbAAAAYgAAAFsAAABjAAAAYgAAAFsAAABcAAAAYwAAAFwAAABkAAAAYwAAAFwAAABdAAAAZAAAAF0AAABlAAAAZAAAAF0AAABeAAAAZQAAAF4AAABmAAAAZQAAAF4AAABfAAAAZgAAAF8AAABnAAAAZgAAAF8AAABYAAAAZwAAAFgAAABgAAAAZwAAAGAAAABhAAAAaAAAAGEAAABpAAAAaAAAAGEAAABiAAAAaQAAAGIAAABqAAAAaQAAAGIAAABjAAAAagAAAGMAAABrAAAAagAAAGMAAABkAAAAawAAAGQAAABsAAAAawAAAGQAAABlAAAAbAAAAGUAAABtAAAAbAAAAGUAAABmAAAAbQAAAGYAAABuAAAAbQAAAGYAAABnAAAAbgAAAGcAAABvAAAAbgAAAGcAAABgAAAAbwAAAGAAAABoAAAAbwAAAGgAAABpAAAAcAAAAGkAAABxAAAAcAAAAGkAAABqAAAAcQAAAGoAAAByAAAAcQAAAGoAAABrAAAAcgAAAGsAAABzAAAAcgAAAGsAAABsAAAAcwAAAGwAAAB0AAAAcwAAAGwAAABtAAAAdAAAAG0AAAB1AAAAdAAAAG0AAABuAAAAdQAAAG4AAAB2AAAAdQAAAG4AAABvAAAAdgAAAG8AAAB3AAAAdgAAAG8AAABoAAAAdwAAAGgAAABwAAAAdwAAAHAAAABxAAAAeAAAAHEAAAB5AAAAeAAAAHEAAAByAAAAeQAAAHIAAAB6AAAAeQAAAHIAAABzAAAAegAAAHMAAAB7AAAAegAAAHMAAAB0AAAAewAAAHQAAAB8AAAAewAAAHQAAAB1AAAAfAAAAHUAAAB9AAAAfAAAAHUAAAB2AAAAfQAAAHYAAAB+AAAAfQAAAHYAAAB3AAAAfgAAAHcAAAB/AAAAfgAAAHcAAABwAAAAfwAAAHAAAAB4AAAAfwAAAHgAAAB5AAAAgAAAAHkAAACBAAAAgAAAAHkAAAB6AAAAgQAAAHoAAACCAAAAgQAAAHoAAAB7AAAAggAAAHsAAACDAAAAggAAAHsAAAB8AAAAgwAAAHwAAACEAAAAgwAAAHwAAAB9AAAAhAAAAH0AAACFAAAAhAAAAH0AAAB+AAAAhQAAAH4AAACGAAAAhQAAAH4AAAB/AAAAhgAAAH8AAACHAAAAhgAAAH8AAAB4AAAAhwAAAHgAAACAAAAAhwAAAIAAAACBAAAAiAAAAIEAAACJAAAAiAAAAIEAAACCAAAAiQAAAIIAAACKAAAAiQAAAIIAAACDAAAAigAAAIMAAACLAAAAigAAAIMAAACEAAAAiwAAAIQAAACMAAAAiwAAAIQAAACFAAAAjAAAAIUAAACNAAAAjAAAAIUAAACGAAAAjQAAAIYAAACOAAAAjQAAAIYAAACHAAAAjgAAAIcAAACPAAAAjgAAAIcAAACAAAAAjwAAAIAAAACIAAAAjwAAAIgAAACJAAAAkAAAAIkAAACRAAAAkAAAAIkAAACKAAAAkQAAAIoAAACSAAAAkQAAAIoAAACLAAAAkgAAAIsAAACTAAAAkgAAAIsAAACMAAAAkwAAAIwAAACUAAAAkwAAAIwAAACNAAAAlAAAAI0AAACVAAAAlAAAAI0AAACOAAAAlQAAAI4AAACWAAAAlQAAAI4AAACPAAAAlgAAAI8AAACXAAAAlgAAAI8AAACIAAAAlwAAAIgAAACQAAAAlwAAAJAAAACRAAAAmAAAAJEAAACZAAAAmAAAAJEAAACSAAAAmQAAAJIAAACaAAAAmQAAAJIAAACTAAAAmgAAAJMAAACbAAAAmgAAAJMAAACUAAAAmwAAAJQAAACcAAAAmwAAAJQAAACVAAAAnAAAAJUAAACdAAAAnAAAAJUAAACWAAAAnQAAAJYAAACeAAAAnQAAAJYAAACXAAAAngAAAJcAAACfAAAAngAAAJcAAACQAAAAnwAAAJAAAACYAAAAnwAAAJgAAACZAAAAoAAAAJkAAAChAAAAoAAAAJkAAACaAAAAoQAAAJoAAACiAAAAoQAAAJoAAACbAAAAogAAAJsAAACjAAAAogAAAJsAAACcAAAAowAAAJwAAACkAAAAowAAAJwAAACdAAAApAAAAJ0AAAClAAAApAAAAJ0AAACeAAAApQAAAJ4AAACmAAAApQAAAJ4AAACfAAAApgAAAJ8AAACnAAAApgAAAJ8AAACYAAAApwAAAJgAAACgAAAApwAAAKAAAAChAAAAqAAAAKEAAACpAAAAqAAAAKEAAACiAAAAqQAAAKIAAACqAAAAqQAAAKIAAACjAAAAqgAAAKMAAACrAAAAqgAAAKMAAACkAAAAqwAAAKQAAACsAAAAqwAAAKQAAAClAAAArAAAAKUAAACtAAAArAAAAKUAAACmAAAArQAAAKYAAACuAAAArQAAAKYAAACnAAAArgAAAKcAAACvAAAArgAAAKcAAACgAAAArwAAAKAAAACoAAAArwAAAKgAAACpAAAAsAAAAKkAAACxAAAAsAAAAKkAAACqAAAAsQAAAKoAAACyAAAAsQAAAKoAAACrAAAAsgAAAKsAAACzAAAAsgAAAKsAAACsAAAAswAAAKwAAAC0AAAAswAAAKwAAACtAAAAtAAAAK0AAAC1AAAAtAAAAK0AAACuAAAAtQAAAK4AAAC2AAAAtQAAAK4AAACvAAAAtgAAAK8AAAC3AAAAtgAAAK8AAACoAAAAtwAAAKgAAACwAAAAtwAAALAAAACxAAAAuAAAALEAAAC5AAAAuAAAALEAAACyAAAAuQAAALIAAAC6AAAAuQAAALIAAACzAAAAugAAALMAAAC7AAAAugAAALMAAAC0AAAAuwAAALQAAAC8AAAAuwAAALQAAAC1AAAAvAAAALUAAAC9AAAAvAAAALUAAAC2AAAAvQAAALYAAAC+AAAAvQAAALYAAAC3AAAAvgAAALcAAAC/AAAAvgAAALcAAACwAAAAvwAAALAAAAC4AAAAvwAAALgAAAC5AAAAwAAAALkAAADBAAAAwAAAALkAAAC6AAAAwQAAALoAAADCAAAAwQAAALoAAAC7AAAAwgAAALsAAADDAAAAwgAAALsAAAC8AAAAwwAAALwAAADEAAAAwwAAALwAAAC9AAAAxAAAAL0AAADFAAAAxAAAAL0AAAC+AAAAxQAAAL4AAADGAAAAxQAAAL4AAAC/AAAAxgAAAL8AAADHAAAAxgAAAL8AAAC4AAAAxwAAALgAAADAAAAAxwAAAMAAAADBAAAAyAAAAMEAAADJAAAAyAAAAMEAAADCAAAAyQAAAMIAAADKAAAAyQAAAMIAAADDAAAAygAAAMMAAADLAAAAygAAAMMAAADEAAAAywAAAMQAAADMAAAAywAAAMQAAADFAAAAzAAAAMUAAADNAAAAzAAAAMUAAADGAAAAzQAAAMYAAADOAAAAzQAAAMYAAADHAAAAzgAAAMcAAADPAAAAzgAAAMcAAADAAAAAzwAAAMAAAADIAAAAzwAAAMgAAADJAAAA0AAAAMkAAADRAAAA0AAAAMkAAADKAAAA0QAAAMoAAADSAAAA0QAAAMoAAADLAAAA0gAAAMsAAADTAAAA0gAAAMsAAADMAAAA0wAAAMwAAADUAAAA0wAAAMwAAADNAAAA1AAAAM0AAADVAAAA1AAAAM0AAADOAAAA1QAAAM4AAADWAAAA1QAAAM4AAADPAAAA1gAAAM8AAADXAAAA1gAAAM8AAADIAAAA1wAAAMgAAADQAAAA1wAAANAAAADRAAAA2AAAANEAAADZAAAA2AAAANEAAADSAAAA2QAAANIAAADaAAAA2QAAANIAAADTAAAA2gAAANMAAADbAAAA2gAAANMAAADUAAAA2wAAANQAAADcAAAA2wAAANQAAADVAAAA3AAAANUAAADdAAAA3AAAANUAAADWAAAA3QAAANYAAADeAAAA3QAAANYAAADXAAAA3gAAANcAAADfAAAA3gAAANcAAADQAAAA3wAAANAAAADYAAAA3wAAANgAAADZAAAA4AAAANkAAADhAAAA4AAAANkAAADaAAAA4QAAANoAAADiAAAA4QAAANoAAADbAAAA4gAAANsAAADjAAAA4gAAANsAAADcAAAA4wAAANwAAADkAAAA4wAAANwAAADdAAAA5AAAAN0AAADlAAAA5AAAAN0AAADeAAAA5QAAAN4AAADmAAAA5QAAAN4AAADfAAAA5gAAAN8AAADnAAAA5gAAAN8AAADYAAAA5wAAANgAAADgAAAA5wAAAOAAAADhAAAA6AAAAOEAAADpAAAA6AAAAOEAAADiAAAA6QAAAOIAAADqAAAA6QAAAOIAAADjAAAA6gAAAOMAAADrAAAA6gAAAOMAAADkAAAA6wAAAOQAAADsAAAA6wAAAOQAAADlAAAA7AAAAOUAAADtAAAA7AAAAOUAAADmAAAA7QAAAOYAAADuAAAA7QAAAOYAAADnAAAA7gAAAOcAAADvAAAA7gAAAOcAAADgAAAA7wAAAOAAAADoAAAA7wAAAOgAAADpAAAA8AAAAOkAAADxAAAA8AAAAOkAAADqAAAA8QAAAOoAAADyAAAA8QAAAOoAAADrAAAA8gAAAOsAAADzAAAA8gAAAOsAAADsAAAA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PgEAADcBAAA/AQAAPgEAADcBAAAwAQAAPwEAADABAAA4AQAAPwEAADgBAAA5AQAAQAEAADkBAABBAQAAQAEAADkBAAA6AQAAQQEAADoBAABCAQAAQQEAADoBAAA7AQAAQgEAADsBAABDAQAAQgEAADsBAAA8AQAAQwEAADwBAABEAQAAQwEAADwBAAA9AQAARAEAAD0BAABFAQAARAEAAD0BAAA+AQAARQEAAD4BAABGAQAARQEAAD4BAAA/AQAARgEAAD8BAABHAQAARgEAAD8BAAA4AQAARwEAADgBAABAAQAARwEAAEABAABBAQAASAEAAEEBAABJAQAASAEAAEEBAABCAQAASQEAAEIBAABKAQAASQEAAEIBAABDAQAASgEAAEMBAABLAQAASgEAAEMBAABEAQAASwEAAEQBAABMAQAASwEAAEQBAABFAQAATAEAAEUBAABNAQAATAEAAEUBAABGAQAATQEAAEYBAABOAQAATQEAAEYBAABHAQAATgEAAEcBAABPAQAATgEAAEcBAABAAQAATwEAAEABAABIAQAATwEAAEgBAABJAQAAUAEAAEkBAABRAQAAUAEAAEkBAABKAQAAUQEAAEoBAABSAQAAUQEAAEoBAABLAQAAUgEAAEsBAABTAQAAUgEAAEsBAABMAQAAUwEAAEwBAABUAQAAUwEAAEwBAABNAQAAVAEAAE0BAABVAQAAVAEAAE0BAABOAQAAVQEAAE4BAABWAQAAVQEAAE4BAABPAQAAVgEAAE8BAABXAQAAVgEAAE8BAABIAQAAVwEAAEgBAABQAQAAVwEAAFABAABRAQAAWAEAAFEBAABZAQAAWAEAAFEBAABSAQAAWQEAAFIBAABaAQAAWQEAAFIBAABTAQAAWgEAAFMBAABbAQAAWgEAAFMBAABUAQAAWwEAAFQBAABcAQAAWwEAAFQBAABVAQAAXAEAAFUBAABdAQAAXAEAAFUBAABWAQAAXQEAAFYBAABeAQAAXQEAAFYBAABXAQAAXgEAAFcBAABfAQAAXgEAAFcBAABQAQAAXwEAAFABAABYAQAAXwEAAFgBAABZAQAAYAEAAFkBAABhAQAAYAEAAFkBAABaAQAAYQEAAFoBAABiAQAAYQEAAFoBAABbAQAAYgEAAFsBAABjAQAAYgEAAFsBAABcAQAAYwEAAFwBAABkAQAAYwEAAFwBAABdAQAAZAEAAF0BAABlAQAAZAEAAF0BAABeAQAAZQEAAF4BAABmAQAAZQEAAF4BAABfAQAAZgEAAF8BAABnAQAAZgEAAF8BAABYAQAAZwEAAFgBAABgAQAAZwEAAGABAABhAQAAaAEAAGEBAABpAQAAaAEAAGEBAABiAQAAaQEAAGIBAABqAQAAaQEAAGIBAABjAQAAagEAAGMBAABrAQAAagEAAGMBAABkAQAAawEAAGQBAABsAQAAawEAAGQBAABlAQAAbAEAAGUBAABtAQAAbAEAAGUBAABmAQAAbQEAAGYBAABuAQAAbQEAAGYBAABnAQAAbgEAAGcBAABvAQAAbgEAAGcBAABgAQAAbwEAAGABAABoAQAAbwEAAGgBAABpAQAAcAEAAGkBAABxAQAAcAEAAGkBAABqAQAAcQEAAGoBAAByAQAAcQEAAGoBAABrAQAAcgEAAGsBAABzAQAAcgEAAGsBAABsAQAAcwEAAGwBAAB0AQAAcwEAAGwBAABtAQAAdAEAAG0BAAB1AQAAdAEAAG0BAABuAQAAdQEAAG4BAAB2AQAAdQEAAG4BAABvAQAAdgEAAG8BAAB3AQAAdgEAAG8BAABoAQAAdwEAAGgBAABwAQAAdwEAAHABAABxAQAAeAEAAHEBAAB5AQAAeAEAAHEBAAByAQAAeQEAAHIBAAB6AQAAeQEAAHIBAABzAQAAegEAAHMBAAB7AQAAegEAAHMBAAB0AQAAewEAAHQBAAB8AQAAewEAAHQBAAB1AQAAfAEAAHUBAAB9AQAAfAEAAHUBAAB2AQAAfQEAAHYBAAB+AQAAfQEAAHYBAAB3AQAAfgEAAHcBAAB/AQAAfgEAAHcBAABwAQAAfwEAAHABAAB4AQAAfwEAAHgBAAB5AQAAgAEAAHkBAACBAQAAgAEAAHkBAAB6AQAAgQEAAHoBAACCAQAAgQEAAHoBAAB7AQAAggEAAHsBAACDAQAAggEAAHsBAAB8AQAAgwEAAHwBAACEAQAAgwEAAHwBAAB9AQAAhAEAAH0BAACFAQAAhAEAAH0BAAB+AQAAhQEAAH4BAACGAQAAhQEAAH4BAAB/AQAAhgEAAH8BAACHAQAAhgEAAH8BAAB4AQAAhwEAAHgBAACAAQAAhwEAAIABAACBAQAAiAEAAIEBAACJAQAAiAEAAIEBAACCAQAAiQEAAIIBAACKAQAAiQEAAIIBAACDAQAAigEAAIMBAACLAQAAigEAAIMBAACEAQAAiwEAAIQBAACMAQAAiwEAAIQBAACFAQAAjAEAAIUBAACNAQAAjAEAAIUBAACGAQAAjQEAAIYBAACOAQAAjQEAAIYBAACHAQAAjgEAAIcBAACPAQAAjgEAAIcBAACAAQAAjwEAAIABAACIAQAAjwEAAIgBAACJAQAAkAEAAIkBAACRAQAAkAEAAIkBAACKAQAAkQEAAIoBAACSAQAAkQEAAIoBAACLAQAAkgEAAIsBAACTAQAAkgEAAIsBAACMAQAAkwEAAIwBAACUAQAAkwEAAIwBAACNAQAAlAEAAI0BAACVAQAAlAEAAI0BAACOAQAAlQEAAI4BAACWAQAAlQEAAI4BAACPAQAAlgEAAI8BAACXAQAAlgEAAI8BAACIAQAAlwEAAIgBAACQAQAAlwEAAJABAACRAQAAmAEAAJEBAACZAQAAmAEAAJEBAACSAQAAmQEAAJIBAACaAQAAmQEAAJIBAACTAQAAmgEAAJMBAACbAQAAmgEAAJMBAACUAQAAmwEAAJQBAACcAQAAmwEAAJQBAACVAQAAnAEAAJUBAACdAQAAnAEAAJUBAACWAQAAnQEAAJYBAACeAQAAnQEAAJYBAACXAQAAngEAAJcBAACfAQAAngEAAJcBAACQAQAAnwEAAJABAACYAQAAnwEAAJgBAACZAQAAoAEAAJkBAAChAQAAoAEAAJkBAACaAQAAoQEAAJoBAACiAQAAoQEAAJoBAACbAQAAogEAAJsBAACjAQAAogEAAJsBAACcAQAAowEAAJwBAACkAQAAowEAAJwBAACdAQAApAEAAJ0BAAClAQAApAEAAJ0BAACeAQAApQEAAJ4BAACmAQAApQEAAJ4BAACfAQAApgEAAJ8BAACnAQAApgEAAJ8BAACYAQAApwEAAJgBAACgAQAApwEAAKABAAChAQAAqAEAAKEBAACpAQAAqAEAAKEBAACiAQAAqQEAAKIBAACqAQAAqQEAAKIBAACjAQAAqgEAAKMBAACrAQAAqgEAAKMBAACkAQAAqwEAAKQBAACsAQAAqwEAAKQBAAClAQAArAEAAKUBAACtAQAArAEAAKUBAACmAQAArQEAAKYBAACuAQAArQEAAKYBAACnAQAArgEAAKcBAACvAQAArgEAAKcBAACgAQAArwEAAKABAACoAQAArwEAAKgBAACpAQAAsAEAAKkBAACxAQAAsAEAAKkBAACqAQAAsQEAAKoBAACyAQAAsQEAAKoBAACrAQAAsgEAAKsBAACzAQAAsgEAAKsBAACsAQAAswEAAKwBAAC0AQAAswEAAKwBAACtAQAAtAEAAK0BAAC1AQAAtAEAAK0BAACuAQAAtQEAAK4BAAC2AQAAtQEAAK4BAACvAQAAtgEAAK8BAAC3AQAAtgEAAK8BAACoAQAAtwEAAKgBAACwAQAAtwEAALABAACxAQAAuAEAALEBAAC5AQAAuAEAALEBAACyAQAAuQEAALIBAAC6AQAAuQEAALIBAACzAQAAugEAALMBAAC7AQAAugEAALMBAAC0AQAAuwEAALQBAAC8AQAAuwEAALQBAAC1AQAAvAEAALUBAAC9AQAAvAEAALUBAAC2AQAAvQEAALYBAAC+AQAAvQEAALYBAAC3AQAAvgEAALcBAAC/AQAAvgEAALcBAACwAQAAvwEAALABAAC4AQAAvwEAALgBAAC5AQAAwAEAALkBAADBAQAAwAEAALkBAAC6AQAAwQEAALoBAADCAQAAwQEAALoBAAC7AQAAwgEAALsBAADDAQAAwgEAALsBAAC8AQAAwwEAALwBAADEAQAAwwEAALwBAAC9AQAAxAEAAL0BAADFAQAAxAEAAL0BAAC+AQAAxQEAAL4BAADGAQAAxQEAAL4BAAC/AQAAxgEAAL8BAADHAQAAxgEAAL8BAAC4AQAAxwEAALgBAADAAQAAxwEAAMABAADBAQAAyAEAAMEBAADJAQAAyAEAAMEBAADCAQAAyQEAAMIBAADKAQAAyQEAAMIBAADDAQAAygEAAMMBAADLAQAAygEAAMMBAADEAQAAywEAAMQBAADMAQAAywEAAMQBAADFAQAAzAEAAMUBAADNAQAAzAEAAMUBAADGAQAAzQEAAMYBAADOAQAAzQEAAMYBAADHAQAAzgEAAMcBAADPAQAAzgEAAMcBAADAAQAAzwEAAMABAADIAQAAzwEAAMgBAADJAQAA0AEAAMkBAADRAQAA0AEAAMkBAADKAQAA0QEAAMoBAADSAQAA0QEAAMoBAADLAQAA0gEAAMsBAADTAQAA0gEAAMsBAADMAQAA0wEAAMwBAADUAQAA0wEAAMwBAADNAQAA1AEAAM0BAADVAQAA1AEAAM0BAADOAQAA1QEAAM4BAADWAQAA1QEAAM4BAADPAQAA1gEAAM8BAADXAQAA1gEAAM8BAADIAQAA1wEAAMgBAADQAQAA1wEAANABAADRAQAA2AEAANEBAADZAQAA2AEAANEBAADSAQAA2QEAANIBAADaAQAA2QEAANIBAADTAQAA2gEAANMBAADbAQAA2gEAANMBAADUAQAA2wEAANQBAADcAQAA2wEAANQBAADVAQAA3AEAANUBAADdAQAA3AEAANUBAADWAQAA3QEAANYBAADeAQAA3QEAANYBAADXAQAA3gEAANcBAADfAQAA3gEAANcBAADQAQAA3wEAANABAADYAQAA3wEAANgBAADZAQAA4AEAANkBAADhAQAA4AEAANkBAADaAQAA4QEAANoBAADiAQAA4QEAANoBAADbAQAA4gEAANsBAADjAQAA4gEAANsBAADcAQAA4wEAANwBAADkAQAA4wEAANwBAADdAQAA5AEAAN0BAADlAQAA5AEAAN0BAADeAQAA5QEAAN4BAADmAQAA5QEAAN4BAADfAQAA5gEAAN8BAADnAQAA5gEAAN8BAADYAQAA5wEAANgBAADgAQAA5wEAAOABAADhAQAA6AEAAOEBAADpAQAA6AEAAOEBAADiAQAA6QEAAOIBAADqAQAA6QEAAOIBAADjAQAA6gEAAOMBAADrAQAA6gEAAOMBAADkAQAA6wEAAOQBAADsAQAA6wEAAOQBAADlAQAA7AEAAOUBAADtAQAA7AEAAOUBAADmAQAA7QEAAOYBAADuAQAA7QEAAOYBAADnAQAA7gEAAOcBAADvAQAA7gEAAOcBAADgAQAA7wEAAOABAADoAQAA7wEAAOgBAADpAQAA8AEAAOkBAADxAQAA8AEAAOkBAADqAQAA8QEAAOoBAADyAQAA8QEAAOoBAADrAQAA8gEAAOsBAADzAQAA8gEAAOsBAADsAQAA8wEAAOwBAAD0AQAA8wEAAOwBAADtAQAA9AEAAO0BAAD1AQAA9AEAAO0BAADuAQAA9QEAAO4BAAD2AQAA9QEAAO4BAADvAQAA9gEAAO8BAAD3AQAA9gEAAO8BAADoAQAA9wEAAOgBAADwAQAA9wEAAPABAADxAQAA+AEAAPEBAAD5AQAA+AEAAPEBAADyAQAA+QEAAPIBAAD6AQAA+QEAAPIBAADzAQAA+gEAAPMBAAD7AQAA+gEAAPMBAAD0AQAA+wEAAPQBAAD8AQAA+wEAAPQBAAD1AQAA/AEAAPUBAAD9AQAA/AEAAPUBAAD2AQAA/QEAAPYBAAD+AQAA/QEAAPYBAAD3AQAA/gEAAPcBAAD/AQAA/gEAAPcBAADwAQAA/wEAAPABAAD4AQAA/wEAAPgBAAD5AQAAAAIAAPkBAAABAgAAAAIAAPkBAAD6AQAAAQIAAPoBAAACAgAAAQIAAPoBAAD7AQAAAgIAAPsBAAADAgAAAgIAAPsBAAD8AQAAAwIAAPwBAAAEAgAAAwIAAPwBAAD9AQAABAIAAP0BAAAFAgAABAIAAP0BAAD+AQAABQIAAP4BAAAGAgAABQIAAP4BAAD/AQAABgIAAP8BAAAHAgAABgIAAP8BAAD4AQAABwIAAPgBAAAAAgAABwIAAAACAAABAgAACAIAAAECAAAJAgAACAIAAAECAAACAgAACQIAAAICAAAKAgAACQIAAAICAAADAgAACgIAAAMCAAALAgAACgIAAAMCAAAEAgAACwIAAAQCAAAMAgAACwIAAAQCAAAFAgAADAIAAAUCAAANAgAADAIAAAUCAAAGAgAADQIAAAYCAAAOAgAADQIAAAYCAAAHAgAADgIAAAcCAAAPAgAADgIAAAcCAAAAAgAADwIAAAACAAAIAgAADwIAAAgCAAAJAgAAEAIAAAkCAAARAgAAEAIAAAkCAAAKAgAAEQIAAAoCAAASAgAAEQIAAAoCAAALAgAAEgIAAAsCAAATAgAAEgIAAAsCAAAMAgAAEwIAAAwCAAAUAgAAEwIAAAwCAAANAgAAFAIAAA0CAAAVAgAAFAIAAA0CAAAOAgAAFQIAAA4CAAAWAgAAFQIAAA4CAAAPAgAAFgIAAA8CAAAXAgAAFgIAAA8CAAAIAgAAFwIAAAgCAAAQAgAAFwIAABACAAARAgAAGAIAABECAAAZAgAAGAIAABECAAASAgAAGQIAABICAAAaAgAAGQIAABICAAATAgAAGgIAABMCAAAbAgAAGgIAABMCAAAUAgAAGwIAABQCAAAcAgAAGwIAABQCAAAVAgAAHAIAABUCAAAdAgAAHAIAABUCAAAWAgAAHQIAABYCAAAeAgAAHQIAABYCAAAXAgAAHgIAABcCAAAfAgAAHgIAABcCAAAQAgAAHwIAABACAAAYAgAAHwIAABgCAAAZAgAAIAIAABkCAAAhAgAAIAIAABkCAAAaAgAAIQIAABoCAAAiAgAAIQIAABoCAAAbAgAAIgIAABsCAAAjAgAAIgIAABsCAAAcAgAAIwIAABwCAAAkAgAAIwIAABwCAAAdAgAAJAIAAB0CAAAlAgAAJAIAAB0CAAAeAgAAJQIAAB4CAAAmAgAAJQIAAB4CAAAfAgAAJgIAAB8CAAAnAgAAJgIAAB8CAAAYAgAAJwIAABgCAAAgAgAAJwIAACACAAAhAgAAKAIAACECAAApAgAAKAIAACECAAAiAgAAKQIAACICAAAqAgAAKQIAACICAAAjAgAAKgIAACMCAAArAgAAKgIAACMCAAAkAgAAKwIAACQCAAAsAgAAKwIAACQCAAAlAgAALAIAACUCAAAtAgAALAIAACUCAAAmAgAALQIAACYCAAAuAgAALQIAACYCAAAnAgAALgIAACcCAAAvAgAALgIAACcCAAAgAgAALwIAACACAAAoAgAALwIAACgCAAApAgAAMAIAACkCAAAxAgAAMAIAACkCAAAqAgAAMQIAACoCAAAyAgAAMQIAACoCAAArAgAAMgIAACsCAAAzAgAAMgIAACsCAAAsAgAAMwIAACwCAAA0AgAAMwIAACwCAAAtAgAANAIAAC0CAAA1AgAANAIAAC0CAAAuAgAANQIAAC4CAAA2AgAANQIAAC4CAAAvAgAANgIAAC8CAAA3AgAANgIAAC8CAAAoAgAANwIAACgCAAAwAgAANwIAADACAAAxAgAAOAIAADECAAA5AgAAOAIAADECAAAyAgAAOQIAADICAAA6AgAAOQIAADICAAAzAgAAOgIAADMCAAA7AgAAOgIAADMCAAA0AgAAOwIAADQCAAA8AgAAOwIAADQCAAA1AgAAPAIAADUCAAA9AgAAPAIAADUCAAA2AgAAPQIAADYCAAA+AgAAPQIAADYCAAA3AgAAPgIAADcCAAA/AgAAPgIAADcCAAAwAgAAPwIAADACAAA4AgAAPwIAADgCAAA5AgAAQAIAADkCAABBAgAAQAIAADkCAAA6AgAAQQIAADoCAABCAgAAQQIAADoCAAA7AgAAQgIAADsCAABDAgAAQgIAADsCAAA8AgAAQwIAADwCAABEAgAAQwIAADwCAAA9AgAARAIAAD0CAABFAgAARAIAAD0CAAA+AgAARQIAAD4CAABGAgAARQIAAD4CAAA/AgAARgIAAD8CAABHAgAARgIAAD8CAAA4AgAARwIAADgCAABAAgAARwIAAEACAABBAgAASAIAAEECAABJAgAASAIAAEECAABCAgAASQIAAEICAABKAgAASQIAAEICAABDAgAASgIAAEMCAABLAgAASgIAAEMCAABEAgAASwIAAEQCAABMAgAASwIAAEQCAABFAgAATAIAAEUCAABNAgAATAIAAEUCAABGAgAATQIAAEYCAABOAgAATQIAAEYCAABHAgAATgIAAEcCAABPAgAATgIAAEcCAABAAgAATwIAAEACAABIAgAATwIAAEgCAABJAgAAUAIAAEkCAABRAgAAUAIAAEkCAABKAgAAUQIAAEoCAABSAgAAUQIAAEoCAABLAgAAUgIAAEsCAABTAgAAUgIAAEsCAABMAgAAUwIAAEwCAABUAgAAUwIAAEwCAABNAgAAVAIAAE0CAABVAgAAVAIAAE0CAABOAgAAVQIAAE4CAABWAgAAVQIAAE4CAABPAgAAVgIAAE8CAABXAgAAVgIAAE8CAABIAgAAVwIAAEgCAABQAgAAVwIAAFACAABRAgAAWAIAAFECAABZAgAAWAIAAFECAABSAgAAWQIAAFICAABaAgAAWQIAAFICAABTAgAAWgIAAFMCAABbAgAAWgIAAFMCAABUAgAAWwIAAFQCAABcAgAAWwIAAFQCAABVAgAAXAIAAFUCAABdAgAAXAIAAFUCAABWAgAAXQIAAFYCAABeAgAAXQIAAFYCAABXAgAAXgIAAFcCAABfAgAAXgIAAFcCAABQAgAAXwIAAFACAABYAgAAXwIAAFgCAABZAgAAYAIAAFkCAABhAgAAYAIAAFkCAABaAgAAYQIAAFoCAABiAgAAYQIAAFoCAABbAgAAYgIAAFsCAABjAgAAYgIAAFsCAABcAgAAYwIAAFwCAABkAgAAYwIAAFwCAABdAgAAZAIAAF0CAABlAgAAZAIAAF0CAABeAgAAZQIAAF4CAABmAgAAZQIAAF4CAABfAgAAZgIAAF8CAABnAgAAZgIAAF8CAABYAgAAZwIAAFgCAABgAgAAZwIAAGACAABhAgAAaAIAAGECAABpAgAAaAIAAGECAABiAgAAaQIAAGICAABqAgAAaQIAAGICAABjAgAAagIAAGMCAABrAgAAagIAAGMCAABkAgAAawIAAGQCAABsAgAAawIAAGQCAABlAgAAbAIAAGUCAABtAgAAbAIAAGUCAABmAgAAbQIAAGYCAABuAgAAbQIAAGYCAABnAgAAbgIAAGcCAABvAgAAbgIAAGcCAABgAgAAbwIAAGACAABoAgAAbwIAAGgCAABpAgAAcAIAAGkCAABxAgAAcAIAAGkCAABqAgAAcQIAAGoCAAByAgAAcQIAAGoCAABrAgAAcgIAAGsCAABzAgAAcgIAAGsCAABsAgAAcwIAAGwCAAB0AgAAcwIAAGwCAABtAgAAdAIAAG0CAAB1AgAAdAIAAG0CAABuAgAAdQIAAG4CAAB2AgAAdQIAAG4CAABvAgAAdgIAAG8CAAB3AgAAdgIAAG8CAABoAgAAdwIAAGgCAABwAgAAdwIAAHACAABxAgAAeAIAAHECAAB5AgAAeAIAAHECAAByAgAAeQIAAHICAAB6AgAAeQIAAHICAABzAgAAegIAAHMCAAB7AgAAegIAAHMCAAB0AgAAewIAAHQCAAB8AgAAewIAAHQCAAB1AgAAfAIAAHUCAAB9AgAAfAIAAHUCAAB2AgAAfQIAAHYCAAB+AgAAfQIAAHYCAAB3AgAAfgIAAHcCAAB/AgAAfgIAAHcCAABwAgAAfwIAAHACAAB4AgAAfwIAAHgCAAB5AgAAgAIAAHkCAACBAgAAgAIAAHkCAAB6AgAAgQIAAHoCAACCAgAAgQIAAHoCAAB7AgAAggIAAHsCAACDAgAAggIAAHsCAAB8AgAAgwIAAHwCAACEAgAAgwIAAHwCAAB9AgAAhAIAAH0CAACFAgAAhAIAAH0CAAB+AgAAhQIAAH4CAACGAgAAhQIAAH4CAAB/AgAAhgIAAH8CAACHAgAAhgIAAH8CAAB4AgAAhwIAAHgCAACAAgAAhwIAAIACAACBAgAAiAIAAIECAACJAgAAiAIAAIECAACCAgAAiQIAAIICAACKAgAAiQIAAIICAACDAgAAigIAAIMCAACLAgAAigIAAIMCAACEAgAAiwIAAIQCAACMAgAAiwIAAIQCAACFAgAAjAIAAIUCAACNAgAAjAIAAIUCAACGAgAAjQIAAIYCAACOAgAAjQIAAIYCAACHAgAAjgIAAIcCAACPAgAAjgIAAIcCAACAAgAAjwIAAIACAACIAgAAjwIAAIgCAACJAgAAkAIAAIkCAACRAgAAkAIAAIkCAACKAgAAkQIAAIoCAACSAgAAkQIAAIoCAACLAgAAkgIAAIsCAACTAgAAkgIAAIsCAACMAgAAkwIAAIwCAACUAgAAkwIAAIwCAACNAgAAlAIAAI0CAACVAgAAlAIAAI0CAACOAgAAlQIAAI4CAACWAgAAlQIAAI4CAACPAgAAlgIAAI8CAACXAgAAlgIAAI8CAACIAgAAlwIAAIgCAACQAgAAlwIAAJACAACRAgAAmAIAAJECAACZAgAAmAIAAJECAACSAgAAmQIAAJICAACaAgAAmQIAAJICAACTAgAAmgIAAJMCAACbAgAAmgIAAJMCAACUAgAAmwIAAJQCAACcAgAAmwIAAJQCAACVAgAAnAIAAJUCAACdAgAAnAIAAJUCAACWAgAAnQIAAJYCAACeAgAAnQIAAJYCAACXAgAAngIAAJcCAACfAgAAngIAAJcCAACQAgAAnwIAAJACAACYAgAAnwIAAJgCAACZAgAAoAIAAJkCAAChAgAAoAIAAJkCAACaAgAAoQIAAJoCAACiAgAAoQIAAJoCAACbAgAAogIAAJsCAACjAgAAogIAAJsCAACcAgAAowIAAJwCAACkAgAAowIAAJwCAACdAgAApAIAAJ0CAAClAgAApAIAAJ0CAACeAgAApQIAAJ4CAACmAgAApQIAAJ4CAACfAgAApgIAAJ8CAACnAgAApgIAAJ8CAACYAgAApwIAAJgCAACgAgAApwIAAKACAAChAgAAqAIAAKECAACpAgAAqAIAAKECAACiAgAAqQIAAKICAACqAgAAqQIAAKICAACjAgAAqgIAAKMCAACrAgAAqgIAAKMCAACkAgAAqwIAAKQCAACsAgAAqwIAAKQCAAClAgAArAIAAKUCAACtAgAArAIAAKUCAACmAgAArQIAAKYCAACuAgAArQIAAKYCAACnAgAArgIAAKcCAACvAgAArgIAAKcCAACgAgAArwIAAKACAACoAgAArwIAAKgCAACpAgAAsAIAAKkCAACxAgAAsAIAAKkCAACqAgAAsQIAAKoCAACyAgAAsQIAAKoCAACrAgAAsgIAAKsCAACzAgAAsgIAAKsCAACsAgAAswIAAKwCAAC0AgAAswIAAKwCAACtAgAAtAIAAK0CAAC1AgAAtAIAAK0CAACuAgAAtQIAAK4CAAC2AgAAtQIAAK4CAACvAgAAtgIAAK8CAAC3AgAAtgIAAK8CAACoAgAAtwIAAKgCAACwAgAAtwIAALACAACxAgAAuAIAALECAAC5AgAAuAIAALECAACyAgAAuQIAALICAAC6AgAAuQIAALICAACzAgAAugIAALMCAAC7AgAAugIAALMCAAC0AgAAuwIAALQCAAC8AgAAuwIAALQCAAC1AgAAvAIAALUCAAC9AgAAvAIAALUCAAC2AgAAvQIAALYCAAC+AgAAvQIAALYCAAC3AgAAvgIAALcCAAC/AgAAvgIAALcCAACwAgAAvwIAALACAAC4AgAAvwIAALgCAAC5AgAAwAIAALkCAADBAgAAwAIAALkCAAC6AgAAwQIAALoCAADCAgAAwQIAALoCAAC7AgAAwgIAALsCAADDAgAAwgIAALsCAAC8AgAAwwIAALwCAADEAgAAwwIAALwCAAC9AgAAxAIAAL0CAADFAgAAxAIAAL0CAAC+AgAAxQIAAL4CAADGAgAAxQIAAL4CAAC/AgAAxgIAAL8CAADHAgAAxgIAAL8CAAC4AgAAxwIAALgCAADAAgAAxwIAAMACAADBAgAAyAIAAMECAADJAgAAyAIAAMECAADCAgAAyQIAAMICAADKAgAAyQIAAMICAADDAgAAygIAAMMCAADLAgAAygIAAMMCAADEAgAAywIAAMQCAADMAgAAywIAAMQCAADFAgAAzAIAAMUCAADNAgAAzAIAAMUCAADGAgAAzQIAAMYCAADOAgAAzQIAAMYCAADHAgAAzgIAAMcCAADPAgAAzgIAAMcCAADAAgAAzwIAAMACAADIAgAAzwIAAMgCAADJAgAA0AIAAMkCAADRAgAA0AIAAMkCAADKAgAA0QIAAMoCAADSAgAA0QIAAMoCAADLAgAA0gIAAMsCAADTAgAA0gIAAMsCAADMAgAA0wIAAMwCAADUAgAA0wIAAMwCAADNAgAA1AIAAM0CAADVAgAA1AIAAM0CAADOAgAA1QIAAM4CAADWAgAA1QIAAM4CAADPAgAA1gIAAM8CAADXAgAA1gIAAM8CAADIAgAA1wIAAMgCAADQAgAA1wIAANACAADRAgAA2AIAANECAADZAgAA2AIAANECAADSAgAA2QIAANICAADaAgAA2QIAANICAADTAgAA2gIAANMCAADbAgAA2gIAANMCAADUAgAA2wIAANQCAADcAgAA2wIAANQCAADVAgAA3AIAANUCAADdAgAA3AIAANUCAADWAgAA3QIAANYCAADeAgAA3QIAANYCAADXAgAA3gIAANcCAADfAgAA3gIAANcCAADQAgAA3wIAANACAADYAgAA3wIAANgCAADZAgAA4AIAANkCAADhAgAA4AIAANkCAADaAgAA4QIAANoCAADiAgAA4QIAANoCAADbAgAA4gIAANsCAADjAgAA4gIAANsCAADcAgAA4wIAANwCAADkAgAA4wIAANwCAADdAgAA5AIAAN0CAADlAgAA5AIAAN0CAADeAgAA5QIAAN4CAADmAgAA5QIAAN4CAADfAgAA5gIAAN8CAADnAgAA5gIAAN8CAADYAgAA5wIAANgCAADgAgAA5wIAAOACAADhAgAA6AIAAOECAADpAgAA6AIAAOECAADiAgAA6QIAAOICAADqAgAA6QIAAOICAADjAgAA6gIAAOMCAADrAgAA6gIAAOMCAADkAgAA6wIAAOQCAADsAgAA6wIAAOQCAADlAgAA7AIAAOUCAADtAgAA7AIAAOUCAADmAgAA7QIAAOYCAADuAgAA7QIAAOYCAADnAgAA7gIAAOcCAADvAgAA7gIAAOcCAADgAgAA7wIAAOACAADoAgAA7wIAAOgCAADpAgAA8AIAAOkCAADxAgAA8AIAAOkCAADqAgAA8QIAAOoCAADyAgAA8QIAAOoCAADrAgAA8gIAAOsCAADzAgAA8gIAAOsCAADsAgAA8wIAAOwCAAD0AgAA8wIAAOwCAADtAgAA9AIAAO0CAAD1AgAA9AIAAO0CAADuAgAA9QIAAO4CAAD2AgAA9QIAAO4CAADvAgAA9gIAAO8CAAD3AgAA9gIAAO8CAADoAgAA9wIAAOgCAADwAgAA9wIAAPACAADxAgAA+AIAAPECAAD5AgAA+AIAAPECAADyAgAA+QIAAPICAAD6AgAA+QIAAPICAADzAgAA+gIAAPMCAAD7AgAA+gIAAPMCAAD0AgAA+wIAAPQCAAD8AgAA+wIAAPQCAAD1AgAA/AIAAPUCAAD9AgAA/AIAAPUCAAD2AgAA/QIAAPYCAAD+AgAA/QIAAPYCAAD3AgAA/gIAAPcCAAD/AgAA/gIAAPcCAADwAgAA/wIAAPACAAD4AgAA/wIAAPgCAAD5AgAAAAMAAPkCAAABAwAAAAMAAPkCAAD6AgAAAQMAAPoCAAACAwAAAQMAAPoCAAD7AgAAAgMAAPsCAAADAwAAAgMAAPsCAAD8AgAAAwMAAPwCAAAEAwAAAwMAAPwCAAD9AgAABAMAAP0CAAAFAwAABAMAAP0CAAD+AgAABQMAAP4CAAAGAwAABQMAAP4CAAD/AgAABgMAAP8CAAAHAwAABgMAAP8CAAD4AgAABwMAAPgCAAAAAwAABwMAAAgDAAAJAwAAEAMAAAkDAAARAwAAEAMAAAkDAAAKAwAAEQMAAAoDAAASAwAAEQMAAAoDAAALAwAAEgMAAAsDAAATAwAAEgMAAAsDAAAMAwAAEwMAAAwDAAAUAwAAEwMAAAwDAAANAwAAFAMAAA0DAAAVAwAAFAMAAA0DAAAOAwAAFQMAAA4DAAAWAwAAFQMAAA4DAAAPAwAAFgMAAA8DAAAXAwAAFgMAAA8DAAAIAwAAFwMAAAgDAAAQAwAAFwMAABADAAARAwAAGAMAABEDAAAZAwAAGAMAABEDAAASAwAAGQMAABIDAAAaAwAAGQMAABIDAAATAwAAGgMAABMDAAAbAwAAGgMAABMDAAAUAwAAGwMAABQDAAAcAwAAGwMAABQDAAAVAwAAHAMAABUDAAAdAwAAHAMAABUDAAAWAwAAHQMAABYDAAAeAwAAHQMAABYDAAAXAwAAHgMAABcDAAAfAwAAHgMAABcDAAAQAwAAHwMAABADAAAYAwAAHwMAABgDAAAZAwAAIAMAABkDAAAhAwAAIAMAABkDAAAaAwAAIQMAABoDAAAiAwAAIQMAABoDAAAbAwAAIgMAABsDAAAjAwAAIgMAABsDAAAcAwAAIwMAABwDAAAkAwAAIwMAABwDAAAdAwAAJAMAAB0DAAAlAwAAJAMAAB0DAAAeAwAAJQMAAB4DAAAmAwAAJQMAAB4DAAAfAwAAJgMAAB8DAAAnAwAAJgMAAB8DAAAYAwAAJwMAABgDAAAgAwAAJwMAACADAAAhAwAAKAMAACEDAAApAwAAKAMAACEDAAAiAwAAKQMAACIDAAAqAwAAKQMAACIDAAAjAwAAKgMAACMDAAArAwAAKgMAACMDAAAkAwAAKwMAACQDAAAsAwAAKwMAACQDAAAlAwAALAMAACUDAAAtAwAALAMAACUDAAAmAwAALQMAACYDAAAuAwAALQMAACYDAAAnAwAALgMAACcDAAAvAwAALgMAACcDAAAgAwAALwMAACADAAAoAwAALwMAACgDAAApAwAAMAMAACkDAAAxAwAAMAMAACkDAAAqAwAAMQMAACoDAAAyAwAAMQMAACoDAAArAwAAMgMAACsDAAAzAwAAMgMAACsDAAAsAwAAMwMAACwDAAA0AwAAMwMAACwDAAAtAwAANAMAAC0DAAA1AwAANAMAAC0DAAAuAwAANQMAAC4DAAA2AwAANQMAAC4DAAAvAwAANgMAAC8DAAA3AwAANgMAAC8DAAAoAwAANwMAACgDAAAwAwAANwMAADADAAAxAwAAOAMAADEDAAA5AwAAOAMAADEDAAAyAwAAOQMAADIDAAA6AwAAOQMAADIDAAAzAwAAOgMAADMDAAA7AwAAOgMAADMDAAA0AwAAOwMAADQDAAA8AwAAOwMAADQDAAA1AwAAPAMAADUDAAA9AwAAPAMAADUDAAA2AwAAPQMAADYDAAA+AwAAPQMAADYDAAA3AwAAPgMAADcDAAA/AwAAPgMAADcDAAAwAwAAPwMAADADAAA4AwAAPwMAADgDAAA5AwAAQAMAADkDAABBAwAAQAMAADkDAAA6AwAAQQMAADoDAABCAwAAQQMAADoDAAA7AwAAQgMAADsDAABDAwAAQgMAADsDAAA8AwAAQwMAADwDAABEAwAAQwMAADwDAAA9AwAARAMAAD0DAABFAwAARAMAAD0DAAA+AwAARQMAAD4DAABGAwAARQMAAD4DAAA/AwAARgMAAD8DAABHAwAARgMAAD8DAAA4AwAARwMAADgDAABAAwAARwMAAEADAABBAwAASAMAAEEDAABJAwAASAMAAEEDAABCAwAASQMAAEIDAABKAwAASQMAAEIDAABDAwAASgMAAEMDAABLAwAASgMAAEMDAABEAwAASwMAAEQDAABMAwAASwMAAEQDAABFAwAATAMAAEUDAABNAwAATAMAAEUDAABGAwAATQMAAEYDAABOAwAATQMAAEYDAABHAwAATgMAAEcDAABPAwAATgMAAEcDAABAAwAATwMAAEADAABIAwAATwMAAEgDAABJAwAAUAMAAEkDAABRAwAAUAMAAEkDAABKAwAAUQMAAEoDAABSAwAAUQMAAEoDAABLAwAAUgMAAEsDAABTAwAAUgMAAEsDAABMAwAAUwMAAEwDAABUAwAAUwMAAEwDAABNAwAAVAMAAE0DAABVAwAAVAMAAE0DAABOAwAAVQMAAE4DAABWAwAAVQMAAE4DAABPAwAAVgMAAE8DAABXAwAAVgMAAE8DAABIAwAAVwMAAEgDAABQAwAAVwMAAFADAABRAwAAWAMAAFEDAABZAwAAWAMAAFEDAABSAwAAWQMAAFIDAABaAwAAWQMAAFIDAABTAwAAWgMAAFMDAABbAwAAWgMAAFMDAABUAwAAWwMAAFQDAABcAwAAWwMAAFQDAABVAwAAXAMAAFUDAABdAwAAXAMAAFUDAABWAwAAXQMAAFYDAABeAwAAXQMAAFYDAABXAwAAXgMAAFcDAABfAwAAXgMAAFcDAABQAwAAXwMAAFADAABYAwAAXwMAAFgDAABZAwAAYAMAAFkDAABhAwAAYAMAAFkDAABaAwAAYQMAAFoDAABiAwAAYQMAAFoDAABbAwAAYgMAAFsDAABjAwAAYgMAAFsDAABcAwAAYwMAAFwDAABkAwAAYwMAAFwDAABdAwAAZAMAAF0DAABlAwAAZAMAAF0DAABeAwAAZQMAAF4DAABmAwAAZQMAAF4DAABfAwAAZgMAAF8DAABnAwAAZgMAAF8DAABYAwAAZwMAAFgDAABgAwAAZwMAAGADAABhAwAAaAMAAGEDAABpAwAAaAMAAGEDAABiAwAAaQMAAGIDAABqAwAAaQMAAGIDAABjAwAAagMAAGMDAABrAwAAagMAAGMDAABkAwAAawMAAGQDAABsAwAAawMAAGQDAABlAwAAbAMAAGUDAABtAwAAbAMAAGUDAABmAwAAbQMAAGYDAABuAwAAbQMAAGYDAABnAwAAbgMAAGcDAABvAwAAbgMAAGcDAABgAwAAbwMAAGADAABoAwAAbwMAAGgDAABpAwAAcAMAAGkDAABxAwAAcAMAAGkDAABqAwAAcQMAAGoDAAByAwAAcQMAAGoDAABrAwAAcgMAAGsDAABzAwAAcgMAAGsDAABsAwAAcwMAAGwDAAB0AwAAcwMAAGwDAABtAwAAdAMAAG0DAAB1AwAAdAMAAG0DAABuAwAAdQMAAG4DAAB2AwAAdQMAAG4DAABvAwAAdgMAAG8DAAB3AwAAdgMAAG8DAABoAwAAdwMAAGgDAABwAwAAdwMAAHADAABxAwAAeAMAAHEDAAB5AwAAeAMAAHEDAAByAwAAeQMAAHIDAAB6AwAAeQMAAHIDAABzAwAAegMAAHMDAAB7AwAAegMAAHMDAAB0AwAAewMAAHQDAAB8AwAAewMAAHQDAAB1AwAAfAMAAHUDAAB9AwAAfAMAAHUDAAB2AwAAfQMAAHYDAAB+AwAAfQMAAHYDAAB3AwAAfgMAAHcDAAB/AwAAfgMAAHcDAABwAwAAfwMAAHADAAB4AwAAfwMAAHgDAAB5AwAAgAMAAHkDAACBAwAAgAMAAHkDAAB6AwAAgQMAAHoDAACCAwAAgQMAAHoDAAB7AwAAggMAAHsDAACDAwAAggMAAHsDAAB8AwAAgwMAAHwDAACEAwAAgwMAAHwDAAB9AwAAhAMAAH0DAACFAwAAhAMAAH0DAAB+AwAAhQMAAH4DAACGAwAAhQMAAH4DAAB/AwAAhgMAAH8DAACHAwAAhgMAAH8DAAB4AwAAhwMAAHgDAACAAwAAhwMAAIADAACBAwAAiAMAAIEDAACJAwAAiAMAAIEDAACCAwAAiQMAAIIDAACKAwAAiQMAAIIDAACDAwAAigMAAIMDAACLAwAAigMAAIMDAACEAwAAiwMAAIQDAACMAwAAiwMAAIQDAACFAwAAjAMAAIUDAACNAwAAjAMAAIUDAACGAwAAjQMAAIYDAACOAwAAjQMAAIYDAACHAwAAjgMAAIcDAACPAwAAjgMAAIcDAACAAwAAjwMAAIADAACIAwAAjwMAAIgDAACJAwAAkAMAAIkDAACRAwAAkAMAAIkDAACKAwAAkQMAAIoDAACSAwAAkQMAAIoDAACLAwAAkgMAAIsDAACTAwAAkgMAAIsDAACMAwAAkwMAAIwDAACUAwAAkwMAAIwDAACNAwAAlAMAAI0DAACVAwAAlAMAAI0DAACOAwAAlQMAAI4DAACWAwAAlQMAAI4DAACPAwAAlgMAAI8DAACXAwAAlgMAAI8DAACIAwAAlwMAAIgDAACQAwAAlwMAAJADAACRAwAAmAMAAJEDAACZAwAAmAMAAJEDAACSAwAAmQMAAJIDAACaAwAAmQMAAJIDAACTAwAAmgMAAJMDAACbAwAAmgMAAJMDAACUAwAAmwMAAJQDAACcAwAAmwMAAJQDAACVAwAAnAMAAJUDAACdAwAAnAMAAJUDAACWAwAAnQMAAJYDAACeAwAAnQMAAJYDAACXAwAAngMAAJcDAACfAwAAngMAAJcDAACQAwAAnwMAAJADAACYAwAAnwMAAJgDAACZAwAAoAMAAJkDAAChAwAAoAMAAJkDAACaAwAAoQMAAJoDAACiAwAAoQMAAJoDAACbAwAAogMAAJsDAACjAwAAogMAAJsDAACcAwAAowMAAJwDAACkAwAAowMAAJwDAACdAwAApAMAAJ0DAAClAwAApAMAAJ0DAACeAwAApQMAAJ4DAACmAwAApQMAAJ4DAACfAwAApgMAAJ8DAACnAwAApgMAAJ8DAACYAwAApwMAAJgDAACgAwAApwMAAKADAAChAwAAqAMAAKEDAACpAwAAqAMAAKEDAACiAwAAqQMAAKIDAACqAwAAqQMAAKIDAACjAwAAqgMAAKMDAACrAwAAqgMAAKMDAACkAwAAqwMAAKQDAACsAwAAqwMAAKQDAAClAwAArAMAAKUDAACtAwAArAMAAKUDAACmAwAArQMAAKYDAACuAwAArQMAAKYDAACnAwAArgMAAKcDAACvAwAArgMAAKcDAACgAwAArwMAAKADAACoAwAArwMAAKgDAACpAwAAsAMAAKkDAACxAwAAsAMAAKkDAACqAwAAsQMAAKoDAACyAwAAsQMAAKoDAACrAwAAsgMAAKsDAACzAwAAsgMAAKsDAACsAwAAswMAAKwDAAC0AwAAswMAAKwDAACtAwAAtAMAAK0DAAC1AwAAtAMAAK0DAACuAwAAtQMAAK4DAAC2AwAAtQMAAK4DAACvAwAAtgMAAK8DAAC3AwAAtgMAAK8DAACoAwAAtwMAAKgDAACwAwAAtwMAALADAACxAwAAuAMAALEDAAC5AwAAuAMAALEDAACyAwAAuQMAALIDAAC6AwAAuQMAALIDAACzAwAAugMAALMDAAC7AwAAugMAALMDAAC0AwAAuwMAALQDAAC8AwAAuwMAALQDAAC1AwAAvAMAALUDAAC9AwAAvAMAALUDAAC2AwAAvQMAALYDAAC+AwAAvQMAALYDAAC3AwAAvgMAALcDAAC/AwAAvgMAALcDAACwAwAAvwMAALADAAC4AwAAvwMAALgDAAC5AwAAwAMAALkDAADBAwAAwAMAALkDAAC6AwAAwQMAALoDAADCAwAAwQMAALoDAAC7AwAAwgMAALsDAADDAwAAwgMAALsDAAC8AwAAwwMAALwDAADEAwAAwwMAALwDAAC9AwAAxAMAAL0DAADFAwAAxAMAAL0DAAC+AwAAxQMAAL4DAADGAwAAxQMAAL4DAAC/AwAAxgMAAL8DAADHAwAAxgMAAL8DAAC4AwAAxwMAALgDAADAAwAAxwMAAMADAADBAwAAyAMAAMEDAADJAwAAyAMAAMEDAADCAwAAyQMAAMIDAADKAwAAyQMAAMIDAADDAwAAygMAAMMDAADLAwAAygMAAMMDAADEAwAAywMAAMQDAADMAwAAywMAAMQDAADFAwAAzAMAAMUDAADNAwAAzAMAAMUDAADGAwAAzQMAAMYDAADOAwAAzQMAAMYDAADHAwAAzgMAAMcDAADPAwAAzgMAAMcDAADAAwAAzwMAAMADAADIAwAAzwMAAMgDAADJAwAA0AMAAMkDAADRAwAA0AMAAMkDAADKAwAA0QMAAMoDAADSAwAA0QMAAMoDAADLAwAA0gMAAMsDAADTAwAA0gMAAMsDAADMAwAA0wMAAMwDAADUAwAA0wMAAMwDAADNAwAA1AMAAM0DAADVAwAA1AMAAM0DAADOAwAA1QMAAM4DAADWAwAA1QMAAM4DAADPAwAA1gMAAM8DAADXAwAA1gMAAM8DAADIAwAA1wMAAMgDAADQAwAA1wMAANADAADRAwAA2AMAANEDAADZAwAA2AMAANEDAADSAwAA2QMAANIDAADaAwAA2QMAANIDAADTAwAA2gMAANMDAADbAwAA2gMAANMDAADUAwAA2wMAANQDAADcAwAA2wMAANQDAADVAwAA3AMAANUDAADdAwAA3AMAANUDAADWAwAA3QMAANYDAADeAwAA3QMAANYDAADXAwAA3gMAANcDAADfAwAA3gMAANcDAADQAwAA3wMAANADAADYAwAA3wMAANgDAADZAwAA4AMAANkDAADhAwAA4AMAANkDAADaAwAA4QMAANoDAADiAwAA4QMAANoDAADbAwAA4gMAANsDAADjAwAA4gMAANsDAADcAwAA4wMAANwDAADkAwAA4wMAANwDAADdAwAA5AMAAN0DAADlAwAA5AMAAN0DAADeAwAA5QMAAN4DAADmAwAA5QMAAN4DAADfAwAA5gMAAN8DAADnAwAA5gMAAN8DAADYAwAA5wMAANgDAADgAwAA5wMAAOADAADhAwAA6AMAAOEDAADpAwAA6AMAAOEDAADiAwAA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FQUAAA4FAAAWBQAAFQUAAA4FAAAPBQAAFgUAAA8FAAAXBQAAFgUAAA8FAAAIBQAAFwUAAAgFAAAQBQAAFwUAABAFAAARBQAAGAUAABEFAAAZBQAAGAUAABEFAAASBQAAGQUAABIFAAAaBQAAGQUAABIFAAATBQAAGgUAABMFAAAbBQAAGgUAABMFAAAUBQAAGwUAABQFAAAcBQAAGwUAABQFAAAVBQAAHAUAABUFAAAdBQAAHAUAABUFAAAWBQAAHQUAABYFAAAeBQAAHQUAABYFAAAXBQAAHgUAABcFAAAfBQAAHgUAABcFAAAQBQAAHwUAABAFAAAYBQAAHwUAABgFAAAZBQAAIAUAABkFAAAhBQAAIAUAABkFAAAaBQAAIQUAABoFAAAiBQAAIQUAABoFAAAbBQAAIgUAABsFAAAjBQAAIgUAABsFAAAcBQAAIwUAABwFAAAkBQAAIwUAABwFAAAdBQAAJAUAAB0FAAAlBQAAJAUAAB0FAAAeBQAAJQUAAB4FAAAmBQAAJQUAAB4FAAAfBQAAJgUAAB8FAAAnBQAAJgUAAB8FAAAYBQAAJwUAABgFAAAgBQAAJwUAACAFAAAhBQAAKAUAACEFAAApBQAAKAUAACEFAAAiBQAAKQUAACIFAAAqBQAAKQUAACIFAAAjBQAAKgUAACMFAAArBQAAKgUAACMFAAAkBQAAKwUAACQFAAAsBQAAKwUAACQFAAAlBQAALAUAACUFAAAtBQAALAUAACUFAAAmBQAALQUAACYFAAAuBQAALQUAACYFAAAnBQAALgUAACcFAAAvBQAALgUAACcFAAAgBQAALwUAACAFAAAoBQAALwUAACgFAAApBQAAMAUAACkFAAAxBQAAMAUAACkFAAAqBQAAMQUAACoFAAAyBQAAMQUAACoFAAArBQAAMgUAACsFAAAzBQAAMgUAACsFAAAsBQAAMwUAACwFAAA0BQAAMwUAACwFAAAtBQAANAUAAC0FAAA1BQAANAUAAC0FAAAuBQAANQUAAC4FAAA2BQAANQUAAC4FAAAvBQAANgUAAC8FAAA3BQAANgUAAC8FAAAoBQAANwUAACgFAAAwBQAANwUAADAFAAAxBQAAOAUAADEFAAA5BQAAOAUAADEFAAAyBQAAOQUAADIFAAA6BQAAOQUAADIFAAAzBQAAOgUAADMFAAA7BQAAOgUAADMFAAA0BQAAOwUAADQFAAA8BQAAOwUAADQFAAA1BQAAPAUAADUFAAA9BQAAPAUAADUFAAA2BQAAPQUAADYFAAA+BQAAPQUAADYFAAA3BQAAPgUAADcFAAA/BQAAPgUAADcFAAAwBQAAPwUAADAFAAA4BQAAPwUAADgFAAA5BQAAQAUAADkFAABBBQAAQAUAADkFAAA6BQAAQQUAADoFAABCBQAAQQUAADoFAAA7BQAAQgUAADsFAABDBQAAQgUAADsFAAA8BQAAQwUAADwFAABEBQAAQwUAADwFAAA9BQAARAUAAD0FAABFBQAARAUAAD0FAAA+BQAARQUAAD4FAABGBQAARQUAAD4FAAA/BQAARgUAAD8FAABHBQAARgUAAD8FAAA4BQAARwUAADgFAABABQAARwUAAEAFAABBBQAASAUAAEEFAABJBQAASAUAAEEFAABCBQAASQUAAEIFAABKBQAASQUAAEIFAABDBQAASgUAAEMFAABLBQAASgUAAEMFAABEBQAASwUAAEQFAABMBQAASwUAAEQFAABFBQAATAUAAEUFAABNBQAATAUAAEUFAABGBQAATQUAAEYFAABOBQAATQUAAEYFAABHBQAATgUAAEcFAABPBQAATgUAAEcFAABABQAATwUAAEAFAABIBQAATwUAAEgFAABJBQAAUAUAAEkFAABRBQAAUAUAAEkFAABKBQAAUQUAAEoFAABSBQAAUQUAAEoFAABLBQAAUgUAAEsFAABTBQAAUgUAAEsFAABMBQAAUwUAAEwFAABUBQAAUwUAAEwFAABNBQAAVAUAAE0FAABVBQAAVAUAAE0FAABOBQAAVQUAAE4FAABWBQAAVQUAAE4FAABPBQAAVgUAAE8FAABXBQAAVgUAAE8FAABIBQAAVwUAAEgFAABQBQAAVwUAAFAFAABRBQAAWAUAAFEFAABZBQAAWAUAAFEFAABSBQAAWQUAAFIFAABaBQAAWQUAAFIFAABTBQAAWgUAAFMFAABbBQAAWgUAAFMFAABUBQAAWwUAAFQFAABcBQAAWwUAAFQFAABVBQAAXAUAAFUFAABdBQAAXAUAAFUFAABWBQAAXQUAAFYFAABeBQAAXQUAAFYFAABXBQAAXgUAAFcFAABfBQAAXgUAAFcFAABQBQAAXwUAAFAFAABYBQAAXwUAAFgFAABZBQAAYAUAAFkFAABhBQAAYAUAAFkFAABaBQAAYQUAAFoFAABiBQAAYQUAAFoFAABbBQAAYgUAAFsFAABjBQAAYgUAAFsFAABcBQAAYwUAAFwFAABkBQAAYwUAAFwFAABdBQAAZAUAAF0FAABlBQAAZAUAAF0FAABeBQAAZQUAAF4FAABmBQAAZQUAAF4FAABfBQAAZgUAAF8FAABnBQAAZgUAAF8FAABYBQAAZwUAAFgFAABgBQAAZwUAAGAFAABhBQAAaAUAAGEFAABpBQAAaAUAAGEFAABiBQAAaQUAAGIFAABqBQAAaQUAAGIFAABjBQAAagUAAGMFAABrBQAAagUAAGMFAABkBQAAawUAAGQFAABsBQAAawUAAGQFAABlBQAAbAUAAGUFAABtBQAAbAUAAGUFAABmBQAAbQUAAGYFAABuBQAAbQUAAGYFAABnBQAAbgUAAGcFAABvBQAAbgUAAGcFAABgBQAAbwUAAGAFAABoBQAAbwUAAGgFAABpBQAAcAUAAGkFAABxBQAAcAUAAGkFAABqBQAAcQUAAGoFAAByBQAAcQUAAGoFAABrBQAAcgUAAGsFAABzBQAAcgUAAGsFAABsBQAAcwUAAGwFAAB0BQAAcwUAAGwFAABtBQAAdAUAAG0FAAB1BQAAdAUAAG0FAABuBQAAdQUAAG4FAAB2BQAAdQUAAG4FAABvBQAAdgUAAG8FAAB3BQAAdgUAAG8FAABoBQAAdwUAAGgFAABwBQAAdwUAAHAFAABxBQAAeAUAAHEFAAB5BQAAeAUAAHEFAAByBQAAeQUAAHIFAAB6BQAAeQUAAHIFAABzBQAAegUAAHMFAAB7BQAAegUAAHMFAAB0BQAAewUAAHQFAAB8BQAAewUAAHQFAAB1BQAAfAUAAHUFAAB9BQAAfAUAAHUFAAB2BQAAfQUAAHYFAAB+BQAAfQUAAHYFAAB3BQAAfgUAAHcFAAB/BQAAfgUAAHcFAABwBQAAfwUAAHAFAAB4BQAAfwUAAHgFAAB5BQAAgAUAAHkFAACBBQAAgAUAAHkFAAB6BQAAgQUAAHoFAACCBQAAgQUAAHoFAAB7BQAAggUAAHsFAACDBQAAggUAAHsFAAB8BQAAgwUAAHwFAACEBQAAgwUAAHwFAAB9BQAAhAUAAH0FAACFBQAAhAUAAH0FAAB+BQAAhQUAAH4FAACGBQAAhQUAAH4FAAB/BQAAhgUAAH8FAACHBQAAhgUAAH8FAAB4BQAAhwUAAHgFAACABQAAhwUAAIAFAACBBQAAiAUAAIEFAACJBQAAiAUAAIEFAACCBQAAiQUAAIIFAACKBQAAiQUAAIIFAACDBQAAigUAAIMFAACLBQAAigUAAIMFAACEBQAAiwUAAIQFAACMBQAAiwUAAIQFAACFBQAAjAUAAIUFAACNBQAAjAUAAIUFAACGBQAAjQUAAIYFAACOBQAAjQUAAIYFAACHBQAAjgUAAIcFAACPBQAAjgUAAIcFAACABQAAjwUAAIAFAACIBQAAjwUAAIgFAACJBQAAkAUAAIkFAACRBQAAkAUAAIkFAACKBQAAkQUAAIoFAACSBQAAkQUAAIoFAACLBQAAkgUAAIsFAACTBQAAkgUAAIsFAACMBQAAkwUAAIwFAACUBQAAkwUAAIwFAACNBQAAlAUAAI0FAACVBQAAlAUAAI0FAACOBQAAlQUAAI4FAACWBQAAlQUAAI4FAACPBQAAlgUAAI8FAACXBQAAlgUAAI8FAACIBQAAlwUAAIgFAACQBQAAlwUAAJAFAACRBQAAmAUAAJEFAACZBQAAmAUAAJEFAACSBQAAmQUAAJIFAACaBQAAmQUAAJIFAACTBQAAmgUAAJMFAACbBQAAmgUAAJMFAACUBQAAmwUAAJQFAACcBQAAmwUAAJQFAACVBQAAnAUAAJUFAACdBQAAnAUAAJUFAACWBQAAnQUAAJYFAACeBQAAnQUAAJYFAACXBQAAngUAAJcFAACfBQAAngUAAJcFAACQBQAAnwUAAJAFAACYBQAAnwUAAJgFAACZBQAAoAUAAJkFAAChBQAAoAUAAJkFAACaBQAAoQUAAJoFAACiBQAAoQUAAJoFAACbBQAAogUAAJsFAACjBQAAogUAAJsFAACcBQAAowUAAJwFAACkBQAAowUAAJwFAACdBQAApAUAAJ0FAAClBQAApAUAAJ0FAACeBQAApQUAAJ4FAACmBQAApQUAAJ4FAACfBQAApgUAAJ8FAACnBQAApgUAAJ8FAACYBQAApwUAAJgFAACgBQAApwUAAKAFAAChBQAAqAUAAKEFAACpBQAAqAUAAKEFAACiBQAAqQUAAKIFAACqBQAAqQUAAKIFAACjBQAAqgUAAKMFAACrBQAAqgUAAKMFAACkBQAAqwUAAKQFAACsBQAAqwUAAKQFAAClBQAArAUAAKUFAACtBQAArAUAAKUFAACmBQAArQUAAKYFAACuBQAArQUAAKYFAACnBQAArgUAAKcFAACvBQAArgUAAKcFAACgBQAArwUAAKAFAACoBQAArwUAAKgFAACpBQAAsAUAAKkFAACxBQAAsAUAAKkFAACqBQAAsQUAAKoFAACyBQAAsQUAAKoFAACrBQAAsgUAAKsFAACzBQAAsgUAAKsFAACsBQAAswUAAKwFAAC0BQAAswUAAKwFAACtBQAAtAUAAK0FAAC1BQAAtAUAAK0FAACuBQAAtQUAAK4FAAC2BQAAtQUAAK4FAACvBQAAtgUAAK8FAAC3BQAAtgUAAK8FAACoBQAAtwUAAKgFAACwBQAAtwUAALAFAACxBQAAuAUAALEFAAC5BQAAuAUAALEFAACyBQAAuQUAALIFAAC6BQAAuQUAALIFAACzBQAAugUAALMFAAC7BQAAugUAALMFAAC0BQAAuwUAALQFAAC8BQAAuwUAALQFAAC1BQAAvAUAALUFAAC9BQAAvAUAALUFAAC2BQAAvQUAALYFAAC+BQAAvQUAALYFAAC3BQAAvgUAALcFAAC/BQAAvgUAALcFAACwBQAAvwUAALAFAAC4BQAAvwUAALgFAAC5BQAAwAUAALkFAADBBQAAwAUAALkFAAC6BQAAwQUAALoFAADCBQAAwQUAALoFAAC7BQAAwgUAALsFAADDBQAAwgUAALsFAAC8BQAAwwUAALwFAADEBQAAwwUAALwFAAC9BQAAxAUAAL0FAADFBQAAxAUAAL0FAAC+BQAAxQUAAL4FAADGBQAAxQUAAL4FAAC/BQAAxgUAAL8FAADHBQAAxgUAAL8FAAC4BQAAxwUAALgFAADABQAAxwUAAMAFAADBBQAAyAUAAMEFAADJBQAAyAUAAMEFAADCBQAAyQUAAMIFAADKBQAAyQUAAMIFAADDBQAAygUAAMMFAADLBQAAygUAAMMFAADEBQAAywUAAMQFAADMBQAAywUAAMQFAADFBQAAzAUAAMUFAADNBQAAzAUAAMUFAADGBQAAzQUAAMYFAADOBQAAzQUAAMYFAADHBQAAzgUAAMcFAADPBQAAzgUAAMcFAADABQAAzwUAAMAFAADIBQAAzwUAAMgFAADJBQAA0AUAAMkFAADRBQAA0AUAAMkFAADKBQAA0QUAAMoFAADSBQAA0QUAAMoFAADLBQAA0gUAAMsFAADTBQAA0gUAAMsFAADMBQAA0wUAAMwFAADUBQAA0wUAAMwFAADNBQAA1AUAAM0FAADVBQAA1AUAAM0FAADOBQAA1QUAAM4FAADWBQAA1QUAAM4FAADPBQAA1gUAAM8FAADXBQAA1gUAAM8FAADIBQAA1wUAAMgFAADQBQAA1wUAANAFAADRBQAA2AUAANEFAADZBQAA2AUAANEFAADSBQAA2QUAANIFAADaBQAA2QUAANIFAADTBQAA2gUAANMFAADbBQAA2gUAANMFAADUBQAA2wUAANQFAADcBQAA2wUAANQFAADVBQAA3AUAANUFAADdBQAA3AUAANUFAADWBQAA3QUAANYFAADeBQAA3QUAANYFAADXBQAA3gUAANcFAADfBQAA3gUAANcFAADQBQAA3wUAANAFAADYBQAA3wUAANgFAADZBQAA4AUAANkFAADhBQAA4AUAANkFAADaBQAA4QUAANoFAADiBQAA4QUAANoFAADbBQAA4gUAANsFAADjBQAA4gUAANsFAADcBQAA4wUAANwFAADkBQAA4wUAANwFAADdBQAA5AUAAN0FAADlBQAA5AUAAN0FAADeBQAA5QUAAN4FAADmBQAA5QUAAN4FAADfBQAA5gUAAN8FAADnBQAA5gUAAN8FAADYBQAA5wUAANgFAADgBQAA5wUAAOAFAADhBQAA6AUAAOEFAADpBQAA6AUAAOEFAADiBQAA6QUAAOIFAADqBQAA6QUAAOIFAADjBQAA6gUAAOMFAADrBQAA6gUAAOMFAADkBQAA6wUAAOQFAADsBQAA6wUAAOQFAADlBQAA7AUAAOUFAADtBQAA7AUAAOUFAADmBQAA7QUAAOYFAADuBQAA7QUAAOYFAADnBQAA7gUAAOcFAADvBQAA7gUAAOcFAADgBQAA7wUAAOAFAADoBQAA7wUAAOgFAADpBQAA8AUAAOkFAADxBQAA8AUAAOkFAADqBQAA8QUAAOoFAADyBQAA8QUAAOoFAADrBQAA8gUAAOsFAADzBQAA8gUAAOsFAADsBQAA8wUAAOwFAAD0BQAA8wUAAOwFAADtBQAA9AUAAO0FAAD1BQAA9AUAAO0FAADuBQAA9QUAAO4FAAD2BQAA9QUAAO4FAADvBQAA9gUAAO8FAAD3BQAA9gUAAO8FAADoBQAA9wUAAOgFAADwBQAA9wUAAPAFAADxBQAA+AUAAPEFAAD5BQAA+AUAAPEFAADyBQAA+QUAAPIFAAD6BQAA+QUAAPIFAADzBQAA+gUAAPMFAAD7BQAA+gUAAPMFAAD0BQAA+wUAAPQFAAD8BQAA+wUAAPQFAAD1BQAA/AUAAPUFAAD9BQAA/AUAAPUFAAD2BQAA/QUAAPYFAAD+BQAA/QUAAPYFAAD3BQAA/gUAAPcFAAD/BQAA/gUAAPcFAADwBQAA/wUAAPAFAAD4BQAA/wUAAPgFAAD5BQAAAAYAAPkFAAABBgAAAAYAAPkFAAD6BQAAAQYAAPoFAAACBgAAAQYAAPoFAAD7BQAAAgYAAPsFAAADBgAAAgYAAPsFAAD8BQAAAwYAAPwFAAAEBgAAAwYAAPwFAAD9BQAABAYAAP0FAAAFBgAABAYAAP0FAAD+BQAABQYAAP4FAAAGBgAABQYAAP4FAAD/BQAABgYAAP8FAAAHBgAABgYAAP8FAAD4BQAABwYAAPgFAAAABgAABwYAAAAGAAABBgAACAYAAAEGAAAJBgAACAYAAAEGAAACBgAACQYAAAIGAAAKBgAACQYAAAIGAAADBgAACgYAAAMGAAALBgAACgYAAAMGAAAEBgAACwYAAAQGAAAMBgAACwYAAAQGAAAFBgAADAYAAAUGAAANBgAADAYAAAUGAAAGBgAADQYAAAYGAAAOBgAADQYAAAYGAAAHBgAADgYAAAcGAAAPBgAADgYAAAcGAAAABgAADwYAAAAGAAAIBgAADwYAABAGAAARBgAAGAYAABEGAAAZBgAAGAYAABEGAAASBgAAGQYAABIGAAAaBgAAGQYAABIGAAATBgAAGgYAABMGAAAbBgAAGgYAABMGAAAUBgAAGwYAABQGAAAcBgAAGwYAABQGAAAVBgAAHAYAABUGAAAdBgAAHAYAABUGAAAWBgAAHQYAABYGAAAeBgAAHQYAABYGAAAXBgAAHgYAABcGAAAfBgAAHgYAABcGAAAQBgAAHwYAABAGAAAYBgAAHwYAABgGAAAZBgAAIAYAABkGAAAhBgAAIAYAABkGAAAaBgAAIQYAABoGAAAiBgAAIQYAABoGAAAbBgAAIgYAABsGAAAjBgAAIgYAABsGAAAcBgAAIwYAABwGAAAkBgAAIwYAABwGAAAdBgAAJAYAAB0GAAAlBgAAJAYAAB0GAAAeBgAAJQYAAB4GAAAmBgAAJQYAAB4GAAAfBgAAJgYAAB8GAAAnBgAAJgYAAB8GAAAYBgAAJwYAABgGAAAgBgAAJwYAACAGAAAhBgAAKAYAACEGAAApBgAAKAYAACEGAAAiBgAAKQYAACIGAAAqBgAAKQYAACIGAAAjBgAAKgYAACMGAAArBgAAKgYAACMGAAAkBgAAKwYAACQGAAAsBgAAKwYAACQGAAAlBgAALAYAACUGAAAtBgAALAYAACUGAAAmBgAALQYAACYGAAAuBgAALQYAACYGAAAnBgAALgYAACcGAAAvBgAALgYAACcGAAAgBgAALwYAACAGAAAoBgAALwYAACgGAAApBgAAMAYAACkGAAAxBgAAMAYAACkGAAAqBgAAMQYAACoGAAAyBgAAMQYAACoGAAArBgAAMgYAACsGAAAzBgAAMgYAACsGAAAsBgAAMwYAACwGAAA0BgAAMwYAACwGAAAtBgAANAYAAC0GAAA1BgAANAYAAC0GAAAuBgAANQYAAC4GAAA2BgAANQYAAC4GAAAvBgAANgYAAC8GAAA3BgAANgYAAC8GAAAoBgAANwYAACgGAAAwBgAANwYAADAGAAAxBgAAOAYAADEGAAA5BgAAOAYAADEGAAAyBgAAOQYAADIGAAA6BgAAOQYAADIGAAAzBgAAOgYAADMGAAA7BgAAOgYAADMGAAA0BgAAOwYAADQGAAA8BgAAOwYAADQGAAA1BgAAPAYAADUGAAA9BgAAPAYAADUGAAA2BgAAPQYAADYGAAA+BgAAPQYAADYGAAA3BgAAPgYAADcGAAA/BgAAPgYAADcGAAAwBgAAPwYAADAGAAA4BgAAPwYAADgGAAA5BgAAQAYAADkGAABBBgAAQAYAADkGAAA6BgAAQQYAADoGAABCBgAAQQYAADoGAAA7BgAAQgYAADsGAABDBgAAQgYAADsGAAA8BgAAQwYAADwGAABEBgAAQwYAADwGAAA9BgAARAYAAD0GAABFBgAARAYAAD0GAAA+BgAARQYAAD4GAABGBgAARQYAAD4GAAA/BgAARgYAAD8GAABHBgAARgYAAD8GAAA4BgAARwYAADgGAABABgAARwYAAEAGAABBBgAASAYAAEEGAABJBgAASAYAAEEGAABCBgAASQYAAEIGAABKBgAASQYAAEIGAABDBgAASgYAAEMGAABLBgAASgYAAEMGAABEBgAASwYAAEQGAABMBgAASwYAAEQGAABFBgAATAYAAEUGAABNBgAATAYAAEUGAABGBgAATQYAAEYGAABOBgAATQYAAEYGAABHBgAATgYAAEcGAABPBgAATgYAAEcGAABABgAATwYAAEAGAABIBgAATwYAAEgGAABJBgAAUAYAAEkGAABRBgAAUAYAAEkGAABKBgAAUQYAAEoGAABSBgAAUQYAAEoGAABLBgAAUgYAAEsGAABTBgAAUgYAAEsGAABMBgAAUwYAAEwGAABUBgAAUwYAAEwGAABNBgAAVAYAAE0GAABVBgAAVAYAAE0GAABOBgAAVQYAAE4GAABWBgAAVQYAAE4GAABPBgAAVgYAAE8GAABXBgAAVgYAAE8GAABIBgAAVwYAAEgGAABQBgAAVwYAAFAGAABRBgAAWAYAAFEGAABZBgAAWAYAAFEGAABSBgAAWQYAAFIGAABaBgAAWQYAAFIGAABTBgAAWgYAAFMGAABbBgAAWgYAAFMGAABUBgAAWwYAAFQGAABcBgAAWwYAAFQGAABVBgAAXAYAAFUGAABdBgAAXAYAAFUGAABWBgAAXQYAAFYGAABeBgAAXQYAAFYGAABXBgAAXgYAAFcGAABfBgAAXgYAAFcGAABQBgAAXwYAAFAGAABYBgAAXwYAAFgGAABZBgAAYAYAAFkGAABhBgAAYAYAAFkGAABaBgAAYQYAAFoGAABiBgAAYQYAAFoGAABbBgAAYgYAAFsGAABjBgAAYgYAAFsGAABcBgAAYwYAAFwGAABkBgAAYwYAAFwGAABdBgAAZAYAAF0GAABlBgAAZAYAAF0GAABeBgAAZQYAAF4GAABmBgAAZQYAAF4GAABfBgAAZgYAAF8GAABnBgAAZgYAAF8GAABYBgAAZwYAAFgGAABgBgAAZwYAAGAGAABhBgAAaAYAAGEGAABpBgAAaAYAAGEGAABiBgAAaQYAAGIGAABqBgAAaQYAAGIGAABjBgAAagYAAGMGAABrBgAAagYAAGMGAABkBgAAawYAAGQGAABsBgAAawYAAGQGAABlBgAAbAYAAGUGAABtBgAAbAYAAGUGAABmBgAAbQYAAGYGAABuBgAAbQYAAGYGAABnBgAAbgYAAGcGAABvBgAAbgYAAGcGAABgBgAAbwYAAGAGAABoBgAAbwYAAGgGAABpBgAAcAYAAGkGAABxBgAAcAYAAGkGAABqBgAAcQYAAGoGAAByBgAAcQYAAGoGAABrBgAAcgYAAGsGAABzBgAAcgYAAGsGAABsBgAAcwYAAGwGAAB0BgAAcwYAAGwGAABtBgAAdAYAAG0GAAB1BgAAdAYAAG0GAABuBgAAdQYAAG4GAAB2BgAAdQYAAG4GAABvBgAAdgYAAG8GAAB3BgAAdgYAAG8GAABoBgAAdwYAAGgGAABwBgAAdwYAAHAGAABxBgAAeAYAAHEGAAB5BgAAeAYAAHEGAAByBgAAeQYAAHIGAAB6BgAAeQYAAHIGAABzBgAAegYAAHMGAAB7BgAAegYAAHMGAAB0BgAAewYAAHQGAAB8BgAAewYAAHQGAAB1BgAAfAYAAHUGAAB9BgAAfAYAAHUGAAB2BgAAfQYAAHYGAAB+BgAAfQYAAHYGAAB3BgAAfgYAAHcGAAB/BgAAfgYAAHcGAABwBgAAfwYAAHAGAAB4BgAAfwYAAHgGAAB5BgAAgAYAAHkGAACBBgAAgAYAAHkGAAB6BgAAgQYAAHoGAACCBgAAgQYAAHoGAAB7BgAAggYAAHsGAACDBgAAggYAAHsGAAB8BgAAgwYAAHwGAACEBgAAgwYAAHwGAAB9BgAAhAYAAH0GAACFBgAAhAYAAH0GAAB+BgAAhQYAAH4GAACGBgAAhQYAAH4GAAB/BgAAhgYAAH8GAACHBgAAhgYAAH8GAAB4BgAAhwYAAHgGAACABgAAhwYAAIAGAACBBgAAiAYAAIEGAACJBgAAiAYAAIEGAACCBgAAiQYAAIIGAACKBgAAiQYAAIIGAACDBgAAigYAAIMGAACLBgAAigYAAIMGAACEBgAAiwYAAIQGAACMBgAAiwYAAIQGAACFBgAAjAYAAIUGAACNBgAAjAYAAIUGAACGBgAAjQYAAIYGAACOBgAAjQYAAIYGAACHBgAAjgYAAIcGAACPBgAAjgYAAIcGAACABgAAjwYAAIAGAACIBgAAjwYAAIgGAACJBgAAkAYAAIkGAACRBgAAkAYAAIkGAACKBgAAkQYAAIoGAACSBgAAkQYAAIoGAACLBgAAkgYAAIsGAACTBgAAkgYAAIsGAACMBgAAkwYAAIwGAACUBgAAkwYAAIwGAACNBgAAlAYAAI0GAACVBgAAlAYAAI0GAACOBgAAlQYAAI4GAACWBgAAlQYAAI4GAACPBgAAlgYAAI8GAACXBgAAlgYAAI8GAACIBgAAlwYAAIgGAACQBgAAlwYAAJAGAACRBgAAmAYAAJEGAACZBgAAmAYAAJEGAACSBgAAmQYAAJIGAACaBgAAmQYAAJIGAACTBgAAmgYAAJMGAACbBgAAmgYAAJMGAACUBgAAmwYAAJQGAACcBgAAmwYAAJQGAACVBgAAnAYAAJUGAACdBgAAnAYAAJUGAACWBgAAnQYAAJYGAACeBgAAnQYAAJYGAACXBgAAngYAAJcGAACfBgAAngYAAJcGAACQBgAAnwYAAJAGAACYBgAAnwYAAJgGAACZBgAAoAYAAJkGAAChBgAAoAYAAJkGAACaBgAAoQYAAJoGAACiBgAAoQYAAJoGAACbBgAAogYAAJsGAACjBgAAogYAAJsGAACcBgAAowYAAJwGAACkBgAAowYAAJwGAACdBgAApAYAAJ0GAAClBgAApAYAAJ0GAACeBgAApQYAAJ4GAACmBgAApQYAAJ4GAACfBgAApgYAAJ8GAACnBgAApgYAAJ8GAACYBgAApwYAAJgGAACgBgAApwYAAKAGAAChBgAAqAYAAKEGAACpBgAAqAYAAKEGAACiBgAAqQYAAKIGAACqBgAAqQYAAKIGAACjBgAAqgYAAKMGAACrBgAAqgYAAKMGAACkBgAAqwYAAKQGAACsBgAAqwYAAKQGAAClBgAArAYAAKUGAACtBgAArAYAAKUGAACmBgAArQYAAKYGAACuBgAArQYAAKYGAACnBgAArgYAAKcGAACvBgAArgYAAKcGAACgBgAArwYAAKAGAACoBgAArwYAAKgGAACpBgAAsAYAAKkGAACxBgAAsAYAAKkGAACqBgAAsQYAAKoGAACyBgAAsQYAAKoGAACrBgAAsgYAAKsGAACzBgAAsgYAAKsGAACsBgAAswYAAKwGAAC0BgAAswYAAKwGAACtBgAAtAYAAK0GAAC1BgAAtAYAAK0GAACuBgAAtQYAAK4GAAC2BgAAtQYAAK4GAACvBgAAtgYAAK8GAAC3BgAAtgYAAK8GAACoBgAAtwYAAKgGAACwBgAAtwYAALAGAACxBgAAuAYAALEGAAC5BgAAuAYAALEGAACyBgAAuQYAALIGAAC6BgAAuQYAALIGAACzBgAAugYAALMGAAC7BgAAugYAALMGAAC0BgAAuwYAALQGAAC8BgAAuwYAALQGAAC1BgAAvAYAALUGAAC9BgAAvAYAALUGAAC2BgAAvQYAALYGAAC+BgAAvQYAALYGAAC3BgAAvgYAALcGAAC/BgAAvgYAALcGAACwBgAAvwYAALAGAAC4BgAAvwYAALgGAAC5BgAAwAYAALkGAADBBgAAwAYAALkGAAC6BgAAwQYAALoGAADCBgAAwQYAALoGAAC7BgAAwgYAALsGAADDBgAAwgYAALsGAAC8BgAAwwYAALwGAADEBgAAwwYAALwGAAC9BgAAxAYAAL0GAADFBgAAxAYAAL0GAAC+BgAAxQYAAL4GAADGBgAAxQYAAL4GAAC/BgAAxgYAAL8GAADHBgAAxgYAAL8GAAC4BgAAxwYAALgGAADABgAAxwYAAMAGAADBBgAAyAYAAMEGAADJBgAAyAYAAMEGAADCBgAAyQYAAMIGAADKBgAAyQYAAMIGAADDBgAAygYAAMMGAADLBgAAygYAAMMGAADEBgAAywYAAMQGAADMBgAAywYAAMQGAADFBgAAzAYAAMUGAADNBgAAzAYAAMUGAADGBgAAzQYAAMYGAADOBgAAzQYAAMYGAADHBgAAzgYAAMcGAADPBgAAzgYAAMcGAADABgAAzwYAAMAGAADIBgAAzwYAAMgGAADJBgAA0AYAAMkGAADRBgAA0AYAAMkGAADKBgAA0QYAAMoGAADSBgAA0QYAAMoGAADLBgAA0gYAAMsGAADTBgAA0gYAAMsGAADMBgAA0wYAAMwGAADUBgAA0wYAAMwGAADNBgAA1AYAAM0GAADVBgAA1AYAAM0GAADOBgAA1QYAAM4GAADWBgAA1QYAAM4GAADPBgAA1gYAAM8GAADXBgAA1gYAAM8GAADIBgAA1wYAAMgGAADQBgAA1wYAANAGAADRBgAA2AYAANEGAADZBgAA2AYAANEGAADSBgAA2QYAANIGAADaBgAA2QYAANIGAADTBgAA2gYAANMGAADbBgAA2gYAANMGAADUBgAA2wYAANQGAADcBgAA2wYAANQGAADVBgAA3AYAANUGAADdBgAA3AYAANUGAADWBgAA3QYAANYGAADeBgAA3QYAANYGAADXBgAA3gYAANcGAADfBgAA3gYAANcGAADQBgAA3wYAANAGAADYBgAA3wYAANgGAADZBgAA4AYAANkGAADhBgAA4AYAANkGAADaBgAA4QYAANoGAADiBgAA4QYAANoGAADbBgAA4gYAANsGAADjBgAA4gYAANsGAADcBgAA4wYAANwGAADkBgAA4wYAANwGAADdBgAA5AYAAN0GAADlBgAA5AYAAN0GAADeBgAA5QYAAN4GAADmBgAA5QYAAN4GAADfBgAA5gYAAN8GAADnBgAA5gYAAN8GAADYBgAA5wYAANgGAADgBgAA5wYAAOAGAADhBgAA6AYAAOEGAADpBgAA6AYAAOEGAADiBgAA6QYAAOIGAADqBgAA6QYAAOIGAADjBgAA6gYAAOMGAADrBgAA6gYAAOMGAADkBgAA6wYAAOQGAADsBgAA6wYAAOQGAADlBgAA7AYAAOUGAADtBgAA7AYAAOUGAADmBgAA7QYAAOYGAADuBgAA7QYAAOYGAADnBgAA7gYAAOcGAADvBgAA7gYAAOcGAADgBgAA7wYAAOAGAADoBgAA7wYAAOgGAADpBgAA8AYAAOkGAADxBgAA8AYAAOkGAADqBgAA8QYAAOoGAADyBgAA8QYAAOoGAADrBgAA8gYAAOsGAADzBgAA8gYAAOsGAADsBgAA8wYAAOwGAAD0BgAA8wYAAOwGAADtBgAA9AYAAO0GAAD1BgAA9AYAAO0GAADuBgAA9QYAAO4GAAD2BgAA9QYAAO4GAADvBgAA9gYAAO8GAAD3BgAA9gYAAO8GAADoBgAA9wYAAOgGAADwBgAA9wYAAPAGAADxBgAA+AYAAPEGAAD5BgAA+AYAAPEGAADyBgAA+QYAAPIGAAD6BgAA+QYAAPIGAADzBgAA+gYAAPMGAAD7BgAA+gYAAPMGAAD0BgAA+wYAAPQGAAD8BgAA+wYAAPQGAAD1BgAA/AYAAPUGAAD9BgAA/AYAAPUGAAD2BgAA/QYAAPYGAAD+BgAA/QYAAPYGAAD3BgAA/gYAAPcGAAD/BgAA/gYAAPcGAADwBgAA/wYAAPAGAAD4BgAA/wYAAPgGAAD5BgAAAAcAAPkGAAABBwAAAAcAAPkGAAD6BgAAAQcAAPoGAAACBwAAAQcAAPoGAAD7BgAAAgcAAPsGAAADBwAAAgcAAPsGAAD8BgAAAwcAAPwGAAAEBwAAAwcAAPwGAAD9BgAABAcAAP0GAAAFBwAABAcAAP0GAAD+BgAABQcAAP4GAAAGBwAABQcAAP4GAAD/BgAABgcAAP8GAAAHBwAABgcAAP8GAAD4BgAABwcAAPgGAAAABwAABwcAAAAHAAABBwAACAcAAAEHAAAJBwAACAcAAAEHAAACBwAACQcAAAIHAAAKBwAACQcAAAIHAAADBwAACgcAAAMHAAALBwAACgcAAAMHAAAEBwAACwcAAAQHAAAMBwAACwcAAAQHAAAFBwAADAcAAAUHAAANBwAADAcAAAUHAAAGBwAADQcAAAYHAAAOBwAADQcAAAYHAAAHBwAADgcAAAcHAAAPBwAADgcAAAcHAAAABwAADwcAAAAHAAAIBwAADwcAAAgHAAAJBwAAEAcAAAkHAAARBwAAEAcAAAkHAAAKBwAAEQcAAAoHAAASBwAAEQcAAAoHAAALBwAAEgcAAAsHAAATBwAAEgcAAAsHAAAMBwAAEwcAAAwHAAAUBwAAEwcAAAwHAAANBwAAFAcAAA0HAAAVBwAAFAcAAA0HAAAOBwAAFQcAAA4HAAAWBwAAFQcAAA4HAAAPBwAAFgcAAA8HAAAXBwAAFgcAAA8HAAAIBwAAFwcAAAgHAAAQBwAAFwcAABAHAAARBwAAGAcAABEHAAAZBwAAGAcAABEHAAASBwAAGQcAABIHAAAaBwAAGQcAABIHAAATBwAAGgcAABMHAAAbBwAAGgcAABMHAAAUBwAAGwcAABQHAAAcBwAAGwcAABQHAAAVBwAAHAcAABUHAAAdBwAAHAcAABUHAAAWBwAAHQcAABYHAAAeBwAAHQcAABYHAAAXBwAAHgcAABcHAAAfBwAAHgcAABcHAAAQBwAAHwcAABAHAAAYBwAAHwcAABgHAAAZBwAAIAcAABkHAAAhBwAAIAcAABkHAAAaBwAAIQcAABoHAAAiBwAAIQcAABoHAAAbBwAAIgcAABsHAAAjBwAAIgcAABsHAAAcBwAAIwcAABwHAAAkBwAAIwcAABwHAAAdBwAAJAcAAB0HAAAlBwAAJAcAAB0HAAAeBwAAJQcAAB4HAAAmBwAAJQcAAB4HAAAfBwAAJgcAAB8HAAAnBwAAJgcAAB8HAAAYBwAAJwcAABgHAAAgBwAAJwcAACAHAAAhBwAAKAcAACEHAAApBwAAKAcAACEHAAAiBwAAKQcAACIHAAAqBwAAKQcAACIHAAAjBwAAKgcAACMHAAArBwAAKgcAACMHAAAkBwAAKwcAACQHAAAsBwAAKwcAACQHAAAlBwAALAcAACUHAAAtBwAALAcAACUHAAAmBwAALQcAACYHAAAuBwAALQcAACYHAAAnBwAALgcAACcHAAAvBwAALgcAACcHAAAgBwAALwcAACAHAAAoBwAALwcAACgHAAApBwAAMAcAACkHAAAxBwAAMAcAACkHAAAqBwAAMQcAACoHAAAyBwAAMQcAACoHAAArBwAAMgcAACsHAAAzBwAAMgcAACsHAAAsBwAAMwcAACwHAAA0BwAAMwcAACwHAAAtBwAANAcAAC0HAAA1BwAANAcAAC0HAAAuBwAANQcAAC4HAAA2BwAANQcAAC4HAAAvBwAANgcAAC8HAAA3BwAANgcAAC8HAAAoBwAANwcAACgHAAAwBwAANwcAADAHAAAxBwAAOAcAADEHAAA5BwAAOAcAADEHAAAyBwAAOQcAADIHAAA6BwAAOQcAADIHAAAzBwAAOgcAADMHAAA7BwAAOgcAADMHAAA0BwAAOwcAADQHAAA8BwAAOwcAADQHAAA1BwAAPAcAADUHAAA9BwAAPAcAADUHAAA2BwAAPQcAADYHAAA+BwAAPQcAADYHAAA3BwAAPgcAADcHAAA/BwAAPgcAADcHAAAwBwAAPwcAADAHAAA4BwAAPwcAADgHAAA5BwAAQAcAADkHAABBBwAAQAcAADkHAAA6BwAAQQcAADoHAABCBwAAQQcAADoHAAA7BwAAQgcAADsHAABDBwAAQgcAADsHAAA8BwAAQwcAADwHAABEBwAAQwcAADwHAAA9BwAARAcAAD0HAABFBwAARAcAAD0HAAA+BwAARQcAAD4HAABGBwAARQcAAD4HAAA/BwAARgcAAD8HAABHBwAARgcAAD8HAAA4BwAARwcAADgHAABABwAARwcAAEAHAABBBwAASAcAAEEHAABJBwAASAcAAEEHAABCBwAASQcAAEIHAABKBwAASQcAAEIHAABDBwAASgcAAEMHAABLBwAASgcAAEMHAABEBwAASwcAAEQHAABMBwAASwcAAEQHAABFBwAATAcAAEUHAABNBwAATAcAAEUHAABGBwAATQcAAEYHAABOBwAATQcAAEYHAABHBwAATgcAAEcHAABPBwAATgcAAEcHAABABwAATwcAAEAHAABIBwAATwcAAEgHAABJBwAAUAcAAEkHAABRBwAAUAcAAEkHAABKBwAAUQcAAEoHAABSBwAAUQcAAEoHAABLBwAAUgcAAEsHAABTBwAAUgcAAEsHAABMBwAAUwcAAEwHAABUBwAAUwcAAEwHAABNBwAAVAcAAE0HAABVBwAAVAcAAE0HAABOBwAAVQcAAE4HAABWBwAAVQcAAE4HAABPBwAAVgcAAE8HAABXBwAAVgcAAE8HAABIBwAAVwcAAEgHAABQBwAAVwcAAFAHAABRBwAAWAcAAFEHAABZBwAAWAcAAFEHAABSBwAAWQcAAFIHAABaBwAAWQcAAFIHAABTBwAAWgcAAFMHAABbBwAAWgcAAFMHAABUBwAAWwcAAFQHAABcBwAAWwcAAFQHAABVBwAAXAcAAFUHAABdBwAAXAcAAFUHAABWBwAAXQcAAFYHAABeBwAAXQcAAFYHAABXBwAAXgcAAFcHAABfBwAAXgcAAFcHAABQBwAAXwcAAFAHAABYBwAAXwcAAFgHAABZBwAAYAcAAFkHAABhBwAAYAcAAFkHAABaBwAAYQcAAFoHAABiBwAAYQcAAFoHAABbBwAAYgcAAFsHAABjBwAAYgcAAFsHAABcBwAAYwcAAFwHAABkBwAAYwcAAFwHAABdBwAAZAcAAF0HAABlBwAAZAcAAF0HAABeBwAAZQcAAF4HAABmBwAAZQcAAF4HAABfBwAAZgcAAF8HAABnBwAAZgcAAF8HAABYBwAAZwcAAFgHAABgBwAAZwcAAGAHAABhBwAAaAcAAGEHAABpBwAAaAcAAGEHAABiBwAAaQcAAGIHAABqBwAAaQcAAGIHAABjBwAAagcAAGMHAABrBwAAagcAAGMHAABkBwAAawcAAGQHAABsBwAAawcAAGQHAABlBwAAbAcAAGUHAABtBwAAbAcAAGUHAABmBwAAbQcAAGYHAABuBwAAbQcAAGYHAABnBwAAbgcAAGcHAABvBwAAbgcAAGcHAABgBwAAbwcAAGAHAABoBwAAbwcAAGgHAABpBwAAcAcAAGkHAABxBwAAcAcAAGkHAABqBwAAcQcAAGoHAAByBwAAcQcAAGoHAABrBwAAcgcAAGsHAABzBwAAcgcAAGsHAABsBwAAcwcAAGwHAAB0BwAAcwcAAGwHAABtBwAAdAcAAG0HAAB1BwAAdAcAAG0HAABuBwAAdQcAAG4HAAB2BwAAdQcAAG4HAABvBwAAdgcAAG8HAAB3BwAAdgcAAG8HAABoBwAAdwcAAGgHAABwBwAAdwcAAHAHAABxBwAAeAcAAHEHAAB5BwAAeAcAAHEHAAByBwAAeQcAAHIHAAB6BwAAeQcAAHIHAABzBwAAegcAAHMHAAB7BwAAegcAAHMHAAB0BwAAewcAAHQHAAB8BwAAewcAAHQHAAB1BwAAfAcAAHUHAAB9BwAAfAcAAHUHAAB2BwAAfQcAAHYHAAB+BwAAfQcAAHYHAAB3BwAAfgcAAHcHAAB/BwAAfgcAAHcHAABwBwAAfwcAAHAHAAB4BwAAfwcAAHgHAAB5BwAAgAcAAHkHAACBBwAAgAcAAHkHAAB6BwAAgQcAAHoHAACCBwAAgQcAAHoHAAB7BwAAggcAAHsHAACDBwAAggcAAHsHAAB8BwAAgwcAAHwHAACEBwAAgwcAAHwHAAB9BwAAhAcAAH0HAACFBwAAhAcAAH0HAAB+BwAAhQcAAH4HAACGBwAAhQcAAH4HAAB/BwAAhgcAAH8HAACHBwAAhgcAAH8HAAB4BwAAhwcAAHgHAACABwAAhwcAAIAHAACBBwAAiAcAAIEHAACJBwAAiAcAAIEHAACCBwAAiQcAAIIHAACKBwAAiQcAAIIHAACDBwAAigcAAIMHAACLBwAAigcAAIMHAACEBwAAiwcAAIQHAACMBwAAiwcAAIQHAACFBwAAjAcAAIUHAACNBwAAjAcAAIUHAACGBwAAjQcAAIYHAACOBwAAjQcAAIYHAACHBwAAjgcAAIcHAACPBwAAjgcAAIcHAACABwAAjwcAAIAHAACIBwAAjwcAAIgHAACJBwAAkAcAAIkHAACRBwAAkAcAAIkHAACKBwAAkQcAAIoHAACSBwAAkQcAAIoHAACLBwAAkgcAAIsHAACTBwAAkgcAAIsHAACMBwAAkwcAAIwHAACUBwAAkwcAAIwHAACNBwAAlAcAAI0HAACVBwAAlAcAAI0HAACOBwAAlQcAAI4HAACWBwAAlQcAAI4HAACPBwAAlgcAAI8HAACXBwAAlgcAAI8HAACIBwAAlwcAAIgHAACQBwAAlwcAAJAHAACRBwAAmAcAAJEHAACZBwAAmAcAAJEHAACSBwAAmQcAAJIHAACaBwAAmQcAAJIHAACTBwAAmgcAAJMHAACbBwAAmgcAAJMHAACUBwAAmwcAAJQHAACcBwAAmwcAAJQHAACVBwAAnAcAAJUHAACdBwAAnAcAAJUHAACWBwAAnQcAAJYHAACeBwAAnQcAAJYHAACXBwAAngcAAJcHAACfBwAAngcAAJcHAACQBwAAnwcAAJAHAACYBwAAnwcAAJgHAACZBwAAoAcAAJkHAAChBwAAoAcAAJkHAACaBwAAoQcAAJoHAACiBwAAoQcAAJoHAACbBwAAogcAAJsHAACjBwAAogcAAJsHAACcBwAAowcAAJwHAACkBwAAowcAAJwHAACdBwAApAcAAJ0HAAClBwAApAcAAJ0HAACeBwAApQcAAJ4HAACmBwAApQcAAJ4HAACfBwAApgcAAJ8HAACnBwAApgcAAJ8HAACYBwAApwcAAJgHAACgBwAApwcAAKAHAAChBwAAqAcAAKEHAACpBwAAqAcAAKEHAACiBwAAqQcAAKIHAACqBwAAqQcAAKIHAACjBwAAqgcAAKMHAACrBwAAqgcAAKMHAACkBwAAqwcAAKQHAACsBwAAqwcAAKQHAAClBwAArAcAAKUHAACtBwAArAcAAKUHAACmBwAArQcAAKYHAACuBwAArQcAAKYHAACnBwAArgcAAKcHAACvBwAArgcAAKcHAACgBwAArwcAAKAHAACoBwAArwcAAKgHAACpBwAAsAcAAKkHAACxBwAAsAcAAKkHAACqBwAAsQcAAKoHAACyBwAAsQcAAKoHAACrBwAAsgcAAKsHAACzBwAAsgcAAKsHAACsBwAAswcAAKwHAAC0BwAAswcAAKwHAACtBwAAtAcAAK0HAAC1BwAAtAcAAK0HAACuBwAAtQcAAK4HAAC2BwAAtQcAAK4HAACvBwAAtgcAAK8HAAC3BwAAtgcAAK8HAACoBwAAtwcAAKgHAACwBwAAtwcAALAHAACxBwAAuAcAALEHAAC5BwAAuAcAALEHAACyBwAAuQcAALIHAAC6BwAAuQcAALIHAACzBwAAugcAALMHAAC7BwAAugcAALMHAAC0BwAAuwcAALQHAAC8BwAAuwcAALQHAAC1BwAAvAcAALUHAAC9BwAAvAcAALUHAAC2BwAAvQcAALYHAAC+BwAAvQcAALYHAAC3BwAAvgcAALcHAAC/BwAAvgcAALcHAACwBwAAvwcAALAHAAC4BwAAvwcAALgHAAC5BwAAwAcAALkHAADBBwAAwAcAALkHAAC6BwAAwQcAALoHAADCBwAAwQcAALoHAAC7BwAAwgcAALsHAADDBwAAwgcAALsHAAC8BwAAwwcAALwHAADEBwAAwwcAALwHAAC9BwAAxAcAAL0HAADFBwAAxAcAAL0HAAC+BwAAxQcAAL4HAADGBwAAxQcAAL4HAAC/BwAAxgcAAL8HAADHBwAAxgcAAL8HAAC4BwAAxwcAALgHAADABwAAxwcAAMAHAADBBwAAyAcAAMEHAADJBwAAyAcAAMEHAADCBwAAyQcAAMIHAADKBwAAyQcAAMIHAADDBwAAygcAAMMHAADLBwAAygcAAMMHAADEBwAAywcAAMQHAADMBwAAywcAAMQHAADFBwAAzAcAAMUHAADNBwAAzAcAAMUHAADGBwAAzQcAAMYHAADOBwAAzQcAAMYHAADHBwAAzgcAAMcHAADPBwAAzgcAAMcHAADABwAAzwcAAMAHAADIBwAAzwcAAMgHAADJBwAA0AcAAMkHAADRBwAA0AcAAMkHAADKBwAA0QcAAMoHAADSBwAA0QcAAMoHAADLBwAA0gcAAMsHAADTBwAA0gcAAMsHAADMBwAA0wcAAMwHAADUBwAA0wcAAMwHAADNBwAA1AcAAM0HAADVBwAA1AcAAM0HAADOBwAA1QcAAM4HAADWBwAA1QcAAM4HAADPBwAA1gcAAM8HAADXBwAA1gcAAM8HAADIBwAA1wcAAMgHAADQBwAA1wcAANAHAADRBwAA2AcAANEHAADZBwAA2AcAANEHAADSBwAA2QcAANIHAADaBwAA2QcAANIHAADTBwAA2gcAANMHAADbBwAA2gcAANMHAADUBwAA2wcAANQHAADcBwAA2wcAANQHAADVBwAA3AcAANUHAADdBwAA3AcAANUHAADWBwAA3QcAANYHAADeBwAA3QcAANYHAADXBwAA3gcAANcHAADfBwAA3gcAANcHAADQBwAA3wcAANAHAADYBwAA3wcAANgHAADZBwAA4AcAANkHAADhBwAA4AcAANkHAADaBwAA4QcAANoHAADiBwAA4QcAANoHAADbBwAA4gcAANsHAADjBwAA4gcAANsHAADcBwAA4wcAANwHAADkBwAA4wcAANwHAADdBwAA5AcAAN0HAADlBwAA5AcAAN0HAADeBwAA5QcAAN4HAADmBwAA5QcAAN4HAADfBwAA5gcAAN8HAADnBwAA5gcAAN8HAADYBwAA5wcAANgHAADgBwAA5wcAAOAHAADhBwAA6AcAAOEHAADpBwAA6AcAAOEHAADiBwAA6QcAAOIHAADqBwAA6QcAAOIHAADjBwAA6gcAAOMHAADrBwAA6gcAAOMHAADkBwAA6wcAAOQHAADsBwAA6wcAAOQHAADlBwAA7AcAAOUHAADtBwAA7AcAAOUHAADmBwAA7QcAAOYHAADuBwAA7QcAAOYHAADnBwAA7gcAAOcHAADvBwAA7gcAAOcHAADgBwAA7wcAAOAHAADoBwAA7wcAAOgHAADpBwAA8AcAAOkHAADxBwAA8AcAAOkHAADqBwAA8QcAAOoHAADyBwAA8QcAAOoHAADrBwAA8gcAAOsHAADzBwAA8gcAAOsHAADsBwAA8wcAAOwHAAD0BwAA8wcAAOwHAADtBwAA9AcAAO0HAAD1BwAA9AcAAO0HAADuBwAA9QcAAO4HAAD2BwAA9QcAAO4HAADvBwAA9gcAAO8HAAD3BwAA9gcAAO8HAADoBwAA9wcAAOgHAADwBwAA9wcAAPAHAADxBwAA+AcAAPEHAAD5BwAA+AcAAPEHAADyBwAA+QcAAPIHAAD6BwAA+QcAAPIHAADzBwAA+gcAAPMHAAD7BwAA+gcAAPMHAAD0BwAA+wcAAPQHAAD8BwAA+wcAAPQHAAD1BwAA/AcAAPUHAAD9BwAA/AcAAPUHAAD2BwAA/QcAAPYHAAD+BwAA/QcAAPYHAAD3BwAA/gcAAPcHAAD/BwAA/gcAAPcHAADwBwAA/wcAAPAHAAD4BwAA/wcAAPgHAAD5BwAAAAgAAPkHAAABCAAAAAgAAPkHAAD6BwAAAQgAAPoHAAACCAAAAQgAAPoHAAD7BwAAAggAAPsHAAADCAAAAggAAPsHAAD8BwAAAwgAAPwHAAAECAAAAwgAAPwHAAD9BwAABAgAAP0HAAAFCAAABAgAAP0HAAD+BwAABQgAAP4HAAAGCAAABQgAAP4HAAD/BwAABggAAP8HAAAHCAAABggAAP8HAAD4BwAABwgAAPgHAAAACAAABwgAAAAIAAABCAAACAgAAAEIAAAJCAAACAgAAAEIAAACCAAACQgAAAIIAAAKCAAACQgAAAIIAAADCAAACggAAAMIAAALCAAACggAAAMIAAAECAAACwgAAAQIAAAMCAAACwgAAAQIAAAFCAAADAgAAAUIAAANCAAADAgAAAUIAAAGCAAADQgAAAYIAAAOCAAADQgAAAYIAAAHCAAADggAAAcIAAAPCAAADggAAAcIAAAACAAADwgAAAAIAAAICAAADwgAAAgIAAAJCAAAEAgAAAkIAAARCAAAEAgAAAkIAAAKCAAAEQgAAAoIAAASCAAAEQgAAAoIAAALCAAAEggAAAsIAAATCAAAEggAAAsIAAAMCAAAEwgAAAwIAAAUCAAAEwgAAAwIAAANCAAAFAgAAA0IAAAVCAAAFAgAAA0IAAAOCAAAFQgAAA4IAAAWCAAAFQgAAA4IAAAPCAAAFggAAA8IAAAXCAAAFggAAA8IAAAICAAAFwgAAAgIAAAQCAAAFwgAABAIAAARCAAAGAgAABEIAAAZCAAAGAgAABEIAAASCAAAGQgAABIIAAAaCAAAGQgAABIIAAATCAAAGggAABMIAAAbCAAAGggAABMIAAAUCAAAGwgAABQIAAAcCAAAGwgAABQIAAAVCAAAHAgAABUIAAAdCAAAHAgAABUIAAAWCAAAHQgAABYIAAAeCAAAHQgAABYIAAAXCAAAHggAABcIAAAfCAAAHggAABcIAAAQCAAAHwgAABAIAAAYCAAAHwgAABgIAAAZCAAAIAgAABkIAAAhCAAAIAgAABkIAAAaCAAAIQgAABoIAAAiCAAAIQgAABoIAAAbCAAAIggAABsIAAAjCAAAIggAABsIAAAcCAAAIwgAABwIAAAkCAAAIwgAABwIAAAdCAAAJAgAAB0IAAAlCAAAJAgAAB0IAAAeCAAAJQgAAB4IAAAmCAAAJQgAAB4IAAAfCAAAJggAAB8IAAAnCAAAJggAAB8IAAAYCAAAJwgAABgIAAAgCAAAJwgAACAIAAAhCAAAKAgAACEIAAApCAAAKAgAACEIAAAiCAAAKQgAACIIAAAqCAAAKQgAACIIAAAjCAAAKggAACMIAAArCAAAKggAACMIAAAkCAAAKwgAACQIAAAsCAAAKwgAACQIAAAlCAAALAgAACUIAAAtCAAALAgAACUIAAAmCAAALQgAACYIAAAuCAAALQgAACYIAAAnCAAALggAACcIAAAvCAAALggAACcIAAAgCAAALwgAACAIAAAoCAAALwgAACgIAAApCAAAMAgAACkIAAAxCAAAMAgAACkIAAAqCAAAMQgAACoIAAAyCAAAMQgAACoIAAArCAAAMggAACsIAAAzCAAAMggAACsIAAAsCAAAMwgAACwIAAA0CAAAMwgAACwIAAAtCAAANAgAAC0IAAA1CAAANAgAAC0IAAAuCAAANQgAAC4IAAA2CAAANQgAAC4IAAAvCAAANggAAC8IAAA3CAAANggAAC8IAAAoCAAANwgAACgIAAAwCAAANwgAADAIAAAxCAAAOAgAADEIAAA5CAAAOAgAADEIAAAyCAAAOQgAADIIAAA6CAAAOQgAADIIAAAzCAAAOggAADMIAAA7CAAAOggAADMIAAA0CAAAOwgAADQIAAA8CAAAOwgAADQIAAA1CAAAPAgAADUIAAA9CAAAPAgAADUIAAA2CAAAPQgAADYIAAA+CAAAPQgAADYIAAA3CAAAPggAADcIAAA/CAAAPggAADcIAAAwCAAAPwgAADAIAAA4CAAAPwgAADgIAAA5CAAAQAgAADkIAABBCAAAQAgAADkIAAA6CAAAQQgAADoIAABCCAAAQQgAADoIAAA7CAAAQggAADsIAABDCAAAQggAADsIAAA8CAAAQwgAADwIAABECAAAQwgAADwIAAA9CAAARAgAAD0IAABFCAAARAgAAD0IAAA+CAAARQgAAD4IAABGCAAARQgAAD4IAAA/CAAARggAAD8IAABHCAAARggAAD8IAAA4CAAARwgAADgIAABACAAARwgAAEAIAABBCAAASAgAAEEIAABJCAAASAgAAEEIAABCCAAASQgAAEIIAABKCAAASQgAAEIIAABDCAAASggAAEMIAABLCAAASggAAEMIAABECAAASwgAAEQIAABMCAAASwgAAEQIAABFCAAATAgAAEUIAABNCAAATAgAAEUIAABGCAAATQgAAEYIAABOCAAATQgAAEYIAABHCAAATggAAEcIAABPCAAATggAAEcIAABACAAATwgAAEAIAABICAAATwgAAEgIAABJCAAAUAgAAEkIAABRCAAAUAgAAEkIAABKCAAAUQgAAEoIAABSCAAAUQgAAEoIAABLCAAAUggAAEsIAABTCAAAUggAAEsIAABMCAAAUwgAAEwIAABUCAAAUwgAAEwIAABNCAAAVAgAAE0IAABVCAAAVAgAAE0IAABOCAAAVQgAAE4IAABWCAAAVQgAAE4IAABPCAAAVggAAE8IAABXCAAAVggAAE8IAABICAAAVwgAAEgIAABQCAAAVwgAAFAIAABRCAAAWAgAAFEIAABZCAAAWAgAAFEIAABSCAAAWQgAAFIIAABaCAAAWQgAAFIIAABTCAAAWggAAFMIAABbCAAAWggAAFMIAABUCAAAWwgAAFQIAABcCAAAWwgAAFQIAABVCAAAXAgAAFUIAABdCAAAXAgAAFUIAABWCAAAXQgAAFYIAABeCAAAXQgAAFYIAABXCAAAXggAAFcIAABfCAAAXggAAFcIAABQCAAAXwgAAFAIAABYCAAAXwgAAFgIAABZCAAAYAgAAFkIAABhCAAAYAgAAFkIAABaCAAAYQgAAFoIAABiCAAAYQgAAFoIAABbCAAAYggAAFsIAABjCAAAYggAAFsIAABcCAAAYwgAAFwIAABkCAAAYwgAAFwIAABdCAAAZAgAAF0IAABlCAAAZAgAAF0IAABeCAAAZQgAAF4IAABmCAAAZQgAAF4IAABfCAAAZggAAF8IAABnCAAAZggAAF8IAABYCAAAZwgAAFgIAABgCAAAZwgAAGAIAABhCAAAaAgAAGEIAABpCAAAaAgAAGEIAABiCAAAaQgAAGIIAABqCAAAaQgAAGIIAABjCAAAaggAAGMIAABrCAAAaggAAGMIAABkCAAAawgAAGQIAABsCAAAawgAAGQIAABlCAAAbAgAAGUIAABtCAAAbAgAAGUIAABmCAAAbQgAAGYIAABuCAAAbQgAAGYIAABnCAAAbggAAGcIAABvCAAAbggAAGcIAABgCAAAbwgAAGAIAABoCAAAbwgAAGgIAABpCAAAcAgAAGkIAABxCAAAcAgAAGkIAABqCAAAcQgAAGoIAAByCAAAcQgAAGoIAABrCAAAcggAAGsIAABzCAAAcggAAGsIAABsCAAAcwgAAGwIAAB0CAAAcwgAAGwIAABtCAAAdAgAAG0IAAB1CAAAdAgAAG0IAABuCAAAdQgAAG4IAAB2CAAAdQgAAG4IAABvCAAAdggAAG8IAAB3CAAAdggAAG8IAABoCAAAdwgAAGgIAABwCAAAdwgAAHAIAABxCAAAeAgAAHEIAAB5CAAAeAgAAHEIAAByCAAAeQgAAHIIAAB6CAAAeQgAAHIIAABzCAAAeggAAHMIAAB7CAAAeggAAHMIAAB0CAAAewgAAHQIAAB8CAAAewgAAHQIAAB1CAAAfAgAAHUIAAB9CAAAfAgAAHUIAAB2CAAAfQgAAHYIAAB+CAAAfQgAAHYIAAB3CAAAfggAAHcIAAB/CAAAfggAAHcIAABwCAAAfwgAAHAIAAB4CAAAfwgAAHgIAAB5CAAAgAgAAHkIAACBCAAAgAgAAHkIAAB6CAAAgQgAAHoIAACCCAAAgQgAAHoIAAB7CAAAgggAAHsIAACDCAAAgggAAHsIAAB8CAAAgwgAAHwIAACECAAAgwgAAHwIAAB9CAAAhAgAAH0IAACFCAAAhAgAAH0IAAB+CAAAhQgAAH4IAACGCAAAhQgAAH4IAAB/CAAAhggAAH8IAACHCAAAhggAAH8IAAB4CAAAhwgAAHgIAACACAAAhwgAAIAIAACBCAAAiAgAAIEIAACJCAAAiAgAAIEIAACCCAAAiQgAAIIIAACKCAAAiQgAAIIIAACDCAAAiggAAIMIAACLCAAAiggAAIMIAACECAAAiwgAAIQIAACMCAAAiwgAAIQIAACFCAAAjAgAAIUIAACNCAAAjAgAAIUIAACGCAAAjQgAAIYIAACOCAAAjQgAAIYIAACHCAAAjggAAIcIAACPCAAAjggAAIcIAACACAAAjwgAAIAIAACICAAAjwgAAIgIAACJCAAAkAgAAIkIAACRCAAAkAgAAIkIAACKCAAAkQgAAIoIAACSCAAAkQgAAIoIAACLCAAAkggAAIsIAACTCAAAkggAAIsIAACMCAAAkwgAAIwIAACUCAAAkwgAAIwIAACNCAAAlAgAAI0IAACVCAAAlAgAAI0IAACOCAAAlQgAAI4IAACWCAAAlQgAAI4IAACPCAAAlggAAI8IAACXCAAAlggAAI8IAACICAAAlwgAAIgIAACQCAAAlwgAAJAIAACRCAAAmAgAAJEIAACZCAAAmAgAAJEIAACSCAAAmQgAAJIIAACaCAAAmQgAAJIIAACTCAAAmggAAJMIAACbCAAAmggAAJMIAACUCAAAmwgAAJQIAACcCAAAmwgAAJQIAACVCAAAnAgAAJUIAACdCAAAnAgAAJUIAACWCAAAnQgAAJYIAACeCAAAnQgAAJYIAACXCAAAnggAAJcIAACfCAAAnggAAJcIAACQCAAAnwgAAJAIAACYCAAAnwgAAJgIAACZCAAAoAgAAJkIAAChCAAAoAgAAJkIAACaCAAAoQgAAJoIAACiCAAAoQgAAJoIAACbCAAAoggAAJsIAACjCAAAoggAAJsIAACcCAAAowgAAJwIAACkCAAAowgAAJwIAACdCAAApAgAAJ0IAAClCAAApAgAAJ0IAACeCAAApQgAAJ4IAACmCAAApQgAAJ4IAACfCAAApggAAJ8IAACnCAAApggAAJ8IAACYCAAApwgAAJgIAACgCAAApwgAAKAIAAChCAAAqAgAAKEIAACpCAAAqAgAAKEIAACiCAAAqQgAAKIIAACqCAAAqQgAAKIIAACjCAAAqggAAKMIAACrCAAAqggAAKMIAACkCAAAqwgAAKQIAACsCAAAqwgAAKQIAAClCAAArAgAAKUIAACtCAAArAgAAKUIAACmCAAArQgAAKYIAACuCAAArQgAAKYIAACnCAAArggAAKcIAACvCAAArggAAKcIAACgCAAArwgAAKAIAACoCAAArwgAAKgIAACpCAAAsAgAAKkIAACxCAAAsAgAAKkIAACqCAAAsQgAAKoIAACyCAAAsQgAAKoIAACrCAAAsggAAKsIAACzCAAAsggAAKsIAACsCAAAswgAAKwIAAC0CAAAswgAAKwIAACtCAAAtAgAAK0IAAC1CAAAtAgAAK0IAACuCAAAtQgAAK4IAAC2CAAAtQgAAK4IAACvCAAAtggAAK8IAAC3CAAAtggAAK8IAACoCAAAtwgAAKgIAACwCAAAtwgAALAIAACxCAAAuAgAALEIAAC5CAAAuAgAALEIAACyCAAAuQgAALIIAAC6CAAAuQgAALIIAACzCAAAuggAALMIAAC7CAAAuggAALMIAAC0CAAAuwgAALQIAAC8CAAAuwgAALQIAAC1CAAAvAgAALUIAAC9CAAAvAgAALUIAAC2CAAAvQgAALYIAAC+CAAAvQgAALYIAAC3CAAAvggAALcIAAC/CAAAvggAALcIAACwCAAAvwgAALAIAAC4CAAAvwgAALgIAAC5CAAAwAgAALkIAADBCAAAwAgAALkIAAC6CAAAwQgAALoIAADCCAAAwQgAALoIAAC7CAAAwggAALsIAADDCAAAwggAALsIAAC8CAAAwwgAALwIAADECAAAwwgAALwIAAC9CAAAxAgAAL0IAADFCAAAxAgAAL0IAAC+CAAAxQgAAL4IAADGCAAAxQgAAL4IAAC/CAAAxggAAL8IAADHCAAAxggAAL8IAAC4CAAAxwgAALgIAADACAAAxwgAAMAIAADBCAAAyAgAAMEIAADJCAAAyAgAAMEIAADCCAAAyQgAAMIIAADKCAAAyQgAAMIIAADDCAAAyggAAMMIAADLCAAAyggAAMMIAADECAAAywgAAMQIAADMCAAAywgAAMQIAADFCAAAzAgAAMUIAADNCAAAzAgAAMUIAADGCAAAzQgAAMYIAADOCAAAzQgAAMYIAADHCAAAzggAAMcIAADPCAAAzggAAMcIAADACAAAzwgAAMAIAADICAAAzwgAAMgIAADJCAAA0AgAAMkIAADRCAAA0AgAAMkIAADKCAAA0QgAAMoIAADSCAAA0QgAAMoIAADLCAAA0ggAAMsIAADTCAAA0ggAAMsIAADMCAAA0wgAAMwIAADUCAAA0wgAAMwIAADNCAAA1AgAAM0IAADVCAAA1AgAAM0IAADOCAAA1QgAAM4IAADWCAAA1QgAAM4IAADPCAAA1ggAAM8IAADXCAAA1ggAAM8IAADICAAA1wgAAMgIAADQCAAA1wgAANAIAADRCAAA2AgAANEIAADZCAAA2AgAANEIAADSCAAA2QgAANIIAADaCAAA2QgAANIIAADTCAAA2ggAANMIAADbCAAA2ggAANMIAADUCAAA2wgAANQIAADcCAAA2wgAANQIAADVCAAA3AgAANUIAADdCAAA3AgAANUIAADWCAAA3QgAANYIAADeCAAA3QgAANYIAADXCAAA3ggAANcIAADfCAAA3ggAANcIAADQCAAA3wgAANAIAADYCAAA3wgAANgIAADZCAAA4AgAANkIAADhCAAA4AgAANkIAADaCAAA4QgAANoIAADiCAAA4QgAANoIAADbCAAA4ggAANsIAADjCAAA4ggAANsIAADcCAAA4wgAANwIAADkCAAA4wgAANwIAADdCAAA5AgAAN0IAADlCAAA5AgAAN0IAADeCAAA5QgAAN4IAADmCAAA5QgAAN4IAADfCAAA5ggAAN8IAADnCAAA5ggAAN8IAADYCAAA5wgAANgIAADgCAAA5wgAAOAIAADhCAAA6AgAAOEIAADpCAAA6AgAAOEIAADiCAAA6QgAAOIIAADqCAAA6QgAAOIIAADjCAAA6ggAAOMIAADrCAAA6ggAAOMIAADkCAAA6wgAAOQIAADsCAAA6wgAAOQIAADlCAAA7AgAAOUIAADtCAAA7AgAAOUIAADmCAAA7QgAAOYIAADuCAAA7QgAAOYIAADnCAAA7ggAAOcIAADvCAAA7ggAAOcIAADgCAAA7wgAAOAIAADoCAAA7wgAAOgIAADpCAAA8AgAAOkIAADxCAAA8AgAAOkIAADqCAAA8QgAAOoIAADyCAAA8QgAAOoIAADrCAAA8ggAAOsIAADzCAAA8ggAAOsIAADsCAAA8wgAAOwIAAD0CAAA8wgAAOwIAADtCAAA9AgAAO0IAAD1CAAA9AgAAO0IAADuCAAA9QgAAO4IAAD2CAAA9QgAAO4IAADvCAAA9ggAAO8IAAD3CAAA9ggAAO8IAADoCAAA9wgAAOgIAADwCAAA9wgAAPAIAADxCAAA+AgAAPEIAAD5CAAA+AgAAPEIAADyCAAA+QgAAPIIAAD6CAAA+QgAAPIIAADzCAAA+ggAAPMIAAD7CAAA+ggAAPMIAAD0CAAA+wgAAPQIAAD8CAAA+wgAAPQIAAD1CAAA/AgAAPUIAAD9CAAA/AgAAPUIAAD2CAAA/QgAAPYIAAD+CAAA/QgAAPYIAAD3CAAA/ggAAPcIAAD/CAAA/ggAAPcIAADwCAAA/wgAAPAIAAD4CAAA/wgAAPgIAAD5CAAAAAkAAPkIAAABCQAAAAkAAPkIAAD6CAAAAQkAAPoIAAACCQAAAQkAAPoIAAD7CAAAAgkAAPsIAAADCQAAAgkAAPsIAAD8CAAAAwkAAPwIAAAECQAAAwkAAPwIAAD9CAAABAkAAP0IAAAFCQAABAkAAP0IAAD+CAAABQkAAP4IAAAGCQAABQkAAP4IAAD/CAAABgkAAP8IAAAHCQAABgkAAP8IAAD4CAAABwkAAPgIAAAACQAABwkAAAAJAAABCQAACAkAAAEJAAAJCQAACAkAAAEJAAACCQAACQkAAAIJAAAKCQAACQkAAAIJAAADCQAACgkAAAMJAAALCQAACgkAAAMJAAAECQAACwkAAAQJAAAMCQAACwkAAAQJAAAFCQAADAkAAAUJAAANCQAADAkAAAUJAAAGCQAADQkAAAYJAAAOCQAADQkAAAYJAAAHCQAADgkAAAcJAAAPCQAADgkAAAcJAAAACQAADwkAAAAJAAAICQAADwkAAAgJAAAJCQAAEAkAAAkJAAARCQAAEAkAAAkJAAAKCQAAEQkAAAoJAAASCQAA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';
const SWN = ['Idle', 'Shoot', 'Impact', 'Attach', 'Yank', 'Wrap', 'Cocoon', 'Net', 'Swing', 'Zip', 'Climb', 'Rappel', 'Shield', 'Dome', 'Rescue', 'Bounce', 'Glide', 'Retract', 'Split', 'MultiShot', 'Ricochet'];
const SW = PH4.web = { curStyle: null, styleOf: o => (o && o.A && o.A.key === 'venom') ? 'venom' : null, NAMES: SWN, ready: false, err: null, played: {}, casts: {}, sessions: {}, ropesMax: 0, live: 0 };
let swTpl = null; const swAnims = {};
const SW_SHIFT = { Web_Mesh: 'Web_Joint_00' }; for (let i = 0; i < 7; i++) SW_SHIFT['Web_Joint_0' + i] = 'Web_Joint_0' + (i + 1);
SW.load = function () {
  if (SW._p) return SW._p;
  SW._p = new Promise(res => {
    try {
      const bin = atob(SW_B64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      window.__gltfLoader().parse(u.buffer, '', g => {
        try {
          swTpl = g.scene;
          for (const a of g.animations) {            /* الملف الأصلي: القنوات تستهدف Web_Mesh و Joint_00..06 (انزياح بمقدار واحد) → نعيد توجيهها إلى Joint_00..07 */
            const keep = [];
            for (const tr of a.tracks) {
              const k = tr.name.split('.'), nd = k[0], prop = k[1];
              if (prop === 'position') { const n = tr.times.length; a.userData = { pulse: { t: Array.from(tr.times), v: Array.from({ length: n }, (_, i) => tr.values[i * 3]) } }; continue; }
              if (SW_SHIFT[nd]) { tr.name = SW_SHIFT[nd] + '.' + prop; keep.push(tr); }
            }
            a.tracks = keep; swAnims[a.name.replace(/^Web_/, '')] = a;
          }
          SW.ready = SWN.every(n => swAnims[n]); if (!SW.ready) SW.err = 'clips missing: ' + SWN.filter(n => !swAnims[n]).join(',');
        } catch (e) { SW.err = String(e); }
        res(SW.ready);
      }, e => { SW.err = String(e); res(false); });
    } catch (e) { SW.err = String(e); res(false); }
  });
  return SW._p;
};
try { SW.load(); } catch (e) { }

const swUp = new V3(0, 1, 0), _swP = [], _swC = [], _swD = [], _swQ = [], _swL = []; for (let i = 0; i < 9; i++) { _swP.push(new V3()); _swC.push(new V3()); _swD.push(new V3()); _swQ.push(new T.Quaternion()); }
const _a1 = new V3(), _a2 = new V3(), _a3 = new V3(), _qa = new T.Quaternion(), _qb = new T.Quaternion(), _X = new V3(1, 0, 0);
const swBlobG = new T.SphereGeometry(1, 8, 6), swSpikeG = new T.ConeGeometry(.05, .34, 5), swBlobM = new T.MeshStandardMaterial({ color: '#040408', roughness: .35, metalness: .2, emissive: '#3a0f5c', emissiveIntensity: .7 });
function swBlobs(r, P, t) {   /* فينوم: أورام وأشواك سوداء تنمو على الحبل */
  if (!r.blobs) { const g = new T.Group(); r.blobs = g; r.blobList = []; for (let i = 0; i < 4; i++) { const b = new T.Mesh(swBlobG, swBlobM), grp = new T.Group(); grp.add(b); const nsp = 3; for (let j = 0; j < nsp; j++) { const sp = new T.Mesh(swSpikeG, swBlobM); const an = j / nsp * 6.283 + i; sp.position.set(Math.cos(an) * .9, Math.sin(an * 1.7) * .9, Math.sin(an) * .9); sp.lookAt(sp.position.clone().multiplyScalar(3)); sp.rotateX(Math.PI / 2); sp.scale.setScalar(1 / .12); grp.add(sp); } g.add(grp); r.blobList.push(grp); } r.g.add(g); }
  r.blobs.visible = true; const idx = [1.5, 3, 4.5, 6.3]; r.blobList.forEach((grp, i) => { const f = idx[i], a = Math.floor(f), u = f - a, ia = Math.min(8, a + 1); grp.position.lerpVectors(P[a], P[ia], u); const sc = .095 + .035 * Math.sin(t * 5 + i * 2); grp.scale.setScalar(sc * (1 + .15 * Math.sin(t * 9 + i))); grp.rotation.set(t * .6 + i, t * .4, i); });
}
function swMk() {
  const g = window.__HulkLib.SkeletonUtils.clone(swTpl); let sk = null; g.traverse(o => { if (o.isSkinnedMesh) sk = o; });
  sk.frustumCulled = false; const m = sk.material = sk.material.clone(); m.transparent = true; m.emissive = new T.Color('#a9bfe0'); m.emissiveIntensity = .5;
  return { g, sk, m, bones: sk.skeleton.bones, mixer: new T.AnimationMixer(g), act: null, clip: '', age: 0 };
}
function swPlay(r, name) {
  if (r.clip === name) return; const c = swAnims[name]; if (!c) return; r.mixer.stopAllAction(); r.mixer.uncacheClip(c);
  const a = r.mixer.clipAction(c); a.reset(); a.setLoop(T.LoopRepeat, Infinity); a.play(); r.act = a; r.clip = name; SW.played[name] = (SW.played[name] || 0) + 1;
}
function swPulse(name, tt) { const c = swAnims[name], p = c && c.userData && c.userData.pulse; if (!p) return 0; const t = tt % 1; for (let i = 1; i < p.t.length; i++) if (t <= p.t[i]) { const k = (t - p.t[i - 1]) / Math.max(1e-6, p.t[i] - p.t[i - 1]); return p.v[i - 1] + (p.v[i] - p.v[i - 1]) * k; } return p.v[p.v.length - 1]; }
/* يضع الحبل على 9 نقاط عالمية P (طرفاها ثابتان)، ويضيف فوقها انحناءات الحركة الحيّة */
function swPose(r, P, k, amp, dt) {
  const b = r.bones;
  for (let i = 0; i < 9; i++) { b[i].quaternion.set(0, 0, 0, 1); b[i].scale.set(1, 1, 1); b[i].position.set(i ? .3 : -1.2, 0, 0); }
  if (r.act) r.mixer.update(dt);
  r.g.position.set(0, 0, 0); r.g.rotation.set(0, 0, 0); r.g.scale.set(1, 1, 1); r.g.updateMatrixWorld(true);
  for (let i = 0; i < 9; i++) { b[i].getWorldPosition(_swC[i]); _swC[i].x -= -1.2 + .3 * i; }
  const e8 = _swC[8]; let Ltot = 0; for (let i = 0; i < 8; i++) Ltot += P[i].distanceTo(P[i + 1]);
  const sc = Math.min(2.2, Math.max(.4, Ltot / 2.4)) * amp * (1 + 3 * swPulse(r.clip, r.age));
  for (let i = 0; i < 9; i++) {
    const a = P[Math.max(0, i - 1)], c = P[Math.min(8, i + 1)]; _a1.subVectors(c, a); if (_a1.lengthSq() < 1e-8) _a1.set(1, 0, 0); _a1.normalize();
    _a2.copy(swUp).addScaledVector(_a1, -swUp.dot(_a1)); if (_a2.lengthSq() < 1e-4) _a2.set(1, 0, 0); _a2.normalize(); _a3.crossVectors(_a1, _a2);
    const f = i / 8, dy = _swC[i].y - f * e8.y, dz = _swC[i].z - f * e8.z, dx = _swC[i].x - f * e8.x;
    _swD[i].copy(P[i]).addScaledVector(_a2, dy * sc).addScaledVector(_a3, dz * sc).addScaledVector(_a1, dx * sc * .5);
  }
  _swD[0].copy(P[0]); _swD[8].copy(P[8]);
  let prev = null;
  for (let i = 0; i < 8; i++) {
    _a1.subVectors(_swD[i + 1], _swD[i]); let L = _a1.length(); if (L < 1e-4) { L = 1e-4; if (prev) _a1.copy(prev); else _a1.set(1, 0, 0); } else _a1.divideScalar(L);
    _swL[i] = L; if (!prev) { prev = new V3(); _swQ[0].setFromUnitVectors(_X, _a1); } else { _qa.setFromUnitVectors(prev, _a1); _swQ[i].copy(_qa).multiply(_swQ[i - 1]); } prev.copy(_a1);
  }
  _swQ[8].copy(_swQ[7]);
  b[0].position.copy(_swD[0]); b[0].scale.setScalar(k); b[0].quaternion.copy(_swQ[0]);
  for (let i = 1; i < 9; i++) { b[i].position.set(_swL[i - 1] / k, 0, 0); b[i].quaternion.copy(_qb.copy(_swQ[i - 1]).invert()).multiply(_swQ[i]); }
  r.g.updateMatrixWorld(true);
}
function swW(S) { return S.sw || (S.sw = { pool: [], list: [], fx: [], timers: [], t: 0, n: 0 }); }
SW.rope = function (S, o) {   /* o: {clip, life, delay, k, amp, op, fill(out,t,dt,q), end} */
  if (!SW.ready || !swTpl) return null; const W = swW(S); let r = W.pool.pop() || swMk(); r.clip = ''; r.age = 0; r.m.opacity = 1; r.g.visible = false; const vn = SW.curStyle === 'venom'; r.m.color.set(vn ? '#06060a' : (o.col || '#ffffff')); r.m.emissive.set(vn ? '#2a0a44' : '#a9bfe0'); r.m.emissiveIntensity = vn ? .32 : .5; if (r.blobs) r.blobs.visible = false; S.scene.add(r.g); swPlay(r, o.clip || 'Idle');
  const q = Object.assign({ k: .8, amp: 1, delay: 0, age: 0, life: 1, r, op: 1 }, o); q.style = SW.curStyle; if (vn) { q.k = (q.k || .8) * 2.0; q.amp = (q.amp == null ? 1 : q.amp) * 1.5; } W.list.push(q); W.n++; SW.live = W.list.length; SW.ropesMax = Math.max(SW.ropesMax, W.list.length); return q;
};
function swFree(S, q) { const W = swW(S); S.scene.remove(q.r.g); W.pool.push(q.r); }
SW.after = function (S, sec, fn) { const W = swW(S), st = SW.curStyle; W.timers.push({ at: W.t + sec, fn: () => { const o = SW.curStyle; SW.curStyle = st; try { fn(); } finally { SW.curStyle = o; } } }); };
SW.fxAdd = function (S, m, life, upd, end) { const W = swW(S); S.scene.add(m); const f = { m, t: 0, life, upd, end }; W.fx.push(f); return f; };
SW.update = function (S, dt) {
  const W = S.sw; if (!W) return; if (dt > .1) dt = .1; W.t += dt;
  for (let i = W.timers.length - 1; i >= 0; i--) { const q = W.timers[i]; if (W.t >= q.at) { W.timers.splice(i, 1); try { q.fn(); } catch (e) { console.warn('web timer', e); } } }
  for (let i = W.list.length - 1; i >= 0; i--) {
    const q = W.list[i]; q.age += dt; if (q.age < q.delay) { q.r.g.visible = false; continue; } q.r.g.visible = true; const t = q.age - q.delay; q.r.age = t;
    if (t >= q.life) { W.list.splice(i, 1); swFree(S, q); SW.curStyle = q.style; try { q.end && q.end(q); } catch (e) { } continue; }
    SW.curStyle = q.style; try { q.fill(_swP, t, dt, q); if (q.clip2 && q.clipAt != null && t >= q.clipAt) swPlay(q.r, q.clip2); swPose(q.r, _swP, q.k, q.amp, dt); if (q.style === 'venom') swBlobs(q.r, _swD, t); } catch (e) { if (!SW._we) { SW._we = 1; console.warn('web rope', e); } }
    q.r.m.opacity = Math.min(1, t / .06) * Math.min(1, (q.life - t) / (q.fade == null ? .22 : q.fade)) * q.op;
  }
  for (let i = W.fx.length - 1; i >= 0; i--) { const f = W.fx[i]; f.t += dt; if (f.t >= f.life) { S.scene.remove(f.m); f.m.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); }); W.fx.splice(i, 1); f.end && f.end(); continue; } try { f.upd && f.upd(f.t, dt, f); } catch (e) { } }
};
/* نقاط الارتباط (Attach Points) لأي شخصية: عظام اليد/القدم/الرأس إن وُجدت وإلا ارتفاعات تقديرية */
SW.pt = function (ent, part, out) {
  out = out || new V3(); const A = ent.A, bm = { hand: ['R', 'hand'], handL: ['L', 'hand'], foot: ['R', 'foot'], footL: ['L', 'foot'] }[part];
  try { if (bm && A && A.B && A.B[bm[0]] && A.B[bm[0]][bm[1]]) { const b = A.B[bm[0]][bm[1]]; b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); } if (part === 'head' && A && A.B && A.B.head) { A.B.head.updateWorldMatrix(true, false); return out.setFromMatrixPosition(A.B.head.matrixWorld); } } catch (e) { }
  const h = ent.boss ? 1.8 : 1.0, dy = { hand: 1.15, handL: 1.15, head: ent.boss ? 3.1 : 1.7, chest: h, center: h, foot: .12, footL: .12, ground: 0 }[part]; return out.set(ent.pos.x, ent.pos.y + (dy == null ? h : dy), ent.pos.z);
};
const swScale = e => e.boss ? 1.9 : 1;
const swEase = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
/* خيط كامل: انطلاق (Shoot) → التصاق (Attach) → سحب/ارتداد (Retract) */
SW.strand = function (S, o) {
  const wr = f => v => { const r = f(v); if (r && r !== v && r.isVector3) v.copy(r); }; o = Object.assign({}, o, { from: wr(o.from), to: wr(o.to) }); const a = new V3(), b = new V3(); o.from(a); o.to(b); const sp = o.speed || 42, T1 = Math.max(.07, a.distanceTo(b) / sp), hold = o.hold == null ? .5 : o.hold, ret = o.retract == null ? .28 : o.retract; let arrived = false, retr = false;
  return SW.rope(S, { clip: o.clip1 || 'Shoot', clip2: o.clip2 || 'Attach', clipAt: T1, life: T1 + hold + ret, k: o.k || .85, amp: o.amp == null ? 1 : o.amp, col: o.col, delay: o.delay || 0, op: o.op == null ? 1 : o.op, T1, hold, ret,
    fill(out, t, dt, q) { o.from(a); o.to(b); let e, sag; if (t < T1) { e = swEase(t / T1); sag = (o.sag == null ? .12 : o.sag) * e; } else if (t < T1 + hold) { e = 1; sag = .02; if (!arrived) { arrived = true; o.onArrive && o.onArrive(q); } o.onHold && o.onHold(t - T1, dt, q); } else { if (!arrived) { arrived = true; o.onArrive && o.onArrive(q); } if (!retr) { retr = true; swPlay(q.r, 'Retract'); o.onRetract && o.onRetract(q); } e = 1 - swEase((t - T1 - hold) / ret); sag = .1 * e; }
      for (let i = 0; i < 9; i++) { const u = i / 8 * e; out[i].lerpVectors(a, b, u); out[i].y -= sag * 4 * (i / 8) * (1 - i / 8) * (a.distanceTo(b) * e); } },
    end: o.end });
};
/* حلقة (التفاف) حول محور: center(out)، radius(t) */
SW.ring = function (S, o) {
  const c = new V3(), n = o.axis || swUp; const u = new V3(), v = new V3(); if (Math.abs(n.y) > .9) { u.set(1, 0, 0); v.set(0, 0, 1); } else { u.crossVectors(n, swUp).normalize(); v.crossVectors(n, u).normalize(); }
  return SW.rope(S, { clip: o.clip || 'Wrap', life: o.life, delay: o.delay || 0, k: o.k || .85, amp: o.amp == null ? .6 : o.amp, col: o.col, fade: o.fade, op: o.op == null ? 1 : o.op,
    fill(out, t, dt, q) { o.center(c, t); const R = o.radius(t), ph = (o.spin || 0) * t + (o.phase || 0); for (let i = 0; i < 9; i++) { const an = ph + i / 8 * Math.PI * 2; out[i].copy(c).addScaledVector(u, Math.cos(an) * R).addScaledVector(v, Math.sin(an) * R); } }, end: o.end });
};
/* قوس (خط جانبي للقبة/الدرع…) بين نقطتين بانحناء */
SW.arc = function (S, o) {
  const a = new V3(), b = new V3(), m = new V3();
  return SW.rope(S, { clip: o.clip || 'Dome', life: o.life, delay: o.delay || 0, k: o.k || .5, amp: o.amp == null ? .7 : o.amp, col: o.col, fade: o.fade, op: o.op == null ? 1 : o.op,
    fill(out, t, dt, q) { o.a(a, t); o.b(b, t); const bg = o.bulge ? o.bulge(t) : 0; const e = o.ext ? o.ext(t) : 1; for (let i = 0; i < 9; i++) { const u = i / 8 * e; out[i].lerpVectors(a, b, u); const h = Math.sin(Math.PI * i / 8) * bg; out[i].y += o.up ? h : 0; if (o.out) out[i].addScaledVector(o.out, h); } }, end: o.end });
};
SW.burst = function (S, pos, R, col, n) {     /* Impact: نجمة خيوط قصيرة + حلقة */
  n = n || 6; const dirs = []; for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2 + Math.random() * .5; dirs.push(new V3(Math.cos(an), (Math.random() - .3) * .9, Math.sin(an)).normalize()); }
  dirs.forEach((d, i) => SW.rope(S, { clip: 'Impact', life: .75, k: .3, amp: .5, col, fade: .3, fill(out, t) { const e = swEase(t / .22); for (let j = 0; j < 9; j++) out[j].copy(pos).addScaledVector(d, R * (.15 + j / 8 * .85) * e); } }));
  SW.ring(S, { clip: 'Impact', life: .75, center: c => c.copy(pos), radius: t => R * .55 * swEase(t / .25), axis: new V3(0, 0, 1), k: .3, col, fade: .3 });
};
function swShell(S, ent, sc, col, life, finalOp) {      /* غلاف الشرنقة */
  const m = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshStandardMaterial({ color: col || '#f3f8ff', emissive: SW.curStyle === 'venom' ? '#3a0f5c' : '#9fb6d6', emissiveIntensity: .4, transparent: true, opacity: 0, roughness: .8, depthWrite: false }));
  return SW.fxAdd(S, m, life, (t) => { const k = swEase(t / .5); m.position.set(ent.pos.x, ent.pos.y + .9 * sc, ent.pos.z); m.scale.set(.62 * sc * k, 1.0 * sc * k, .62 * sc * k); m.material.opacity = Math.min(finalOp, finalOp * k) * Math.min(1, (life - t) / .3); });
}
/* ---------- الحركات الـ21: كل واحدة بشكلها ووظيفتها (o: owner,target,to,onHit,…) ---------- */
const swH = (ent, side) => v => SW.pt(ent, side || 'hand', v);
SW.K = {
  Idle(S, o) { const h = new V3(); return SW.rope(S, { clip: 'Idle', life: o.life || 1.6, k: .45, amp: 1, fill(out, t) { SW.pt(o.owner, 'hand', h); for (let i = 0; i < 9; i++) { const u = i / 8; out[i].set(h.x + Math.sin(o.owner.yaw || 0) * .15 * u, h.y - u * .9 + Math.sin(u * 3 + t * 2) * .03, h.z + Math.cos(o.owner.yaw || 0) * .15 * u); } } }); },
  Shoot(S, o) { return SW.strand(S, { from: o.fromFn || swH(o.owner), to: o.toFn, speed: o.speed, hold: 0, retract: .2, onArrive: o.onArrive, k: o.k, col: o.col }); },
  Attach(S, o) { return SW.strand(S, { from: o.fromFn || swH(o.owner), to: o.toFn, hold: o.hold || 1, onArrive: o.onArrive, onHold: o.onHold, k: o.k, col: o.col }); },
  Impact(S, o) { SW.burst(S, o.at || SW.pt(o.target, 'chest'), o.R || .9, o.col); return true; },
  Yank(S, o) { const ow = o.owner, tg = o.target; return SW.strand(S, { from: o.fromFn || swH(ow), to: v => SW.pt(tg, 'chest', v), hold: o.hold || .55, clip2: 'Yank', amp: 1.4, onArrive: () => { o.onArrive && o.onArrive(); }, onHold: (tt, dt) => { o.onHold && o.onHold(tt, dt); }, k: .55 }); },
  Wrap(S, o) { const tg = o.target, sc = swScale(tg), life = o.life || 2, n = 4; for (let i = 0; i < n; i++) SW.ring(S, { clip: 'Wrap', life, delay: i * .09, center: c => SW.pt(tg, 'ground', c).y += (.3 + i * .36) * sc, radius: t => (.62 + .18 * Math.sin(i * 2)) * sc * (1.25 - .35 * swEase(t / .5)), axis: new V3(Math.sin(i * 1.7) * .25, 1, Math.cos(i * 1.7) * .25).normalize(), spin: 1.6, phase: i * 1.3, k: .5, amp: .5 });
    SW.strand(S, { from: o.fromFn || swH(o.owner), to: v => SW.pt(tg, 'chest', v), hold: Math.max(.4, life - .6), retract: .3, clip2: 'Wrap', k: .5 }); return true; },
  Cocoon(S, o) { const tg = o.target, sc = swScale(tg), life = o.life || 3, n = 7; for (let i = 0; i < n; i++) SW.ring(S, { clip: 'Cocoon', life, delay: i * .07, center: c => SW.pt(tg, 'ground', c).y += (.12 + i * .2) * sc, radius: t => Math.max(.2, Math.sin(Math.PI * (.12 + i * .2) / 1.5) * .65 + .08) * sc * (1.2 - .2 * swEase(t / .5)), axis: swUp, spin: .8, phase: i, k: .6, amp: .35 });
    for (let j = 0; j < 2; j++) SW.ring(S, { clip: 'Cocoon', life, delay: .5 + j * .1, center: c => SW.pt(tg, 'ground', c).y += .9 * sc, radius: t => .7 * sc, axis: new V3(Math.cos(j * 1.57), 0, Math.sin(j * 1.57)), spin: .5, k: .55, amp: .3 });
    swShell(S, tg, sc, SW.curStyle === 'venom' ? '#07070b' : '#f3f8ff', life, SW.curStyle === 'venom' ? .8 : .55); SW.strand(S, { from: o.fromFn || swH(o.owner), to: v => SW.pt(tg, 'chest', v), hold: Math.max(.4, life - .6), retract: .3, clip2: 'Cocoon', k: .55 }); return true; },
  Net(S, o) { const ow = o.owner, c0 = o.center.clone(), f = o.fwd, side = new V3(-f.z, 0, f.x), W = o.W || 6, Hh = o.H || 4, N = 5, life = o.life || 2.4, T1 = .38; const h0 = SW.pt(ow, 'hand', new V3());
    const P = (u, v, e) => new V3().copy(h0).lerp(new V3(c0.x + side.x * (u - .5) * W, c0.y + .2 + v * Hh, c0.z + side.z * (u - .5) * W), e);
    for (let i = 0; i < N; i++) { const u = i / (N - 1); SW.rope(S, { clip: 'Net', life, k: .4, amp: .5, fill(out, t) { const e = swEase(t / T1), fall = t > T1 ? Math.min(.9, (t - T1) * .5) : 0; for (let j = 0; j < 9; j++) { const v = j / 8; out[j].copy(P(u, v, e)); out[j].y -= fall * (.2 + .8 * (1 - v)) * .6 * (1 - v * .3); } } });
      SW.rope(S, { clip: 'Net', life, k: .4, amp: .5, fill(out, t) { const e = swEase(t / T1), fall = t > T1 ? Math.min(.9, (t - T1) * .5) : 0; for (let j = 0; j < 9; j++) { const uu = j / 8; out[j].copy(P(uu, u, e)); out[j].y -= fall * .5 * Math.sin(Math.PI * uu) * .5 + fall * .3; } } }); } return true; },
  Swing(S, o) { const ow = o.owner, an = o.anchor; return SW.strand(S, { from: o.fromFn || swH(ow), to: () => an, speed: 60, hold: o.hold || 1, retract: .25, clip2: 'Swing', amp: 1.2, k: .5, onArrive: o.onArrive, sag: .02 }); },
  Zip(S, o) { const ow = o.owner; return SW.strand(S, { from: o.fromFn || swH(ow), to: o.toFn, speed: 70, hold: o.hold || .35, retract: .22, clip1: 'Zip', clip2: 'Zip', amp: .8, onArrive: o.onArrive, onHold: o.onHold, onRetract: o.onRetract, k: .5, sag: .02 }); },
  Climb(S, o) { const ow = o.owner, an = o.anchor; return SW.strand(S, { from: o.fromFn || swH(ow), to: () => an, speed: 55, hold: o.hold || 1, retract: .25, clip1: 'Climb', clip2: 'Climb', amp: .9, onArrive: o.onArrive, onHold: o.onHold, onRetract: o.onRetract, k: .5, sag: .01 }); },
  Rappel(S, o) { const ow = o.owner, an = o.anchor; return SW.strand(S, { from: o.fromFn || swH(ow), to: () => an, speed: 300, hold: o.hold || 1, retract: .3, clip1: 'Rappel', clip2: 'Rappel', amp: .9, onArrive: o.onArrive, onHold: o.onHold, onRetract: o.onRetract, k: .5, sag: .01 }); },
  Shield(S, o) { const ow = o.owner, life = o.life || 4; const c = (v, y) => SW.pt(ow, 'ground', v).y += y;
    for (let i = 0; i < 3; i++) SW.ring(S, { clip: 'Shield', life, delay: i * .08, center: v => c(v, .5 + i * .45), radius: t => (1.0 - i * .12) * swEase(t / .25), axis: new V3(0, 1, 0), spin: 1.4 * (i % 2 ? -1 : 1), phase: i, k: .55, amp: .3, fade: .4 });
    for (let i = 0; i < 2; i++) SW.ring(S, { clip: 'Shield', life, delay: .25 + i * .1, center: v => c(v, 1.0), radius: t => 1.05 * swEase(t / .3), axis: new V3(Math.cos(i * 1.57 + .4), 0, Math.sin(i * 1.57 + .4)), spin: 1.0, k: .5, amp: .3, fade: .4 }); return true; },
  Dome(S, o) { const cen = o.center, R = o.R || 5.2, life = o.life || 3.4, grow = .45; const gr = t => swEase(t / grow) * R;
    for (let j = 0; j < 8; j++) { const ph = j / 8 * Math.PI * 2; SW.rope(S, { clip: 'Dome', life, k: .6, amp: .5, fade: .6, fill(out, t) { const r = gr(t); for (let i = 0; i < 9; i++) { const th = i / 8 * Math.PI / 2; out[i].set(cen.x + Math.cos(ph) * Math.cos(th) * r, cen.y + Math.sin(th) * r, cen.z + Math.sin(ph) * Math.cos(th) * r); } } }); }
    [.35, .7, .93].forEach((th, i) => SW.ring(S, { clip: 'Dome', life, delay: .08 * i, center: v => v.set(cen.x, cen.y + Math.sin(th * Math.PI / 2) * gr(Math.min(grow, 10)), cen.z), radius: t => Math.cos(th * Math.PI / 2) * gr(t + .0), axis: swUp, spin: .15, k: .6, amp: .35, fade: .6 })); return true; },
  Rescue(S, o) { const ow = o.owner, tg = o.target, an = o.anchor; SW.strand(S, { from: () => an, to: v => SW.pt(tg, 'chest', v), hold: o.hold || .9, clip1: 'Rescue', clip2: 'Rescue', amp: .9, onArrive: o.onArrive, onHold: o.onHold, onRetract: o.onRetract, k: .55, sag: .02, speed: 90 }); if (ow !== tg) SW.strand(S, { from: o.fromFn || swH(ow), to: v => SW.pt(tg, 'chest', v), hold: o.hold || .9, clip1: 'Rescue', clip2: 'Rescue', k: .5 }); return true; },
  Bounce(S, o) { const ow = o.owner, life = o.life || 1.6; const c = v => SW.pt(ow, 'ground', v); const pos0 = c(new V3()).clone();
    for (let j = 0; j < 8; j++) { const ph = j / 8 * Math.PI * 2; SW.rope(S, { clip: 'Bounce', life, k: .55, amp: .6, fade: .4, fill(out, t) { const dip = t < .25 ? -Math.sin(t / .25 * Math.PI / 2) * .45 : (t < .5 ? -.45 + (t - .25) / .25 * .9 : .45 * Math.exp(-(t - .5) * 5) * Math.cos((t - .5) * 18)); for (let i = 0; i < 9; i++) { const rr = i / 8 * 1.9; out[i].set(pos0.x + Math.cos(ph) * rr, pos0.y + .1 + dip * (1 - i / 8) * 1, pos0.z + Math.sin(ph) * rr); } } }); }
    [.9, 1.6].forEach((R, i) => SW.ring(S, { clip: 'Bounce', life, center: v => v.set(pos0.x, pos0.y + .1, pos0.z), radius: t => R, axis: swUp, k: .5, amp: .3, fade: .4 })); return true; },
  Glide(S, o) { const ow = o.owner, life = o.life || 2.6; const hL = new V3(), hR = new V3(), fL = new V3(), fR = new V3(), hp = new V3();
    const wing = (side) => SW.rope(S, { clip: 'Glide', life, k: .5, amp: .6, fade: .4, fill(out, t) { SW.pt(ow, side ? 'handL' : 'hand', hL); SW.pt(ow, side ? 'footL' : 'foot', fL); for (let i = 0; i < 9; i++) { const u = i / 8; out[i].lerpVectors(hL, fL, u); out[i].addScaledVector(hp.set(Math.cos(ow.yaw || 0), 0, -Math.sin(ow.yaw || 0)), (side ? -1 : 1) * Math.sin(Math.PI * u) * .55); } } });
    wing(0); wing(1);
    SW.rope(S, { clip: 'Glide', life, k: .5, amp: .5, fade: .4, fill(out, t) { SW.pt(ow, 'handL', hL); SW.pt(ow, 'hand', hR); for (let i = 0; i < 9; i++) { const u = i / 8; out[i].lerpVectors(hL, hR, u); out[i].y += Math.sin(Math.PI * u) * .4 - .25; } } }); return true; },
  Retract(S, o) { const ow = o.owner, tg = o.toFn, a = new V3(), b = new V3(); return SW.rope(S, { clip: 'Retract', life: .32, fade: .1, k: .5, fill(out, t) { SW.pt(ow, 'hand', a); tg(b); const e = 1 - swEase(t / .3); for (let i = 0; i < 9; i++) { out[i].lerpVectors(a, b, i / 8 * e); out[i].y -= .12 * Math.sin(Math.PI * i / 8) * e; } } }); },
  Split(S, o) { const ow = o.owner, mid = o.mid, ts = o.targets; const h = SW.pt(ow, 'hand', new V3());
    SW.strand(S, { from: swH(ow), to: () => mid, hold: .05, retract: .1, clip1: 'Split', clip2: 'Split', speed: 50, onArrive: () => { SW.burst(S, mid, .5, o.col, 4); ts.forEach((t, i) => SW.strand(S, { from: () => mid, to: v => SW.pt(t, 'chest', v), hold: o.hold || .5, clip1: 'Split', clip2: 'Split', speed: 46, delay: i * .04, onArrive: () => o.onHit && o.onHit(t, i), k: .4, amp: .9 })); } }); return true; },
  MultiShot(S, o) { const ow = o.owner, ends = o.ends; ends.forEach((en, i) => { const hs = i % 2 ? 'handL' : 'hand'; SW.strand(S, { from: swH(ow, hs), to: v => en.pos ? v.copy(en.pos) : SW.pt(en.ent, 'chest', v), clip1: 'MultiShot', clip2: 'MultiShot', speed: 44, hold: o.hold || .45, delay: i * .05, onArrive: () => o.onHit && o.onHit(en, i), k: .35, amp: .9 }); }); return true; },
  Ricochet(S, o) { const ow = o.owner, pts = o.points; let from = null; pts.forEach((p, i) => { const a = i ? () => pts[i - 1].pos() : swH(ow), b = () => p.pos(); SW.strand(S, { from: a, to: b, clip1: 'Ricochet', clip2: 'Ricochet', speed: 52, hold: .22, retract: .15, delay: i * .2, onArrive: () => { o.onHit && o.onHit(p, i); SW.burst(S, p.pos(), .5, o.col, 4); }, k: .4, amp: .9 }); }); return true; }
};
SW.cast = function (S, kind, o) {
  if (!SW.ready) return null; if (o && o.owner) SW.curStyle = SW.styleOf(o.owner); const K = SW.K[kind]; if (!K) return null; SW.casts[kind] = (SW.casts[kind] || 0) + 1; const mode = S.duel ? 'duel' : 'play'; SW.sessions[mode] = (SW.sessions[mode] || 0) + 1; return K(S, o || {});
};
/* ---------- المبارزة (محلية/أونلاين بالفرق): نتيجة حتمية من نفس المدخلات على كل جهاز ---------- */
SW.duel = function (S, att, vic, FT, big) {
  if (!SW.ready) return false; SW.curStyle = SW.styleOf(att);
  SW.cast(S, 'Shoot', { owner: att, toFn: v => SW.pt(vic, 'chest', v), speed: Math.max(25, 12 / Math.max(.2, FT)), onArrive: () => { SW.cast(S, 'Impact', { target: vic, col: '#ffffff' }); } });
  SW.after(S, FT * .9, () => { if (big) SW.cast(S, 'Cocoon', { owner: att, target: vic, life: 1.8 }); else SW.cast(S, 'Wrap', { owner: att, target: vic, life: 1.5 }); });
  return true;
};

/*SWSKILLS*/
/* مهارات سبايدر مان/العنكبوت الأسود فوق SpiderWebSystem — كل حركة لها أثر لعب حقيقي */
(function () {
  const sp = SKL.spider; if (!sp) return;
  const wsT = (S, rng) => { const t = skTarget(S, rng); if (t) faceTo(S, t.pos); return t; };
  const wsAhead = (S, d, y) => { const H = S.hero, f = fwdOf(S); return new V3(H.pos.x + f.x * d, S.ground + (y == null ? 1.0 : y), H.pos.z + f.z * d); };
  const wsSorted = (S, rng, n) => aliveEnemies(S).map(e => ({ e, d: Math.hypot(e.pos.x - S.hero.pos.x, e.pos.z - S.hero.pos.z) })).filter(x => x.d <= rng).sort((a, b) => a.d - b.d).slice(0, n).map(x => x.e);
  const wsFake = (S, v) => ({ pos: v, A: null, boss: false, fake: 1 });
  const wsIdle = S => SW.after(S, 1.3, () => { if (S.state === 'play') SW.cast(S, 'Idle', { owner: S.hero, life: 1.4 }); });
  const wsHit = (S, e, dm, tier, o) => { if (!e || e.fake || e.hp <= 0) return; const vn = SW.styleOf(S.hero) === 'venom'; dmgTo(S, e, dm, tier || 'mid', Object.assign({ knock: .5, col: vn ? '#7c3aed' : '#ffffff', size: .35 }, o || {}));
    if (vn && dm >= 40) for (let i = 1; i <= 3; i++) later(S, .55 * i, () => { if (e.hp > 0 && S.state === 'play') dmgTo(S, e, dm * .1, tier === 'ult' ? 'mid' : (tier || 'mid'), { knock: 0, col: '#7c3aed', size: .22, shake: 0 }); }); };
  const wsBound = (S, v) => { v.x = clamp(v.x, S.B.x0, S.B.x1); v.z = clamp(v.z, S.B.z0, S.B.z1); };
  const wrap = (S, e, life) => { e.stunT = Math.max(e.stunT || 0, life); SW.cast(S, (e.hp > 0 && e.hp <= (e.hpMax || 100) * .35 && life >= 2.2) ? 'Cocoon' : 'Wrap', { owner: S.hero, target: e, life: life + .4 }); };
  const old = { mid: sp.mid.run, s2: sp.s2.run, s3: sp.s3.run, ult: sp.ult.run };
  sp.mid.run = function (S) {          /* رمية الشبكة: Shoot ← Attach ← Impact ← Retract */
    if (!SW.ready) return old.mid(S); const H = S.hero, t = wsT(S, 22); sfx(S, 'whoosh'); const at = t || wsFake(S, wsAhead(S, 12));
    SW.cast(S, 'Attach', { owner: H, toFn: v => SW.pt(at, 'chest', v), hold: 1.1, onArrive: () => { SW.cast(S, 'Impact', { target: at }); if (t && t.hp > 0) { t.slowT = Math.max(t.slowT || 0, 3.2); wsHit(S, t, 100, 'mid', { knock: .8 }); sfx(S, 'hit'); } } }); wsIdle(S);
  };
  sp.s2.run = function (S) {            /* تقييد شبكي: ثلاثة خيوط ← التفاف/شرنقة */
    if (!SW.ready) return old.s2(S); const H = S.hero, t0 = wsT(S, 18); sfx(S, 'whoosh'); let ts = wsSorted(S, 18, 3); if (!ts.length) { const f = fwdOf(S); ts = [-.3, 0, .3].map(a => wsFake(S, new V3(H.pos.x + (f.x * Math.cos(a) + f.z * Math.sin(a)) * 12, S.ground + 1, H.pos.z + (-f.x * Math.sin(a) + f.z * Math.cos(a)) * 12))); }
    ts.forEach((e, i) => SW.cast(S, 'Attach', { owner: H, fromFn: v => SW.pt(H, i % 2 ? 'handL' : 'hand', v), toFn: v => SW.pt(e, 'chest', v), hold: 1.4, onArrive: () => { if (e.fake || e.hp <= 0) return; wsHit(S, e, 85, 'mid', { knock: .3 }); wrap(S, e, 2.4); sfx(S, 'hit'); } })); wsIdle(S);
  };
  sp.s3.run = function (S) {            /* تأرجح حقيقي حول نقطة ارتكاز */
    if (!SW.ready) return old.s3(S); const H = S.hero, f = fwdOf(S), tgt = skTarget(S, 16); if (tgt) faceTo(S, tgt.pos); const f2 = fwdOf(S);
    const anchor = new V3(H.pos.x + f2.x * 7, H.pos.y + 11, H.pos.z + f2.z * 7); SW.cast(S, 'Swing', { owner: H, anchor, hold: 1.05 }); spawnFx(S, 'flash', anchor.clone(), .3, '#ffffff', .6); sfx(S, 'whoosh');
    const start = H.pos.clone(); const goal = tgt ? new V3(tgt.pos.x - f2.x * 1.5, S.ground, tgt.pos.z - f2.z * 1.5) : new V3(H.pos.x + f2.x * 11, S.ground, H.pos.z + f2.z * 11); wsBound(S, goal);
    H.onGround = false; H.mode = 'ground'; H.A.p.act = 'jumpkick';
    driveHero(S, 1.1, (dt, k) => { const x = lerp(start.x, goal.x, k), z = lerp(start.z, goal.z, k); const arc = Math.sin(k * PI) * 6.5; H.pos.x = x; H.pos.z = z; H.pos.y = Math.max(S.ground, lerp(start.y, goal.y, k) + arc); H.vel.set(0, 0, 0); H.onGround = false; H.A.p.act = k < .85 ? 'shoot' : 'kick'; H.A.p.actT = k; H.strikeT = 0; H.strikeDur = 1.2; }, () => {
      H.onGround = true; H.A.p.act = null; H.strikeT = -1; const c = H.pos; shockwave(S, c, 2.8, '#ffffff', .45, { dust: 6 }); sfx(S, 'hit'); for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 2.9) dmgTo(S, e, 120, 'mid', { knock: 3, col: '#ffffff' }); }); wsIdle(S);
  };
  sp.ult.run = function (S) {           /* قبة الشبكة: 8 خطوط طول + 3 حلقات */
    if (!SW.ready) return old.ult(S); const H = S.hero, tgt = skTarget(S, 14); if (tgt) faceTo(S, tgt.pos); const f = fwdOf(S); const c = tgt ? new V3(tgt.pos.x, S.ground, tgt.pos.z) : new V3(H.pos.x + f.x * 5, S.ground, H.pos.z + f.z * 5); const R = 5.2;
    SW.cast(S, 'Dome', { owner: H, center: c, R, life: 3.4 }); const floor = new T.Mesh(new T.CircleGeometry(1, 28), mat(SW.styleOf(H) === 'venom' ? '#14061f' : '#e6f0ff', false, .34)); floor.rotation.x = -PI / 2; floor.position.y = .05; const g = new T.Group(); g.add(floor); g.position.copy(c); g.scale.setScalar(.2); S.scene.add(g);
    const hasHit = new Set(); sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .6);
    const ob = { m: g, t: 0, life: 3.4, kind: 'dome', update(dt) { const k = clamp(ob.t / .45, 0, 1); g.scale.setScalar(Math.max(.2, lerp(.2, R, 1 - Math.pow(1 - k, 3)))); floor.material.opacity = ob.t > 2.6 ? clamp((3.4 - ob.t) / .8, 0, 1) * .28 : .28; for (const e of aliveEnemies(S)) { if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < g.scale.x) { e.slowT = Math.max(e.slowT || 0, .6); if (!hasHit.has(e)) { hasHit.add(e); e.stunT = Math.max(e.stunT || 0, 2.5); wrap(S, e, 2.5); dmgTo(S, e, 270, 'ult', { knock: .6, col: '#ffffff', shake: .6, size: 1 }); } } } } };
    addObj(S, ob); shockwave(S, c, R, '#ffffff', .6, { dust: 10, dustCol: '#e6f0ff' });
  };
  const W = (key, n, ico, cost, cd, dur, hit, run) => ({ key, n, ico, cost, cd, pose: 'shoot', hit, dur, need: 'none', web: 1, run: function (S) { if (!SW.ready) { flashMsg(S, 'نظام الشبكة غير جاهز بعد'); return; } sfx(S, 'web'); run(S); wsIdle(S); } });
  const WEB_LIST = [
    W('sp_lash', 'سوط الخيط', '〰️', 10, 1.1, .3, .18, S => { const H = S.hero, t = wsT(S, 11), at = t || wsFake(S, wsAhead(S, 8)); SW.cast(S, 'Attach', { owner: H, toFn: v => SW.pt(at, 'chest', v), hold: .3, onArrive: () => { SW.cast(S, 'Impact', { target: at, R: .6 }); if (t && t.hp > 0) { wsHit(S, t, 55, 'mid', { knock: 1.2 }); sfx(S, 'hit'); } } }); }),
    W('sp_tug', 'شدّة الخيط', '🪝', 10, 1.4, .35, .2, S => { const H = S.hero, t = wsT(S, 11); if (!t) { SW.cast(S, 'Shoot', { owner: H, toFn: v => v.copy(wsAhead(S, 8)) }); return; } const f = fwdOf(S), dest = new V3(H.pos.x + f.x * 1.6, 0, H.pos.z + f.z * 1.6);
      SW.cast(S, 'Yank', { owner: H, target: t, hold: .3, onHold: (tt, dt) => { if (t.hp <= 0) return; t.pos.x += (dest.x - t.pos.x) * Math.min(1, dt * 12); t.pos.z += (dest.z - t.pos.z) * Math.min(1, dt * 12); } }); later(S, .36, () => { if (t.hp > 0) wsHit(S, t, 50, 'mid', { knock: .3 }); }); }),
    W('sp_yank', 'سحب الخيط', '🪢', 30, 6, .6, .28, S => { const H = S.hero, t = wsT(S, 20); if (!t) { SW.cast(S, 'Shoot', { owner: H, toFn: v => v.copy(wsAhead(S, 12)) }); return; } const f = fwdOf(S), dest = new V3(H.pos.x + f.x * 1.9, 0, H.pos.z + f.z * 1.9);
      SW.cast(S, 'Yank', { owner: H, target: t, hold: .55, onArrive: () => { sfx(S, 'hit'); }, onHold: (tt, dt) => { if (t.hp <= 0) return; t.pos.x += (dest.x - t.pos.x) * Math.min(1, dt * 10); t.pos.z += (dest.z - t.pos.z) * Math.min(1, dt * 10); t.stunT = Math.max(t.stunT || 0, .5); } }); later(S, .62, () => { if (t.hp > 0) wsHit(S, t, 80, 'mid', { knock: .2 }); }); }),
    W('sp_zip', 'اندفاع الخيط', '⚡', 30, 6, .6, .25, S => { const H = S.hero, t = wsT(S, 22), f = fwdOf(S); const anc = t ? new V3(t.pos.x, t.pos.y + 1, t.pos.z) : wsAhead(S, 12), goal = t ? new V3(t.pos.x - f.x * 1.6, S.ground, t.pos.z - f.z * 1.6) : new V3(H.pos.x + f.x * 11, S.ground, H.pos.z + f.z * 11); wsBound(S, goal); const start = H.pos.clone();
      SW.cast(S, 'Zip', { owner: H, toFn: v => v.copy(anc), hold: .4, onArrive: () => { driveHero(S, .34, (dt, k) => { H.pos.x = lerp(start.x, goal.x, k); H.pos.z = lerp(start.z, goal.z, k); H.vel.set(0, 0, 0); H.A.p.act = 'shoot'; H.A.p.actT = k; }, () => { H.A.p.act = 'kick'; if (t) meleeCone(S, 3.2, 110, 'mid', { knock: 2.6, col: '#ffffff', shake: .5 }); sfx(S, 'hit'); }); } }); }),
    W('sp_net', 'الشبكة الواسعة', '🕸️', 30, 7, .7, .3, S => { const H = S.hero, t = wsT(S, 16), f = fwdOf(S), c = t ? new V3(t.pos.x, S.ground, t.pos.z) : wsAhead(S, 7, 0); SW.cast(S, 'Net', { owner: H, center: c, fwd: f, W: 6, H: 4, life: 2.6 }); const hit = new Set();
      later(S, .4, () => { for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 3.6 && !hit.has(e)) { hit.add(e); e.slowT = Math.max(e.slowT || 0, 4); e.stunT = Math.max(e.stunT || 0, 1.4); wsHit(S, e, 60, 'mid', { knock: .2 }); } sfx(S, 'hit'); }); }),
    W('sp_multi', 'وابل الخيوط', '🎆', 30, 6, .6, .28, S => { const H = S.hero, f = fwdOf(S); wsT(S, 20); let ts = wsSorted(S, 20, 5); const ends = []; ts.forEach(e => ends.push({ ent: e })); for (let i = ends.length; i < 5; i++) { const a = (i - 2) * .22; ends.push({ pos: new V3(H.pos.x + (f.x * Math.cos(a) + f.z * Math.sin(a)) * 13, S.ground + 1, H.pos.z + (-f.x * Math.sin(a) + f.z * Math.cos(a)) * 13) }); }
      SW.cast(S, 'MultiShot', { owner: H, ends, hold: .5, onHit: (en) => { if (en.ent) { en.ent.slowT = Math.max(en.ent.slowT || 0, 2); wsHit(S, en.ent, 55, 'mid', { knock: .3 }); } SW.cast(S, 'Impact', { at: en.pos || SW.pt(en.ent, 'chest'), R: .6 }); } }); sfx(S, 'whoosh'); }),
    W('sp_split', 'الخيط المنقسم', '🔱', 30, 6, .6, .28, S => { const H = S.hero; wsT(S, 20); let ts = wsSorted(S, 20, 3); const f = fwdOf(S); if (!ts.length) ts = [-.35, 0, .35].map(a => wsFake(S, new V3(H.pos.x + (f.x * Math.cos(a) + f.z * Math.sin(a)) * 13, S.ground + 1, H.pos.z + (-f.x * Math.sin(a) + f.z * Math.cos(a)) * 13)));
      const c0 = SW.pt(ts[0], 'chest', new V3()), mid = new V3((H.pos.x + c0.x) / 2, Math.max(c0.y, H.pos.y + 1) + 1.6, (H.pos.z + c0.z) / 2); SW.cast(S, 'Split', { owner: H, mid, targets: ts, hold: .55, onHit: (e) => { if (!e.fake && e.hp > 0) { e.slowT = Math.max(e.slowT || 0, 2.5); wsHit(S, e, 70, 'mid', { knock: .3 }); } } }); sfx(S, 'whoosh'); }),
    W('sp_rico', 'خيط مرتد', '↩️', 30, 6, .6, .28, S => { const H = S.hero; wsT(S, 20); const ts = wsSorted(S, 22, 3); const pts = []; ts.forEach(e => pts.push({ ent: e, pos: () => SW.pt(e, 'chest', new V3()) })); if (!ts.length) pts.push({ pos: () => wsAhead(S, 11) });
      const last = pts[pts.length - 1].pos(); if (pts.length < 3) { const g = new V3(last.x + (Math.random() - .5) * 4, S.ground + .1, last.z + (Math.random() - .5) * 4); pts.push({ pos: () => g }); }
      const dm = [90, 70, 50]; SW.cast(S, 'Ricochet', { owner: H, points: pts, onHit: (p, i) => { if (p.ent && p.ent.hp > 0) wsHit(S, p.ent, dm[i] || 40, 'mid', { knock: .5 }); } }); sfx(S, 'whoosh'); }),
    W('sp_shield', 'درع شبكي', '🛡️', 30, 12, .5, .2, S => { const H = S.hero; H.webShieldT = S.t + 4; SW.cast(S, 'Shield', { owner: H, life: 4 }); flashMsg(S, 'درع الشبكة: -65% من الضرر لمدة 4 ث'); sfx(S, 'whoosh'); }),
    W('sp_bounce', 'وسادة الشبكة', '🦘', 30, 8, .6, .3, S => { const H = S.hero; SW.cast(S, 'Bounce', { owner: H, life: 1.6 }); later(S, .28, () => { if (S.state !== 'play') return; H.vel.y = 16; H.onGround = false; sfx(S, 'whoosh'); shockwave(S, H.pos, 3, '#ffffff', .4, { dust: 4 }); for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z) < 3) wsHit(S, e, 45, 'mid', { knock: 2 }); }); }),
    W('sp_glide', 'انزلاق الشبكة', '🪂', 30, 9, .5, .2, S => { const H = S.hero, prev = !!H.glide; if (H.onGround) { H.vel.y = 10; H.onGround = false; } H.glide = true; SW.cast(S, 'Glide', { owner: H, life: 2.8 }); later(S, 2.8, () => { H.glide = prev; }); flashMsg(S, 'انزلاق بالشبكة 2.8 ث'); }),
    W('sp_climb', 'تسلّق الحيطة', '🧗', 30, 9, .5, .2, S => { webZip(S); }),
    W('sp_rescue', 'نجدة شبكية', '🆘', 30, 14, .5, .2, S => { const H = S.hero, anchor = new V3(H.pos.x, S.ground + 10, H.pos.z); SW.cast(S, 'Rescue', { owner: H, target: H, anchor, hold: .9, onArrive: () => { H.hp = Math.min(H.hpMax, H.hp + H.hpMax * .2); H.webShieldT = S.t + 1.6; updateHudLive(S); flashMsg(S, 'الشبكة أنقذتك: +20% صحة'); } }); })
  ];
  /* فينوم: نفس مهارات الشبكة + التقييد والتأرجح والقبة كخيارات (بستايل أسود سميك بأورام) */
  const VN_EXTRA = [
    W('vn_bind', 'تقييد الظلام', '🕸️', 30, 7, .7, .28, S => sp.s2.run(S)),
    W('vn_swing', 'تأرجح الظلام', '🕷️', 30, 8, 1.1, .5, S => sp.s3.run(S)),
    W('vn_dome', 'قبة السواد', '🌑', 70, 13, 1.2, .45, S => sp.ult.run(S))
  ];
  PH4.webOpts = WEB_LIST; SKL.spider.__webList = WEB_LIST; if (SKL.venom) SKL.venom.__webList = WEB_LIST.concat(VN_EXTRA);
  /* كل بطل مهاجمته 'web' (العنكبوت الأسود…) يشارك نفس طقم المهارات */
  try { const HR = PH4.HEROES || PH4.HERO || {}; Object.keys(HR).forEach(k => { if (k !== 'spider' && HR[k] && (HR[k].atk === 'web' || HR[k].src === 'spider') && !SKL[k]) SKL[k] = SKL.spider; }); } catch (e) { }
})();

/*ENDSWSKILLS*/
/* =====================================================================
   دكتور دوم + ثور + الأبطال التاريخيون + الطيران والتشبّث بالحوائط
   ===================================================================== */
/* البطل في الهواء (طيران / على حائط): اللكمات مش بتطوله، المقذوفات بس */
function airborne(S, f) { return f === S.hero && f.pos.y - S.ground > 1.8 && (f.mode === 'fly' || f.mode === 'climb' || f.mode === 'zip'); }
/* ضرب من الهواء: زر اللكمة/الركلة بيرمي مقذوف */
function airThrow(S, kind) {
  const H = S.hero, def = BAL.strike[kind] || BAL.strike.punch, cost = costOf(H.cfg, kind);
  const t = skTarget(S, 30) || aliveEnemies(S)[0]; if (!t) return false;
  if (H.en <= 0) { flashMsg(S, 'الطاقة خلصت — اشحن ⚡'); denyBtn(S, cost, kind); return false; }
  faceTo(S, t.pos); H.atkLockT = S.t + .65; H.strikeT = 0; H.strikeDur = .4; H.A.p.act = 'punch'; H.A.p.hand = null; sfx(S, 'whoosh');
  startPending(S, .14, () => {
    if (H.hp <= 0 || !consumeEnergy(S, Math.min(cost, H.en))) return;
    const from = boneW(S, 'R', 'hand'), k = H.cfg.atk;
    const col = k === 'web' ? '#ffffff' : (k === 'slash' ? '#ffd166' : ((H.cfg.kitMid && H.cfg.kitMid.col) || '#ffe08a'));
    const bm = heroKey(S) === 'batman' ? batarangMesh() : null; if (bm) addObj(S, { m: new T.Group(), t: 0, life: 1.2, update(dt) { bm.rotation.y += dt * 24; } });
    orbProj(S, from, aimDir(S, from, t), { mesh: bm, speed: 30, col, core: '#ffffff', size: .2, len: k === 'slash' ? .9 : 0, halo: bm ? 0 : 1, dmg: Math.round(def.base * (H.dmgK || 1) * .85), r: .7, life: 1.2, target: t, homing: 2.5 });
  });
  return true;
}
/* تنقّل بالشبك: خيط للحائط المقابل وتشبّث عليه */
function webZip(S) {
  const H = S.hero, p = H.pos, g = S.ground;
  let dx = -p.x, dz = -p.z; if (Math.hypot(dx, dz) < 3) { dx = Math.sin(H.yaw); dz = Math.cos(H.yaw); }
  const dir = new V3(dx, 0, dz).normalize(); let h = null;
  let ty = 0; for (const y of [Math.min(4.6, (S.map.wallTop || 7) - 1.6), 3, 2, 1]) { h = bodyHit(S, p.x, g + y, p.z, dir); if (h) { ty = g + y; break; } }
  if (!h) { flashMsg(S, 'مفيش حيطة قدامك'); return; }
  const n = dir.clone().negate(); const to = new V3(p.x, ty, p.z).addScaledVector(dir, h.distance - .5);
  const from = p.clone(), dur = clamp(from.distanceTo(to) / 24, .45, 1);
  H.mode = 'zip'; H.zip = { t: 0, dur, from, to, n }; H.onGround = false; H.vel.set(0, 0, 0);
  const anchor = h.point.clone().addScaledVector(n, .05);
  const col = heroKey(S) === 'spider' ? '#ffffff' : '#cfd3e6';
  strand(S, () => boneW(S, 'R', 'hand'), () => anchor, col, dur + .1, .045);
  S.cdt.ab = S.t + dur + 1.2; sfx(S, 'web'); flashMsg(S, '🕸 تنقّل بالشبك');
}
/* ---- مقذوفات مشتركة ---- */
function handBurst(S, col, n, dmg, gap) {
  const t = skTarget(S, 24) || aliveEnemies(S)[0]; if (t) faceTo(S, t.pos); sfx(S, 'shot');
  for (let i = 0; i < n; i++) later(S, i * (gap || .13), () => { if (S.state !== 'play' || S.hero.hp <= 0) return; const from = boneW(S, i % 2 ? 'L' : 'R', 'hand'); const tg = skTarget(S, 26) || t; orbProj(S, from, aimDir(S, from, tg), { speed: 30, col, core: '#ffffff', size: .28, len: 1, halo: 1, dmg, r: .65, life: 1, target: tg, homing: 2.5 }); spawnFx(S, 'flash', from, .2, col, .7); });
}
function strikeFromSky(S, col, dmg, R, max) {
  const H = S.hero, list = aliveEnemies(S).filter(e => Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z) < R).slice(0, max || 6);
  list.forEach((e, i) => later(S, i * .12, () => { const top = eCenter(e).add(new V3(0, 9, 0)); bolt(S, top, eCenter(e), col, .35, .09); bolt(S, top, eCenter(e).add(new V3(.4, -.6, .2)), col, .3, .05); blast(S, eCenter(e), 2, col, dmg, 'mid', { stun: .9, knock: 1.6, shake: .4, dust: 4 }); sfx(S, 'boom'); }));
  if (!list.length) shockwave(S, H.pos.clone().setY(S.ground), 4, col, .5, { dust: 8 });
}
/* ---------------- دكتور دوم ---------------- */
/* شعاعين تخان من الإيدين: قلب فاتح وهالة خضرا */
function doomBeam(S, DUR, raw, tier, w) {
  const H = S.hero, t = skTarget(S, 22) || aliveEnemies(S)[0]; if (t) faceTo(S, t.pos);
  const g = new T.Group(), parts = ['L', 'R'].map(sd => { const core = beamMesh('#9dffc4'), halo = new T.Mesh(_cylGeo, mat('#00b341', false, .7)), tip = new T.Mesh(_sphGeo, mat('#00d455', false, .75)); g.add(core, halo, tip); return { sd, core, halo, tip }; });
  sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .6); let tk = .15;
  addObj(S, { m: g, t: 0, life: DUR, kind: 'heat', update(dt) {
    const tg = skTarget(S, 22) || t; let far = null;
    if (tg && tg.hp > 0) faceTo(S, tg.pos);
    for (const q of parts) { const a = boneW(S, q.sd, 'hand'); const end = tg ? eCenter(tg) : a.clone().addScaledVector(fwdOf(S), 16); far = end; const r = w * (1 + Math.random() * .3); setBeam(q.core, a, end, r * .45); setBeam(q.halo, a, end, r); q.tip.position.copy(end); q.tip.scale.setScalar(r * 2.6); }
    H.A.p.act = 'shoot'; H.A.p.actT = .6; H.strikeT = 0; H.strikeDur = DUR;
    tk += dt; if (tk >= .15 && far) { tk = 0; const a = boneW(S, 'R', 'hand'), ab = far.clone().sub(a), L2 = Math.max(.01, ab.lengthSq()); for (const e of aliveEnemies(S)) { const c = eCenter(e), u = clamp(c.clone().sub(a).dot(ab) / L2, 0, 1); if (a.clone().addScaledVector(ab, u).distanceTo(c) < 1.1 + eRad(e) * .5) { dmgTo(S, e, raw, tier, { knock: 1.1, col: '#00e05a', size: .7, shake: .25 }); spawnFx(S, 'flash', c, .2, '#00e05a', .7); } } }
  } });
}
/* لكمة دوم: انفجار طاقة خضرا عند التلامس + ضرر جانبي على اللي جنب الهدف */
function doomImpact(S, tg, heavy) {
  const c = eCenter(tg); spawnFx(S, 'flash', c, .28, '#00e05a', .7); bolt(S, boneW(S, 'R', 'hand'), c, '#00e05a', .18, .05);
  shockwave(S, c.clone().setY(S.ground), heavy ? 3.4 : 2.2, '#00e05a', .4, { dust: heavy ? 8 : 3 }); S.cam.shake = Math.max(S.cam.shake, heavy ? .7 : .4); sfx(S, 'boom');
  for (const e of aliveEnemies(S)) { if (e !== tg && Math.hypot(e.pos.x - tg.pos.x, e.pos.z - tg.pos.z) < (heavy ? 3.2 : 2.2)) dmgTo(S, e, heavy ? 80 : 45, 'mid', { knock: 2.6, col: '#00e05a' }); }
}
SKL.doom = {
  mid: { key: 'dm_gaunt', n: 'دفقة القفاز', ico: '🧤', cost: 30, cd: 5, pose: 'shoot', hit: .2, dur: 1.1, need: 'none', run(S) { doomBeam(S, .9, 40, 'mid', .2); } },
  s2: { key: 'dm_field', n: 'درع القوة', ico: '🛡️', cost: 30, cd: 11, pose: 'raise', hit: .1, dur: .6, need: 'none', run(S) { const H = S.hero; H.shieldT = S.t + 5; const b = new T.Mesh(_sphGeo, mat('#00c853', false, .28)); b.scale.setScalar(H.cfg.h * .8); S.scene.add(b); let tk = .5; addObj(S, { m: b, t: 0, life: 5, kind: 'watch', update(dt) { b.position.set(H.pos.x, H.pos.y + H.cfg.h * .5, H.pos.z); b.material.opacity = .26 + Math.sin(this.t * 9) * .07; tk += dt; if (tk >= .7) { tk = 0; const c = b.position.clone(); for (const e of aliveEnemies(S)) { if (c.distanceTo(eCenter(e)) < 3.8) { bolt(S, c, eCenter(e), '#00e05a', .3, .07); dmgTo(S, e, 45, 'mid', { knock: 3, col: '#00e05a', shake: .3 }); e.stunT = Math.max(e.stunT || 0, .5); } } } } }); sfx(S, 'boom'); flashMsg(S, '🛡 درع القوة — مفيش ضرر ٥ ثواني، وبيكهرب اللي يقرّب'); } },
  s3: { key: 'dm_shock', n: 'صاعقة الدرع', ico: '⚡', cost: 30, cd: 8, pose: 'smash', hit: .3, dur: .9, need: 'none', run(S) { const H = S.hero, c = H.pos.clone().setY(H.pos.y + 1.2); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; bolt(S, c, new V3(c.x + Math.cos(a) * 7, S.ground + .2, c.z + Math.sin(a) * 7), '#00e05a', .5, .09); } for (const e of aliveEnemies(S)) if (Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z) < 7.5) bolt(S, eCenter(e).add(new V3(0, 9, 0)), eCenter(e), '#00e05a', .5, .12); shockwave(S, H.pos.clone().setY(S.ground), 5, '#7dffb0', .35, { dust: 0 }); blast(S, H.pos.clone().setY(S.ground + .6), 7.5, '#00e05a', 240, 'mid', { stun: 2, knock: 4.5, shake: 1 }); sfx(S, 'boom'); } },
  ult: { key: 'dm_sorcery', n: 'سحر فون دووم', ico: '🔮', cost: 70, cd: 14, pose: 'raise', hit: .3, dur: 1.8, need: 'none', run(S) {
    const H = S.hero; sfx(S, 'boom'); S.cam.shake = 1; H.shieldT = Math.max(H.shieldT || 0, S.t + 2.4); flashMsg(S, '🔮 سحر فون دووم!');
    for (let i = 0; i < 3; i++) shockwave(S, H.pos.clone().setY(S.ground), 4 + i * 2.5, '#00c853', .5 + i * .2, { dust: 0 });
    [.25, .75, 1.25].forEach(at => later(S, at, () => { if (S.state !== 'play') return; for (const e of aliveEnemies(S)) { const c = eCenter(e), top = c.clone().add(new V3(0, 10, 0)); bolt(S, top, c, '#00e05a', .4, .16); bolt(S, top, c.clone().add(new V3(.6, -.8, .3)), '#00e05a', .35, .07); shockwave(S, c.clone().setY(S.ground), 2.6, '#00e05a', .45, { dust: 5 }); dmgTo(S, e, 85, 'ult', { knock: .6, col: '#00e05a', shake: .6 }); e.stunT = Math.max(e.stunT || 0, 1); } sfx(S, 'boom'); S.cam.shake = Math.max(S.cam.shake, .8); }));
    later(S, 1.75, () => { if (S.state !== 'play') return; shockwave(S, H.pos.clone().setY(S.ground), 10, '#7dffb0', .6, { dust: 0 }); blast(S, H.pos.clone().setY(S.ground + .8), 10, '#00c853', 220, 'ult', { knock: 6, stun: 1.6, shake: 1.2, dust: 18 }); });
  } }
};
SKL.thor = {
  mid: { key: 'th_hammer', n: 'رمية المطرقة', ico: '🔨', cost: 30, cd: 5, pose: 'shoot', hit: .25, dur: .65, need: 'none', run(S) { handBurst(S, '#8fd8ff', 1, 170); } },
  s2: { key: 'th_bolt', n: 'صاعقة', ico: '🌩️', cost: 30, cd: 6, pose: 'raise', hit: .3, dur: .8, need: 'none', run(S) { strikeFromSky(S, '#bfe9ff', 180, 16, 1); } },
  s3: { key: 'th_slam', n: 'ضربة الأرض', ico: '💫', cost: 30, cd: 7, pose: 'smash', hit: .3, dur: .9, need: 'none', run(S) { blast(S, S.hero.pos.clone().setY(S.ground + .5), 5, '#8fd8ff', 170, 'mid', { knock: 3.5, stun: .8, shake: .8 }); sfx(S, 'boom'); } },
  ult: { key: 'th_storm', n: 'عاصفة الرعد', ico: '⛈️', cost: 70, cd: 14, pose: 'raise', hit: .4, dur: 1.5, need: 'none', run(S) { strikeFromSky(S, '#bfe9ff', 230, 30, 6); later(S, .7, () => strikeFromSky(S, '#dff4ff', 60, 30, 6)); } }
};
/* الأبطال التاريخيون: نفس طقم الفارس (نسخة لكل بطل عشان اختيار المهارة ما يتشاركش) */
for (const k of ['qutuz', 'baybars', 'osman', 'alparslan', 'tariq', 'tashfin']) SKL[k] = Object.assign({}, SKL.salah);

/*ENDNEWHEROES*/
PH4._skTest = { SKL, useSkill };

/* =====================================================================
   v9: نظام الإصابات والدماء ثلاثي الأبعاد (نقل نظام WFX الكلاسيكي + تفوّق عليه)
   - الجرح يُرسَم داخل خامة جلد/ملابس الشخصية نفسها (مكان الإصابة الفعلي عبر راي كاست + UV)،
     فهو جزء من المجسّم ويتحرك معه إطارًا بإطار مع الحركة والدوران والسقوط والرمي (لا يطفو ولا يتأخر).
   - الجنود (مجسّمات بدائية): الجرح ملصق مرسوم يُلحَق بالعضو نفسه (ساق/ذراع/جذع) وليس بالمشهد.
   - رذاذ دم ثلاثي الأبعاد + قطرات + بقع أرضية + نزف يجف + أسلحة عالقة (سهم/باترانج/ورقة) + حروق/فجوات/تحطّم.
   - رمية للحائط + أثر ارتطام، ركبة ثم سقوط، ضربة حرجة بطيئة (X-ray)، نهايات الأبطال.
   ===================================================================== */
const GPAL = {
  red: { m: '#a80f1a', hi: '#e0434c', dk: '#5c0810', dry: '#3f070d' },
  purple: { m: '#7b32c4', hi: '#b070f0', dk: '#3d1670', dry: '#2a0f4d' },
  venom: { m: '#3a1f78', hi: '#6d4cb8', dk: '#170a38', dry: '#10062a' },
  dkp: { m: '#47208a', hi: '#7a4bc4', dk: '#1d0b40', dry: '#140730' },
  green: { m: '#1d6a1c', hi: '#52b03c', dk: '#0a3309', dry: '#072607' }
};
function goreMode() { try { const s = (typeof Settings !== 'undefined') ? Settings.get() : null; return (s && s.blood) || 'red'; } catch (e) { return 'red'; } }
function gpal(key) { const m = goreMode(); if (m === 'off') return null; if (key === 'hulk') return GPAL.green; if (key === 'venom') return GPAL.venom; if (key === 'thanos' || key === 'joker') return GPAL.dkp; return m === 'purple' ? GPAL.purple : GPAL.red; }
function GR(S) { return S.gore || (S.gore = { drops: [], stains: [], wounds: [], dirty: new Set(), n: 0, dm: new Map(), sm: new Map(), stuck: new Map() }); }
const _gSph = new T.SphereGeometry(1, 6, 5), _gCir = new T.CircleGeometry(1, 14);
function gDropMat(G, pal) { let m = G.dm.get(pal.m); if (!m) { m = new T.MeshStandardMaterial({ color: pal.m, roughness: .25, metalness: 0, emissive: pal.dk, emissiveIntensity: .25 }); G.dm.set(pal.m, m); } return m; }
function gStainMat(G, pal) { let m = G.sm.get(pal.m); if (!m) { m = new T.MeshBasicMaterial({ color: pal.dk, transparent: true, opacity: .88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); G.sm.set(pal.m, m); } return m; }

/* ---------- جسيمات الدم والقطرات وبقع الأرض ---------- */
function goreSpray(S, p, dir, n, pal, o) {
  if (!pal) return; o = o || {}; const G = GR(S); n = Math.min(n, 22); const sp = o.speed || 4.6;
  for (let i = 0; i < n; i++) {
    if (G.drops.length > 70) { const d = G.drops.shift(); S.scene.remove(d.m); }
    const m = new T.Mesh(_gSph, gDropMat(G, pal)); const r = rnd(.012, .034) * (o.sz || 1); m.scale.set(r, r, r); m.position.copy(p).add(new V3(rnd(-.04, .04), rnd(-.04, .04), rnd(-.04, .04)));
    const v = new V3(dir.x + rnd(-.7, .7), dir.y * .4 + rnd(-.1, .9), dir.z + rnd(-.7, .7)).normalize().multiplyScalar(rnd(.35, 1) * sp);
    S.scene.add(m); G.drops.push({ m, v, life: rnd(.6, 1.5), pal, r });
  }
}
function goreStain(S, x, y, z, r, pal) {
  if (!pal) return; const G = GR(S); if (G.stains.length > 36) { const s = G.stains.shift(); S.scene.remove(s); }
  const m = new T.Mesh(_gCir, gStainMat(G, pal)); m.rotation.x = -PI / 2; m.rotation.z = rnd(0, PI); m.scale.set(r, r * rnd(.55, 1), r); m.position.set(x, y + .012 + (G.n++ % 40) * .0004, z); S.scene.add(m); G.stains.push(m);
  const hl = new T.Mesh(_gCir, new T.MeshBasicMaterial({ color: pal.m, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); hl.scale.set(.62, .62, .62); hl.position.z = .001; m.add(hl);
}
function goreUpdate(S, dt) {
  const G = S.gore; if (!G) return;
  for (let i = G.drops.length - 1; i >= 0; i--) {
    const d = G.drops[i]; d.life -= dt; d.v.y -= 16 * dt; d.m.position.addScaledVector(d.v, dt);
    const gy = (d.gy != null ? d.gy : S.ground) + .02;
    if (d.m.position.y <= gy || d.life <= 0) { if (d.m.position.y <= gy + .1 && d.r > .016 && Math.random() < .7) goreStain(S, d.m.position.x, gy, d.m.position.z, d.r * rnd(3, 6), d.pal); S.scene.remove(d.m); G.drops.splice(i, 1); }
  }
  /* نزف الجروح: قطرات من مكان الجرح الحي (متتبَّع مع العظمة فيتبع الجسم) وتجف مع الوقت */
  for (let i = G.wounds.length - 1; i >= 0; i--) {
    const w = G.wounds[i]; w.age += dt; if (!w.bleed || !w.pal || w.age > 14 * w.bleed) continue;
    w.drip -= dt; if (w.drip <= 0) { w.drip = rnd(.35, .8) / Math.max(.3, w.bleed) * (1 + w.age * .12); const p = w.node ? w.node.localToWorld(w.local.clone()) : null; if (p && w.A.holder.visible) goreSpray(S, p, new V3(0, -1, 0), 1, w.pal, { speed: .6, sz: .8 }); }
  }
  if (G.dirty.size) { for (const c of G.dirty) c.tex.needsUpdate = true; G.dirty.clear(); }
}

/* ---------- خامة قابلة للرسم لكل مادة في الشخصية ---------- */
function skinCanvas(S, mat) {
  const G = GR(S); let c = mat.userData && mat.userData.__gc; if (c) return c;
  try {
    const old = mat.map; let W = 1024, H = 1024;
    if (old && old.image && old.image.width) { W = Math.min(2048, old.image.width); H = Math.min(2048, old.image.height); }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d'); if (!ctx) return null;
    if (old && old.image) ctx.drawImage(old.image, 0, 0, W, H); else { ctx.fillStyle = '#' + (mat.color ? mat.color.getHexString() : 'ffffff'); ctx.fillRect(0, 0, W, H); if (mat.color) mat.color.set(0xffffff); }
    const tex = new T.CanvasTexture(cv); if (old) { tex.flipY = old.flipY; tex.wrapS = old.wrapS; tex.wrapT = old.wrapT; tex.colorSpace = old.colorSpace; tex.channel = old.channel; tex.anisotropy = old.anisotropy; } else { tex.flipY = false; if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace; }
    mat.map = tex; mat.needsUpdate = true; c = { cv, ctx, tex, W, H, flipY: tex.flipY }; mat.userData = mat.userData || {}; mat.userData.__gc = c; return c;
  } catch (e) { return null; }
}

/* ---------- رسم الجرح (بالمتر): المحور +y يشير لأسفل العالم فتجري السيول نحو الأرض ---------- */
function paintWound(ctx, px, py, ppm, rot, w, pal) {
  const M = ppm, dk = pal ? pal.dk : '#2a1a1a', mid = pal ? pal.m : '#4a2a2a', hi = pal ? pal.hi : '#6a4a4a';
  ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
  const R = (w.r || .08) * M, k = w.kind;
  const blob = (r, a, c1, c2) => { const g = ctx.createRadialGradient(0, 0, r * .1, 0, 0, r); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .9, 0, 0, PI * 2); ctx.fill(); ctx.globalAlpha = 1; };
  const streak = (len, wd, x0) => { if (!pal) return; const g = ctx.createLinearGradient(0, 0, 0, len); g.addColorStop(0, mid); g.addColorStop(1, dk); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - wd, 0); ctx.lineTo(x0 + wd, 0); ctx.lineTo(x0 + wd * .55, len); ctx.lineTo(x0 - wd * .55, len); ctx.closePath(); ctx.globalAlpha = .9; ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = hi; ctx.fillRect(x0 - wd * .25, 0, wd * .3, len * .8); };
  if (k === 'bruise') { blob(R * 1.4, .55, 'rgba(96,52,120,.85)', 'rgba(60,30,60,0)'); blob(R * .8, .6, 'rgba(70,30,80,.9)', 'rgba(70,30,80,0)'); if (w.dent) { ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = Math.max(1, R * .08); ctx.beginPath(); ctx.arc(0, 0, R * .55, 0, PI * 2); ctx.stroke(); } if (w.frost) blob(R * 1.2, .5, 'rgba(190,230,255,.9)', 'rgba(190,230,255,0)'); }
  else if (k === 'scratch' || k === 'claw' || k === 'slash') {
    const n = w.n || (k === 'slash' ? 1 : 2), L = (w.len || .26) * M, sp = R * .55;
    for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * sp; ctx.save(); ctx.translate(off, 0); ctx.rotate(-.35 + i * .06); const wd = Math.max(1.2, (w.wd || .012) * M * (k === 'slash' ? 1.4 : 1)); ctx.strokeStyle = pal ? dk : 'rgba(40,20,20,.7)'; ctx.lineWidth = wd * 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -L / 2); ctx.lineTo(wd * .6, L / 2); ctx.stroke(); ctx.strokeStyle = pal ? mid : 'rgba(80,40,40,.7)'; ctx.lineWidth = wd * 1.1; ctx.stroke(); ctx.strokeStyle = pal ? hi : 'rgba(120,80,80,.5)'; ctx.lineWidth = wd * .35; ctx.beginPath(); ctx.moveTo(-wd * .2, -L * .4); ctx.lineTo(wd * .3, L * .2); ctx.stroke(); ctx.restore(); if (w.bleed > .4) { ctx.save(); ctx.translate(off, L * .32); streak(L * rnd(.5, 1.1), wd * .45, 0); ctx.restore(); } }
  }
  else if (k === 'bullet' || k === 'pierce') { blob(R * 1.3, .55, pal ? mid : 'rgba(60,30,30,.6)', 'rgba(60,30,30,0)'); ctx.fillStyle = '#0a0506'; ctx.beginPath(); ctx.arc(0, 0, Math.max(1.6, R * .32), 0, PI * 2); ctx.fill(); if (pal) { ctx.strokeStyle = pal.hi; ctx.lineWidth = Math.max(.8, R * .08); ctx.beginPath(); ctx.arc(0, 0, R * .5, .3, PI * 1.2); ctx.stroke(); streak(R * (w.deep ? 4.4 : 3), R * .26, 0); } }
  else if (k === 'burn' || k === 'hole') { blob(R * 1.5, .85, 'rgba(10,8,8,.95)', 'rgba(40,30,25,0)'); const g = ctx.createRadialGradient(0, 0, R * .55, 0, 0, R * 1.1); g.addColorStop(0, 'rgba(255,120,30,0)'); g.addColorStop(.7, 'rgba(255,110,30,.65)'); g.addColorStop(1, 'rgba(255,110,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.1, 0, PI * 2); ctx.fill(); if (k === 'hole') { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, R * .42, 0, PI * 2); ctx.fill(); } }
  else if (k === 'shatter') { blob(R * 1.3, .5, 'rgba(70,40,40,.8)', 'rgba(70,40,40,0)'); ctx.strokeStyle = 'rgba(10,6,6,.85)'; ctx.lineWidth = Math.max(1, R * .05); const n = w.cracks || 6; for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + rnd(-.2, .2), L2 = R * rnd(.9, 1.6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * L2 * .5 + rnd(-3, 3), Math.sin(a) * L2 * .5 + rnd(-3, 3)); ctx.lineTo(Math.cos(a) * L2, Math.sin(a) * L2); ctx.stroke(); } if (pal) { ctx.fillStyle = mid; ctx.globalAlpha = .7; ctx.beginPath(); ctx.arc(0, 0, R * .3, 0, PI * 2); ctx.fill(); ctx.globalAlpha = 1; } }
  else if (k === 'web') { ctx.strokeStyle = 'rgba(245,248,255,.92)'; ctx.lineWidth = Math.max(1, R * .05); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 1.5, Math.sin(a) * R * 1.5); ctx.stroke(); } for (let r = .4; r <= 1.5; r += .35) { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * PI * 2; const rr = R * r * (1 + (i % 2 ? -.08 : .05)); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); } }
  else if (k === 'tear') { ctx.fillStyle = w.skin || '#c99b73'; ctx.strokeStyle = 'rgba(20,12,10,.85)'; ctx.lineWidth = Math.max(1, R * .06); ctx.beginPath(); const n = 9; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, rr = R * (i % 2 ? .6 : 1.15) * rnd(.85, 1.1); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * .85); } ctx.closePath(); ctx.fill(); ctx.stroke(); if (pal && w.bleed) { ctx.fillStyle = mid; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(R * .1, R * .1, R * .35, 0, PI * 2); ctx.fill(); ctx.globalAlpha = 1; } }
  else if (k === 'scuff') { ctx.strokeStyle = 'rgba(40,36,30,.5)'; ctx.lineCap = 'round'; for (let i = 0; i < 5; i++) { ctx.lineWidth = Math.max(1, R * rnd(.04, .1)); ctx.beginPath(); const x0 = rnd(-R, R), y0 = rnd(-R, R); ctx.moveTo(x0, y0); ctx.lineTo(x0 + rnd(-R, R) * .8, y0 + rnd(-R, R) * .6); ctx.stroke(); } }
  ctx.restore();
}

/* ---------- تحديد نقطة الإصابة على سطح المجسّم ---------- */
const _gRay = new T.Raycaster(), _gA = new V3(), _gB = new V3(), _gC = new V3(), _gN = new V3(), _gE1 = new V3(), _gE2 = new V3();
function gRegion(A, ang, region) {
  const U = (A.cfg ? A.cfg.h : (A.h || 1.8)) / 1.8, h = (A.cfg ? A.cfg.h : (A.h || 1.8)), side = ang >= 0 ? 1 : -1;
  switch (region) { case 'head': return { y: h * .9, lat: 0 }; case 'chest': return { y: h * .72, lat: rnd(-.12, .12) * U }; case 'belly': return { y: h * .55, lat: rnd(-.1, .1) * U }; case 'arm': return { y: h * rnd(.58, .75), lat: side * .3 * U }; case 'thigh': return { y: h * .36, lat: side * .1 * U }; default: return { y: h * .2, lat: side * .09 * U }; }
}
function pickRegion(w) { const k = w.kind; if (w.region) return w.region; const r = Math.random(); if (k === 'bullet') return r < .12 ? 'head' : r < .75 ? 'chest' : r < .9 ? 'belly' : 'arm'; if (k === 'claw' || k === 'scratch' || k === 'slash') return r < .15 ? 'head' : r < .55 ? 'chest' : r < .8 ? 'arm' : 'belly'; return r < .1 ? 'head' : r < .45 ? 'chest' : r < .6 ? 'belly' : r < .8 ? 'arm' : r < .9 ? 'thigh' : 'shin'; }
function gSurface(A, fromPos, w) {
  A.holder.updateMatrixWorld(true);
  const hp = A.holder.position, dx = fromPos.x - hp.x, dz = fromPos.z - hp.z, L = Math.hypot(dx, dz) || 1, dir = new V3(dx / L, 0, dz / L);
  const meshes = []; const root = A.kind === 'glb' ? A.scene : A.holder; root.traverse(n => { if (n.isMesh && n.visible && n.material && !(n.userData && n.userData.__noGore)) { if (n.isSkinnedMesh) { n.boundingSphere = null; n.boundingBox = null; } meshes.push(n); } });
  for (let tries = 0; tries < 4; tries++) {
    const reg = tries === 3 ? 'chest' : pickRegion(w), P = gRegion(A, 0, reg), a2 = rnd(-.7, .7) * (tries ? 1.6 : 1), c = Math.cos(a2), s = Math.sin(a2);
    const d2 = new V3(dir.x * c - dir.z * s, 0, dir.x * s + dir.z * c), right = new V3(-d2.z, 0, d2.x);
    const C = new V3(hp.x, hp.y + P.y, hp.z).addScaledVector(right, P.lat), O = C.clone().addScaledVector(d2, 1.4); O.y += rnd(-.04, .04);
    _gRay.set(O, C.clone().sub(O).normalize()); _gRay.far = 2.2;
    const hits = _gRay.intersectObjects(meshes, false); if (hits.length) return hits[0];
  }
  return null;
}
function worldToUV(hit, wdir) {
  /* يحوّل اتجاه عالمي إلى اتجاه UV على المثلث + كثافة الخامة (وحدة uv لكل متر) */
  const m = hit.object, f = hit.face, uvA = m.geometry.attributes.uv; if (!uvA || !f) return null;
  const get = (i, t) => { if (m.isSkinnedMesh) { m.getVertexPosition(i, t); } else t.fromBufferAttribute(m.geometry.attributes.position, i); return t.applyMatrix4(m.matrixWorld); };
  get(f.a, _gA); get(f.b, _gB); get(f.c, _gC); _gE1.subVectors(_gB, _gA); _gE2.subVectors(_gC, _gA); _gN.crossVectors(_gE1, _gE2); const area = _gN.length() * .5; if (area < 1e-9) return null; _gN.normalize();
  const ua = uvA.getX(f.a), va = uvA.getY(f.a), ub = uvA.getX(f.b), vb = uvA.getY(f.b), uc = uvA.getX(f.c), vc = uvA.getY(f.c);
  const d1u = ub - ua, d1v = vb - va, d2u = uc - ua, d2v = vc - va, uvArea = Math.abs(d1u * d2v - d1v * d2u) * .5; if (uvArea < 1e-12) return null;
  const n2 = _gE1.clone().cross(_gE2), c2 = _gE2.clone().cross(_gN), c1 = _gN.clone().cross(_gE1);   /* أساس مقلوب */
  const det = _gE1.dot(c2); if (Math.abs(det) < 1e-12) return null;
  const al = wdir.dot(c2) / det, be = wdir.dot(c1) / det;
  return { du: al * d1u + be * d2u, dv: al * d1v + be * d2v, kuv: Math.sqrt(uvArea / area), n: _gN.clone() };
}

/* ---------- العظمة/العضو الأقرب لإلحاق الجرح (لتتبع النزف وللأسلحة العالقة) ---------- */
function gNode(A, p) {
  let best = null, bd = 1e9; const cand = [];
  if (A.kind === 'glb' && A.B) { const B = A.B; cand.push(B.pelvis, B.head); (B.spine || []).forEach(x => cand.push(x)); for (const sd of ['L', 'R']) for (const k of ['up', 'fore', 'thigh', 'calf']) cand.push(B[sd] && B[sd][k]); }
  else if (A.L) { cand.push(A.body); for (const k in A.L) cand.push(A.L[k]); }
  const q = new V3(); for (const n of cand) { if (!n) continue; n.getWorldPosition(q); const d = q.distanceToSquared(p); if (d < bd) { bd = d; best = n; } }
  return best || A.holder;
}

/* ---------- نقطة الدخول: إصابة جديدة ---------- */
function goreWound(S, A, fromPos, w, key) {
  if (!A || !A.holder || !A.holder.visible) return null; const G = GR(S); const pal = gpal(key || A.key);
  if (!pal && (w.kind === 'claw' || w.kind === 'scratch' || w.kind === 'slash' || w.kind === 'pierce' || w.kind === 'bullet')) { w = Object.assign({}, w, { bleed: 0 }); }
  const hit = gSurface(A, fromPos, w); if (!hit) return null;
  const P = hit.point.clone(), wd = new V3(0, -1, 0); let info = null;
  /* (1) جلد الشخصية نفسه: رسم داخل الخامة */
  if (A.kind === 'glb' && hit.object.isMesh) {
    const mesh = hit.object; const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]; const mt = mats[(hit.face && hit.face.materialIndex) || 0] || mats[0];
    const sc = mt && skinCanvas(S, mt); info = sc && hit.uv ? worldToUV(hit, wd) : null;
    if (sc && info && hit.uv) {
      const ppm = Math.sqrt(info.kuv * info.kuv * sc.W * sc.H), rot = Math.atan2(info.dv, info.du) - PI / 2;
      const px = hit.uv.x * sc.W, py = (sc.flipY ? (1 - hit.uv.y) : hit.uv.y) * sc.H;
      paintWound(sc.ctx, px, py, ppm, sc.flipY ? -rot : rot, w, pal); G.dirty.add(sc);
      if (w.tear) { const sk = A.key === 'hulk' ? '#3d7a30' : '#c99b73'; paintWound(sc.ctx, px + rnd(-.1, .1) * ppm, py + rnd(.05, .2) * ppm, ppm, rnd(0, 6), { kind: 'tear', r: .07, skin: sk, bleed: w.bleed }, pal); }
    } else info = null;
  }
  /* (2) المجسّمات البدائية (الجنود): ملصق مرسوم يُلحَق بالعضو نفسه فيتحرك معه */
  if (A.kind !== 'glb' || !info) {
    if (A.kind === 'glb' && hit.object.isSkinnedMesh) { /* لا UV: لا ملصق عائم */ }
    else {
      const obj = hit.object, r = (w.r || .08) * 1.9, N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N; const ctx = cv.getContext('2d');
      if (ctx) {
        paintWound(ctx, N / 2, N / 2, N / (2 * r), 0, w, pal);
        const tex = new T.CanvasTexture(cv); if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace; const dm = new T.Mesh(new T.PlaneGeometry(2 * r, 2 * r), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
        const nl = hit.face.normal.clone(); dm.position.copy(obj.worldToLocal(P.clone())).addScaledVector(nl, .006); dm.quaternion.setFromUnitVectors(new V3(0, 0, 1), nl);
        obj.add(dm); info = { decal: dm };
      }
    }
  }
  /* (3) رذاذ دم + مؤثرات حسب النوع */
  const away = P.clone().sub(fromPos).setY(0).normalize(); away.y = .25;
  if (pal && w.bleed > 0) goreSpray(S, P, away, Math.round(4 + w.bleed * 14 * (w.big || 1)), pal, { speed: 3 + w.bleed * 3 });
  if (w.smoke) for (let i = 0; i < 3; i++) puff(S, P.clone().add(new V3(rnd(-.05, .05), i * .1, rnd(-.05, .05))), '#3b3f48', .12, rnd(.7, 1.2), 2.4);
  if (w.kind === 'hole' || w.kind === 'burn') spawnFx(S, 'flash', P.clone(), .18, '#ffb04a', .3);
  const node = gNode(A, P), local = node.worldToLocal(P.clone());
  const rec = { A, node, local, bleed: w.bleed || 0, pal, kind: w.kind, age: 0, drip: rnd(.1, .4) }; G.wounds.push(rec); if (G.wounds.length > 60) G.wounds.shift();
  return { hit: P, rec };
}
PH4.gore = { wound: goreWound, spray: goreSpray, stain: goreStain, pal: gpal, mode: goreMode };

/* ---------- أسلحة عالقة (سهم/باترانج/ورقة/شظية) تُلحَق بالعظمة: تتحرك مع الجسم ---------- */
function goreStick(S, A, fromPos, item, key) {
  const hit = gSurface(A, fromPos, { kind: 'bullet' }); if (!hit) return null; const P = hit.point.clone(), node = gNode(A, P), G = GR(S);
  let list = G.stuck.get(A); if (!list) G.stuck.set(A, list = []); if (list.length >= 8) { const o = list.shift(); o.parent && o.parent.remove(o); }
  let m;
  if (item === 'arrow') { m = new T.Group(); const sh = new T.Mesh(new T.CylinderGeometry(.008, .008, .6, 5), new T.MeshStandardMaterial({ color: '#8a6a3a', roughness: .8 })); sh.rotation.x = PI / 2; sh.position.z = -.3; m.add(sh); const fl = new T.Mesh(new T.BoxGeometry(.05, .002, .1), new T.MeshStandardMaterial({ color: '#e7dfbf' })); fl.position.z = -.58; m.add(fl); const fl2 = fl.clone(); fl2.rotation.z = PI / 2; m.add(fl2); }
  else if (item === 'batarang') { m = new T.Mesh(new T.BoxGeometry(.2, .008, .09), new T.MeshStandardMaterial({ color: '#1a1d24', metalness: .7, roughness: .3 })); }
  else if (item === 'card') { m = new T.Mesh(new T.BoxGeometry(.07, .1, .003), new T.MeshStandardMaterial({ color: '#f4f4f4' })); }
  else { m = new T.Mesh(new T.ConeGeometry(.02, .12, 5), new T.MeshStandardMaterial({ color: '#9aa3ad', metalness: .8, roughness: .3 })); m.rotation.x = -PI / 2; }
  const n = hit.face && hit.face.normal ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new V3(0, 0, 1);
  m.position.copy(P); m.quaternion.setFromUnitVectors(new V3(0, 0, -1), n.clone().negate()); if (item === 'arrow') m.quaternion.setFromUnitVectors(new V3(0, 0, 1), n);
  S.scene.add(m); m.updateMatrixWorld(true); node.attach(m); list.push(m); return m;
}
PH4.gore.stick = goreStick;

/* ---------- تصنيف الإصابة حسب البطل والمهارة (نقل classify الكلاسيكي) ---------- */
function classifyHit(S, hk, o) {
  const sk = (S.curSkill && S.t - S.curSkill.t < 5) ? String(S.curSkill.key || '') : '', tier = o.tier || 'strike', ult = tier === 'ult', heavy = ult || tier === 'mid';
  const bruise = (r, x) => Object.assign({ kind: 'bruise', r: r || .1 }, x || {});
  switch (hk) {
    case 'spider': return /dome|bind|shot/.test(sk) ? { kind: 'web', r: .13 } : bruise(heavy ? .12 : .09);
    case 'flash': return /wave|cyclone/.test(sk) ? { kind: 'burn', r: .1 } : bruise(.1);
    case 'hulk': return (ult || /rock|leap/.test(sk)) ? { kind: 'claw', n: 3, len: .36, bleed: .6, tear: true, r: .1 } : bruise(heavy ? .17 : .12, { tear: heavy, bleed: heavy ? .25 : 0, dent: true });
    case 'superman': if (ult || /heat|sweep/.test(sk)) return { kind: 'hole', r: ult ? .16 : .12, smoke: 1 }; return bruise(.13, { dent: true });
    case 'ironman': if (/palms/.test(sk)) return { kind: 'hole', r: .09, smoke: 1 }; if (heavy) return { kind: 'burn', r: .12, smoke: 1 }; return bruise(.1, { dent: true });
    case 'batman': return /rang/.test(sk) ? { kind: 'stick', item: 'batarang', r: .04, bleed: .35 } : bruise(.1);
    case 'joker': if (/cards/.test(sk)) return { kind: 'stick', item: 'card', r: .04, bleed: .4 }; if (/box/.test(sk)) return { kind: 'burn', r: .12, smoke: 1 }; return { kind: 'scratch', n: 2, len: .22, bleed: .4, r: .08 };
    case 'venom': if (/lunge/.test(sk)) return { kind: 'pierce', bleed: .8, deep: true, r: .08 }; if (heavy) return { kind: 'claw', n: 3, len: .3, bleed: .6, r: .1 }; return bruise(.1);
    case 'goblin': return { kind: 'burn', r: .13, smoke: 1, tear: true };
    case 'thanos': if (/snap|orb/.test(sk) || ult) return { kind: 'burn', r: .13, smoke: 1 }; return bruise(heavy ? .16 : .12, { dent: true });
    case 'salah': if (/arrows/.test(sk)) return { kind: 'stick', item: 'arrow', r: .05, bleed: .5 }; if (/combo|cav|shield/.test(sk) || heavy) return { kind: 'slash', len: heavy ? .5 : .38, wd: .014, bleed: heavy ? .9 : .6, deep: true, r: .1 }; return bruise(.1);
    case 'mehmed': if (/cannon|barrage/.test(sk) || ult) return { kind: 'hole', r: ult ? .17 : .13, smoke: 1, bleed: .5 }; return { kind: 'shatter', r: heavy ? .2 : .15, cracks: heavy ? 8 : 6, bleed: .45, deep: true };
  }
  return bruise(.1);
}
const STRIKE_SCRATCH = .12;     /* احتمال خدش دموي في اللكمات العادية */
function goreOnEnemyHit(S, e, dmg, o) {
  try {
    const hk = heroKey(S), H = S.hero, tier = o.tier || 'strike'; if (!e.A || !e.A.holder) return;
    const bigK = tier === 'ult' ? 1.5 : tier === 'mid' ? 1.1 : (dmg >= 100 ? .8 : .6);
    let w = classifyHit(S, hk, o); if (tier === 'strike' && w.kind === 'bruise' && Math.random() < STRIKE_SCRATCH) w = { kind: 'scratch', n: 1, len: .2, bleed: .35, r: .07 };
    w = Object.assign({}, w, { big: bigK }); const at = H.pos.clone();
    if (w.kind === 'stick') { goreStick(S, e.A, at, w.item, e.A.key); goreWound(S, e.A, at, { kind: 'pierce', r: .04, bleed: w.bleed, deep: true }, e.A.key); }
    else goreWound(S, e.A, at, w, e.A.key);
    /* جرح ثانٍ للضربات القوية + بقعة دم أرضية */
    if (tier !== 'strike' && Math.random() < .6) goreWound(S, e.A, at, Object.assign({}, w, { kind: w.kind === 'stick' ? 'bruise' : w.kind, big: .7 }), e.A.key);
    const pal = gpal(e.A.key); if (pal && (w.bleed || 0) > 0) goreStain(S, e.pos.x + rnd(-.5, .5), S.ground, e.pos.z + rnd(-.5, .5), rnd(.12, .25) * bigK, pal);
    /* تمزق الهدوم/اتساخ بالتدريج + إرهاق عند ضعف الصحة */
    const r = e.hp / Math.max(1, e.hpMax || e.hp + dmg); if (!e.boss) { if (r < .3 && !e._exh) { e._exh = 1; } } else if (r < .3 && !e._exh) { e._exh = 1; floatText(S, 'العدو منهك', 'miss'); }
    if (e.hp <= 0 && /hole|burn|pierce/.test(w.kind) && !e.boss) e._kneel = 1;
  } catch (err) { if (!PH4._gErr) { PH4._gErr = 1; console.warn('gore', err); } }
}
function goreOnHeroHit(S, e) {
  try {
    const H = S.hero, D = e.D || {}; let w;
    if (D.kind === 'gun') w = { kind: 'bullet', r: .05, bleed: .5, big: 1 };
    else if (D.wp === 'knife') w = { kind: 'scratch', n: 1, len: .24, bleed: .5, r: .08 };
    else if (D.wp === 'bat' || D.leader) w = { kind: 'bruise', r: .14, dent: true };
    else w = e.boss ? { kind: 'claw', n: 2, len: .3, bleed: .5, r: .09 } : { kind: 'bruise', r: .1 };
    if (e.boss && D.kind === 'melee') w = { kind: 'bruise', r: .15, dent: true, bleed: .3 };
    goreWound(S, H.A, e.pos, w, H.A.key);
  } catch (err) { if (!PH4._gErr) { PH4._gErr = 1; console.warn('gore', err); } }
}
PH4.gore.onEnemyHit = goreOnEnemyHit; PH4.gore.onHeroHit = goreOnHeroHit;

/* ---------- رمية للحائط + أثر الارتطام ---------- */
const _crackTex = (() => { try { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128); const g = x.createRadialGradient(0, 0, 8, 0, 0, 120); g.addColorStop(0, 'rgba(20,14,12,.9)'); g.addColorStop(.6, 'rgba(40,30,26,.45)'); g.addColorStop(1, 'rgba(40,30,26,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 120, 0, PI * 2); x.fill(); x.strokeStyle = 'rgba(10,8,8,.9)'; x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + Math.random() * .3; x.lineWidth = 2 + Math.random() * 3; x.beginPath(); x.moveTo(0, 0); let px = 0, py = 0; for (let s = 0; s < 4; s++) { px += Math.cos(a + (Math.random() - .5) * .6) * 28; py += Math.sin(a + (Math.random() - .5) * .6) * 28; x.lineTo(px, py); } x.stroke(); } const t = new T.CanvasTexture(c); return t; } catch (e) { return null; } })();
function wallImpact(S, e, wallPos, normal) {
  const g = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: _crackTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); g.position.set(wallPos.x, Math.max(S.ground + 1.4, e.pos.y + 1.4), wallPos.z).addScaledVector(normal, .06); g.quaternion.setFromUnitVectors(new V3(0, 0, 1), normal); S.scene.add(g);
  const G = GR(S); G.walls = G.walls || []; G.walls.push(g); if (G.walls.length > 12) { const o = G.walls.shift(); S.scene.remove(o); }
  shockwave(S, new V3(wallPos.x, S.ground, wallPos.z), 3.2, '#cdbfa6', .5, { dust: 14, cracks: 0 }); S.cam.shake = Math.max(S.cam.shake, 1.1); sfx(S, 'boom'); spawnFx(S, 'flash', new V3(wallPos.x, e.pos.y + 1.3, wallPos.z), .22, '#ffffff', 1.1);
  const pal = gpal(e.A.key); if (pal) goreSpray(S, new V3(e.pos.x, e.pos.y + 1.2, e.pos.z), normal.clone().setY(.2), 16, pal, { speed: 5, sz: 1.2 });
  goreWound(S, e.A, new V3(e.pos.x - normal.x, e.pos.y, e.pos.z - normal.z).add(normal.clone().multiplyScalar(2)), { kind: 'bruise', r: .18, dent: true, big: 1 }, e.A.key);
}
function goreThrow(S, e, dist, dirv) {
  if (e.boss && !e._canThrow) return; e.thr = { vx: dirv.x * dist * 2.4, vz: dirv.z * dist * 2.4, t: 0, dur: .55 + dist * .03, wall: false, y0: e.pos.y }; if (window.__PH4_CLIPS) { e.A.p.ko = { t: 0, id: 'lt_sword_and_shield_death' }; e.stunT = Math.max(e.stunT || 0, 5); } e.stunT = Math.max(e.stunT || 0, 1.4 + dist * .05); e.windup = null;
  puff(S, new V3(e.pos.x, S.ground + .2, e.pos.z), '#cdbfa6', .5, .8, 2.6);
}
function goreThrowUpdate(S, e, dt) {
  const t = e.thr; if (!t) return false; t.t += dt; const k = t.t / t.dur; if (k >= 1) { e.pos.y = t.y0 || e.pos.y; e.thr = null; e.A.p.air = 0; return false; }
  const B = S.B, nx = e.pos.x + t.vx * dt * (1 - k * .6), nz = e.pos.z + t.vz * dt * (1 - k * .6); let hitWall = null;
  if (nx < B.x0) hitWall = { x: B.x0, z: nz, n: new V3(1, 0, 0) }; else if (nx > B.x1) hitWall = { x: B.x1, z: nz, n: new V3(-1, 0, 0) }; else if (nz < B.z0) hitWall = { x: nx, z: B.z0, n: new V3(0, 0, 1) }; else if (nz > B.z1) hitWall = { x: nx, z: B.z1, n: new V3(0, 0, -1) };
  e.pos.x = clamp(nx, B.x0, B.x1); e.pos.z = clamp(nz, B.z0, B.z1);
  e.pos.y = (t.y0 || 0) + Math.sin(clamp(k, 0, 1) * PI) * .9; e.A.p.act = null; e.A.p.air = 0; e.yaw = Math.atan2(-t.vx, -t.vz) + PI;
  if (Math.random() < dt * 30) { const pal = gpal(e.A.key); if (pal) goreSpray(S, new V3(e.pos.x, e.pos.y + 1.1, e.pos.z), new V3(-t.vx, 0, -t.vz).normalize(), 2, pal, { speed: 2 }); }
  if (hitWall && !t.wall) { t.wall = true; wallImpact(S, e, hitWall, hitWall.n); t.vx = t.vz = 0; t.t = Math.max(t.t, t.dur * .6); damageEnemy(S, e, Math.round(e.boss ? 20 : 40), { knock: 0, shake: .8, size: .9, col: '#ffffff', sound: 'boom', tier: 'strike', noGore: true }); }
  return true;
}
PH4.gore.throwEnemy = goreThrow; PH4.gore.throwUpdate = goreThrowUpdate;
const THROWERS = { hulk: 1, superman: 1, thanos: 1 };
const LAUNCH = { hulk: 1, superman: 1, ironman: 1 };   /* لكمة هؤلاء تطيّر الخصم ≥ 20 م */
function goreMaybeThrow(S, e, o) { const hk = heroKey(S); if (e.hp <= 0 || o.noGore) return; const tier = o.tier || 'strike'; if (LAUNCH[hk] && tier === 'strike' && !e.boss) { const H0 = S.hero, ddx = e.pos.x - H0.pos.x, ddz = e.pos.z - H0.pos.z, LL = Math.hypot(ddx, ddz) || 1; goreThrow(S, e, 17, { x: ddx / LL, z: ddz / LL }); return; } if (!THROWERS[hk]) return; if (tier === 'ult' || (tier === 'mid' && (S.curSkill && S.t - S.curSkill.t < 3 && /double|punch|dash|land|slam/.test(S.curSkill.key)))) { const H = S.hero, dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, L = Math.hypot(dx, dz) || 1; goreThrow(S, e, tier === 'ult' ? 11 : 8, { x: dx / L, z: dz / L }); } }

/* ---------- ضربة حرجة بطيئة (X-ray كلاسيكية): تركيز + 3 إصابات + ختام ---------- */
function goreXray(S, targets) {
  if (S.slow && S.slow.t > 0) return; S.slow = { t: 1.15, k: .26 }; const root = S.root; let ov = root.querySelector('#ph4xray'); if (!ov) { ov = document.createElement('div'); ov.id = 'ph4xray'; ov.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:6;background:radial-gradient(circle,rgba(0,0,0,0) 38%,rgba(0,0,0,.72) 100%);opacity:0;transition:opacity .15s'; root.appendChild(ov); }
  ov.style.opacity = 1; setTimeout(() => { try { ov.style.opacity = 0; } catch (e) { } }, 1250);
  const t0 = targets && targets[0]; for (let i = 0; i < 3; i++) setTimeout(() => { try { if (PH4.session() !== S) return; S.cam.shake = Math.max(S.cam.shake, .9 + i * .3); S.flashT = .55; if (t0 && t0.A && t0.A.holder.visible) { const c = new V3(t0.pos.x, t0.pos.y + 1.2, t0.pos.z); spawnFx(S, 'flash', c, .2, i === 2 ? '#ffffff' : '#ffd27a', 1 + i * .5); goreWound(S, t0.A, S.hero.pos, { kind: ['bruise', 'shatter', 'bruise'][i], r: .16 + i * .03, cracks: 8, bleed: .5, big: 1.4, dent: true }, t0.A.key); sfx(S, 'hit'); } } catch (e) { } }, 230 + i * 330);
}
PH4.gore.xray = goreXray;

/* ---------- نهايات الأبطال عند القضاء على الزعيم ---------- */
function gFade(A, k) { A.holder.traverse(n => { if (n.isMesh && n.material) { const ms = Array.isArray(n.material) ? n.material : [n.material]; for (const m of ms) { if (!m.transparent) { m.transparent = true; m.needsUpdate = true; } m.opacity = clamp(1 - k, 0, 1); m.depthWrite = k < .2; } } }); }
function goreFinisher(S, e) {
  const hk = heroKey(S), A = e.A, c = () => new V3(e.pos.x, e.pos.y + 1.2, e.pos.z), pal = gpal(A.key); let dur = 0;
  S.cam.lock = null; S.slow = { t: 2.2, k: .45 };
  const anim = (len, fn) => addObj(S, { m: new T.Group(), t: 0, life: len, kind: 'fin', update(dt) { this.t += dt; fn(this.t / len, dt); } });
  if (hk === 'thanos') {              /* غبار */
    dur = 2.6; floatText(S, 'فناء…', 'ult'); const dust = []; for (let i = 0; i < 70; i++) { const m = new T.Mesh(_gSph, new T.MeshBasicMaterial({ color: ['#5a4a6a', '#8a7a9a', '#c9b88a'][i % 3], transparent: true, opacity: .9, depthWrite: false })); m.scale.setScalar(rnd(.02, .05)); m.position.set(e.pos.x + rnd(-.3, .3), e.pos.y + rnd(0, 2), e.pos.z + rnd(-.3, .3)); S.scene.add(m); dust.push({ m, v: new V3(rnd(.2, 1.2), rnd(.3, 1.2), rnd(-.5, .5)), d: rnd(0, .8) }); }
    anim(dur, (k, dt) => { gFade(A, clamp((k - .1) * 1.4, 0, 1)); for (const p of dust) { if (k > p.d * .5) { p.m.position.addScaledVector(p.v, dt); p.m.material.opacity = clamp(1 - (k - .3), 0, .9); } } if (k > .99) dust.forEach(p => S.scene.remove(p.m)); });
  } else if (hk === 'spider') {       /* شرنقة شبكة */
    dur = 2.4; floatText(S, 'شرنقة!', 'ult'); const co = new T.Mesh(_gSph, new T.MeshStandardMaterial({ color: '#f2f5fa', roughness: .9, transparent: true, opacity: .96 })); co.scale.set(.05, .05, .05); co.position.copy(c()); S.scene.add(co); wrapEnemy(S, e, 1.8);
    anim(dur, (k) => { const g = sstep(k / .5); co.scale.set(.55 * g, 1.05 * g, .55 * g); co.position.y = e.pos.y + 1.1 + sstep((k - .55) / .4) * 1.3; gFade(A, clamp(k * 2.2, 0, 1)); if (k > .99) S.scene.remove(co); });
  } else if (hk === 'venom') {        /* يلتهمه */
    dur = 2.4; floatText(S, 'التهام!', 'ult'); for (let i = 0; i < 5; i++) strand(S, () => new V3(e.pos.x + Math.cos(i * 1.26) * 3, S.ground, e.pos.z + Math.sin(i * 1.26) * 3), () => c(), '#120a26', 1.8, .09, {});
    anim(dur, (k, dt) => { const s = 1 - sstep(k / .85); A.holder.scale.setScalar(Math.max(.02, s)); if (Math.random() < .5) puff(S, c().add(new V3(rnd(-.3, .3), rnd(-.5, .5), rnd(-.3, .3))), '#170a38', .22, .9, 2); if (k > .99) A.holder.visible = false; });
  } else if (hk === 'hulk') {         /* سحق */
    dur = 2.2; floatText(S, 'سحق!', 'ult'); shockwave(S, new V3(e.pos.x, S.ground, e.pos.z), 5.5, '#bfb08a', .7, { dust: 24, cracks: 12 }); S.cam.shake = 1.6; sfx(S, 'boom'); if (pal) { goreSpray(S, c(), new V3(0, 1, 0), 22, pal, { speed: 6, sz: 1.6 }); goreStain(S, e.pos.x, S.ground, e.pos.z, 1.5, pal); }
    anim(dur, (k) => { const f = sstep(k / .12); A.holder.scale.set(1 + .5 * f, 1 - .88 * f, 1 + .5 * f); });
  } else {                            /* نهاية عامة: رمية وسقوط وبركة دم */
    dur = 2; const H = S.hero, dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, L = Math.hypot(dx, dz) || 1; e._canThrow = true; goreThrow(S, e, 6, { x: dx / L, z: dz / L }); if (pal) { goreSpray(S, c(), new V3(dx / L, .4, dz / L), 18, pal, { speed: 5, sz: 1.4 }); anim(dur, (k) => { if (k > .5 && !e._pool) { e._pool = 1; goreStain(S, e.pos.x, S.ground, e.pos.z, 1.1, pal); } }); }
  }
  return dur;
}
PH4.gore.finisher = goreFinisher;

})();
