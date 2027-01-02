/* =====================================================================
   PHX — فيزياء ومسارات من مكتبات GitHub (تتحمّل أول ما المعركة تبدأ):
   • Recast Navigation (isaac-mason/recast-navigation-js): الأعداء بيلفّوا حوالين الحواجز.
   لو المكتبة ما اتحملتش اللعبة بتكمل بالحركة القديمة.
   ===================================================================== */
(function () {
  'use strict';
  const REMOTE = 'https://cdn.jsdelivr.net/gh/ruhankumar050-lab/batal-almarifa-game@752fb93f0955351da31340a51de0d5fe151f2eda/vendor/';
  const PHX = window.PHX = { nav: false, err: '' };
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.appendChild(s); });
  const lib = name => (/^https?:$/.test(location.protocol) ? script('vendor/' + name).then(() => 'vendor/').catch(() => script(REMOTE + name).then(() => REMOTE)) : script(REMOTE + name).then(() => REMOTE));
  let ekBase = '';
  let loading = null;
  PHX.load = function () {
    return loading || (loading = Promise.all([
      lib('ek/effekseer.min.js').then(base => new Promise((ok, no) => { ekBase = base + 'ek/'; window.effekseer.initRuntime(ekBase + 'effekseer.wasm', ok, no); })).then(() => { PHX.ek = true; }).catch(e => { PHX.err += ' ek:' + ((e && e.message) || e); }),
      lib('recast.js').then(() => window.RecastNav.init()).then(() => { PHX.nav = true; }).catch(e => { PHX.err += ' recast:' + e.message; })
    ]));
  };

  /* ---------- حطام حجارة (حساب بسيط) ----------
     Jolt اتشالت: كانت بتعلّق جوه Step وتوقّف اللعبة كلها. المهزوم بيقع بحركة الموت العادية. */
  PHX.ragdoll = () => null;
  PHX.debris = function (S, pos, n, power) {
    const T = window.THREE; if (!T || !S.scene) return;
    let W = S._deb;
    if (!W) { W = S._deb = { list: [], next: 0, live: 0, mesh: new T.InstancedMesh(new T.DodecahedronGeometry(.13, 0), new T.MeshStandardMaterial({ color: '#b89a72', roughness: 1, flatShading: true }), 36), m: new T.Matrix4(), p: new T.Vector3(), q: new T.Quaternion(), e: new T.Euler(), s: new T.Vector3() };
      W.mesh.count = 0; W.mesh.frustumCulled = false; S.scene.add(W.mesh); }
    for (let i = 0; i < n; i++) {
      const slot = W.next++ % 36, a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 3 * (power || 1);
      if (!W.list[slot]) W.live++;
      W.list[slot] = { x: pos.x + Math.sin(a) * .4, y: S.ground + .25 + Math.random() * .3, z: pos.z + Math.cos(a) * .4, vx: Math.sin(a) * v, vy: 3 + Math.random() * 4, vz: Math.cos(a) * v, r: Math.random() * 6, s: .6 + Math.random() * .8, t: 0 };
    }
    W.mesh.count = Math.min(36, W.next);
  };
  PHX.step = function (S, dt) {
    const W = S._deb; if (!W || !W.live) return;
    for (let i = 0; i < W.list.length; i++) {
      const d = W.list[i]; if (!d) continue; d.t += dt;
      const floor = S.ground + .08 * d.s;
      d.vy -= 14 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y <= floor) { d.y = floor; d.vy = Math.abs(d.vy) > 1.2 ? -d.vy * .3 : 0; d.vx *= .8; d.vz *= .8; }
      d.r += Math.hypot(d.vx, d.vz) * dt * 4;
      const k = d.t > 4 ? 0 : d.t > 3 ? d.s * (4 - d.t) : d.s;
      W.mesh.setMatrixAt(i, W.m.compose(W.p.set(d.x, d.y, d.z), W.q.setFromEuler(W.e.set(d.r, d.r * .7, 0)), W.s.setScalar(k)));
      if (d.t > 4) { W.list[i] = null; W.live--; }
    }
    W.mesh.instanceMatrix.needsUpdate = true;
  };
  PHX.dispose = function (S) { if (S._ek) { try { window.effekseer.releaseContext(S._ek.ctx); } catch (e) { } S._ek = null; } S._deb = null; const n = S._nav; S._nav = null; if (n && n.mesh) { try { n.query.destroy(); n.mesh.destroy(); } catch (e) { } } };

  /* ---------- مؤثرات Effekseer (انفجار، ضربة، علاج) — بتترسم فوق المشهد ---------- */
  const EFFECTS = ['Blow1', 'ToonHit', 'Cure1'];
  function makeEk(S) {
    const ctx = window.effekseer.createContext(); ctx.init(S.renderer.getContext());
    ctx.setRestorationOfStatesFlag(false);   /* من غيرها كل رسمة بتسأل كارت الشاشة (getParameter) والبروسيسور يقف يستنى: ده كان سبب وقعة القتال */ const E = { ctx, fx: {}, live: [], last: {} };
    for (const n of EFFECTS) { const ef = ctx.loadEffect(ekBase + n + '.efkefc', 1, () => { E.fx[n] = ef; }, (m, p) => { PHX.err += ' efx:' + p; }); }
    return E;
  }
  PHX.fx = function (S, name, pos, scale, dy) {
    if (!PHX.ek || !S.renderer) return;
    try {
      const E = S._ek || (S._ek = makeEk(S)), ef = E.fx[name]; if (!ef) return;
      if (S.t - (E.last[name] || -9) < .18) return; E.last[name] = S.t;
      while (E.live.length >= 4) { const h = E.live.shift(); try { h.h.stop(); } catch (e) { } }   /* سقف عشان الفريمات */
      const h = E.ctx.play(ef, pos.x, pos.y + (dy || 0), pos.z); if (!h) return; h.setScale(scale, scale, scale); E.live.push({ h, t: 0 });
    } catch (e) { PHX.err += ' fx:' + e.message; PHX.ek = false; }
  };
  PHX.draw = function (S, dt) {
    if (!S._ek && PHX.ek && S.renderer) { try { S._ek = makeEk(S); S.renderer.resetState(); } catch (e) { PHX.err += ' ek:' + e.message; PHX.ek = false; } }
    const E = S._ek; if (!E || !E.live.length) return;
    try {
      for (const l of E.live) l.t += dt; E.live = E.live.filter(l => { if (l.t > 2.5) { try { l.h.stop(); } catch (e) { } return false; } return true; });
      const cam = S.camera, r = S.renderer; r.resetState(); r.setRenderTarget(null); { const g = r.getContext(); if (g.bindVertexArray) g.bindVertexArray(null); }
      E.ctx.update(Math.min(dt, .05) * 60); E.ctx.setProjectionMatrix(cam.projectionMatrix.elements); E.ctx.setCameraMatrix(cam.matrixWorldInverse.elements); E.ctx.draw(); r.resetState();
    } catch (e) { PHX.err += ' draw:' + e.message; S._ek = null; PHX.ek = false; }
  };

  /* ---------- مسارات الأعداء (Recast) ---------- */
  function buildNav(S) {
    const pos = [], idx = [], B = S.B;
    const quad = (a, b, c, d) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    quad([B.x0, 0, B.z0], [B.x0, 0, B.z1], [B.x1, 0, B.z1], [B.x1, 0, B.z0]);
    for (const b of S.solids) { if (b.roof) continue; const y = Math.max(1.6, b.y1);
      quad([b.x0, y, b.z0], [b.x0, y, b.z1], [b.x1, y, b.z1], [b.x1, y, b.z0]);
      quad([b.x0, 0, b.z0], [b.x0, y, b.z0], [b.x1, y, b.z0], [b.x1, 0, b.z0]); quad([b.x1, 0, b.z1], [b.x1, y, b.z1], [b.x0, y, b.z1], [b.x0, 0, b.z1]);
      quad([b.x0, 0, b.z1], [b.x0, y, b.z1], [b.x0, y, b.z0], [b.x0, 0, b.z0]); quad([b.x1, 0, b.z0], [b.x1, y, b.z0], [b.x1, y, b.z1], [b.x1, 0, b.z1]); }
    const r = window.RecastNav.generateSoloNavMesh(pos, idx, { cs: .3, ch: .2, walkableRadius: 2, walkableHeight: 8, walkableClimb: 1, walkableSlopeAngle: 45 });
    if (!r.success) return { fail: 1 };
    return { mesh: r.navMesh, query: new window.RecastNav.NavMeshQuery(r.navMesh) };
  }
  /* هل الخط المستقيم بيعدّي في حاجز؟ */
  function blocked(S, a, b) {
    for (const s of S.solids) { if (s.roof) continue; let t0 = 0, t1 = 1; const clip = (p, q) => { if (Math.abs(p) < 1e-6) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
      const dx = b.x - a.x, dz = b.z - a.z; if (clip(-dx, a.x - (s.x0 - .4)) && clip(dx, (s.x1 + .4) - a.x) && clip(-dz, a.z - (s.z0 - .4)) && clip(dz, (s.z1 + .4) - a.z)) return true; }
    return false;
  }
  /* اتجاه الخطوة الجاية حوالين الحاجز، أو null لو الطريق مفتوح */
  PHX.steer = function (S, e, to) {
    if (!PHX.nav || !S.solids || !S.solids.length || e.pos.y > S.ground + 1 || to.y > S.ground + 2) return null;
    if (e._navT != null && S.t - e._navT < .35) return e._navDir;
    e._navT = S.t; e._navDir = null;
    try {
      if (!blocked(S, e.pos, to)) return null;
      const n = S._nav || (S._nav = buildNav(S)); if (n.fail) return null;
      const r = n.query.computePath({ x: e.pos.x, y: 0, z: e.pos.z }, { x: to.x, y: 0, z: to.z }, { halfExtents: { x: 2, y: 2, z: 2 } });
      if (!r.success || !r.path || r.path.length < 2) return null;
      let w = r.path[1]; if (Math.hypot(w.x - e.pos.x, w.z - e.pos.z) < .35 && r.path[2]) w = r.path[2];
      const dx = w.x - e.pos.x, dz = w.z - e.pos.z, d = Math.hypot(dx, dz); if (d > .05) e._navDir = { ux: dx / d, uz: dz / d };
    } catch (err) { PHX.err += ' nav:' + err.message; PHX.nav = false; }
    return e._navDir;
  };
})();
