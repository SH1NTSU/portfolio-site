// Home page hero. The Vision Arm stands on the name and its gripper follows the pointer (real inverse kinematics from
// js/arm-model.js). The pointer also stirs a small fluid simulation; wherever that liquid flows, the page shows a second
// render of the same scene: orange, with see-through shells and the servos, board and wiring inside.
// Click or tap closes the gripper. With no pointer (phones, idle) the arm wanders by itself. Scrolling floods the
// whole screen with the second render. If WebGL is missing the plain heading in the HTML stays.
import * as THREE from 'three';
import { buildArm, ik, D, mesh, group, box, rbox, cylX, cylY } from './arm-model.js';

const track = document.getElementById('hero'), cv = document.getElementById('arm-canvas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PAPER = 0xF4F2ED, INK = 0x0B0B0B, ORANGE = 0xFF5A1F;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch (e) { /* no WebGL: the plain heading stays */ }
if (renderer) start(); else document.documentElement.classList.add('no-gl');

async function start() {
  await Promise.race([document.fonts.load('400 100px Anton', 'MARCEL'), new Promise((r) => setTimeout(r, 2500))]);
  renderer.autoClear = false;

  /* ---------- The arm, twice: printed (layer 0) and see-through (layers 0 + 1) ---------- */
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(18, 1, 50, 9000);
  const S = (color, roughness, metalness = 0, extra) => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, ...extra });
  const M = {
    white: S(ORANGE, 0.55), graphite: S(0x1b1b1b, 0.5, 0.2), dark: S(0x0d0d0d, 0.6), alu: S(0xd8d5ce, 0.3, 0.6),
    glow: S(PAPER, 0.5, 0, { emissive: PAPER, emissiveIntensity: 0.35 }), rubber: S(0x2a2a2a, 0.9), warm: S(PAPER, 0.4), lensGlass: S(0x2a2a2a, 0.05, 0.3),
  };
  const root = group(scene); root.rotation.y = -Math.PI / 2;   // the arm's own "forward" points at the viewer
  const arm = buildArm(root, M);
  arm.spot.removeFromParent();
  arm.baseG.children.filter((c) => c.geometry.type === 'TubeGeometry').forEach((c) => c.removeFromParent());   // no desk, so no power cable
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b8a8, 1.7));
  const light = (x, y, z, i) => { const l = new THREE.DirectionalLight(0xffffff, i); l.position.set(x, y, z); scene.add(l); };
  light(-500, 900, 700, 2.3); light(700, 250, -300, 1.3);

  // Shell material for the see-through render: ink that thickens towards the silhouette.
  const shell = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    vertexShader: 'varying float f; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); f = 1. - abs(dot(n, normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float f; void main(){ float a = .05 + .8 * pow(f, 3.); gl_FragColor = vec4(vec3(.0033) * a, a); }',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const edgeMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.75 });
  const shells = [];
  root.traverse((o) => { if (o.isMesh) shells.push(o); });
  for (const m of shells) {
    m.userData.solid = m.material;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 35), edgeMat); e.layers.set(1); m.add(e);
  }
  // What the shells hide: six servos, the ESP32, the servo driver and the wiring (the parts listed on the Make page).
  const inside = [], X = { body: S(PAPER, 0.6), trim: S(INK, 0.6), pcb: S(INK, 0.7) };
  const add = (g) => { g.traverse((o) => { o.layers.set(1); if (o.isMesh) inside.push(o); }); return g; };
  const servo = (parent, pos, rot, s = 1) => {   // DS3218 proportions, output shaft up +y; s scales it down to an MG90S
    const g = group(parent, pos); g.rotation.set(...rot); g.scale.setScalar(s);
    mesh(rbox(40, 36, 20, 1.5), X.body, g); mesh(box(54, 3, 20), X.trim, g, [0, 8, 0]); mesh(cylY(9, 4), X.trim, g, [10, 20, 0]); mesh(cylY(3.5, 6), X.body, g, [10, 24, 0]);
    return add(g);
  };
  servo(arm.baseG, [-10, 26, 0], [0, 0, 0]);
  servo(arm.yawG, [-10, 40, 0], [Math.PI / 2, 0, Math.PI / 2]);
  servo(arm.shoulderG, [128, 0, 0], [Math.PI / 2, 0, 0]);
  servo(arm.elbowG, [128, 0, 0], [Math.PI / 2, 0, 0], 0.85);
  servo(arm.rollG, [25, 0, 0], [0, 0, -Math.PI / 2], 0.55);
  servo(arm.rollG, [47, 0, 0], [0, 0, 0], 0.5);
  const board = (x, z, w, d) => { const g = group(arm.baseG, [x, 8, z]); mesh(box(w, 1.8, d), X.pcb, g); mesh(box(w * 0.36, 4, d * 0.6), X.body, g, [-w * 0.2, 2.5, 0]); for (let i = 0; i < 8; i++) mesh(box(1.6, 5, 1.6), X.body, g, [w * 0.05 + i * w * 0.055, 2.5, d * 0.4]); add(g); };
  board(30, 24, 52, 28); board(30, -24, 58, 25);
  const wire = (parent, pts, r = 1.1) => add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 40, r, 6), X.body, parent));
  for (const z of [-7, 0, 7]) {
    wire(arm.yawG, [[-18, 2, z], [-22, 18, z], [-20, 40, z], [0, 44, z]]);
    wire(arm.shoulderG, [[0, 2, z], [34, 9, z], [70, -7, z], [106, 4, z]]);
    wire(arm.elbowG, [[0, 0, z], [36, 7, z], [72, -5, z], [108, 2, z]]);
  }

  /* ---------- Name, drawn once per resize into a mask texture ---------- */
  const tc = document.createElement('canvas'), tg = tc.getContext('2d'), nameTex = new THREE.CanvasTexture(tc);
  nameTex.generateMipmaps = false; nameTex.minFilter = THREE.LinearFilter;
  let W = 1, H = 1, dpr = 1, mm = 1, base = { x: 0, y: 0 };
  const target = (w, h, opt) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...opt });
  const layer = () => new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace }), rtA = layer(), rtB = layer();   // 8-bit sRGB: a quarter of the memory of half floats

  const layout = () => {
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.5, maxDpr);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    rtA.setSize(pw, ph); rtB.setSize(pw, ph);
    tc.width = pw; tc.height = ph; nameTex.dispose();
    const tall = W / H < 0.95, pad = W * (tall ? 0.05 : 0.04), full = W - pad * 2;
    tg.setTransform(dpr, 0, 0, dpr, 0, 0); tg.clearRect(0, 0, W, H); tg.fillStyle = '#fff'; tg.textBaseline = 'alphabetic';
    tg.font = '400 100px Anton, Impact, sans-serif';
    const box1 = (t) => { const m = tg.measureText(t); return { l: m.actualBoundingBoxLeft, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h: tg.measureText('H').actualBoundingBoxAscent }; };
    const a = box1('MARCEL'), b = box1('BUDZISZEWSKI');
    const put = (t, m, x, y, w, h) => { tg.save(); tg.translate(x, y); tg.scale(w / m.w, h / m.h); tg.fillText(t, m.l, 0); tg.restore(); };
    const foot = parseFloat(getComputedStyle(track).getPropertyValue('--foot')) || 120;   // room for the line of copy under the name
    if (tall) {
      const h1 = Math.min(full * a.h / a.w, H * 0.2), h2 = Math.min(full * b.h / b.w * 1.7, H * 0.15), y2 = H - foot;
      put('BUDZISZEWSKI', b, pad, y2, full, h2); put('MARCEL', a, pad, y2 - h2 - 10, full, h1);
      base = { x: W * 0.52, y: y2 - h2 - 10 - h1 }; mm = Math.min((base.y - 90) / 350, W / 400);
    } else {
      const gap = H * 0.02, cap = Math.min(full * b.h / b.w, (H - foot - 84 - gap) / 2), y2 = H - foot;
      const wb = full, wa = cap * a.w / a.h;
      put('BUDZISZEWSKI', b, pad, y2, wb, cap); put('MARCEL', a, pad, y2 - cap - gap, Math.min(wa, full * 0.54), cap);
      base = { x: pad + full * 0.77, y: y2 - cap }; mm = Math.min((base.y - 40) / 370, W * 0.36 / 400);
    }
    nameTex.needsUpdate = true;
    home = { x: base.x, y: base.y, mm }; const top = track.querySelector('.inside').offsetTop - 22; near = tall ? { x: W * 0.52, y: top, mm: Math.min(mm * 1.15, (top - 60) / 350) } : { x: W * 0.77, y: H * 0.93, mm: Math.min(H * 0.8 / 370, W * 0.4 / 400) };
    frameArm(0);
    const sw = 160 * Math.max(1, W / H) | 0, sh = 160 * Math.max(1, H / W) | 0;
    if (sw !== fluid.w || sh !== fluid.h) fluid.resize(sw, sh);
  };
  // Camera: a slight look down, placed so that 1 mm is `mm` pixels and the arm's foot lands on `base`.
  // z moves from standing on the name (0) to the close-up after the flood (1).
  let home = null, near = null;
  const frameArm = (z) => {
    base = { x: home.x + (near.x - home.x) * z, y: home.y + (near.y - home.y) * z }; mm = home.mm + (near.mm - home.mm) * z;
    const dist = H / (2 * mm * Math.tan(camera.fov * D / 2)), el = 7 * D;
    camera.aspect = W / H; camera.position.set(0, Math.sin(el) * dist, Math.cos(el) * dist); camera.lookAt(0, 0, 0);
    camera.near = dist / 4; camera.far = dist * 3; camera.setViewOffset(W, H, W / 2 - base.x, H / 2 - base.y, W, H); camera.updateMatrixWorld();
  };

  /* ---------- Full-screen passes ---------- */
  const qScene = new THREE.Scene(), qCam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
  quad.frustumCulled = false; qScene.add(quad);
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])),
    vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; varying vec2 v;\n' + frag });
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qScene, qCam); };

  /* ---------- Fluid: a small stable-fluids solver. Velocity in screen heights per second. ---------- */
  const V2 = THREE.Vector2;
  const fluid = {
    w: 0, h: 0,
    advect: pass('uniform sampler2D uV, uQ; uniform float dt, keep, asp; void main(){ vec2 u = texture2D(uV, v).xy; u.x /= asp; gl_FragColor = texture2D(uQ, v - u * dt) * keep; }', { uV: null, uQ: null, dt: 0, keep: 1, asp: 1 }),
    splat: pass('uniform sampler2D uQ; uniform vec2 a, b; uniform vec3 c; uniform float r, asp, cap; void main(){ vec2 s = vec2(asp, 1.), p = v * s, A = a * s, B = b * s, d = B - A; float t = clamp(dot(p - A, d) / max(dot(d, d), 1e-6), 0., 1.); vec2 e = p - A - d * t; vec3 q = texture2D(uQ, v).xyz + c * exp(-dot(e, e) / (r * r)); gl_FragColor = vec4(clamp(q, -cap, cap), 1.); }', { uQ: null, a: new V2(), b: new V2(), c: new THREE.Vector3(), r: 0.05, asp: 1, cap: 9 }),
    div: pass('uniform sampler2D uV; uniform vec2 px; void main(){ gl_FragColor = vec4(.5 * (texture2D(uV, v + vec2(px.x, 0.)).x - texture2D(uV, v - vec2(px.x, 0.)).x + texture2D(uV, v + vec2(0., px.y)).y - texture2D(uV, v - vec2(0., px.y)).y)); }', { uV: null, px: new V2() }),
    press: pass('uniform sampler2D uP, uD; uniform vec2 px; void main(){ gl_FragColor = vec4((texture2D(uP, v + vec2(px.x, 0.)).x + texture2D(uP, v - vec2(px.x, 0.)).x + texture2D(uP, v + vec2(0., px.y)).x + texture2D(uP, v - vec2(0., px.y)).x - texture2D(uD, v).x) * .25); }', { uP: null, uD: null, px: new V2() }),
    grad: pass('uniform sampler2D uP, uV; uniform vec2 px; void main(){ vec2 g = .5 * vec2(texture2D(uP, v + vec2(px.x, 0.)).x - texture2D(uP, v - vec2(px.x, 0.)).x, texture2D(uP, v + vec2(0., px.y)).x - texture2D(uP, v - vec2(0., px.y)).x); gl_FragColor = vec4(texture2D(uV, v).xy - g, 0., 1.); }', { uP: null, uV: null, px: new V2() }),
    resize(w, h) {
      this.w = w; this.h = h; const o = { generateMipmaps: false };
      for (const k of ['V', 'P', 'Q']) { (this[k] || []).forEach((t) => t.dispose()); const s = k === 'Q' ? 2 : 1; this[k] = [target(w * s, h * s, o), target(w * s, h * s, o)]; }
      if (this.D) this.D.dispose(); this.D = target(w, h, o);
      for (const m of [this.div, this.press, this.grad]) m.uniforms.px.value.set(1 / w, 1 / h);
    },
    flip(k, m) { run(m, this[k][1]); this[k].reverse(); },
    stir(k, a, b, x, y, z, r, cap) { const u = this.splat.uniforms; u.uQ.value = this[k][0].texture; u.a.value.copy(a); u.b.value.copy(b); u.c.value.set(x, y, z); u.r.value = r; u.asp.value = W / H; u.cap.value = cap; this.flip(k, this.splat); },
    step(dt) {
      const A = this.advect.uniforms; A.dt.value = dt; A.asp.value = W / H;
      A.uV.value = A.uQ.value = this.V[0].texture; A.keep.value = Math.exp(-1.9 * dt); this.flip('V', this.advect);
      this.div.uniforms.uV.value = this.V[0].texture; run(this.div, this.D);
      this.press.uniforms.uD.value = this.D.texture;
      for (let i = 0; i < 10; i++) { this.press.uniforms.uP.value = this.P[0].texture; this.flip('P', this.press); }
      this.grad.uniforms.uP.value = this.P[0].texture; this.grad.uniforms.uV.value = this.V[0].texture; this.flip('V', this.grad);
      A.uV.value = this.V[0].texture; A.uQ.value = this.Q[0].texture; A.keep.value = Math.exp(-1.15 * dt); this.flip('Q', this.advect);
    },
  };

  /* ---------- Final picture: printed layer, see-through layer, liquid edge between them ---------- */
  const mix = pass(`uniform sampler2D A, B, N, Q; uniform vec2 res; uniform float flood, fade, t, mmpx; uniform vec3 paper, ink, orange;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    vec3 over(vec4 a, vec3 b){ return a.rgb + b * (1. - a.a); }
    float grid(vec2 p, float s){ vec2 g = abs(fract(p / s - .5) - .5) * s; return 1. - smoothstep(0., 1.2, min(g.x, g.y)); }
    float field(vec2 u){ if (flood < .001) return texture2D(Q, u).x; vec2 q = vec2(u.x * res.x / res.y, u.y); float rise = flood * 1.5 - u.y - .22 * noise(q * 3. + vec2(0., -t * .5)) - .1 * noise(q * 8. + t * .3); return texture2D(Q, u).x + max(0., rise * 4.); }
    void main(){
      vec2 e = vec2(2.5) / res; float f = field(v);
      vec2 g = vec2(field(v + vec2(e.x, 0.)) - field(v - vec2(e.x, 0.)), field(v + vec2(0., e.y)) - field(v - vec2(0., e.y)));
      float lim = .3, m = smoothstep(lim - fwidth(f) * .8, lim + fwidth(f) * .8, f), rim = m * (1. - smoothstep(lim, lim + .2, f));
      vec2 u = v - normalize(g + 1e-5) * rim * .012 * vec2(res.y / res.x, 1.);       // the liquid bends what is under its edge
      float n0 = texture2D(N, v).a * fade, n1 = texture2D(N, u).a * fade;
      vec3 a = over(texture2D(A, v), mix(paper, ink, n0));
      vec2 px = u * res; vec3 bg = mix(orange, ink, .09 * grid(px, 10. * mmpx) + .16 * grid(px, 50. * mmpx));
      vec3 b = over(texture2D(B, u), mix(bg, paper, n1));
      b += rim * rim * rim * .05;
      gl_FragColor = vec4(mix(a, b, m), 1.);
      #include <colorspace_fragment>
    }`, { A: rtA.texture, B: rtB.texture, N: nameTex, Q: null, res: new V2(), flood: 0, fade: 1, t: 0, mmpx: 1, paper: new THREE.Color(PAPER), ink: new THREE.Color(INK), orange: new THREE.Color(ORANGE) });

  /* ---------- Pointer ---------- */
  const ptr = { x: 0, y: 0, last: -1e9, down: 0 }, liquid = new V2(0.6, 0.6), was = new V2(0.6, 0.6);
  const move = (e) => { const r = cv.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; if (ptr.last < 0) was.set(ptr.x / W, 1 - ptr.y / H); ptr.last = performance.now(); };
  if (!reduce) {
    track.addEventListener('pointermove', move, { passive: true });
    track.addEventListener('pointerdown', (e) => { move(e); if (e.target.closest('a')) return; ptr.down = performance.now(); fluid.stir('Q', was, was, 1.4, 0, 0, 0.13, 1.6); }, { passive: true });
  }

  /* ---------- Loop ---------- */
  const J = { j1: -40 * D, j2: 1.9, j3: -1.3, j4: -0.9, j5: 0, grip: 40 }, vel = {}, ray = new THREE.Raycaster(), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -70);
  for (const k in J) vel[k] = 0;
  const pose = () => { arm.yawG.rotation.y = J.j1; arm.shoulderG.rotation.z = J.j2; arm.elbowG.rotation.z = J.j3; arm.wristG.rotation.z = J.j4; arm.rollG.rotation.x = J.j5; for (const f of arm.fingers) f.g.position.z = f.s * J.grip / 2; };
  const aim = (x, y, now, dt) => {   // x, y in px: put the gripper there, as far as the arm can reach
    ray.setFromCamera(new V2(x / W * 2 - 1, 1 - y / H * 2), camera); ray.ray.intersectPlane(plane, hit);
    const r = clamp(Math.hypot(hit.x, hit.z), 95, 360), h = clamp(hit.y, 35, Math.min(400, (base.y - 40) / mm));
    const squeeze = now - ptr.down < 420, goal = ik({ yaw: clamp(Math.atan2(hit.x, hit.z) / D, -100, 100), r, h, pitch: clamp((h - 210) * 0.28, -55, 35), roll: clamp(hit.x * 0.12, -40, 40), grip: squeeze ? 3 : 46 });
    for (const k in J) {   // a damped spring per joint, so it accelerates and settles like a servo
      const s = k === 'grip' ? 26 : k === 'j1' ? 8 : 10; vel[k] += ((goal[k] - J[k]) * s * s - vel[k] * 1.7 * s) * dt; J[k] += vel[k] * dt;
    }
  };
  const draw = (now) => {
    pose(); arm.blades.rotation.x = now * 0.012;
    renderer.setClearColor(0x000000, 0);
    camera.layers.set(0);
    if (mix.uniforms.flood.value < 1) { for (const m of shells) m.material = m.userData.solid; renderer.setRenderTarget(rtA); renderer.clear(); renderer.render(scene, camera); }
    for (const m of shells) m.material = shell;
    camera.layers.enable(1); renderer.setRenderTarget(rtB); renderer.clear(); renderer.render(scene, camera);
    const u = mix.uniforms; u.Q.value = fluid.Q[0].texture; u.res.value.set(W * dpr, H * dpr); u.t.value = now / 1000; u.mmpx.value = mm * dpr;
    run(mix, null);
  };
  let maxDpr = 2, on = true, then = performance.now(), slow = 0, seen = 0, zoom = 0;
  layout();
  const ro = new ResizeObserver(() => { if (cv.clientWidth !== W || cv.clientHeight !== H) { layout(); zoom = 0; if (reduce) still(); } }); ro.observe(cv);
  const still = () => { aim(base.x - 150 * mm, base.y - 230 * mm, 1e6, 0.016); Object.assign(J, ik({ yaw: -62, r: 230, h: 235, pitch: 5, roll: -20, grip: 46 })); fluid.stir('Q', new V2((base.x - 20 * mm) / W, 1 - (base.y - 250 * mm) / H), new V2((base.x - 230 * mm) / W, 1 - (base.y - 235 * mm) / H), 1, 0, 0, 0.1, 1); draw(0); };
  const root0 = document.documentElement.classList; root0.add('arm-on');
  cv.addEventListener('webglcontextlost', () => root0.remove('arm-on')); cv.addEventListener('webglcontextrestored', () => { root0.add('arm-on'); layout(); zoom = 0; if (reduce) still(); });
  if (reduce) return still();
  new IntersectionObserver(([e]) => { on = e.isIntersecting; then = performance.now(); }).observe(track);
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!on || document.hidden) { then = now; return; }
    const raw = Math.min(now - then, 50), dt = clamp(raw / 1000, 0.001, 0.033); then = now;
    // Slow machine: drop to one device pixel once, then keep going.
    if (++seen > 30) { slow = slow * 0.95 + raw * 0.05; if (slow > 26 && maxDpr > 1 && dpr > 1) { maxDpr = 1; slow = 0; seen = 0; layout(); zoom = 0; } }
    const r = track.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, track.offsetHeight - innerHeight), 0, 1);
    mix.uniforms.flood.value = smooth(0.08, 0.6, p); mix.uniforms.fade.value = 1 - smooth(0.42, 0.58, p);
    track.classList.toggle('flooded', p > 0.56); const z = smooth(0.4, 0.72, p); if (z !== zoom) frameArm(zoom = z);
    const idle = now - ptr.last > 5000, s = now / 1000;
    const x = idle ? clamp(base.x + mm * (Math.sin(s * 0.62) * 215 - 25), 40, W - 40) : ptr.x, y = idle ? base.y - mm * (215 + Math.sin(s * 0.97 + 1) * 110) : ptr.y;
    const reachX = Math.max(x, W * 0.56 * z * (W > H ? 1 : 0));   // in the close-up the arm keeps off the text
    for (let i = 0; i < 2; i++) aim(reachX, y, now, dt / 2);
    // The liquid chases the same point a little late, which rounds off fast flicks.
    liquid.set(x / W, 1 - y / H); const k = 1 - Math.exp(-dt * (idle ? 3 : 16)), px = was.x, py = was.y, from = new V2(px, py);
    was.lerp(liquid, k); const dx = (was.x - px) * W / H / dt, dy = (was.y - py) / dt, sp = Math.hypot(dx, dy);
    if (sp > 0.004) { fluid.stir('V', from, was, dx * 0.32, dy * 0.32, 0, 0.055, 2.5); fluid.stir('Q', from, was, clamp(sp * 0.5, 0.05, 0.42) * dt * 60 * 0.5, 0, 0, idle ? 0.06 : 0.075, 1.25); }
    if (mix.uniforms.flood.value < 1) fluid.step(dt);
    draw(now);
  };
  requestAnimationFrame(frame);
}
