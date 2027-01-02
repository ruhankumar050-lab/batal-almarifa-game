/* PH4 GFX — طبقة الشكل: غروب ذهبي، HDRI، ظلال ناعمة، رمل (Displacement/Normal/Roughness)، جسيمات،
   ضباب حجمي، قماش محاكى، نفاذ ضوء، Clear Coat، مشاعل (Emission + Instancing + Bevel)، AO بتتبّع الأشعة، Motion Blur.
   كل حاجة مربوطة بمستوى الجهاز S.tier (0 ضعيف · 1 متوسط · 2 قوي). لو أي جزء فشل اللعبة بتكمل عادي. */
(function () {
  const T = window.THREE, PH4 = window.PH4; if (!T || !PH4) return;
  const V3 = T.Vector3, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const TOUCH = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  const SUN = new V3(-.72, .42, -.55).normalize();   /* شمس واطية = Golden Hour */

  /* ---------- Procedural Noise ---------- */
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function vnoise(x, y, per) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const w = i => per ? ((i % per) + per) % per : i; const a = hash(w(xi), w(yi)), b = hash(w(xi + 1), w(yi)), c = hash(w(xi), w(yi + 1)), d = hash(w(xi + 1), w(yi + 1));
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function fbm(x, y, oct, per) { let s = 0, a = .5, f = 1; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, per ? per * f : 0); f *= 2; a *= .5; } return s; }

  function cnv(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
  function tex(c, srgb, rep) { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); } t.anisotropy = 4; return t; }
  function pixels(n, fn) { return cnv(n, n, g => { const im = g.createImageData(n, n), d = im.data; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = fn(x, y), i = (y * n + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } g.putImageData(im, 0, 0); }); }

  /* خامة سطح: Albedo + Normal + Roughness من نفس دالة الارتفاع */
  function surfaceMaps(n, col, hFn, bump, rough, rep) {
    const H = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = hFn(x / n, y / n);
    const at = (x, y) => H[((y + n) % n) * n + ((x + n) % n)];
    const albedo = pixels(n, (x, y) => { const k = .82 + at(x, y) * .34 + (hash(x, y) - .5) * .1; return [col[0] * k, col[1] * k, col[2] * k]; });
    const normal = pixels(n, (x, y) => { let nx = (at(x - 1, y) - at(x + 1, y)) * bump, ny = (at(x, y + 1) - at(x, y - 1)) * bump, l = Math.hypot(nx, ny, 1); return [(nx / l * .5 + .5) * 255, (ny / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255]; });
    const roughness = pixels(n, (x, y) => { const r = clamp(rough + (at(x, y) - .5) * .25 - (hash(y, x) > .985 ? .45 : 0), 0, 1) * 255; return [r, r, r]; });
    return { map: tex(albedo, true, rep), normalMap: tex(normal, false, rep), roughnessMap: tex(roughness, false, rep) };
  }

  /* ---------- HDRI: سما غروب بقيم إضاءة أعلى من ١ ---------- */
  function hdriEnv(R) {
    const sc = new T.Scene();
    const sky = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { sun: { value: SUN } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 sun; varying vec3 d; void main(){ vec3 n=normalize(d); float h=n.y; vec3 c = h>0. ? mix(vec3(1.15,.62,.34), vec3(.16,.24,.48), pow(h,.55)) : mix(vec3(.75,.46,.27), vec3(.2,.13,.09), -h); float s=max(dot(n,sun),0.); c += vec3(1.,.66,.32)*pow(s,8.)*1.2 + vec3(7.,4.6,2.4)*pow(s,400.); gl_FragColor=vec4(c,1.); }' });
    sc.add(new T.Mesh(new T.SphereGeometry(10, 32, 24), sky));
    const pm = new T.PMREMGenerator(R), rt = pm.fromScene(sc, 0.02); pm.dispose(); sky.dispose(); return rt;
  }
  function skyGolden() {
    return tex(cnv(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); [[0, '#1b2350'], [.3, '#3d3f74'], [.41, '#b8627a'], [.47, '#f29a55'], [.5, '#ffd28a'], [.62, '#b9774e'], [1, '#3a2418']].forEach(s => gr.addColorStop(s[0], s[1])); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      /* سحاب من الـ noise */
      const cl = cnv(512, 128, gg => { const im = gg.createImageData(512, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 512; x++) { const v = fbm(x / 64, y / 18, 5, 8), a = clamp((v - .48) * 3.2, 0, 1) * Math.sin(PI * y / 128), i = (y * 512 + x) * 4; im.data[i] = 255; im.data[i + 1] = 176 + v * 50; im.data[i + 2] = 140; im.data[i + 3] = a * 200; } gg.putImageData(im, 0, 0); });
      g.drawImage(cl, 0, h * .24, w, h * .24);
      /* قرص الشمس في نفس اتجاه ضوء المشهد */
      const u = .5 + Math.atan2(SUN.z, -SUN.x) / (2 * PI), sx = ((u % 1) + 1) % 1 * w, sy = h * (.5 - Math.asin(SUN.y) / PI * .55);
      const sg = g.createRadialGradient(sx, sy, 3, sx, sy, 150); sg.addColorStop(0, 'rgba(255,250,225,1)'); sg.addColorStop(.09, 'rgba(255,230,160,.95)'); sg.addColorStop(.3, 'rgba(255,170,90,.35)'); sg.addColorStop(1, 'rgba(255,140,70,0)'); g.fillStyle = sg; g.fillRect(0, 0, w, h);
    }), true);
  }

  /* ---------- أدوات ---------- */
  function beveledBox(w, h, d, b) {   /* Bevel: صندوق بحواف مكسورة */
    const g = new T.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, v = new V3(), c = new V3(); b = Math.min(b, w / 3, h / 3, d / 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -w / 2 + b, w / 2 - b), clamp(v.y, -h / 2 + b, h / 2 - b), clamp(v.z, -d / 2 + b, d / 2 - b)); v.sub(c); if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(b).add(c); p.setXYZ(i, v.x, v.y, v.z); } }
    /* UV بمقاس العالم عشان الخامة ما تتمطّش */
    const uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ax >= ay && ax >= az) uv.setXY(i, p.getZ(i) / 2, p.getY(i) / 2); else if (ay >= az) uv.setXY(i, p.getX(i) / 2, p.getZ(i) / 2); else uv.setXY(i, p.getX(i) / 2, p.getY(i) / 2); }
    return g;
  }
  function softSprite(noisy) {
    return tex(cnv(128, 128, g => { const im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const r = Math.hypot(x - 64, y - 64) / 64; let a = clamp(1 - r, 0, 1); a = a * a * (3 - 2 * a); if (noisy) a *= clamp(fbm(x / 22, y / 22, 4) * 1.9 - .35, 0, 1); const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = a * 255; } g.putImageData(im, 0, 0); }), true);
  }

  /* ---------- Particle System ---------- */
  function particles(G, max, additive) {
    const geo = new T.BufferGeometry(), pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('col', new T.BufferAttribute(col, 4)); geo.setAttribute('size', new T.BufferAttribute(size, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, uniforms: { map: { value: G.dot }, scale: { value: 500 } },
      vertexShader: 'attribute vec4 col; attribute float size; uniform float scale; varying vec4 vc; void main(){ vc=col; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=min(160., size*scale/max(.1,-mv.z)); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 vc; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vc.rgb, vc.a*t.a); if(gl_FragColor.a<.01) discard;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const pts = new T.Points(geo, m); pts.frustumCulled = false; pts.renderOrder = 5;
    const P = []; let next = 0; for (let i = 0; i < max; i++) P.push({ t: 1, life: 0 });
    return { pts, geo, mat: m,
      emit(x, y, z, vx, vy, vz, life, sz, c, a, grav, drag, grow) { const p = P[next]; next = (next + 1) % max; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = life; p.sz = sz; p.c = c; p.a = a; p.g = grav; p.d = drag; p.gr = grow || 0; },
      step(dt, floor) { for (let i = 0; i < max; i++) { const p = P[i]; if (p.t >= p.life) { size[i] = 0; col[i * 4 + 3] = 0; continue; } p.t += dt; const k = p.t / p.life, dr = Math.exp(-p.d * dt); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < floor) { p.y = floor; p.vy = 0; p.vx *= .8; p.vz *= .8; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; size[i] = p.sz * (1 + p.gr * k); col[i * 4] = p.c[0]; col[i * 4 + 1] = p.c[1]; col[i * 4 + 2] = p.c[2]; col[i * 4 + 3] = p.a * Math.min(1, k * 8) * (1 - k); }
        geo.attributes.position.needsUpdate = geo.attributes.col.needsUpdate = geo.attributes.size.needsUpdate = true; } };
  }

  /* ---------- Sand: Displacement + محاكاة الانطباع ---------- */
  function buildSand(S, G, radius) {
    const tier = S.lite ? 0 : S.tier, seg = tier >= 2 ? (TOUCH ? 144 : 190) : (tier >= 1 ? 128 : 64), half = radius;
    const geo = new T.PlaneGeometry(half * 2, half * 2, seg, seg); geo.rotateX(-PI / 2);
    const p = geo.attributes.position, n = p.count, base = new Float32Array(n), dent = new Float32Array(n), ao = new Float32Array(n), col = new Float32Array(n * 3), uv = geo.attributes.uv;
    const sol = (S.solids || []).filter(b => !b.roof);
    /* Ray Tracing مخبوز: من كل نقطة أرض بنطلق أشعة ونختبرها ضد صناديق الحلبة (ظل محيطي AO) */
    const dirs = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, e = i % 2 ? .35 : .85; dirs.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]); }
    const hit = (ox, oy, oz, d, b) => { let t0 = 0, t1 = 3.5; for (const [o, dd, lo, hi] of [[ox, d[0], b.x0, b.x1], [oy, d[1], b.y0 || 0, b.y1], [oz, d[2], b.z0, b.z1]]) { if (Math.abs(dd) < 1e-6) { if (o < lo || o > hi) return false; continue; } let a = (lo - o) / dd, c = (hi - o) / dd; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return false; } return true; };
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      const dune = clamp((r - radius * .6) / (radius * .35), 0, 1) * fbm(x * .22 + 9, z * .22 + 3, 3) * .55;   /* كثبان على الأطراف بعيد عن اللعب */
      base[i] = (fbm(x * .9, z * .9, 4) - .5) * .02 + dune;
      let o = 0; const near = sol.filter(b => x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3);
      if (near.length) for (const d of dirs) if (near.some(b => hit(x, S.ground + .02, z, d, b))) o++;
      ao[i] = 1 - o / 12 * .6;
      uv.setXY(i, x / 4, z / 4);
      if (r > radius) { p.setX(i, x / r * radius); p.setZ(i, z / r * radius); }
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const maps = surfaceMaps(tier >= 1 ? 256 : 128, [214, 170, 112], (u, v) => fbm(u * 8, v * 8, 4, 8) * .7 + (.5 + .5 * Math.sin((v * 14 + fbm(u * 4, v * 4, 2, 4) * 3) * 2 * PI)) * .18 + (hash(u * 991, v * 787) > .9 ? .2 : 0), tier >= 1 ? 3.2 : 0, .93, 1);
    const mat = new T.MeshStandardMaterial({ map: maps.map, normalMap: tier >= 1 ? maps.normalMap : null, roughnessMap: tier >= 1 ? maps.roughnessMap : null, roughness: 1, metalness: 0, vertexColors: true, envMapIntensity: .55, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const mesh = new T.Mesh(geo, mat); mesh.position.y = S.ground + .02; mesh.receiveShadow = true; S.scene.add(mesh);
    const step = half * 2 / seg, row = seg + 1;
    const tint = new Float32Array(n); for (let i = 0; i < n; i++) tint[i] = (fbm(p.getX(i) * .25, p.getZ(i) * .25, 3) - .5) * .35;
    let wait = 0; const paint = i => { const h = Math.max(-.016, base[i] + dent[i]); p.setY(i, h); const k = ao[i] * clamp(1 + dent[i] * (dent[i] < 0 ? 11 : 6) + tint[i], .55, 1.18); col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k; };
    for (let i = 0; i < n; i++) paint(i); geo.computeVertexNormals();
    const live = new Set();
    return { mesh,
      press(x, z, rad, depth) {   /* قدم أو ضربة أرضية: حفرة بحافة مرتفعة */
        const R = rad * 1.5, ci = Math.round((x + half) / step), cj = Math.round((z + half) / step), k = Math.ceil(R / step);
        for (let j = cj - k; j <= cj + k; j++) for (let i = ci - k; i <= ci + k; i++) { if (i < 0 || j < 0 || i > seg || j > seg) continue; const id = j * row + i, d = Math.hypot(p.getX(id) - x, p.getZ(id) - z); if (d > R) continue;
          if (d < rad) dent[id] = Math.min(dent[id], -depth * (1 - d * d / (rad * rad))); else if (dent[id] > -.004) dent[id] = Math.max(dent[id], depth * .35 * Math.sin((d - rad) / (R - rad) * PI)); live.add(id); }
      },
      update(dt) { if (!live.size) return; if ((wait += dt) < .05) return; const f = Math.exp(-wait * .25); wait = 0; let ch = 0; for (const id of live) { dent[id] *= f; paint(id); ch++; if (Math.abs(dent[id]) < .004) { dent[id] = 0; paint(id); live.delete(id); } } if (ch) { p.needsUpdate = true; geo.attributes.color.needsUpdate = true; } } };
  }

  /* ---------- Cloth Simulation (Verlet) + نفاذ الضوء خلال القماش ---------- */
  function banner(S, G, x, z, yaw, hgt) {
    const nx = 9, ny = 12, w = 1.35, h = 2.1, cw = w / (nx - 1), ch = h / (ny - 1);
    const geo = new T.PlaneGeometry(w, h, nx - 1, ny - 1), p = geo.attributes.position, pts = [], links = [];
    const right = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), top = S.ground + hgt;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const off = -w / 2 + i * cw, v = new V3(x + right.x * off, top - j * ch, z + right.z * off); pts.push({ p: v, o: v.clone(), pin: j === 0 }); p.setXYZ(j * nx + i, v.x, v.y, v.z); }
    const L = (a, b) => links.push([a, b, pts[a].p.distanceTo(pts[b].p)]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i < nx - 1) L(k, k + 1); if (j < ny - 1) L(k, k + nx); if (i < nx - 1 && j < ny - 1) { L(k, k + nx + 1); L(k + 1, k + nx); } }
    const m = new T.Mesh(geo, G.cloth); m.castShadow = true; m.frustumCulled = false; S.scene.add(m);
    const pole = new T.Mesh(G.poleGeo, G.bronze); pole.scale.y = hgt + .15; pole.castShadow = true; const parts = [m];
    for (const s of [-1, 1]) { const q = pole.clone(); q.position.set(x + right.x * s * (w / 2 + .06), S.ground + (hgt + .15) / 2, z + right.z * s * (w / 2 + .06)); S.scene.add(q); parts.push(q); }
    const nrm = new V3(Math.sin(yaw), 0, Math.cos(yaw)), tmp = new V3(); let t = Math.random() * 9;
    return { x, z, parts, update(dt) { dt = Math.min(dt, 1 / 30); t += dt; const gust = (1.6 + Math.sin(t * 1.3) + Math.sin(t * 3.7) * .5);
      for (let k = 0; k < pts.length; k++) { const q = pts[k]; if (q.pin) continue; const vx = (q.p.x - q.o.x) * .97, vy = (q.p.y - q.o.y) * .97, vz = (q.p.z - q.o.z) * .97; q.o.copy(q.p); const f = gust * (1 + Math.sin(t * 5 + q.p.y * 4 + (k % nx) * .7)) * 2.1 * dt * dt; q.p.x += vx + nrm.x * f; q.p.y += vy - 9.8 * dt * dt; q.p.z += vz + nrm.z * f; }
      for (let it = 0; it < 4; it++) for (const l of links) { const a = pts[l[0]], b = pts[l[1]]; tmp.subVectors(b.p, a.p); const d = tmp.length() || 1e-6; tmp.multiplyScalar((d - l[2]) / d); if (a.pin) { if (!b.pin) b.p.sub(tmp); } else if (b.pin) a.p.add(tmp); else { tmp.multiplyScalar(.5); a.p.add(tmp); b.p.sub(tmp); } }
      for (let k = 0; k < pts.length; k++) { const v = pts[k].p; p.setXYZ(k, v.x, v.y, v.z); } p.needsUpdate = true; geo.computeVertexNormals(); } };
  }
  function clothMat() {
    const c = cnv(256, 384, (g, w, h) => { g.fillStyle = '#8f1d1b'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.fillStyle = 'rgba(0,0,0,' + (hash(y, 1) * .12) + ')'; g.fillRect(0, y, w, 1); }
      g.strokeStyle = '#e8b84a'; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 9; g.beginPath(); g.arc(128, 170, 62, .75 * PI, 2.25 * PI); g.stroke(); g.fillStyle = '#e8b84a'; g.font = 'bold 54px serif'; g.textAlign = 'center'; g.fillText('SPQR', 128, 300); g.font = '86px serif'; g.fillText('★', 128, 200); });
    const m = new T.MeshStandardMaterial({ map: tex(c, true), side: T.DoubleSide, roughness: .85 }); m.emissive = new T.Color('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = .16;   /* Subsurface: الشمس بتنوّر القماش من ورا */
    return m;
  }

  /* ---------- Subsurface / حافة ضوء + Clear Coat للشخصيات ---------- */
  function skinify(S, root) {
    root.traverse(o => {
      if (!o.isMesh || !o.material || o.userData.gfx) return; o.userData.gfx = 1;
      if (S.tier >= 1) { o.castShadow = true; o.receiveShadow = S.tier >= 2; }
      const conv = m => {
        if (!m || !m.isMeshStandardMaterial || m.userData.gfx) return m;
        let out = m;
        /* من غير Clear Coat على الشخصيات: تقيلة على الموبايل وممكن تطلع قيم بايظة على المعدن */
        out.userData.gfx = 1; out.envMapIntensity = .9;
        const prev = out.onBeforeCompile, prevKey = out.customProgramCacheKey && out.customProgramCacheKey.bind(out);
        out.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float gfxRim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); if(!(gfxRim>=0.&&gfxRim<=1.)) gfxRim=0.;\n outgoingLight += gfxRim * (diffuseColor.rgb * .8 + vec3(.07,.03,.012)) * vec3(1.25,.85,.55);\n#include <opaque_fragment>'); };
        out.customProgramCacheKey = () => 'gfxrim' + (prevKey ? prevKey() : ''); out.needsUpdate = true; return out;
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
  }

  /* تفاصيل إجرائية بإحداثيات العالم لحجر الحلبة (لون + خشونة) */
  function stoneDetail(m) {
    if (!m || !m.isMeshStandardMaterial || m.userData.gfxStone) return; m.userData.gfxStone = 1; m.envMapIntensity = .7;
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 gW;').replace('#include <project_vertex>', '#include <project_vertex>\n gW=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 gW;\nfloat gH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat gN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(gH(i),gH(i+vec3(1,0,0)),f.x),mix(gH(i+vec3(0,1,0)),gH(i+vec3(1,1,0)),f.x),f.y),mix(mix(gH(i+vec3(0,0,1)),gH(i+vec3(1,0,1)),f.x),mix(gH(i+vec3(0,1,1)),gH(i+vec3(1,1,1)),f.x),f.y),f.z);}')
        .replace('#include <map_fragment>', '#include <map_fragment>\n float gn=gN(gW*1.7)*.6+gN(gW*7.)*.4; diffuseColor.rgb*=mix(.66,1.22,gn)*vec3(1.06,.93,.78);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(gn-.5)*.5,.25,1.);');
    };
    m.customProgramCacheKey = () => 'gfxstone'; m.needsUpdate = true;
  }

  /* ---------- Post: ACES + Bloom + Motion Blur ---------- */
  function makePost(S) {
    const R = S.renderer, size = new T.Vector2(); const opt = { type: T.HalfFloatType, depthBuffer: false };
    const main = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 2 }), b1 = new T.WebGLRenderTarget(2, 2, opt), b2 = new T.WebGLRenderTarget(2, 2, opt);
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
    const mk = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    const bright = mk('uniform sampler2D t; uniform vec2 px; varying vec2 v; vec3 ok(vec3 c){ if(any(isnan(c))||any(isinf(c))) return vec3(0.); float l=c.r+c.g+c.b; if(!(l>=0.&&l<3000.)) return vec3(0.); return min(c,vec3(40.)); } void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i+=2) for(int j=-1;j<=1;j+=2) c+=ok(texture2D(t,v+px*vec2(i,j)).rgb); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*max(l-1.15,0.)/max(l,.001),1.); }', { t: { value: null }, px: { value: new T.Vector2() } });
    const blur = mk('uniform sampler2D t; uniform vec2 px; varying vec2 v; void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+px*1.385).rgb+texture2D(t,v-px*1.385).rgb)*.316; c+=(texture2D(t,v+px*3.23).rgb+texture2D(t,v-px*3.23).rgb)*.07; gl_FragColor=vec4(c,1.); }', { t: { value: null }, px: { value: new T.Vector2() } });
    const comp = mk(`uniform sampler2D t, bl; uniform vec2 vel; uniform float rad; varying vec2 v;
      vec3 ok(vec3 c){ if(any(isnan(c))||any(isinf(c))) return vec3(0.); float l=c.r+c.g+c.b; if(!(l>=0.&&l<3000.)) return vec3(0.); return min(c,vec3(40.)); } 
      void main(){ vec2 d=v-.5; vec2 step=vel+d*rad*smoothstep(.08,.6,length(d)); vec3 c=vec3(0.);
        if(dot(step,step)>1e-7){ for(int i=0;i<7;i++) c+=ok(texture2D(t,v+step*(float(i)/6.-.5)).rgb); c/=7.; } else c=ok(texture2D(t,v).rgb);
        c+=ok(texture2D(bl,v).rgb)*.85;
        c*=mix(1.,.68,smoothstep(.35,.85,length(d)));
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.14); c*=mix(vec3(.93,.98,1.1),vec3(1.07,1.0,.9),smoothstep(.0,.8,l));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, { t: { value: null }, bl: { value: null }, vel: { value: new T.Vector2() }, rad: { value: 0 } });
    let w = 0, h = 0; const dirA = new V3(), prev = new V3(0, 0, -1); let pY = 0;
    const pass = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(sc, cam); };
    return {
      target: main,
      render(dt, G) {
        R.getDrawingBufferSize(size); if (size.x !== w || size.y !== h) { w = size.x; h = size.y; main.setSize(w, h); b1.setSize(w >> 2, h >> 2); b2.setSize(w >> 2, h >> 2); }
        R.info.autoReset = false; R.info.reset();
        R.setRenderTarget(main); R.render(S.scene, S.camera);
        bright.uniforms.t.value = main.texture; bright.uniforms.px.value.set(1 / w, 1 / h); pass(bright, b1);
        for (let i = 1; i <= 2; i++) { blur.uniforms.t.value = b1.texture; blur.uniforms.px.value.set(i * 4 / w, 0); pass(blur, b2); blur.uniforms.t.value = b2.texture; blur.uniforms.px.value.set(0, i * 4 / h); pass(blur, b1); }
        /* Motion Blur: من دوران الكاميرا السريع + دفعة شعاعية وقت الضربة/الاندفاع */
        S.camera.getWorldDirection(dirA); let yawD = Math.atan2(dirA.x, dirA.z) - Math.atan2(prev.x, prev.z); yawD = Math.atan2(Math.sin(yawD), Math.cos(yawD)); const pitchD = dirA.y - prev.y; prev.copy(dirA);
        const k = dt > 0 ? clamp((1 / 60) / dt, .2, 1.5) : 1;
        comp.uniforms.vel.value.set(Math.abs(yawD) > .006 ? clamp(yawD * k * .35, -.035, .035) : 0, Math.abs(pitchD) > .006 ? clamp(-pitchD * k * .35, -.02, .02) : 0);
        comp.uniforms.rad.value = G.punch * .016;
        comp.uniforms.t.value = main.texture; comp.uniforms.bl.value = b1.texture; pass(comp, null);
        R.info.autoReset = true;
      },
      dispose() { main.dispose(); b1.dispose(); b2.dispose(); }
    };
  }

  function sunShadow(l, tier, half) { l.castShadow = true; const s = l.shadow, m = tier >= 2 && !TOUCH ? 2048 : 1024; s.mapSize.set(m, m); const c = s.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 5; c.far = 160; s.bias = -.0004; s.normalBias = .035; s.radius = 4; }

  /* ---------- الإعداد ---------- */
  function setup(S) {
    const R = S.renderer, sc = S.scene, tier = S.tier, arena = S.map.id === 'arena';
    const G = S.gfx = { report: {}, t: 0, punch: 0, banners: [], flames: [], actors: new Map(), lights: [], scan: 0, };
    const part = (name, fn) => { try { fn(); G.report[name] = 1; } catch (e) { G.report[name] = String(e && e.message || e); console.warn('gfx ' + name, e); } };
    if (S.tier >= 1 && !S.lite) part('shadows', () => { R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; });
    part('hdri', () => { G.env = hdriEnv(R); sc.environment = G.env.texture; });
    part('golden', () => {
      R.toneMappingExposure = 1.0;
      if (arena) { const old = S.sky.material.map; S.sky.material.map = skyGolden(); old && old.dispose(); sc.fog.color.set('#bd9070'); sc.fog.near = 26; sc.fog.far = 120; }
      if (!arena) { const d = sc.children.find(l => l.isDirectionalLight && l !== sc.userData.fill); if (d && S.tier >= 1 && !S.lite) sunShadow(d, tier, 40); return; }
      const fill = sc.userData.fill; let sun = null;
      sc.children.forEach(l => { if (l.isHemisphereLight) { l.color.set('#9fb4ee'); l.groundColor.set('#8a5a34'); l.intensity = .85; } else if (l.isDirectionalLight && l !== fill) { if (!sun) sun = l; else { l.color.set('#6f8cff'); l.intensity = .5; } } });
      if (fill) { fill.color.set('#ffe3c4'); fill.intensity = .65; }
      sun.color.set('#ffb065'); sun.intensity = 3.1; sun.position.copy(SUN).multiplyScalar(45); G.sun = sun;
      if (S.tier >= 1 && !S.lite) sunShadow(sun, tier, 17);
    });
    G.dot = softSprite(false); G.smoke = softSprite(true);
    part('particles', () => { G.dust = particles(G, tier >= 2 ? 500 : (tier >= 1 ? 300 : 120), false); G.spark = particles(G, tier >= 1 ? 250 : 80, true); sc.add(G.dust.pts, G.spark.pts); });
    if (arena) part('materials', () => { S.mapObj.traverse(o => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!S.lite) stoneDetail(m); }); if (tier >= 1) o.receiveShadow = true; }); });
    if (arena) {
      let rad = 21;
      part('measure', () => { const rc = new T.Raycaster(), o = new V3(0, S.ground + .9, 0), d = []; S.mapObj.updateMatrixWorld(true); for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; rc.set(o, new V3(Math.cos(a), 0, Math.sin(a))); const h = rc.intersectObject(S.mapObj, true)[0]; if (h && h.distance > 13) d.push(h.distance); } if (d.length > 6) { d.sort((a, b) => a - b); rad = clamp(d[d.length >> 1] - .3, 17, 30); } G.rad = rad; });
      part('sand', () => { G.sand = buildSand(S, G, rad); });
      part('bevel', () => {
        const st = surfaceMaps(tier >= 1 ? 256 : 128, [196, 168, 132], (u, v) => { const row = Math.floor(v * 4), bx = (u * 3 + (row % 2) * .5) % 1, by = (v * 4) % 1; const gap = (bx < .04 || by < .07) ? .0 : 1; return gap * (.45 + fbm(u * 10, v * 10, 4, 10) * .55); }, 3, .82, 1);
        const stone = new T.MeshStandardMaterial({ map: st.map, normalMap: tier >= 1 ? st.normalMap : null, roughnessMap: tier >= 1 ? st.roughnessMap : null, roughness: 1, envMapIntensity: .8 });
        const red = new (tier >= 2 ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ color: '#9d231d', roughness: .38, metalness: .15 }); if (tier >= 2) { red.clearcoat = 1; red.clearcoatRoughness = .12; }
        S.coverMeshes.forEach(m => { const q = m.isMesh && m.geometry && m.geometry.parameters; if (!q || q.width == null) return; const isTrim = q.height < .3 && q.depth < 1 || (q.height < .2); const g = beveledBox(q.width, q.height, q.depth, .09); m.geometry.dispose(); m.geometry = g; m.material = isTrim ? red : stone; m.castShadow = tier >= 1; m.receiveShadow = tier >= 1; });
      });
      part('props', () => {   /* Instancing: أعمدة ومشاعل وحصى */
        G.bronze = new T.MeshStandardMaterial({ color: '#b8863b', metalness: .9, roughness: .32 }); G.poleGeo = new T.CylinderGeometry(.045, .055, 1, 10);
        const n = 8, pr = rad - 2.2, mtx = new T.Matrix4(), q = new T.Quaternion(), one = new V3(1, 1, 1);
        const marble = new T.MeshStandardMaterial({ color: '#e6d3b3', roughness: .42, envMapIntensity: .9 }); if (!S.lite) stoneDetail(marble);
        const inst = (geo, mat, y, count) => { const m = new T.InstancedMesh(geo, mat, count || n); for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI; mtx.compose(new V3(Math.cos(a) * pr, S.ground + y, Math.sin(a) * pr), q, one); m.setMatrixAt(i, mtx); } m.castShadow = tier >= 1; m.receiveShadow = tier >= 1; sc.add(m); return m; };
        inst(beveledBox(1.1, .35, 1.1, .07), marble, .17); inst(new T.CylinderGeometry(.3, .38, 2.4, 20, 4), marble, 1.55); inst(beveledBox(.9, .22, .9, .06), marble, 2.86);
        inst(new T.CylinderGeometry(.46, .2, .36, 20, 1, false), G.bronze, 3.15);
        const fm = new T.MeshBasicMaterial({ map: G.smoke, color: new T.Color(5, 1.9, .45), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
        for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI, x = Math.cos(a) * pr, z = Math.sin(a) * pr;
          for (let k = 0; k < 2; k++) { const s = new T.Sprite(new T.SpriteMaterial({ map: G.dot, color: k ? new T.Color(6, 3.2, 1) : new T.Color(3, .9, .18), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); s.position.set(x, S.ground + 3.55 - k * .1, z); sc.add(s); G.flames.push({ s, k, w: k ? .45 : .95, h: k ? .65 : 1.25, ph: Math.random() * 9, x, z }); } }
        fm.dispose();
        if (tier >= 2 && !TOUCH) for (let i = 0; i < 4; i++) {   /* الأضواء النقطية على الكمبيوتر بس */ const a = (i * 2 + .5) / n * 2 * PI, l = new T.PointLight('#ff8a32', 14, 13, 1.6); l.position.set(Math.cos(a) * (pr - .5), S.ground + 3.4, Math.sin(a) * (pr - .5)); sc.add(l); G.lights.push(l); }
        /* حصى: Subdivision + Noise */
        const rock = new T.IcosahedronGeometry(1, 2), rp = rock.attributes.position, v = new V3(); for (let i = 0; i < rp.count; i++) { v.fromBufferAttribute(rp, i); v.multiplyScalar(.65 + fbm(v.x * 2 + v.z, v.y * 2, 3) * .75); rp.setXYZ(i, v.x, v.y * .6, v.z); } rock.computeVertexNormals();
        const N = S.lite ? 60 : tier >= 2 ? 420 : (tier >= 1 ? 220 : 80), rocks = new T.InstancedMesh(rock, new T.MeshStandardMaterial({ color: '#a98a66', roughness: .95 }), N), e = new T.Euler(), sv = new V3();
        for (let i = 0; i < N; i++) { const a = hash(i, 2) * 2 * PI, r = 9 + Math.sqrt(hash(i, 5)) * (rad - 9.4), s = .025 + Math.pow(hash(i, 9), 3) * .14; q.setFromEuler(e.set(0, hash(i, 3) * 6, hash(i, 4) * .4)); mtx.compose(new V3(Math.cos(a) * r, S.ground + .02 + (r > rad * .7 ? .06 : 0), Math.sin(a) * r), q, sv.setScalar(s)); rocks.setMatrixAt(i, mtx); }
        rocks.castShadow = tier >= 2; rocks.receiveShadow = tier >= 1; sc.add(rocks);
      });
      part('cloth', () => { G.cloth = clothMat(); const n = S.lite ? 4 : tier >= 2 ? 8 : (tier >= 1 ? 6 : 4); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + (n === 8 ? 0 : PI / 8), r = rad - 2.6; const x = Math.cos(a) * r, z = Math.sin(a) * r; const b = banner(S, G, x, z, Math.atan2(-x, -z), 3.9); for (let k = 0; k < 40; k++) b.update(1 / 30); G.banners.push(b); } });
      if (!S.lite) part('fog', () => {   /* Volumetric: طبقات ضباب رملي + أشعة شمس */
        G.puffs = []; const n = TOUCH ? 16 : (tier >= 2 ? 34 : (tier >= 1 ? 20 : 8));
        for (let i = 0; i < n; i++) { const a = hash(i, 21) * 2 * PI, r = 13 + hash(i, 22) * (rad - 12), s = new T.Sprite(new T.SpriteMaterial({ map: G.smoke, color: '#f0b985', transparent: true, opacity: .16 + hash(i, 23) * .1, depthWrite: false, rotation: hash(i, 24) * 6 })); s.position.set(Math.cos(a) * r, S.ground + .6 + hash(i, 25) * 1.6, Math.sin(a) * r); const k = 6 + hash(i, 26) * 6; s.scale.set(k, k * .5, 1); sc.add(s); G.puffs.push({ s, a, r, v: .008 + hash(i, 27) * .02, o: s.material.opacity }); }
        if (tier >= 1) { const sh = tex(cnv(64, 256, g => { const im = g.createImageData(64, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const a = Math.pow(Math.sin(PI * x / 63), 2) * Math.sin(PI * y / 255) * (.6 + .4 * vnoise(x / 9, y / 60)), i = (y * 64 + x) * 4; im.data[i] = 255; im.data[i + 1] = 196; im.data[i + 2] = 120; im.data[i + 3] = a * 255; } g.putImageData(im, 0, 0); }), true);
          const m = new T.MeshBasicMaterial({ map: sh, transparent: true, opacity: .085, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }), side = new V3().crossVectors(SUN, new V3(0, 1, 0)).normalize();
          for (let i = 0; i < 6; i++) { const w = 1.4 + hash(i, 31) * 2, p = new T.Mesh(new T.PlaneGeometry(w, 30), m); p.position.copy(side).multiplyScalar((i - 2.5) * 5.5).addScaledVector(SUN, 9).add(new V3(0, S.ground + 1, -4)); p.quaternion.setFromUnitVectors(new V3(0, 1, 0), SUN); sc.add(p); } }
      });
    }
    if (tier >= 1 && !S.lite) part('post', () => { if (!R.capabilities.isWebGL2) throw new Error('no webgl2'); G.post = makePost(S); });
    if (S.lite) part('lite', () => {   /* خامات أرخص للأرضية والمباني (الشخصيات زي ما هي) */
      const cache = new Map();
      const cheap = m => { if (!m || !m.isMeshStandardMaterial || Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') || m.metalness > .6) return m; let n = cache.get(m);
        if (!n) { n = new T.MeshLambertMaterial({ map: m.map, color: m.color, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, vertexColors: m.vertexColors, transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, depthWrite: m.depthWrite }); cache.set(m, n); } return n; };
      const skip = new Set((S.enemies || []).concat(S.hero || [], S.mates || []).map(e => e && e.A && e.A.holder));
      const walk = o => { if (skip.has(o) || o.isSkinnedMesh) return; if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(cheap) : cheap(o.material); o.children.forEach(walk); };
      walk(sc); sc.children.forEach(l => { if (l.isHemisphereLight) l.intensity *= 1.45; });   /* تعويض إضاءة السما */
    });
    scanActors(S);
    part('warm', () => {
      if (!S.perf) { R.compile(sc, S.camera); return; }
      /* نجهّز شيدرات المشهد والمؤثرات بنفس إعدادات هدف الرسم، عشان أول قدرة ما تهنّجش */
      const tmp = new T.Group(), geo = new T.SphereGeometry(.01, 4, 3);
      for (const blend of [T.AdditiveBlending, T.NormalBlending]) for (const side of [T.FrontSide, T.DoubleSide]) for (const fog of [false, true]) tmp.add(new T.Mesh(geo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: blend, side, fog })));
      tmp.position.y = -50; sc.add(tmp); if (!S.boltL) { S.boltL = new T.PointLight('#5b9dff', 0, 13, 2); sc.add(S.boltL); } if (G.post) R.setRenderTarget(G.post.target);
      try { R.compile(sc, S.camera); } finally { R.setRenderTarget(null); sc.remove(tmp); geo.dispose(); }   /* الخامات ما بنعملش لها dispose عشان البرامج تفضل في الكاش */
    });
  }

  function scanActors(S) {
    const G = S.gfx, list = [S.hero].concat(S.enemies || [], S.mates || []);
    for (const e of list) { if (!e || !e.A || !e.A.holder) continue; if (!G.actors.has(e)) { skinify(S, e.A.holder); G.actors.set(e, { x: e.pos.x, z: e.pos.z, hp: e.hp, walk: 0, side: 1, air: false, vy: 0 }); } }
  }
  const SAND = [.86, .66, .44], SPARK = [1.6, 1.0, .45], HOT = [2.6, 2.1, 1.2];
  const rnd = (a, b) => a + Math.random() * (b - a);
  function burst(S, x, y, z, n, sp, col, life, sz, a, grav) { const P = col === SAND ? S.gfx.dust : S.gfx.spark; if (!P) return; for (let i = 0; i < n; i++) { const an = rnd(0, 2 * PI), s = rnd(.3, 1) * sp; P.emit(x, y, z, Math.cos(an) * s, rnd(.2, 1) * sp * .7, Math.sin(an) * s, life * rnd(.6, 1.2), sz * rnd(.7, 1.3), col, a, grav, 2.2, col === SAND ? 1.8 : -.5); } }

  /* ---------- كل إطار ---------- */
  function update(S, dt) {
    const G = S.gfx; G.t += dt; const g = S.ground;
    if ((G.scan += dt) > .4) { G.scan = 0; scanActors(S); }
    G.punch *= Math.exp(-dt * 9);
    /* خطوات، هبوط، ارتداد الضربة (Suspension: زنبرك) */
    for (const [e, st] of G.actors) {
      if (!e.A.holder.visible || !e.A.holder.parent) continue;
      const x = e.pos.x, z = e.pos.z, d = Math.hypot(x - st.x, z - st.z), grounded = e.pos.y < g + .12;
      if (grounded && d < 1.5) { st.walk += d; if (st.walk > .55) { st.walk = 0; st.side = -st.side; const nx = d > 1e-4 ? (z - st.z) / d : 0, nz = d > 1e-4 ? -(x - st.x) / d : 0, fx = x + nx * .17 * st.side, fz = z + nz * .17 * st.side; G.sand && G.sand.press(fx, fz, .2, .03); burst(S, fx, g + .08, fz, d > dt * 6 ? 7 : 3, d > dt * 6 ? 1.3 : .6, SAND, .8, .3, .5, 1.2); } }
      if (dt > 0 && d / dt > 12 && d < 3) { burst(S, x, g + .3, z, 3, 1.2, SAND, .6, .5, .45, .6); if (e === S.hero) G.punch = Math.max(G.punch, .8); }
      if (st.air && grounded) { G.sand && G.sand.press(x, z, .75, .07); burst(S, x, g + .1, z, 22, 4.2, SAND, .9, .34, .45, 2); }
      st.air = e.pos.y > g + .45 || (st.air && !grounded);
      if (e.hp < st.hp - .5) { const hy = e.pos.y + (e.cfgH || (e.A.cfg && e.A.cfg.h) || 1.8) * .66; burst(S, x, hy, z, 18, 5, SPARK, .38, .11, 1, 9); burst(S, x, hy, z, 3, .4, HOT, .14, .9, .8, 0); burst(S, x, g + .1, z, 8, 2, SAND, .7, .4, .5, 1.5); G.punch = 1; }
      st.hp = e.hp; st.x = x; st.z = z;
    }
    /* تأثيرات الأرض من ضربات المهارات */
    if (S.fx) for (const f of S.fx) { if (f.gfxSeen) continue; f.gfxSeen = 1; if ((f.kind === 'slam' || f.kind === 'flash') && f.m.position.y < g + .6 && !f.bone) { const x = f.m.position.x, z = f.m.position.z, r = clamp((f.grow || f.size || .5), .5, 3); G.sand && G.sand.press(x, z, r * .5, .055); burst(S, x, g + .12, z, 14, 1.5 + r, SAND, 1, .42, .5, 1.4); } }
    if (G.sand) G.sand.update(dt);
    if (G.dust) { if (G.sand && Math.random() < dt * 14) G.dust.emit(S.camera.position.x + rnd(-10, 10), g + rnd(.2, 3), S.camera.position.z + rnd(-12, 6), rnd(.5, 1.6), rnd(-.05, .15), rnd(-.2, .4), 3.5, rnd(.03, .07), [1, .82, .56], .8, 0, 0, 0);
      const sc = S.renderer.domElement.height / (2 * Math.tan(S.camera.fov * PI / 360)); G.dust.mat.uniforms.scale.value = G.spark.mat.uniforms.scale.value = sc; G.dust.step(dt, g + .03); G.spark.step(dt, g + .03); }
    for (const b of G.banners) { const near = Math.hypot(b.x - S.camera.position.x, b.z - S.camera.position.z) < 5; for (const o of b.parts) o.visible = !near; if (!near) b.update(dt); }
    for (const f of G.flames) { const k = 1 + Math.sin(G.t * 13 + f.ph) * .12 + Math.sin(G.t * 23 + f.ph * 2) * .1; f.s.scale.set(f.w * (2 - k), f.h * k, 1); f.s.position.y = g + 3.55 - f.k * .1 + (k - 1) * .2; if (!f.k && G.spark && Math.random() < dt * 2) G.spark.emit(f.x + rnd(-.1, .1), g + 3.6, f.z + rnd(-.1, .1), rnd(-.2, .2), rnd(.8, 1.6), rnd(-.2, .2), 1.2, .05, SPARK, 1, -.2, .5, 0); }
    G.lights.forEach((l, i) => { l.intensity = 14 + Math.sin(G.t * 11 + i * 2) * 2.5 + Math.sin(G.t * 27 + i) * 1.5; });
    if (G.puffs) for (const p of G.puffs) { p.a += p.v * dt; p.s.position.x = Math.cos(p.a) * p.r; p.s.position.z = Math.sin(p.a) * p.r; const near = Math.hypot(p.s.position.x - S.camera.position.x, p.s.position.z - S.camera.position.z); p.s.material.opacity = p.o * clamp((near - 4) / 6, 0, 1); }
  }

  PH4.gfx = {
    setup(S) { if (window.__NOGFX) return; try { setup(S); } catch (e) { console.warn('gfx setup', e); S.gfx = null; } },
    render(S, dt) {
      const G = S.gfx; if (!G) { S.renderer.render(S.scene, S.camera); return; }
      try { update(S, dt); } catch (e) { if (!G.err) { G.err = String(e && e.stack || e); console.warn('gfx update', e); } }
      const R = S.renderer;
      if (S.perf && R.shadowMap.enabled) {   /* خريطة الظل تتحسب فريم وفريم: الفرق ١٦ مللي ثانية ومش ملحوظ. عند ٣٠ فريم نرجع لكل فريم */
        if (S._minDt > 20) R.shadowMap.autoUpdate = true; else { R.shadowMap.autoUpdate = false; G.sf = !G.sf; R.shadowMap.needsUpdate = G.sf; }
      }
      if (G.post) { try { G.post.render(dt, G); return; } catch (e) { console.warn('gfx post', e); G.post = null; S.renderer.setRenderTarget(null); } }
      S.renderer.render(S.scene, S.camera);
    },
    dispose(S) { const G = S.gfx; if (!G) return; try { G.post && G.post.dispose(); G.env && G.env.dispose(); } catch (e) { } S.gfx = null; }
  };
})();
