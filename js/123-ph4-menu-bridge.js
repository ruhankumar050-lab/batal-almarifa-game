/* ===== بطل المعرفة 4.0 — ربط وضع «المغامرة ثلاثية الأبعاد» بقوائم اللعبة ===== */
(function () {
  'use strict';
  const C = () => window.__core, UI = window.PH3UI, PH4 = window.PH4; if (!UI || !PH4 || !PH4.start) return;
  const esc = s => C().esc(s);
  const CAMS = [['shoulder', 'منظور الكتف (الافتراضي)'], ['third', 'الشخص الثالث'], ['first', 'الشخص الأول']];
  const st = () => { const a = C().app; return a.adv || (a.adv = { map: 'stadium', hero: 'spider', cam: 'shoulder' }); };
  const hasGLB = k => { try { return !!(PH4.files[k] || (window.__GLB_B64 && window.__GLB_B64[k])); } catch (e) { return false; } };
  const mapReady = id => !!(PH4.files['map_' + id] || document.getElementById('batal-map-' + id));
  const heroes = () => Object.keys(PH4.HERO).filter(k => hasGLB((PH4.HERO[k] || {}).src || k));
  /* أقسام شخصيات المصارعة */
  const DUEL_CATS = [
    ['marvel', 'مارفل ودي سي', ['spider', 'black', 'ironman', 'thor', 'hulk', 'doom', 'thanos', 'venom', 'goblin', 'superman', 'batman', 'flash', 'joker']],
    ['anime', 'الأنمي', ['goku', 'vegeta']],
    ['history', 'التاريخية', ['salah', 'qutuz', 'baybars', 'mehmed', 'osman', 'alparslan', 'tariq', 'tashfin']]];
  const MAPINFO = {
    stadium: { d: 'ملعب كرة قدم ضخم بجمهوره وهتافه. القصة: الجوكر يقتحم النهائي ويطلق النار في الهواء، فيهرب اللاعبون والجماهير… وتبدأ مهمة إنقاذ الملعب.' },
    geonosis: { d: 'ساحة صحراوية قديمة محاطة بالصخور. القصة: فينوم يحتلها ويجمع أتباعه في الساحة.' },
    arena: { d: 'حلبة قتال قديمة. القصة: جرين جوبلين يحكم الحلبة ويتحدّى كل بطل.' }
  };

  function renderAdv() {
    const c = C(), app = c.app, s = st(), K = window.KnowledgeGame; if (!c.requireProfile()) return;
    const hs = heroes(); if (!hs.includes(s.hero)) s.hero = hs[0] || 'spider'; const n = app.scopeConfig && app.advScope ? app.scopeConfig.questions.length : 0;
    const maps = Object.values(PH4.MAPS);
    const mapCard = m => { const ok = mapReady(m.id); return `<button class="adv-card ${s.map === m.id ? 'on' : ''}" type="button" data-action="adv-map" data-id="${m.id}" ${ok ? '' : 'disabled'}><span class="adv-ico">${m.ico}</span><b>${esc(m.n)}</b><small>${esc((MAPINFO[m.id] || {}).d || '')}</small>${ok ? '' : '<em>قريبًا</em>'}</button>`; };
    const heroOpts = hs.map(k => `<option value="${k}" ${k === s.hero ? 'selected' : ''}>${esc(PH4.HERO[k].n)}</option>`).join('');
    const hc = PH4.HERO[s.hero] || {};
    c.content(c.backBar('المغامرة ثلاثية الأبعاد') + `<main class="page-wrap"><div class="section-intro"><span class="kicker">تحكم يدوي كامل · قصة في كل خريطة</span><h1>المغامرة ثلاثية الأبعاد</h1><p>تتحرّك ببطلك داخل بيئة حقيقية، وتواجه الأشرار واحدًا بعد الآخر. كل عدو يطاردك والمؤقت يجري: أجب صح فيضربه بطلك، وأخطئ فيضربك هو.</p></div>` +
      (app.notice ? `<div class="notice">${esc(app.notice)}</div>` : '') +
      `<div class="adv-grid">${maps.map(mapCard).join('')}</div>
<div class="panel adv-panel"><label>بطلك <select id="advHero">${heroOpts}</select></label><p class="muted" id="advAb">${hc.ico || ''} ${esc(hc.mvN || 'قدرة')}</p>
<label id="advMidL">المهارة المتوسطة <select id="advMid">${(PH4.midOptions ? PH4.midOptions(s.hero) : []).map((o, i) => `<option value="${i}" ${(+s.mid || 0) === i ? 'selected' : ''}>${o.ico} ${esc(o.n)}${i ? ' (فنون قتالية FBX)' : ' (الأصلية)'}</option>`).join('')}</select></label>
<div class="adv-cams" role="group" aria-label="منظور الكاميرا">${CAMS.map(([id, t]) => `<button type="button" class="adv-chip ${s.cam === id ? 'on' : ''}" data-action="adv-cam" data-id="${id}" aria-pressed="${s.cam === id}">${esc(t)}</button>`).join('')}</div>
<p>أسئلة المغامرة: ${n ? `<b>${n} سؤالًا</b> من الدروس التي اخترتها فقط.` : 'اختر درسًا واحدًا على الأقل ليبدأ القتال.'}</p>
<details class="adv-help" id="advMotion"><summary>معاينة حركات البطل (المشي، الجري، الهجوم، السقوط، النهوض…)</summary><div id="advMotionBody"></div></details>
<details class="adv-help"><summary>التحكم</summary><p>حاسوب: <b>WASD</b> حركة · <b>الفأرة</b> (اسحب) لتدوير الكاميرا · <b>Space</b> قفز · <b>Shift</b> جري أسرع · <b>F</b> قدرة البطل · <b>C</b> تغيير المنظور · <b>1–4</b> الإجابة · <b>X</b> هبوط أثناء الطيران.<br>هاتف: عصا الحركة، اسحب على الشاشة لتدوير الكاميرا، وأزرار القفز والقدرة.</p></details>
<div class="button-row">${c.btn('تغيير الدروس', 'adv-scope', 'btn btn-outline')}${c.btn('ابدأ المغامرة', 'adv-go', 'btn btn-gold btn-large')}${c.btn('رجوع لمركز الأوضاع', 'hub', 'btn btn-outline')}</div></div></main>`);
    const sel = document.getElementById('advHero'), ab = document.getElementById('advAb');
    const mo = document.getElementById('advMotion'), mb = document.getElementById('advMotionBody'); if (mo) mo.addEventListener('toggle', () => { if (mo.open) motionPreview(mb, s.hero); else if (mb.__mp) { mb.__mp.stop(); mb.__mp = null; mb.innerHTML = ''; } });
    const ms = document.getElementById('advMid'); if (ms) ms.addEventListener('change', () => { s.mid = +ms.value || 0; });
    sel.addEventListener('change', () => { s.hero = sel.value; s.mid = 0; { const m2 = document.getElementById('advMid'); if (m2) m2.innerHTML = (PH4.midOptions ? PH4.midOptions(s.hero) : []).map((o, i) => `<option value="${i}">${o.ico} ${esc(o.n)}${i ? ' (فنون قتالية FBX)' : ' (الأصلية)'}</option>`).join(''); } if (mo && mo.open) motionPreview(mb, s.hero); const h = PH4.HERO[s.hero]; ab.textContent = (h.ico || '') + ' ' + (h.mvN || 'قدرة'); });
  }


  /* ===== معاينة حركات البطل قبل المباراة (عرض حي على المجسّم نفسه) ===== */
  function motionPreview(host, key) {
    const T = window.THREE, cfg = PH4.HERO[key]; if (!T || !cfg) return;
    if (!document.getElementById('mpcss')) { const st = document.createElement('style'); st.id = 'mpcss'; st.textContent = '.mp-wrap{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start;margin-top:10px}.mp-cv{width:min(300px,100%);height:auto;aspect-ratio:300/340;border-radius:14px;background:radial-gradient(circle at 50% 30%,#2b3a55,#0c1220);touch-action:none;cursor:grab}.mp-side{flex:1;min-width:200px}.mp-btns{display:flex;flex-wrap:wrap;gap:6px}.mp-btns .adv-chip{padding:7px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.07);color:inherit;font:inherit;cursor:pointer}.mp-btns .adv-chip.on{background:#ffd166;color:#1a1a1a;border-color:#ffd166}.mp-btns small{opacity:.7;font-size:.7em;margin-inline-start:3px}.mp-info{margin-top:10px}'; document.head.appendChild(st); }
    if (host.__mp) { host.__mp.stop(); host.__mp = null; }
    host.innerHTML = '<div class="mp-wrap"><canvas class="mp-cv" width="300" height="340"></canvas><div class="mp-side"><div class="mp-btns" role="group" aria-label="حركات البطل"></div><p class="muted mp-info">جارٍ تحميل المجسّم…</p></div></div>';
    const cv = host.querySelector('canvas'), btns = host.querySelector('.mp-btns'), info = host.querySelector('.mp-info');
    const CI = PH4.clipInfo || {}, set = CI.SETS && CI.SETS[CI.HEROSET && CI.HEROSET[key]] || {};
    const clipHas = a => !!(window.__PH4_CLIPS && set[a]);
    const acts = [['walk', 'المشي', 0], ['run', 'الجري', 0], ['punch', 'لكمة', clipHas('punch')], ['kick', 'ركلة', clipHas('kick')]];
    if (cfg.kitMid) acts.push(['mid', cfg.kitMid.n || 'مهارة', 0]); if (cfg.kitUlt) acts.push(['ult', cfg.kitUlt.n || 'قاضية', 0]);
    if (cfg.mv === 'fly') acts.push(['fly', 'الطيران', 0]); if (cfg.mv === 'climb') acts.push(['climb', 'التسلق', 0]);
    acts.push(['dodge', 'المراوغة', !!window.__PH4_CLIPS], ['fall', 'سقوط ثم نهوض', !!window.__PH4_CLIPS], ['die', 'هزيمة (أنواع متنوعة)', !!window.__PH4_CLIPS], ['cheer', 'وضع الانتصار', 0]);
    let cur = 'run', alive = true, raf = 0, A = null, R = null, last = 0, tt = 0, dieN = 0, yaw = 0.5;
    btns.innerHTML = acts.map(a => `<button type="button" class="adv-chip ${a[0] === cur ? 'on' : ''}" data-mp="${a[0]}" data-fbx="${a[2] ? 1 : 0}">${esc(a[1])}${a[2] ? ' <small>FBX</small>' : ''}</button>`).join('');
    const setInfo = () => { const a = acts.find(x => x[0] === cur); info.textContent = (a ? a[1] : '') + ' — ' + (a && a[2] ? 'حركة مستوردة من ملفات FBX (Retargeting على هيكل هذا البطل).' : 'حركة خاصة بنمط هذا البطل.') + ' اسحب المجسّم لتدويره.'; };
    btns.addEventListener('click', ev => { const b = ev.target.closest('[data-mp]'); if (!b) return; cur = b.dataset.mp; tt = 0; btns.querySelectorAll('.adv-chip').forEach(x => x.classList.toggle('on', x === b)); if (A) { const p = A.p; p.act = null; p.spd = 0; p.dead = 0; p.ko = null; p.dge = 0; p.cheer = 0; p.flyK = 0; p.climbK = 0; p.air = 0; p.deathV = null; p._cw = 0; } setInfo(); });
    let drag = null; cv.addEventListener('pointerdown', e => { drag = e.clientX; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (drag != null) { yaw += (e.clientX - drag) * .01; drag = e.clientX; } }); cv.addEventListener('pointerup', () => { drag = null; });
    const stop = () => { alive = false; cancelAnimationFrame(raf); try { R && R.dispose(); } catch (e) { } };
    host.__mp = { stop };
    PH4.loadHero(key).then(a => {
      if (!alive || !cv.isConnected) { return; }
      A = a; R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(300, 340, false);
      const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0x445566, 1.15)); const dl = new T.DirectionalLight(0xffffff, 1.6); dl.position.set(2, 4, 3); sc.add(dl);
      const gr = new T.Mesh(new T.CircleGeometry(1.6, 32), new T.MeshStandardMaterial({ color: 0x2c3a2c, roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.y = .005; sc.add(gr);
      sc.add(A.holder); A.holder.position.set(0, 0, 0); const h = cfg.h || 1.8; const cam = new T.PerspectiveCamera(32, 300 / 340, .1, 50); cam.position.set(0, h * .62, h * 2.6); cam.lookAt(0, h * .48, 0);
      setInfo(); const loop = (now) => {
        if (!alive) return; if (!cv.isConnected) { stop(); return; } raf = requestAnimationFrame(loop);
        const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; tt += dt; const p = A.p; A.holder.rotation.y = yaw;
        const cyc = (period, fn) => { const u = (tt % period) / period; fn(u); };
        switch (cur) {
          case 'walk': p.spd = .5; p.ph += dt * 6.5; break;
          case 'run': p.spd = 1.2; p.ph += dt * 11; break;
          case 'punch': case 'kick': case 'mid': case 'ult': cyc(1.6, u => { const pose = cur === 'punch' ? 'punch' : cur === 'kick' ? 'kick' : (cur === 'mid' ? cfg.kitMid : cfg.kitUlt).pose || 'smash'; p.act = u < .55 ? pose : null; p.actT = clamp01(u / .5); }); break;
          case 'fly': p.flyK = 1; p.spd = 1; p.ph += dt * 6; p.air = 1; break;
          case 'climb': p.climbK = 1; p.spd = 1; p.ph += dt * 6; break;
          case 'dodge': cyc(1.4, u => { if (u < .02 || !p.dge) { if (u < .1 && !(p.dge > 0)) { p.dge = .42; p.dgeN = .42; } } }); break;
          case 'fall': if (!p.ko) { if (tt > 1.0) { p.ko = { t: 0, id: 'lt_sword_and_shield_death' }; tt = 0; } } break;
          case 'die': if (tt < 2.2) { p.dead = tt / 2.2; if (p.deathV == null) p.deathV = dieN; } else if (tt > 3.4) { tt = 0; p.dead = 0; p.deathV = null; dieN = (dieN + 1) % 5; p._cw = 0; } break;
          case 'cheer': p.cheer = 1; break;
        }
        if (A.p.air === 1 && cur !== 'fly') A.p.air = 0;
        PH4.applyPose(A); R.render(sc, cam);
      }; raf = requestAnimationFrame(loop);
    }).catch(e => { info.textContent = 'تعذّر تحميل المجسّم للمعاينة.'; });
  }
  const clamp01 = x => Math.max(0, Math.min(1, x));

  function launch() {
    const c = C(), app = c.app, s = st(); const rows = (app.advScope && app.scopeConfig && app.scopeConfig.questions) || [];
    if (!rows.length) { app.notice = 'اختر درسًا واحدًا على الأقل؛ لن يُستخدم بنك الصف كاملًا بديلًا.'; renderAdv(); return; }
    app.notice = ''; const root = document.getElementById('v3-app'); root && root.classList.add('v3-hidden');
    PH4.start({ map: s.map, hero: s.hero, mid: s.mid || 0, cam: s.cam, rows: rows.filter(r => r && r.type === 'mcq' && Array.isArray(r.options) && r.options.length >= 2), onExit: res => { root && root.classList.remove('v3-hidden'); app.screen = 'adv-hub'; app.notice = res ? (res.win ? 'انتصرت في المغامرة! الدقة ' + res.acc + '%.' : 'انتهت الجولة. الدقة ' + res.acc + '%.') : ''; try { c.render(); } catch (e) { } window.scrollTo(0, 0); } }).then(S => { if (S && S.state === 'failed') { root && root.classList.remove('v3-hidden'); } });
  }

  /* ===== شاشة إعداد النزال (المصارعة الرومانية) — لا قتال قبل الاختيار ===== */
  const DUEL_DIFFS = [
    ['easy', 'سهل', 'صحتك وطاقتك عالية · الخصم أضعف ونادرًا ما يستخدم قدراته'],
    ['medium', 'متوسط', 'الخصم بيستخدم أغلب قدراته'],
    ['hard', 'صعب', 'الخصم بيستخدم كل قدراته وورا بعض']];
  const duelCfg = () => { const a = C().app; return a.duelCfg || (a.duelCfg = { diff: null, hero: null, team: null, mates: [], count: null }); };
  function duelCSS() {
    if (document.getElementById('duel-css')) return;
    const s = document.createElement('style'); s.id = 'duel-css';
    s.textContent = `.duel-wrap{max-width:760px;margin:0 auto;padding:0 10px 26px}` +
      `.duel-step{background:linear-gradient(160deg,rgba(20,30,64,.92),rgba(36,24,66,.9));border:1px solid rgba(160,190,255,.25);border-radius:18px;padding:12px;margin:12px 0}` +
      `.duel-step h3{margin:0 0 9px;font-size:17px;color:#ffd166;display:flex;gap:8px;align-items:center}` +
      `.duel-step h3 i{font-style:normal;width:24px;height:24px;border-radius:50%;background:#ffd166;color:#201400;font-weight:900;font-size:14px;display:flex;align-items:center;justify-content:center;flex:0 0 auto}` +
      `.duel-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(108px,1fr));gap:8px}` +
      `.duel-opt{min-height:58px;padding:8px 10px;border-radius:14px;border:1.5px solid rgba(160,190,255,.35);background:rgba(14,20,40,.75);color:#eaf0ff;font:inherit;font-size:14px;font-weight:800;cursor:pointer;text-align:center;line-height:1.35;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}` +
      `.duel-opt small{font-size:11px;font-weight:500;opacity:.78;line-height:1.35}` +
      `.duel-opt.on{border-color:#ffd166;background:linear-gradient(135deg,#ffd166,#ff9f5b);color:#201400}` +
      `.duel-opt.on small{opacity:.85;color:#201400}` +
      `.duel-hero{min-height:64px;font-size:13px}.duel-hero b{font-size:14px}` +
      `.duel-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 9px}.duel-tab{min-height:46px;border-radius:12px;border:1.5px solid rgba(160,190,255,.35);background:rgba(14,20,40,.75);color:#eaf0ff;font:inherit;font-size:13px;font-weight:800;cursor:pointer;padding:4px}.duel-tab small{opacity:.7}.duel-tab.on{background:#7aa2ff;border-color:#7aa2ff;color:#0b1230}` +
      `.duel-start{width:100%;min-height:58px;margin-top:14px;border-radius:16px;border:0;font:inherit;font-size:19px;font-weight:900;background:linear-gradient(135deg,#3ee08f,#8cf56b);color:#06210f;cursor:pointer;padding:8px}` +
      `.duel-start[disabled]{background:#2b3350;color:#9aa5c4;cursor:not-allowed;font-size:15px;font-weight:700}` +
      `.duel-hint{margin:8px 0 0;font-size:13px;color:#ffb86b;text-align:center}` +
      `@media (max-width:420px){.duel-opts{grid-template-columns:repeat(2,1fr)}.duel-step{padding:10px;border-radius:16px}.duel-step h3{font-size:16px}.duel-opt{min-height:56px;font-size:13.5px}}`;
    document.head.appendChild(s);
  }
  function renderDuelSetup() {
    const c = C(), app = c.app; if (!c.requireProfile()) return;
    duelCSS();
    const cfg = duelCfg(), hs = heroes();
    if (cfg.hero && !hs.includes(cfg.hero)) cfg.hero = null;
    const missing = [];
    if (!cfg.diff) missing.push('الصعوبة');
    if (!cfg.hero) missing.push('بطلّك');
    if (!cfg.team) missing.push('لوحدك ولا مع فريق');
    if (cfg.team === 'team' && !cfg.mates.length) missing.push('مين معاك');
    if (!cfg.count) missing.push('عدد الخصوم');
    const opt = (action, id, label, sub, on) => `<button class="duel-opt${on ? ' on' : ''}" type="button" data-action="${action}" data-id="${id}">${label}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
    const heroBtn = k => `<button class="duel-opt duel-hero${cfg.hero === k ? ' on' : ''}" type="button" data-action="duel-hero" data-id="${k}"><b>${esc((PH4.HERO[k] || {}).n || k)}</b></button>`;
    const mateBtn = k => `<button class="duel-opt duel-hero${cfg.mates.includes(k) ? ' on' : ''}" type="button" data-action="duel-mate" data-id="${k}"><b>${esc((PH4.HERO[k] || {}).n || k)}</b></button>`;
    const ready = !missing.length;
    const catOf = k => (DUEL_CATS.find(c => c[2].includes(k)) || DUEL_CATS[0])[0];
    if (!cfg.cat) cfg.cat = cfg.hero ? catOf(cfg.hero) : 'marvel';
    if (!cfg.mateCat) cfg.mateCat = cfg.cat;
    const inCat = id => (DUEL_CATS.find(c => c[0] === id) || DUEL_CATS[0])[2].filter(k => hs.includes(k));
    const tabs = (action, cur) => `<div class="duel-tabs" role="group" aria-label="أقسام الشخصيات">${DUEL_CATS.map(c => `<button type="button" class="duel-tab${c[0] === cur ? ' on' : ''}" data-action="${action}" data-id="${c[0]}" aria-pressed="${c[0] === cur}">${c[1]} <small>${inCat(c[0]).length}</small></button>`).join('')}</div>`;
    const sum = ready ? `<p class="duel-hint" style="color:#8cf56b">جاهز — ${DUEL_DIFFS.find(d => d[0] === cfg.diff)[1]} · ${esc((PH4.HERO[cfg.hero] || {}).n || '')} · ${cfg.team === 'team' ? 'مع فريق (' + cfg.mates.length + ')' : 'لوحدك'} · ${cfg.count} في الحلبة</p>` : '';
    c.content(c.backBar('المصارعة الرومانية') + `<main class="page-wrap"><div class="duel-wrap">
<div class="section-intro"><span class="kicker">إعداد النزال</span><h1>المصارعة الرومانية</h1><p>اختار كل حاجة الأول — القتال مش هيبدأ قبل كده.</p></div>
<div class="duel-step"><h3><i>١</i> الصعوبة</h3><div class="duel-opts">${DUEL_DIFFS.map(d => opt('duel-diff', d[0], d[1], d[2], cfg.diff === d[0])).join('')}</div></div>
<div class="duel-step"><h3><i>٢</i> بطلّك</h3>${tabs('duel-cat', cfg.cat)}<div class="duel-opts">${inCat(cfg.cat).map(heroBtn).join('')}</div></div>
<div class="duel-step"><h3><i>٣</i> لوحدك ولا مع فريق</h3><div class="duel-opts">${opt('duel-team', 'solo', 'لوحدي', 'أنت ضد الخصوم', cfg.team === 'solo')}${opt('duel-team', 'team', 'مع فريق', 'زملاء يقاتلوا معاك', cfg.team === 'team')}</div>${cfg.team === 'team' ? `<p style="margin:10px 0 6px;font-size:13px;color:#c9d3ea">اختار مين يقاتل معاك (لحد ٢):</p>${tabs('duel-matecat', cfg.mateCat)}<div class="duel-opts">${inCat(cfg.mateCat).filter(k => k !== cfg.hero).map(mateBtn).join('')}</div>${cfg.mates.length ? `<p class="duel-hint" style="color:#8cf56b">معاك: ${cfg.mates.map(k => esc(PH4.HERO[k].n)).join(' · ')}</p>` : ''}` : ''}</div>
<div class="duel-step"><h3><i>٤</i> عدد الخصوم</h3><div class="duel-opts">${[1, 2, 3, 4, 5].map(n => opt('duel-count', String(n), n + ' خصم', n === 1 ? 'واحد واحد' : n + ' مع بعض', cfg.count === n)).join('')}</div><p class="duel-hint">الخصوم الجداد يظهروا بعد ما تقضي على اللي في الحلبة كلهم</p></div>
<button class="duel-start" id="duelStart" type="button" data-action="duel-start" ${ready ? '' : 'disabled'}>${ready ? 'ابدأ النزال 🔥' : 'اختار: ' + missing.join(' · ')}</button>
${sum}<p style="margin-top:14px;font-size:11px;opacity:.6;text-align:center" dir="ltr">Doctor Doom 3D model: "Big Doom" by Little Cammie (Sketchfab), CC-BY-4.0</p></div></main>`);
  }
  function launchDuel() {
    const c = C(), app = c.app, cfg = duelCfg();
    if (!cfg.diff || !cfg.hero || !cfg.team || !cfg.count || (cfg.team === 'team' && !cfg.mates.length)) return false;
    const pool = heroes().filter(k => DUEL_CATS.some(c => c[2].includes(k)) && k !== cfg.hero && !(cfg.team === 'team' && cfg.mates.includes(k)));
    /* العدد المختار = اللي في الحلبة في نفس الوقت، والموجة الجاية تظهر بعد ما الموجة كلها تقع */
    const enemies = pool.slice().sort(() => Math.random() - .5);
    let rows = []; try { const V = (window.__core && window.__core.V3) || window.V3_QUESTION_GRADE || null; const only = c.chosenSet(); const qs = (V && V.questions) || []; rows = qs.filter(q => q && (!only.size || only.has(q.lessonId || q.lesson)) && Array.isArray(q.options) && q.options.length >= 2).map(q => ({ prompt: q.prompt, options: q.options, answerKey: q.answerKey, explanation: q.explanation, lesson: q.lesson, lessonId: q.lessonId, unit: q.unit, id: q.id, subject: q.subject, grade: q.grade })); } catch (e) { rows = []; }
    const root = document.getElementById('v3-app'); root && root.classList.add('v3-hidden');
    PH4.start({ map: 'arena', hero: cfg.hero, cam: 'shoulder', rows: rows, duel: { enemies, difficulty: cfg.diff, sequential: true, count: +cfg.count || 1, mates: cfg.team === 'team' ? cfg.mates.slice() : [] }, onExit: res => { root && root.classList.remove('v3-hidden'); app.screen = 'duel-setup'; app.notice = res ? (res.win ? 'كسبت النزال!' : 'خسرت النزال — جرّب تاني.') : ''; try { c.render(); } catch (e) { } window.scrollTo(0, 0); } });
    return true;
  }
  const oR = UI.render; UI.render = function (screen) { if (screen === 'duel-setup') { renderDuelSetup(); return true; } if (screen === 'adv-hub') { renderAdv(); return true; } return oR ? oR.apply(this, arguments) : false; };
  const oA = UI.action; UI.action = function (a, t) {
    const c = C(), app = c && c.app;
    switch (a) {
      case 'hub-duel': if (!c.requireProfile()) return true; {   /* مفيش قتال قبل الاختيار: نفتح شاشة الإعداد بإعدادات فاضية */
        app.duelCfg = { diff: null, hero: null, team: null, mates: [], count: null };
        app.screen = 'duel-setup'; app.stack = ['hub']; renderDuelSetup(); window.scrollTo(0, 0);
        return true;
      }
      case 'duel-diff': duelCfg().diff = t.dataset.id; renderDuelSetup(); return true;
      case 'duel-cat': duelCfg().cat = t.dataset.id; renderDuelSetup(); return true;
      case 'duel-matecat': duelCfg().mateCat = t.dataset.id; renderDuelSetup(); return true;
      case 'duel-hero': { const g = duelCfg(); g.hero = t.dataset.id; g.mates = (g.mates || []).filter(k => k !== g.hero); renderDuelSetup(); return true; }
      case 'duel-team': { const g = duelCfg(); g.team = t.dataset.id; if (g.team === 'solo') g.mates = []; renderDuelSetup(); return true; }
      case 'duel-mate': { const g = duelCfg(), k = t.dataset.id; g.mates = g.mates || []; if (g.mates.includes(k)) g.mates = g.mates.filter(x => x !== k); else if (g.mates.length < 2) g.mates.push(k); renderDuelSetup(); return true; }
      case 'duel-count': { const g = duelCfg(); g.count = +t.dataset.id; renderDuelSetup(); return true; }
      case 'duel-start': launchDuel(); return true;
      case 'hub-adv': if (!c.requireProfile()) return true; app.hubPreset = { mode: 'adv' }; app.advScope = c.applyChosen(); app.screen = 'adv-hub'; app.stack = ['hub']; renderAdv(); return true;
      case 'adv-map': st().map = t.dataset.id; renderAdv(); return true;
      case 'adv-cam': st().cam = t.dataset.id; renderAdv(); return true;
      case 'adv-scope': { const h = document.getElementById('advHero'); if (h) st().hero = h.value; app.notice = ''; app.screen = 'pick-lessons'; c.render(); return true; }
      case 'adv-go': { const h = document.getElementById('advHero'); if (h) st().hero = h.value; launch(); return true; }
      case 'solo-summary':
        if (app.hubPreset && app.hubPreset.mode === 'adv') {
          const scope = c.makeScope('solo', app.soloLessons);
          if (!scope.questions.length) { app.notice = 'اختر درسًا واحدًا على الأقل؛ لن يُستخدم بنك الصف كاملًا بديلًا.'; c.render(); return true; }
          app.scopeConfig = scope; app.advScope = true; app.notice = 'تم تحديد ' + scope.questions.length + ' سؤالًا للمغامرة.'; app.screen = 'adv-hub'; renderAdv(); return true;
        }
        break;
    }
    return oA ? oA.apply(this, arguments) : false;
  };
  /* بطاقة في مركز الأوضاع */
  try { const M = window.PH3_TEST && window.PH3_TEST.MODES; if (M && !M.some(m => m.id === 'adv')) M.splice(1, 0, { id: 'adv', ic: '🎬', n: 'المغامرة ثلاثية الأبعاد', d: 'قصة داخل ملعب حقيقي: تتحكم ببطلك يدويًا وتواجه الأشرار بالأسئلة، من منظور الكتف أو الشخص الأول أو الثالث.', who: 'لاعب واحد', how: 'اختر الخريطة والبطل والدروس.', st: 'ready', act: 'hub-adv' }); } catch (e) { }
  const css = document.createElement('style'); css.textContent = `
.adv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin:14px 0}
.adv-card{position:relative;display:flex;flex-direction:column;gap:6px;text-align:start;padding:16px;border-radius:18px;border:1px solid rgba(160,190,255,.25);background:linear-gradient(160deg,rgba(20,30,64,.9),rgba(40,24,72,.85));color:#fff;cursor:pointer;min-height:170px;font:inherit;transition:transform .18s,box-shadow .25s,border-color .25s}
.adv-card:hover:not(:disabled){transform:translateY(-3px);box-shadow:0 10px 28px rgba(110,140,255,.35);border-color:#8fb0ff}.adv-card:active:not(:disabled){transform:scale(.98)}
.adv-card.on{border-color:#ffd166;box-shadow:0 0 0 2px rgba(255,209,102,.45),0 10px 28px rgba(255,170,60,.25)}.adv-card:disabled{opacity:.5;cursor:not-allowed}
.adv-card .adv-ico{font-size:34px}.adv-card b{font-size:18px;color:#ffd166}.adv-card small{color:#c9d3ea;line-height:1.7}.adv-card em{font-style:normal;color:#ffb86b;font-size:12px;font-weight:800}
.adv-cams{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.adv-chip{min-height:42px;padding:0 16px;border-radius:99px;border:1px solid rgba(160,190,255,.35);background:rgba(20,30,64,.8);color:#fff;font:inherit;cursor:pointer;transition:background .2s,transform .12s}
.adv-chip:hover{background:rgba(70,90,170,.8)}.adv-chip:active{transform:scale(.96)}.adv-chip.on{background:linear-gradient(135deg,#ffd166,#ff9f5b);color:#201400;font-weight:900;border-color:transparent}
.adv-help{margin:8px 0;color:#c9d3ea;line-height:1.8}.adv-help summary{cursor:pointer;color:#ffd166}`; document.head.appendChild(css);
  window.PH4_UI = { renderAdv, launch };
})();
