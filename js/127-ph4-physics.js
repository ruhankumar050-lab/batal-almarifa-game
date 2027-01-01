/* =====================================================================
   PHX — فيزياء ومسارات من مكتبات GitHub (تتحمّل أول ما المعركة تبدأ):
   • Jolt Physics (jrouwe/JoltPhysics.js): الخصم المهزوم بيقع بمفاصل حقيقية + حطام حجارة.
   • Recast Navigation (isaac-mason/recast-navigation-js): الأعداء بيلفّوا حوالين الحواجز.
   لو المكتبة ما اتحملتش اللعبة بتكمل بالحركة القديمة.
   ===================================================================== */
(function () {
  'use strict';
  const REMOTE = 'https://cdn.jsdelivr.net/gh/ruhankumar050-lab/batal-almarifa-game@752fb93f0955351da31340a51de0d5fe151f2eda/vendor/';
  const PHX = window.PHX = { J: null, nav: false, err: '' };
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.appendChild(s); });
  const lib = name => (/^https?:$/.test(location.protocol) ? script('vendor/' + name).then(() => 'vendor/').catch(() => script(REMOTE + name).then(() => REMOTE)) : script(REMOTE + name).then(() => REMOTE));
  let ekBase = '';
  let loading = null;
  PHX.load = function () {
    return loading || (loading = Promise.all([
      lib('jolt.js').then(() => window.JoltInit()).then(J => { PHX.J = J; }).catch(e => { PHX.err += ' jolt:' + e.message; }),
      lib('ek/effekseer.min.js').then(base => new Promise((ok, no) => { ekBase = base + 'ek/'; window.effekseer.initRuntime(ekBase + 'effekseer.wasm', ok, no); })).then(() => { PHX.ek = true; }).catch(e => { PHX.err += ' ek:' + ((e && e.message) || e); }),
      lib('recast.js').then(() => window.RecastNav.init()).then(() => { PHX.nav = true; }).catch(e => { PHX.err += ' recast:' + e.message; })
    ]));
  };

  /* ---------- عالم الفيزياء لكل معركة ---------- */
  function makeWorld(S) {
    const J = PHX.J, T = window.THREE, st = new J.JoltSettings();
    /* الطبقات: ٠ ثابت، ١ حطام، ٢ جسم مهزوم (ما يخبطش في نفسه) */
    const of = new J.ObjectLayerPairFilterTable(3); of.EnableCollision(0, 1); of.EnableCollision(1, 1); of.EnableCollision(0, 2);
    const bp = new J.BroadPhaseLayerInterfaceTable(3, 2), b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1);
    bp.MapObjectToBroadPhaseLayer(0, b0); bp.MapObjectToBroadPhaseLayer(1, b1); bp.MapObjectToBroadPhaseLayer(2, b1);
    st.mObjectLayerPairFilter = of; st.mBroadPhaseLayerInterface = bp; st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, of, 3);
    const jolt = new J.JoltInterface(st); J.destroy(st);
    const ps = jolt.GetPhysicsSystem(), bi = ps.GetBodyInterface();
    const W = { S, jolt, ps, bi, rags: [], deb: [], mesh: null, ids: [] };
    const box = (x, y, z, hx, hy, hz, yaw) => {
      const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw || 0);
      addBody(W, new J.BoxShape(new J.Vec3(hx, hy, hz), Math.min(.05, hx, hy, hz)), new T.Vector3(x, y, z), q, 0, 0);
    };
    const g = S.ground, B = S.B;
    box(0, g - 1, 0, 90, 1, 90);
    if (S.opts && S.opts.map === 'arena') { for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; box(Math.sin(a) * 17.2, g + 3, Math.cos(a) * 17.2, 2.4, 3, .5, a); } }
    else { const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, wx = (B.x1 - B.x0) / 2 + 1, wz = (B.z1 - B.z0) / 2 + 1; box(B.x0 - 1, g + 3, cz, .5, 3, wz); box(B.x1 + 1, g + 3, cz, .5, 3, wz); box(cx, g + 3, B.z0 - 1, wx, 3, .5); box(cx, g + 3, B.z1 + 1, wx, 3, .5); }
    for (const b of S.solids || []) if (!b.roof) box((b.x0 + b.x1) / 2, g + (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, (b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2);
    return W;
  }
  function addBody(W, shape, pos, q, type, layer) {
    const J = PHX.J, rp = new J.RVec3(pos.x, pos.y, pos.z), rq = new J.Quat(q.x, q.y, q.z, q.w);
    const cs = new J.BodyCreationSettings(shape, rp, rq, type ? J.EMotionType_Dynamic : J.EMotionType_Static, layer);
    if (type) { cs.mLinearDamping = .15; cs.mAngularDamping = .6; cs.mFriction = .8; cs.mRestitution = .1; }
    const body = W.bi.CreateBody(cs); W.bi.AddBody(body.GetID(), type ? J.EActivation_Activate : J.EActivation_DontActivate);
    J.destroy(cs); J.destroy(rp); J.destroy(rq); return body;
  }
  const dropBody = (W, b) => { try { W.bi.RemoveBody(b.GetID()); W.bi.DestroyBody(b.GetID()); } catch (e) { } };
  PHX.world = function (S) { if (!PHX.J) return null; if (!S._phx) { try { S._phx = makeWorld(S); } catch (e) { PHX.err += ' world:' + e.message; S._phx = { dead: 1 }; } } return S._phx.dead ? null : S._phx; };

  /* ---------- جسم بمفاصل (ragdoll) على عظام الشخصية ---------- */
  PHX.ragdoll = function (S, A, dir, power) {
    const W = PHX.world(S), B = A && A.B; if (!W || !B || !B.pelvis || !B.head || !B.L || W.rags.length >= 6) return null;
    try {
      const J = PHX.J, T = window.THREE, V = T.Vector3, Q = T.Quaternion;
      A.holder.updateMatrixWorld(true);
      const wp = b => b.getWorldPosition(new V()), wq = b => b.getWorldQuaternion(new Q());
      const R = { A, parts: [], cons: [], t: 0 };
      const neck = (B.neck && B.neck[0]) || B.head, headDir = wp(B.head).sub(wp(neck)); if (headDir.lengthSq() < 1e-4) headDir.set(0, 1, 0); headDir.normalize();
      const part = (name, bone, a, b, r, par) => {
        if (!bone) return null; const d = b.clone().sub(a), len = d.length(); if (len < .03) return null; d.divideScalar(len);
        const c = a.clone().add(b).multiplyScalar(.5); c.y = Math.max(c.y, S.ground + r + .02);
        const q = new Q().setFromUnitVectors(new V(0, 1, 0), d), hh = Math.max(.02, len / 2 - r);
        const body = addBody(W, new J.CapsuleShape(hh, r), c, q, 1, 2);
        const p = { name, bone, body, bq0: q.clone().invert(), q0: wq(bone), off: wp(bone).sub(c).applyQuaternion(q.clone().invert()), par };
        R.parts.push(p);
        if (par) {
          const s = new J.SwingTwistConstraintSettings(), at = new J.RVec3(a.x, a.y, a.z), ax = new J.Vec3(d.x, d.y, d.z);
          const pl = new V(1, 0, 0); if (Math.abs(d.x) > .9) pl.set(0, 0, 1); pl.addScaledVector(d, -pl.dot(d)).normalize(); const pv = new J.Vec3(pl.x, pl.y, pl.z);
          s.mPosition1 = at; s.mPosition2 = at; s.mTwistAxis1 = ax; s.mTwistAxis2 = ax; s.mPlaneAxis1 = pv; s.mPlaneAxis2 = pv;
          const cone = /head/.test(name) ? .5 : /fore|calf/.test(name) ? 1.15 : 1.0; s.mNormalHalfConeAngle = cone; s.mPlaneHalfConeAngle = cone; s.mTwistMinAngle = -.3; s.mTwistMaxAngle = .3;
          const con = s.Create(par.body, body); W.ps.AddConstraint(con); R.cons.push(con); J.destroy(s); J.destroy(at); J.destroy(ax); J.destroy(pv);
        }
        return p;
      };
      const k = clampS(wp(B.head).distanceTo(wp(B.pelvis)) / .62, .6, 2.2);
      const torso = part('torso', B.pelvis, wp(B.pelvis), wp(neck), .16 * k, null); if (!torso) return null;
      part('head', B.head, wp(B.head), wp(B.head).addScaledVector(headDir, .24 * k), .11 * k, torso);
      for (const sd of ['L', 'R']) {
        const o = B[sd]; if (!o) continue;
        const up = part(sd + 'up', o.up, wp(o.up), wp(o.fore), .065 * k, torso);
        if (up) part(sd + 'fore', o.fore, wp(o.fore), wp(o.hand), .055 * k, up);
        const th = part(sd + 'thigh', o.thigh, wp(o.thigh), wp(o.calf), .095 * k, torso);
        if (th) part(sd + 'calf', o.calf, wp(o.calf), wp(o.foot), .075 * k, th);
      }
      /* دفعة الضربة: الجذع والراس بياخدوا أكبر دفعة فيقع لورا */
      const sp = 2.6 + Math.min(4, (power || 1) * 2);
      for (const p of R.parts) { const m = p.name === 'torso' || p.name === 'head' ? 1 : .55; const v = new J.Vec3(dir.x * sp * m, 2.2 * m + Math.random(), dir.z * sp * m); W.bi.SetLinearVelocity(p.body.GetID(), v); J.destroy(v); }
      A.holder.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
      W.rags.push(R); return R;
    } catch (e) { PHX.err += ' rag:' + e.message; return null; }
  };
  const clampS = (v, a, b) => Math.max(a, Math.min(b, v));
  /* انقل وضع الأجسام الفيزيائية على العظام */
  function applyRag(R) {
    const T = window.THREE, V = T.Vector3, Q = T.Quaternion, pq = new Q(), bq = new Q();
    for (const p of R.parts) {
      const r = p.body.GetRotation(); bq.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW());
      const delta = bq.clone().multiply(p.bq0), world = delta.clone().multiply(p.q0), bone = p.bone;
      bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(pq);
      bone.quaternion.copy(pq.invert().multiply(world));
      if (p.name === 'torso') { const c = p.body.GetPosition(); bone.position.copy(bone.parent.worldToLocal(p.off.clone().applyQuaternion(bq).add(new V(c.GetX(), c.GetY(), c.GetZ())))); }
      bone.updateWorldMatrix(false, false);
    }
  }
  function freeRag(W, R) { for (const c of R.cons) { try { W.ps.RemoveConstraint(c); } catch (e) { } } for (const p of R.parts) dropBody(W, p.body); R.done = true; }

  /* ---------- حطام حجارة ---------- */
  PHX.debris = function (S, pos, n, power) {
    const W = PHX.world(S); if (!W) return; const J = PHX.J, T = window.THREE;
    if (!W.mesh) { W.mesh = new T.InstancedMesh(new T.DodecahedronGeometry(.13, 0), new T.MeshStandardMaterial({ color: '#b89a72', roughness: 1, flatShading: true }), 36); W.mesh.count = 0; W.mesh.frustumCulled = false; S.scene.add(W.mesh); W.next = 0; }
    for (let i = 0; i < n; i++) {
      const slot = W.next++ % 36; if (W.deb[slot]) dropBody(W, W.deb[slot].body);
      const s = .6 + Math.random() * .8, a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 3 * (power || 1);
      const p = new T.Vector3(pos.x + Math.sin(a) * .4, S.ground + .25 + Math.random() * .3, pos.z + Math.cos(a) * .4);
      const body = addBody(W, new J.SphereShape(.1 * s), p, new T.Quaternion(), 1, 1);
      const vel = new J.Vec3(Math.sin(a) * v, 3 + Math.random() * 4, Math.cos(a) * v); W.bi.SetLinearVelocity(body.GetID(), vel); J.destroy(vel);
      W.deb[slot] = { body, s, t: 0 };
    }
    W.mesh.count = Math.min(36, W.next);
  };
  const _m = () => PHX._m || (PHX._m = { m: new window.THREE.Matrix4(), p: new window.THREE.Vector3(), q: new window.THREE.Quaternion(), s: new window.THREE.Vector3() });
  PHX.step = function (S, dt) {
    const W = S._phx; if (!W || W.dead || (!W.rags.length && !W.deb.some(Boolean))) return;
    try {
      W.jolt.Step(Math.min(dt, 1 / 30), dt > 1 / 55 ? 2 : 1);
      for (const R of W.rags) { R.t += dt; applyRag(R);
        const sh = R.A.shadow, par = sh && sh.parent; if (par) { const v = R.parts[0].bone.getWorldPosition(new window.THREE.Vector3()); par.worldToLocal(v); sh.position.x = v.x; sh.position.z = v.z; }
        if (R.t > 3.5) freeRag(W, R); }   /* بعد ما يستقر: يتثبّت على الأرض */
      W.rags = W.rags.filter(r => !r.done);
      if (W.mesh) {
        const o = _m(); let moved = false;
        for (let i = 0; i < W.deb.length; i++) {
          const d = W.deb[i]; if (!d) continue; d.t += dt;
          const c = d.body.GetPosition(), r = d.body.GetRotation(); o.p.set(c.GetX(), c.GetY(), c.GetZ()); o.q.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW()); o.s.setScalar(d.t > 3 ? Math.max(0, d.s * (4 - d.t)) : d.s);
          W.mesh.setMatrixAt(i, o.m.compose(o.p, o.q, o.s)); moved = true;
          if (d.t > 4) { dropBody(W, d.body); W.deb[i] = null; }
        }
        if (moved) W.mesh.instanceMatrix.needsUpdate = true;
      }
    } catch (e) { PHX.err += ' step:' + e.message; W.dead = 1; }
  };
  PHX.dispose = function (S) { if (S._ek) { try { window.effekseer.releaseContext(S._ek.ctx); } catch (e) { } S._ek = null; } const W = S._phx; S._phx = null; if (W && W.jolt) { try { PHX.J.destroy(W.jolt); } catch (e) { } } const n = S._nav; S._nav = null; if (n && n.mesh) { try { n.query.destroy(); n.mesh.destroy(); } catch (e) { } } };

  /* ---------- مؤثرات Effekseer (انفجار، ضربة، علاج) — بتترسم فوق المشهد ---------- */
  const EFFECTS = ['Blow1', 'ToonHit', 'Cure1'];
  function makeEk(S) {
    const ctx = window.effekseer.createContext(); ctx.init(S.renderer.getContext()); const E = { ctx, fx: {}, live: [], last: {} };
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
      const cam = S.camera, r = S.renderer; r.resetState(); r.setRenderTarget(null);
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
