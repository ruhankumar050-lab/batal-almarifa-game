/* ===== بطل المعرفة 4.0 — مواجهة الحلبة ثلاثية الأبعاد (الوضع الجماعي) =====
   يُستدعى بدل KnowledgeGame.Arena.start حين يختار اللاعبون «الساحة ثلاثية الأبعاد». نفس قواعد الحلبة:
   تقليدي: سؤال للمهاجم + سؤال للمدافع (صح/خطأ → ضرر 12، ارتداد 12، صد، أو ضرر متبادل 10)
   مباشر: سؤال للمهاجم فقط (صح → يضرب الخصم، خطأ → ضربة مرتدة). */
(function () {
  'use strict';
  const T = window.THREE, PH4 = window.PH4; if (!T || !PH4 || !PH4._css) return;
  const V3 = T.Vector3, { clamp, lerp, sstep } = PH4.util, PI = Math.PI, AU = PH4.audio, esc = PH4._esc;
  const $ = (s, r) => (r || document).querySelector(s);
  const DMG = 12, MUT = 10, HP0 = 60, QTIME = 25;
  const TEAMC = ['#4ea8ff', '#ff8a5b'];
  const PAL = ['#ffd166', '#6ee7b7', '#a78bfa', '#f472b6', '#38bdf8', '#fb923c', '#a3e635', '#f87171', '#22d3ee', '#e879f9'];
  const ang = (a, b, k) => { let d = ((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; return a + d * k; };

  const CSS = `
body.ph4-on #baAudioRoot{display:none!important}
#ph4 .d-top{position:absolute;top:8px;inset-inline:8px;display:flex;gap:8px;align-items:flex-start;justify-content:space-between;pointer-events:none}
#ph4 .d-turn{pointer-events:auto;text-align:center;flex:1;max-width:520px;margin-inline:auto;font-size:15px;line-height:1.5}
#ph4 .d-turn b{color:#ffd166}
#ph4 .d-tags{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#ph4 .d-tag{position:absolute;transform:translate(-50%,-100%);min-width:84px;text-align:center;font-size:12px;font-weight:800;text-shadow:0 1px 6px #000;white-space:nowrap}
#ph4 .d-tag .d-bar{height:6px;border-radius:6px;background:rgba(255,255,255,.2);overflow:hidden;margin-top:3px}
#ph4 .d-tag .d-bar i{display:block;height:100%;background:linear-gradient(90deg,#3ee08f,#8cf56b);transition:width .3s}
#ph4 .d-tag.dead{opacity:.35}#ph4 .d-tag.me{filter:drop-shadow(0 0 8px #ffd166)}
#ph4 .d-panel{position:absolute;top:84px;left:50%;transform:translateX(-50%);width:min(680px,calc(100vw - 20px));pointer-events:auto;display:none}
#ph4 .d-pick{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:8px}
#ph4 .d-pb{min-height:46px;padding:0 16px;border-radius:14px;border:1px solid rgba(160,190,255,.4);background:rgba(30,44,90,.8);color:#fff;font:inherit;font-size:15px;font-weight:800;cursor:pointer;transition:transform .12s,box-shadow .2s,border-color .2s}
#ph4 .d-pb:hover{border-color:#ffd166;box-shadow:0 0 16px rgba(255,209,102,.45)}#ph4 .d-pb:active{transform:scale(.96)}
#ph4 .d-who{font-size:13px;color:#ffd166;font-weight:800;margin-bottom:4px}
#ph4 .d-sc{position:absolute;bottom:10px;inset-inline:10px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;pointer-events:none}
#ph4 .d-sc span{background:rgba(14,20,40,.75);border:1px solid rgba(160,190,255,.25);border-radius:99px;padding:3px 10px;font-size:12px}
#ph4 .d-hand{text-align:center;padding:18px 10px}#ph4 .d-hand h3{margin:0 0 6px;font-size:19px}
`;

  if (!document.getElementById('ph4-dcss')) { const s = document.createElement('style'); s.id = 'ph4-dcss'; s.textContent = CSS; document.head.appendChild(s); }
  PH4.startDuel = async function (opts) {
    if (PH4.session()) PH4.stop(true);
    PH4._css(); if (!document.getElementById('ph4-dcss')) { const s = document.createElement('style'); s.id = 'ph4-dcss'; s.textContent = CSS; document.head.appendChild(s); }
    AU.on = !(window.localStorage && localStorage.getItem('ph4_mute') === '1');
    const map = PH4.MAPS[opts.map || 'geonosis']; const root = document.createElement('div'); root.id = 'ph4';
    root.innerHTML = `<canvas class="ph4c"></canvas><div class="ph4-flash" id="ph4fl"></div><div class="d-tags" id="dtags"></div>
<div class="ph4-hud"><div class="d-top"><div class="ph4-card d-turn" id="dturn"></div><div class="ph4-btns" style="pointer-events:auto"><button class="ph4-b" id="ph4snd" title="الصوت">🔊</button><button class="ph4-b" id="ph4ex" title="إنهاء">✖</button></div></div>
<div class="d-panel" id="dpanel"><div class="ph4-card" id="dcard"></div></div><div class="d-sc" id="dsc"></div><div id="ph4cap"></div></div>`;
    document.body.appendChild(root); document.body.classList.add('ph4-on'); { const a = document.getElementById('v3-app'); a && a.classList.add('v3-hidden'); }
    const rows = (opts.cards || []).filter(c => c && Array.isArray(c.a) && c.a.length >= 2 && (c.type || 'mcq') === 'mcq').map(c => ({ prompt: c.q, options: c.a, answerKey: c.c, explanation: c.e || '', lesson: c.lesson || c.u || '', unit: c.unit || c.u || '' }));
    const S = { duel: true, opts, map, root, state: 'loading', t: 0, rows, order: [], ptr: 0, P: [], fx: [], log: [], round: 0, turn: -1, style: opts.style === 'direct' ? 'direct' : 'classic', mode: opts.mode === 'teams' ? 'teams' : 'free', cam: { a: 0, mode: 'orbit' }, cdt: 0, listeners: [], acc: 0 };
    PH4._setS(S); const cap = $('#ph4cap', root); cap.textContent = 'جارٍ تجهيز الساحة…'; cap.classList.add('on');
    try {
      const canvas = $('canvas.ph4c', root); const tier = (window.BQ && typeof BQ.tier === 'number') ? BQ.tier : 1; S.tier = tier;
      S.renderer = new T.WebGLRenderer({ canvas, antialias: tier >= 2, powerPreference: 'high-performance', alpha: false });
      S.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.matchMedia && matchMedia('(pointer:coarse)').matches ? 1.25 : tier <= 0 ? 1 : (tier >= 2 ? 2 : 1.5))); S.renderer.outputColorSpace = T.SRGBColorSpace; S.renderer.toneMapping = T.ACESFilmicToneMapping; S.renderer.toneMappingExposure = 1.05;
      S.scene = new T.Scene(); S.camera = new T.PerspectiveCamera(58, 16 / 9, .15, 900); S.scene.add(S.camera); S.scene.fog = new T.Fog(map.fog, map.fogD[0], map.fogD[1]);
      const sky = new T.Mesh(new T.SphereGeometry(420, 24, 16), new T.MeshBasicMaterial({ map: PH4._skyTexture(map.sky), side: T.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -10; S.sky = sky; S.scene.add(sky);
      PH4._setupLights(S.scene, map.story.mood);
      const g = await PH4._loadMapGLB(map.id); S.mapObj = g.scene; S.scene.add(S.mapObj); S.mapObj.updateMatrixWorld(true); await PH4.layoutMap(S); try { PH4._optimize && PH4._optimize(S); } catch (e) { }
      const n = opts.players.length, R = clamp(map.walk * (map.id === 'arena' ? .6 : .38) + n * .35, 4, 12); S.R = R;
      for (let i = 0; i < n; i++) {
        const pl = opts.players[i], a = i / n * PI * 2; let A = null;
        try { if (PH4.HERO[pl.hero]) A = await PH4.loadHero(pl.hero); } catch (e) { A = null; }
        const col = pl.team >= 0 ? TEAMC[pl.team % 2] : (pl.color || PAL[i % PAL.length]);
        if (!A) A = PH4.makePuppet({ h: 1.78, shirt: col, pants: '#25252c', hair: '#2b1b10' });
        const x = Math.sin(a) * R, z = Math.cos(a) * R; A.holder.position.set(x, S.ground, z); S.scene.add(A.holder);
        const ring = new T.Mesh(new T.RingGeometry(.75, .95, 40), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -PI / 2; ring.position.set(x, S.ground + .04, z); S.scene.add(ring);
        const cfg = PH4.HERO[pl.hero] || {};
        const tag = document.createElement('div'); tag.className = 'd-tag'; tag.innerHTML = `<span style="color:${col}">${esc(pl.name)}</span><div class="d-bar"><i></i></div>`; $('#dtags', root).appendChild(tag);
        S.P.push({ i, pl, A, cfg, col, home: new V3(x, S.ground, z), pos: A.holder.position, yaw: Math.atan2(-x, -z), hp: HP0, hpMax: HP0, pts: 0, c: 0, w: 0, team: pl.team == null ? -1 : pl.team, ring, tag, atk: cfg.atk || 'punch', dead: 0 });
        A.holder.rotation.y = Math.atan2(-x, -z);
      }
    } catch (e) { console.warn('PH4 duel failed', e); cap.textContent = 'تعذر تشغيل الساحة ثلاثية الأبعاد على هذا الجهاز: ' + (e && e.message || e); S.state = 'failed'; setTimeout(() => { PH4.stop(true); opts.onFail && opts.onFail(e); }, 2500); return S; }
    cap.classList.remove('on'); bindD(S); resizeD(S); nextTurn(S); S.last = performance.now();
    if (opts.manual) return S;
    S._minDt = 15.2; S.raf = requestAnimationFrame(function loop(now) { if (PH4.session() !== S || S.ended) return; if (!window.__NOOPT && S.nextT != null && now < S.nextT - 3) { S.raf = requestAnimationFrame(loop); return; } S.nextT = Math.max((S.nextT == null ? now : S.nextT) + 16.667, now + 4.667); const rd = now - S.last, dt = Math.min(.05, rd / 1000); S.last = now; if (S._govTick && !document.hidden) S._govTick(rd); try { PH4.step(dt); } catch (e) { console.warn(e); } S.raf = requestAnimationFrame(loop); });
    return S;
  };

  function bindD(S) {
    const root = S.root, L = S.listeners; const on = (t, e, f) => { t.addEventListener(e, f); L.push([t, e, f]); };
    on(window, 'resize', () => resizeD(S)); on(window, 'keydown', ev => { if (PH4.session() !== S) return; if (/^Digit[1-4]$/.test(ev.code)) PH4.duelAnswer(+ev.code.slice(5) - 1); });
    $('#ph4snd', root).onclick = () => { AU.on = !AU.on; try { localStorage.setItem('ph4_mute', AU.on ? '0' : '1'); } catch (e) { } $('#ph4snd', root).textContent = AU.on ? '🔊' : '🔇'; };
    $('#ph4ex', root).onclick = () => { if (S.state === 'end') return; S.paused = true; if (confirm('إنهاء المباراة الآن؟ ستُحتسب النتيجة الحالية.')) finish(S, 'أُنهيت المباراة يدويًا'); else S.paused = false; };
  }
  function resizeD(S) { const w = S.root.clientWidth || innerWidth, h = S.root.clientHeight || innerHeight; S.renderer.setSize(w, h, false); S.camera.aspect = w / h; S.camera.fov = w / h < 1 ? 72 : 58; S.camera.updateProjectionMatrix(); }

  /* ---------------- الأدوار ---------------- */
  const alive = S => S.P.filter(p => p.hp > 0);
  const foes = (S, a) => alive(S).filter(p => p !== a && (a.team < 0 || p.team !== a.team));
  function over(S) { const al = alive(S); if (al.length <= 1) return true; if (S.mode === 'teams') return new Set(al.map(p => p.team)).size <= 1; return false; }
  function nextTurn(S) {
    if (over(S)) { finish(S, ''); return; }
    const n = S.P.length; let k = S.turn; do { k = (k + 1) % n; } while (S.P[k].hp <= 0); S.turn = k; S.round++; S.A = S.P[k]; S.T = null; S.state = 'pick'; S.ph = 0;
    const f = foes(S, S.A); if (!f.length) { finish(S, ''); return; }
    showPick(S);
  }
  function rowNext(S) {
    if (!S.rows.length) return { prompt: 'لا توجد أسئلة في النطاق.', options: ['حسنًا', 'تخطي'], answerKey: 0, explanation: '' };
    if (S.ptr >= S.order.length) { S.order = S.rows.map((_, i) => i); for (let i = S.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [S.order[i], S.order[j]] = [S.order[j], S.order[i]]; } S.ptr = 0; }
    return S.rows[S.order[S.ptr++]];
  }
  function turnBanner(S, extra) { const A = S.A; $('#dturn', S.root).innerHTML = `الجولة ${S.round} · دور <b style="color:${A.col}">${esc(A.pl.name)}</b>${A.team >= 0 ? ' (الفريق ' + (A.team + 1) + ')' : ''}${extra ? '<br><small>' + extra + '</small>' : ''}`; }
  function panel(S, html) { const p = $('#dpanel', S.root); p.style.display = html ? 'block' : 'none'; if (html) $('#dcard', S.root).innerHTML = html; }
  function showPick(S) {
    turnBanner(S, S.style === 'direct' ? 'الهجوم المباشر — سؤال واحد للمهاجم' : 'المواجهة التقليدية — سؤال للمهاجم وسؤال للمدافع');
    const f = foes(S, S.A);
    panel(S, `<div class="d-who">${esc(S.A.pl.name)}: اختر من تهاجم</div><div class="d-pick">${f.map(p => `<button class="d-pb" type="button" data-i="${p.i}" style="border-color:${p.col}">${esc(p.pl.name)} · ${p.hp}❤</button>`).join('')}</div>`);
    $('#dcard', S.root).querySelectorAll('.d-pb').forEach(b => b.onclick = () => PH4.duelPick(+b.dataset.i));
  }
  PH4.duelPick = function (i) {
    const S = PH4.session(); if (!S || !S.duel || S.state !== 'pick') return false; const t = S.P[i]; if (!t || !foes(S, S.A).includes(t)) return false;
    S.T = t; S.rec = { attacker: S.A.pl.name, target: t.pl.name, type: 'free' }; askQ(S, 'A'); return true;
  };
  function askQ(S, who) {
    const P = who === 'A' ? S.A : S.T; const row = rowNext(S); S.Q = { who, P, row, tLeft: QTIME, total: QTIME, done: false }; S.state = 'q' + who;
    turnBanner(S, who === 'A' ? 'سؤال المهاجم' : 'سؤال المدافع — مرّر الجهاز إلى ' + esc(P.pl.name));
    panel(S, `<div class="d-who">${esc(P.pl.name)} ${who === 'A' ? 'يهاجم ' + esc(S.T.pl.name) : 'يدافع'}</div><div class="ph4-tm" id="dtm"><i></i></div><h3 style="margin:0 0 8px;font-size:clamp(15px,2.4vw,19px);line-height:1.55">${esc(row.prompt)}</h3><div class="ph4-opts" id="dopts">${row.options.map((o, i) => `<button class="ph4-o" type="button" data-i="${i}"><b>${i + 1}.</b> ${esc(o)}</button>`).join('')}</div>`);
    $('#dopts', S.root).querySelectorAll('.ph4-o').forEach(b => b.onclick = () => PH4.duelAnswer(+b.dataset.i));
    AU.on && PH4._auBurst('tick');
  }
  PH4.duelAnswer = function (i) {
    const S = PH4.session(); if (!S || !S.duel || !S.Q || S.Q.done || (S.state !== 'qA' && S.state !== 'qD')) return false; const Q = S.Q; if (i < -1 || i >= Q.row.options.length) return false;
    Q.done = true; Q.picked = i; const ok = i === Q.row.answerKey; Q.ok = ok; const P = Q.P; if (ok) { P.c++; P.pts += 10; } else P.w++;
    const r = S.rec, pre = Q.who === 'A' ? 'attacker' : 'defender'; r[pre + 'Question'] = Q.row.prompt; r[pre + 'Unit'] = Q.row.unit; r[pre + 'Lesson'] = Q.row.lesson; r[pre + 'CorrectAnswer'] = Q.row.options[Q.row.answerKey]; r[pre + 'Answer'] = i >= 0 ? Q.row.options[i] : '(انتهى الوقت)';
    S.a1 = Q.who === 'A' ? ok : S.a1; S.a2 = Q.who === 'D' ? ok : S.a2;
    $('#dopts', S.root).querySelectorAll('.ph4-o').forEach(b => { b.disabled = true; });
    if (Q.who === 'A' && S.style === 'classic') { panel(S, `<div class="d-hand"><h3>تم تسجيل إجابة ${esc(S.A.pl.name)}</h3><p>الآن يجيب <b>${esc(S.T.pl.name)}</b> عن سؤاله…</p></div>`); S.state = 'handoff'; S.hand = 1.6; }
    else { panel(S, null); resolve(S); }
    return ok;
  };

  /* ---------------- حسم الجولة ---------------- */
  function resolve(S) {
    const A = S.A, T = S.T; let kind, dmgA = 0, dmgT = 0, msg;
    if (S.style === 'direct') { if (S.a1) { kind = 'hit'; dmgT = DMG; msg = A.pl.name + ' أصاب ' + T.pl.name; } else { kind = 'counter'; dmgA = DMG; msg = A.pl.name + ' أخطأ فتلقّى هجومًا مرتدًا من ' + T.pl.name; } }
    else if (S.a1 && !S.a2) { kind = 'hit'; dmgT = DMG; msg = A.pl.name + ' أصاب ' + T.pl.name; }
    else if (!S.a1 && S.a2) { kind = 'counter'; dmgA = DMG; msg = T.pl.name + ' صدّ وردّ الضربة على ' + A.pl.name; }
    else if (S.a1 && S.a2) { kind = 'block'; msg = 'صدّ ' + T.pl.name + ' الهجوم'; }
    else { kind = 'mutual'; dmgA = MUT; dmgT = MUT; msg = 'أخطأ الاثنان فتبادلا الضرر'; }
    S.R_ = { kind, dmgA, dmgT, t: 0, dur: kind === 'block' ? 1.5 : (kind === 'mutual' ? 2.4 : 1.9), hit: 0, msg }; S.state = 'anim'; S.rec.damage = dmgA + dmgT; S.rec.message = msg; S.rec.correct = !!S.a2;
    const ex = S.Q && S.Q.row.explanation; turnBanner(S, msg);
    const tot = S.rec; panel(S, `<div class="d-hand"><h3>${esc(msg)}</h3><p style="font-size:13px;color:#d6e0ff">${esc(A.pl.name)}: ${S.a1 ? '✓ صحيحة' : '✕ خاطئة'}${S.style === 'classic' ? ' · ' + esc(T.pl.name) + ': ' + (S.a2 ? '✓ صحيحة' : '✕ خاطئة') : ''}${(!S.a1 && tot.attackerCorrectAnswer) ? '<br>الصحيح للمهاجم: ' + esc(tot.attackerCorrectAnswer) : ''}${(S.style === 'classic' && !S.a2 && tot.defenderCorrectAnswer) ? '<br>الصحيح للمدافع: ' + esc(tot.defenderCorrectAnswer) : ''}</p></div>`);
  }
  function strike(S, att, vic, R, k, dmgTo) {   /* مهاجم يضرب ضحية داخل الإطار الزمني */
    const ap = att.A.p, vp = vic.A.p, to = new V3(vic.pos.x - att.home.x, 0, vic.pos.z - att.home.z), d = to.length(), dir = to.clone().normalize(); const ranged = ['web', 'laser', 'blast'].includes(att.atk);
    att.yaw = ang(att.yaw, Math.atan2(to.x, to.z), .3); vic.yaw = ang(vic.yaw, Math.atan2(-to.x, -to.z), .2);
    const mvK = ranged ? 0 : sstep(k < .75 ? k / .35 : (1 - k) / .25); const reach = Math.max(0, d - 1.7) * mvK;
    att.pos.set(att.home.x + dir.x * reach, S.ground, att.home.z + dir.z * reach); ap.spd = ranged ? 0 : (mvK > .05 && mvK < .98 ? 1.3 : 0); ap.ph += .3;
    ap.act = ranged ? 'shoot' : (att.atk === 'smash' ? 'smash' : att.atk === 'slash' ? 'slash' : att.atk === 'claw' ? 'claw' : 'punch'); ap.actT = clamp((k - .3) / .4, 0, 1);
    if (!R['f' + att.i] && k >= .3 && dmgTo > 0) { R['f' + att.i] = 1; try { PH4.duelFx && PH4.duelFx(S, att, vic, (.55 - .3) * R.dur); } catch (e) { } }
    const hitK = .55; if (!R['h' + att.i] && k >= hitK) {
      R['h' + att.i] = 1; const a = new V3(att.pos.x, S.ground + 1.3, att.pos.z), b = new V3(vic.pos.x, S.ground + 1.2, vic.pos.z);
      if (ranged) for (let q = 1; q < 6; q++) fxFlash(S, a.clone().lerp(b, q / 6)); fxFlash(S, b); if (dmgTo > 0) { vic.hp = Math.max(0, vic.hp - dmgTo); vic.hurt = 0; vp.act = 'hit'; vp.actT = 0; S.flashT = .6; AU.on && PH4._auBurst('hit'); S.shake = .5; } else { AU.on && PH4._auBurst('tick'); }
    }
    if (vic.hurt != null) { vic.hurt += .03; vp.actT = clamp(vic.hurt / .6, 0, 1); }
  }
  function fxFlash(S, pos) { const m = new T.Mesh(new T.SphereGeometry(.5, 10, 8), new T.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: .9, depthWrite: false })); m.position.copy(pos); S.scene.add(m); S.fx.push({ m, t: 0, life: .25 }); }
  function animStep(S, dt) {
    const R = S.R_, A = S.A, T = S.T; R.t += dt; const k = clamp(R.t / R.dur, 0, 1); const home = p => { p.pos.copy(p.home); p.A.p.act = null; p.A.p.spd = 0; };
    if (R.kind === 'hit') { strike(S, A, T, R, k, R.dmgT); }
    else if (R.kind === 'counter') { strike(S, T, A, R, k, R.dmgA); }
    else if (R.kind === 'mutual') { if (k < .5) strike(S, A, T, R, k / .5, R.dmgT); else { if (k < .52) { home(A); delete A.hurt; } strike(S, T, A, R, (k - .5) / .5, R.dmgA); } }
    else if (R.kind === 'block') { const kk = k < .5 ? k / .5 : 1; A.pos.set(lerp(A.home.x, T.home.x, .0), S.ground, A.home.z); A.A.p.act = 'punch'; A.A.p.actT = clamp(k / .5, 0, 1); T.A.p.act = null; if (!R.h0 && k > .45) { R.h0 = 1; const m = new V3((A.pos.x + T.pos.x) / 2, S.ground + 1.5, (A.pos.z + T.pos.z) / 2); fxFlash(S, m); AU.on && PH4._auBurst('boom'); } }
    for (const p of [A, T]) p.A.holder.rotation.y = p.yaw;
    if (k >= 1) {
      for (const p of S.P) { if (p.hp > 0) { p.pos.copy(p.home); p.A.p.act = null; p.A.p.spd = 0; delete p.hurt; } }
      S.R_ = null; S.log.push(S.rec); S.rec = null; S.Q = null; panel(S, null); S.state = 'gap'; S.gap = .5;
    }
  }

  /* ---------------- حلقة التحديث ---------------- */
  const _step0 = PH4.step;
  PH4.step = function (dt) {
    const S = PH4.session(); if (!S || !S.duel) return _step0 && _step0(dt);
    if (S.paused || S.state === 'failed' || S.state === 'loading') return; S.t += dt;
    if (S.state === 'qA' || S.state === 'qD') { const Q = S.Q; if (!Q.done) { Q.tLeft -= dt; const b = $('#dtm i', S.root); if (b) b.style.width = clamp(Q.tLeft / Q.total * 100, 0, 100) + '%'; $('#dtm', S.root) && $('#dtm', S.root).classList.toggle('late', Q.tLeft / Q.total < .25); if (Q.tLeft <= 0) PH4.duelAnswer(-1); } }
    else if (S.state === 'handoff') { S.hand -= dt; if (S.hand <= 0) askQ(S, 'D'); }
    else if (S.state === 'anim') animStep(S, dt);
    else if (S.state === 'gap') { S.gap -= dt; if (S.gap <= 0) { nextTurnOrEnd(S); } }
    S.P.forEach(p => { const A = p.A, ap = A.p; if (p.hp <= 0) { const CK = PH4.clipsOn && window.__PH4_CLIPS; if (CK && ap.deathV == null) ap.deathV = S.P.indexOf(p); p.dead = Math.min(1, p.dead + dt * (CK ? .5 : 1.4)); ap.dead = CK ? p.dead : sstep(p.dead); ap.spd = 0; ap.act = null; p.ring.visible = false; } else { if (!ap.act && S.state !== 'anim') ap.act = null; ap.ph += dt * 3; }
      A.holder.rotation.y = p.yaw; if (A.shadow) A.shadow.position.y = .03; PH4.applyPose(A); });
    try { PH4._skUpdate && PH4._skUpdate(S, dt); } catch (e) { }
    for (let i = S.fx.length - 1; i >= 0; i--) { const f = S.fx[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { S.scene.remove(f.m); S.fx.splice(i, 1); } else { f.m.scale.setScalar(1 + k * 2); f.m.material.opacity = .9 * (1 - k); } }
    if (S.flashT > 0) { S.flashT -= dt * 2.2; $('#ph4fl', S.root).style.opacity = clamp(S.flashT, 0, 1); }
    camD(S, dt); S.sky.position.copy(S.camera.position); tags(S);
    if (!S.noRender) S.renderer.render(S.scene, S.camera);
  };
  function nextTurnOrEnd(S) { S.gap = 0; nextTurn(S); }
  function camD(S, dt) {
    const c = S.camera, R = S.R, k = 1 - Math.exp(-3 * dt); S.cam.a += dt * .12; let want = new V3(), look = new V3(0, S.ground + 1.2, 0);
    if ((S.state === 'anim' || S.state === 'qD' || S.state === 'handoff') && S.A && S.T) {
      const a = S.A.pos, b = S.T.pos, mid = new V3((a.x + b.x) / 2, S.ground + 1.4, (a.z + b.z) / 2), dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, side = S.state === 'anim' ? 1 : -1;
      const cx = mid.x * .0 + nx * Math.max(5, L * .75) * side, cz = nz * Math.max(5, L * .75) * side; want.set(mid.x + cx, S.ground + 2.6 + L * .12, mid.z + cz); look.copy(mid);
    } else if (S.state === 'pick' || S.state === 'qA') { const p = S.A; if (p) { const to = new V3(p.home.x, 0, p.home.z).normalize(); want.set(p.home.x + to.x * 4.4, S.ground + 2.4, p.home.z + to.z * 4.4); look.set(p.home.x * .15, S.ground + 1.5, p.home.z * .15); } }
    else { want.set(Math.sin(S.cam.a) * R * 1.9, S.ground + R * .8 + 2, Math.cos(S.cam.a) * R * 1.9); }
    if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt * 2.2); want.x += (Math.random() - .5) * S.shake * .4; want.y += (Math.random() - .5) * S.shake * .3; }
    c.position.lerp(want, k); S.look = S.look || look.clone(); S.look.lerp(look, k); c.lookAt(S.look);
  }
  const _v = new V3();
  function tags(S) {
    const w = S.root.clientWidth || innerWidth, h = S.root.clientHeight || innerHeight;
    for (const p of S.P) { _v.set(p.pos.x, p.pos.y + (p.cfg.h || 1.8) + .5, p.pos.z).project(S.camera); const vis = _v.z < 1 && _v.z > -1; p.tag.style.display = vis ? 'block' : 'none'; p.tag.style.left = ((_v.x * .5 + .5) * w) + 'px'; p.tag.style.top = ((-_v.y * .5 + .5) * h) + 'px'; p.tag.classList.toggle('dead', p.hp <= 0); p.tag.classList.toggle('me', S.A === p && S.state !== 'end'); p.tag.querySelector('i').style.width = clamp(p.hp / p.hpMax * 100, 0, 100) + '%'; }
    const sc = $('#dsc', S.root); const sig = S.P.map(p => p.hp + ':' + p.pts).join('|'); if (S._sig !== sig) { S._sig = sig; sc.innerHTML = S.P.map(p => `<span style="border-color:${p.col}">${esc(p.pl.name)} ❤${p.hp} ⭐${p.pts}</span>`).join(''); }
  }

  /* ---------------- النهاية ---------------- */
  function finish(S, reason) {
    if (S.state === 'end') return; S.state = 'end'; panel(S, null);
    let winners; if (S.mode === 'teams') { const al = alive(S); const ts = [...new Set(al.map(p => p.team))]; if (ts.length === 1) winners = S.P.filter(p => p.team === ts[0]).map(p => p.pl.name); else { const sum = [0, 1].map(t => S.P.filter(p => p.team === t).reduce((s, p) => s + Math.max(0, p.hp), 0)); winners = sum[0] === sum[1] ? [] : S.P.filter(p => p.team === (sum[0] > sum[1] ? 0 : 1)).map(p => p.pl.name); } }
    else { const al = alive(S); if (al.length === 1) winners = [al[0].pl.name]; else if (!al.length) winners = []; else { const top = al.slice().sort((a, b) => b.hp - a.hp || b.pts - a.pts)[0]; winners = al.filter(p => p.hp === top.hp && p.pts === top.pts).map(p => p.pl.name); } }
    const rep = { matchId: 'duel3d-' + Date.now().toString(36), mode: S.mode, players: S.P.map(p => ({ name: p.pl.name, hero: p.pl.hero, health: p.hp, points: p.pts, correct: p.c, wrong: p.w, team: p.team })), winners, endReason: reason || (winners.length ? (S.mode === 'teams' ? 'بقي فريق واحد في الساحة' : 'بقي الفائز وحده في الساحة') : 'انتهت صحة الجميع'), log: S.log, finishedAt: new Date().toISOString() };
    S.report = rep; const cap = $('#ph4cap', S.root); cap.textContent = winners.length ? '🏆 الفائز: ' + winners.join('، ') : 'تعادل'; cap.classList.add('on');
    S.endT = setTimeout(() => { PH4.stop(true); try { S.opts.onEnd && S.opts.onEnd(rep); } catch (e) { console.warn(e); } }, S.opts.noDelay ? 0 : 2600);
  }
  const _stop0 = PH4.stop; PH4.stop = function (silent) { const S = PH4.session(); if (S && S.duel) { clearTimeout(S.endT); (S.listeners || []).forEach(([t, e, f]) => t.removeEventListener(e, f)); S.listeners = []; S.P.forEach(p => { try { p.tag.remove(); } catch (e) { } }); const a = document.getElementById('v3-app'); a && a.classList.remove('v3-hidden'); } return _stop0 && _stop0.apply(this, arguments); };
  /* ---------------- ربط الوضع الجماعي: اختيار الخريطة + تحويل بدء الحلبة ---------------- */
  const C = () => window.__core, mapOK = () => !!(PH4.files.map_geonosis || document.getElementById('batal-map-geonosis'));
  function hookArena() {
    const kg = window.KnowledgeGame; if (!kg || !kg.Arena || kg.Arena.__ph4) return !!(kg && kg.Arena && kg.Arena.__ph4);
    const o = kg.Arena.start; kg.Arena.__ph4 = 1;
    kg.Arena.start = function (cfg) {
      const c = C(), app = c && c.app;
      if (app && app.arenaMap === '3d' && mapOK()) { PH4.startDuel({ map: 'geonosis', players: cfg.players, cards: cfg.cards, style: cfg.style, mode: cfg.mode, onEnd: cfg.onEnd, onFail: () => o.call(kg.Arena, cfg) }); return; }
      return o.apply(this, arguments);
    }; return true;
  }
  let tries = 0; const iv = setInterval(() => { if (hookArena() || ++tries > 60) clearInterval(iv); }, 500); hookArena();
  function injectMapChoice() {
    const c = C(); if (!c || !c.app || c.app.screen !== 'arena-style') return; const grid = document.querySelector('.choice-grid'); if (!grid || document.getElementById('d3map') || !grid.querySelector('[data-action^="arena-style-"]')) return;
    const MAPS_INFO = [
      ['classic', '🏟', 'الحلبة الكلاسيكية (الافتراضية)', 'الحلبة الحالية في اللعبة بمنظورها المعتاد.'],
      ['3d-arena', '🏛️', 'الحلبة القديمة ثلاثية الأبعاد', 'حلبة مصارعة حجرية بأعمدتها بين الرمال.'],
      ['3d-geonosis', '🏜', 'ساحة الصحراء الذهبية ثلاثية الأبعاد', 'ساحة صحراوية تحيط بها الصخور وتقف فيها الأبطال على دائرة.'],
      ['3d-stadium', '⚽', 'ملعب الأبطال الكبير ثلاثي الأبعاد', 'ملعب كرة قدم ضخم بجمهوره وهتافه — أعظم حلبة في اللعبة.']
    ];
    const cur = c.app.arenaMap || 'classic';
    const mapReady = id => id === 'classic' || !!(document.getElementById('batal-map-' + id.replace(/^3d-/, '')));
    const card = (id, ic, t, d) => `<button class="choice-card ${id === cur ? 'social' : 'original'}" type="button" data-action="arena-map-${id}"${mapReady(id) ? '' : ' disabled'}><span class="card-icon">${ic}</span><strong>${t}</strong><span>${d}</span><i>${id === cur ? '✓ الخريطة المختارة' : (mapReady(id) ? 'اضغط للاختيار' : 'ستظهر قريبًا')}</i></button>`;
    const box = document.createElement('div'); box.id = 'd3map'; box.className = 'panel';
    box.innerHTML = `<h2 style="margin-top:0">اختر الخريطة</h2><div class="choice-grid">${MAPS_INFO.map(([id, ic, tt, dd]) => card(id, ic, tt, dd)).join('')}</div>`;
    grid.parentNode.insertBefore(box, grid);
  }
  new MutationObserver(() => { try { injectMapChoice(); } catch (e) { } }).observe(document.body, { childList: true, subtree: true });
  const UI = window.PH3UI; if (UI) { const oA = UI.action; UI.action = function (a, t) { if (a.indexOf('arena-map-') === 0) { const c = C(); const id = a.slice('arena-map-'.length); const ok = id === 'classic' || !!(document.getElementById('batal-map-' + id.replace(/^3d-/, ''))); if (c && c.app) { c.app.arenaMap = ok ? id : 'classic'; c.render(); } return true; } return oA ? oA.apply(this, arguments) : false; }; }
})();
