/* PH4 MOTION — واقعية الحركة والقتال: ميل الجسم، النظر للخصم، رد فعل الضربة، أثر الأطراف، كاميرا، اهتزاز الموبايل.
   كل التعديلات على العظام والكاميرا «طبقة إضافية»: بتتحط قبل الرسم وتترجع بعده، فما بتأثرش على منطق اللعبة. */
(function () {
  const T = window.THREE, PH4 = window.PH4; if (!T || !PH4) return;
  const V3 = T.Vector3, Q = T.Quaternion, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const UP = new V3(0, 1, 0), _q = new Q(), _p = new Q(), _a = new V3(), _b = new V3();
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function spring(s, key, target, k, d, h) { const v = key + 'V'; s[v] = (s[v] || 0) + ((target - (s[key] || 0)) * k - (s[v] || 0) * d) * h; s[key] = (s[key] || 0) + s[v] * h; return s[key]; }
  const noise = (t, o) => Math.sin(t * 31 + o) * .6 + Math.sin(t * 53 + o * 2.3) * .4;

  function init(S) {
    const M = S.motion = { t: 0, ents: new Map(), trails: new Map(), fov: 0, fovV: 0, kx: 0, kz: 0, undo: [] };
    return M;
  }
  function entState(M, e) { let s = M.ents.get(e); if (!s) M.ents.set(e, s = { x: e.pos.x, z: e.pos.z, vx: 0, vz: 0, hp: e.hp, air: false, land: 0, head: 0, strikeT: -1 }); return s; }

  /* تدوير عظمة حول محور في العالم مع حفظ قيمتها الأصلية */
  function twist(M, bone, axis, ang) {
    if (!bone || !bone.parent || Math.abs(ang) < .004) return;
    M.undo.push([bone.quaternion, bone.quaternion.clone()]);
    bone.parent.getWorldQuaternion(_p); _q.setFromAxisAngle(axis, ang);
    bone.quaternion.premultiply(_p).premultiply(_q).premultiply(_p.invert());
  }

  /* ---------- أثر الأطراف (Weapon / Limb Trails) ---------- */
  const N = 9;
  function trailFor(S, M, bone, color) {
    let t = M.trails.get(bone); if (t) return t;
    const geo = new T.BufferGeometry(), pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), idx = [];
    for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(idx);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 6; S.scene.add(m);
    t = { m, pos, col, hist: [], color: new T.Color(color) }; M.trails.set(bone, t); return t;
  }
  function trail(t, tip, base, active, dt) {
    const h = t.hist, last = h[0];
    const fast = active && last && dt > 0 && tip.distanceTo(last.tip) / dt > 3.2 && tip.distanceTo(last.tip) < 1.6;
    const r = h.length >= N ? h.pop() : { tip: new V3(), base: new V3() }; r.tip.copy(tip); r.base.copy(base); r.a = fast ? 1 : 0; h.unshift(r);
    let any = false;
    for (let i = 0; i < N; i++) {
      const q = h[Math.min(i, h.length - 1)], f = q.a * Math.pow(1 - i / (N - 1), 1.6) * .55; if (f > .01) any = true;
      q.tip.toArray(t.pos, i * 6); q.base.toArray(t.pos, i * 6 + 3);
      for (let k = 0; k < 2; k++) { const o = i * 6 + k * 3, w = k ? .15 : 1; t.col[o] = t.color.r * f * w; t.col[o + 1] = t.color.g * f * w; t.col[o + 2] = t.color.b * f * w; }
    }
    t.m.visible = any; t.m.geometry.attributes.position.needsUpdate = t.m.geometry.attributes.color.needsUpdate = true;
  }

  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };

  function apply(S, M, dt) {
    M.t += dt; const h = Math.min(dt, .033), H = S.hero; if (!H) return;
    const list = [H].concat(S.enemies || [], S.mates || []);
    for (const e of list) {
      if (!e || !e.A || !e.A.holder || !e.A.holder.visible || !e.A.holder.parent) continue;
      const A = e.A, hold = A.holder, s = entState(M, e), isHero = e === H;
      const down = e.downT > 0 || e.launch || e.hp <= 0 || e.mode === 'climb';
      const dx = e.pos.x - s.x, dz = e.pos.z - s.z, moved = Math.hypot(dx, dz); s.x = e.pos.x; s.z = e.pos.z;
      if (dt > 0 && moved < 1.5 && !(S._hs > 0)) { const vx = dx / dt, vz = dz / dt, k = 1 - Math.exp(-12 * h); const ax = vx - s.vx, az = vz - s.vz; s.vx += ax * k; s.vz += az * k; s.ax = ax * k / Math.max(h, .001); s.az = az * k / Math.max(h, .001); }
      /* ضربة وصلت */
      if (e.hp < s.hp - .5) {
        const heavy = s.hp - e.hp > (isHero ? 16 : 120);
        const src = isHero ? null : H; let fx = 0, fz = -1;
        if (src) { const L = Math.hypot(e.pos.x - src.pos.x, e.pos.z - src.pos.z) || 1; fx = (e.pos.x - src.pos.x) / L; fz = (e.pos.z - src.pos.z) / L; M.kx += fx * (heavy ? 2.2 : 1.1); M.kz += fz * (heavy ? 2.2 : 1.1); }
        else { fx = -Math.sin(hold.rotation.y); fz = -Math.cos(hold.rotation.y); }
        s.fx = fx; s.fz = fz; s.recoilV = (s.recoilV || 0) + (heavy ? 7 : 4.2); s.shudder = .12;
        M.fovV -= heavy ? 90 : 35; buzz(isHero ? 60 : (heavy ? 45 : 18));
      }
      s.hp = e.hp;
      const yaw = hold.rotation.y, sn = Math.sin(yaw), cs = Math.cos(yaw);
      /* ميل الجسم مع التسارع والسرعة والدوران (زنبرك) */
      let pitch = 0, roll = 0;
      if (!down && e.mode !== 'fly') {
        const fwdV = s.vx * sn + s.vz * cs, fwdA = (s.ax || 0) * sn + (s.az || 0) * cs, sideA = (s.ax || 0) * cs - (s.az || 0) * sn;
        const turn = s.yaw != null && dt > 0 ? clamp(wrap(yaw - s.yaw) / h, -10, 10) : 0;
        pitch = clamp(fwdV * .013 + fwdA * .004, -.13, .2); roll = clamp(-sideA * .004 - turn * Math.min(6, Math.abs(fwdV)) * .0045, -.2, .2);
      }
      s.yaw = yaw;
      pitch = spring(s, 'pitch', pitch, 110, 15, h); roll = spring(s, 'roll', roll, 110, 15, h);
      /* رد الفعل الاتجاهي: الجذع يترمي بعيد عن مصدر الضربة ويرجع */
      const rc = spring(s, 'recoil', 0, 150, 17, h);
      M.undo.push([hold.rotation, hold.rotation.clone()], [hold.position, hold.position.clone()]);
      if (!e.launch) { hold.rotation.order = 'YXZ'; hold.rotation.x += pitch; hold.rotation.z += roll; }
      if (s.shudder > 0) { s.shudder -= dt; hold.position.x += noise(M.t * 3, 1) * .035; hold.position.z += noise(M.t * 3, 4) * .035; }
      /* هبوط: انضغاط وارتداد */
      const air = e.pos.y > S.ground + .25; if (s.air && !air) s.squashV = (s.squashV || 0) - 1.5; s.air = air;
      const sq = spring(s, 'squash', 0, 190, 17, h); if (!down) hold.position.y += clamp(sq, -.22, .06);
      hold.updateWorldMatrix(true, true);
      const B = A.B; if (!B) continue;
      if (Math.abs(rc) > .004 && s.fx != null && B.spine && B.spine.length) { _a.set(s.fz, 0, -s.fx).normalize(); const each = clamp(rc, -.55, .55) / Math.min(3, B.spine.length); for (let i = 0; i < Math.min(3, B.spine.length); i++) { twist(M, B.spine[i], _a, each); B.spine[i].updateWorldMatrix(false, false); } twist(M, B.head, _a, rc * .35); }
      /* Head Look-At: الرأس بيتابع الخصم */
      let tg = null;
      if (!down) { if (isHero) { let bd = 9; for (const x of S.enemies || []) { if (!x.active || x.hp <= 0 || !x.A.holder.visible) continue; const d = Math.hypot(x.pos.x - e.pos.x, x.pos.z - e.pos.z); if (d < bd) { bd = d; tg = x; } } } else if (Math.hypot(H.pos.x - e.pos.x, H.pos.z - e.pos.z) < 14) tg = H; }
      let want = 0; if (tg) { const d = wrap(Math.atan2(tg.pos.x - e.pos.x, tg.pos.z - e.pos.z) - yaw); if (Math.abs(d) < 2) want = clamp(d, -.85, .85); }
      s.head += (want - s.head) * (1 - Math.exp(-7 * h));
      if (B.head && Math.abs(s.head) > .01) { if (B.spine && B.spine.length) { const top = B.spine[B.spine.length - 1]; twist(M, top, UP, s.head * .25); top.updateWorldMatrix(false, true); } twist(M, B.head, UP, s.head * .65); }
      /* أثر اليدين والقدمين وقت الضرب بس */
      const p = A.p || {}, hitting = !down && ((e.strikeT != null && e.strikeT >= 0) || /punch|kick|jab|cross|heavy|long|hs_|slash|strike|atk/i.test(p.act || ''));
      if (S.tier >= 1 && (isHero || hitting || (M.trails.size && B.R && M.trails.has(B.R.hand)))) {
        for (const side of ['L', 'R']) { const c = B[side]; if (!c) continue; for (const [tip, base] of [[c.hand, c.fore], [c.foot, c.calf]]) { if (!tip || !base) continue; tip.updateWorldMatrix(true, false); base.updateWorldMatrix(false, false); _a.setFromMatrixPosition(tip.matrixWorld); _b.setFromMatrixPosition(base.matrixWorld).lerp(_a, .45); trail(trailFor(S, M, tip, isHero ? '#ffd9a0' : '#ff9c80'), _a, _b, hitting, dt); } }
      }
    }
    /* ---------- الكاميرا: اهتزاز ناعم + دفعة في اتجاه الضربة + FOV Punch ---------- */
    const cam = S.camera; M.undo.push([cam.position, cam.position.clone()], [cam.quaternion, cam.quaternion.clone()]);
    const tr = Math.pow(clamp(S.cam.shake || 0, 0, 1), 2);
    if (tr > 0) { cam.position.x += noise(M.t, 0) * tr * .16; cam.position.y += noise(M.t, 2) * tr * .16; cam.rotateZ(noise(M.t, 5) * tr * .028); }
    cam.position.x += spring(M, 'ox', 0, 140, 16, h); cam.position.z += spring(M, 'oz', 0, 140, 16, h);
    M.oxV = (M.oxV || 0) + M.kx * .55; M.ozV = (M.ozV || 0) + M.kz * .55; M.kx = M.kz = 0;
    const run = H.dashT > 0 || H.burst > 0 ? 7 : clamp((Math.hypot(H.vel.x, H.vel.z) - (H.cfg.sp || 6)) * 1.2, 0, 4);
    M.fovV += ((run - M.fov) * 90 - M.fovV * 14) * h; M.fov = clamp(M.fov + M.fovV * h, -5, 9);
    if (!M.baseFov || Math.abs(cam.fov - M.setFov) > .001) M.baseFov = cam.fov;
    cam.fov = M.setFov = M.baseFov + M.fov; cam.updateProjectionMatrix();
  }

  PH4.motion = {
    before(S, dt) { if (window.__NOMOTION || S.state !== 'play') return; const M = S.motion || init(S); try { apply(S, M, dt); } catch (e) { if (!M.err) { M.err = String(e && e.stack || e); console.warn('motion', e); } } },
    after(S) { const M = S.motion; if (!M) return; for (let i = M.undo.length - 1; i >= 0; i--) M.undo[i][0].copy(M.undo[i][1]); M.undo.length = 0; }
  };
})();
