// Scroll-driven 3D print hero: a plaque with "MB" is printed layer by layer as you scroll.
// Scrolling forward prints, scrolling back un-prints. Plain three.js, no build step.
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';

const FONT_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/fonts/helvetiker_bold.typeface.json';
const TEXT = 'MB';
const LH = 0.04;             // layer height (world units; 1 unit = 5 mm → 0.2 mm layers)
const BASE_LAYERS = 6, TEXT_LAYERS = 15, L = BASE_LAYERS + TEXT_LAYERS;
const BASE_H = BASE_LAYERS * LH, TEXT_H = TEXT_LAYERS * LH, TOTAL_H = BASE_H + TEXT_H;
const PRINT_END = 0.8;       // share of the hero scroll spent printing; the rest is the "done" beat
const MM = 5;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower = matchMedia('(max-width: 760px), (pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
const track = document.getElementById('hero-track');
const cv = document.getElementById('hero-canvas');
const hud = document.getElementById('hud');
const $ = (k) => hud?.querySelector(`[data-k="${k}"]`);
const hudEl = { state: $('state'), layer: $('layer'), z: $('z'), noz: $('noz'), bed: $('bed'), bar: $('bar'), pct: $('pct') };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);
const progress = () => { const r = track.getBoundingClientRect(), max = track.offsetHeight - innerHeight; return max > 0 ? clamp01(-r.top / max) : 1; };

async function main() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !lowPower, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { document.documentElement.classList.add('no-webgl'); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1.5 : 2));
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lowPower;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x05060a, 14, 30);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xa9c4ff, 0x0b0c12, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(4, 9, 6);
  key.castShadow = !lowPower;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x4cc9f0, 1.6); rim.position.set(-6, 3, -7); scene.add(rim);
  const nozzleLight = new THREE.PointLight(0xff7a2a, 0, 3, 2); scene.add(nozzleLight);

  // ---------- geometry from the font ----------
  const font = await new FontLoader().loadAsync(FONT_URL);
  const shapes = font.generateShapes(TEXT, 1.7);
  const box = new THREE.Box2();
  shapes.forEach((s) => s.getPoints(8).forEach((p) => box.expandByPoint(p)));
  const c = box.getCenter(new THREE.Vector2()), size = box.getSize(new THREE.Vector2());
  const toW = (p) => [p.x - c.x, -(p.y - c.y)];      // shape (x,y) → world (x,z) once laid flat

  const PAD = 0.38, PW = size.x + PAD * 2, PD = size.y + PAD * 2, R = 0.28;
  const plaque = new THREE.Shape();
  { const x = -PW / 2, y = -PD / 2;
    plaque.moveTo(x + R, y); plaque.lineTo(x + PW - R, y); plaque.quadraticCurveTo(x + PW, y, x + PW, y + R);
    plaque.lineTo(x + PW, y + PD - R); plaque.quadraticCurveTo(x + PW, y + PD, x + PW - R, y + PD);
    plaque.lineTo(x + R, y + PD); plaque.quadraticCurveTo(x, y + PD, x, y + PD - R);
    plaque.lineTo(x, y + R); plaque.quadraticCurveTo(x, y, x + R, y); }

  const seg = lowPower ? 6 : 10;
  const textGeo = new THREE.ExtrudeGeometry(shapes, { depth: TEXT_H, bevelEnabled: false, curveSegments: seg });
  textGeo.translate(-c.x, -c.y, 0); textGeo.rotateX(-Math.PI / 2); textGeo.translate(0, BASE_H, 0);
  const baseGeo = new THREE.ExtrudeGeometry(plaque, { depth: BASE_H, bevelEnabled: false, curveSegments: seg });
  baseGeo.rotateX(-Math.PI / 2);

  // ---------- printed material: layer lines, glowing fresh layer, glowing cut ----------
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const U = { uClip: { value: 0 }, uHot: { value: 1 }, uLayer: { value: LH }, uGlow: { value: new THREE.Color(0xff8a2a) } };
  const printed = (color, rough) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05, side: THREE.DoubleSide, clippingPlanes: [clip], clipShadows: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'varying float vWY;\n' + s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n  vWY = (modelMatrix * vec4(transformed, 1.0)).y;');
      s.fragmentShader = 'uniform float uClip; uniform float uHot; uniform float uLayer; uniform vec3 uGlow; varying float vWY;\n' + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float ln = abs(fract(vWY / uLayer) - 0.5) * 2.0;
          diffuseColor.rgb *= 0.78 + 0.22 * smoothstep(0.0, 0.45, ln);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float band = 1.0 - smoothstep(0.0, uLayer * 1.1, uClip - vWY);
          totalEmissiveRadiance += uGlow * band * uHot * 0.9;
          if (!gl_FrontFacing) totalEmissiveRadiance += uGlow * uHot * 0.22 + diffuseColor.rgb * 0.3;`);
    };
    return m;
  };
  const part = new THREE.Group();
  const baseMesh = new THREE.Mesh(baseGeo, printed(0x232a3a, 0.75));
  const textMesh = new THREE.Mesh(textGeo, printed(0xff6a13, 0.5));
  for (const m of [baseMesh, textMesh]) { m.castShadow = m.receiveShadow = !lowPower; part.add(m); }
  scene.add(part);

  // ---------- toolpaths: the nozzle traces these, a glowing bead is laid along them ----------
  const MAXSEG = 0.05;
  const ribbonMat = new THREE.MeshBasicMaterial({ color: 0xffb066, toneMapped: false, side: THREE.DoubleSide });
  function makePath(contours) {
    const pts = [], draw = [];
    for (const cn of contours) cn.forEach((p, i) => {
      if (i > 0) { const [px, pz] = pts[pts.length - 1], n = Math.ceil(Math.hypot(p[0] - px, p[1] - pz) / MAXSEG);
        for (let k = 1; k < n; k++) { pts.push([px + (p[0] - px) * k / n, pz + (p[1] - pz) * k / n]); draw.push(true); } }
      pts.push(p); draw.push(i > 0);
    });
    const cum = [0], pos = [], W = 0.028;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], d = Math.hypot(bx - ax, bz - az);
      cum.push(cum[i - 1] + (draw[i] ? d : d * 0.35));   // travel moves are fast
      if (draw[i] && d > 1e-6) { const nx = -(bz - az) / d * W, nz = (bx - ax) / d * W;
        pos.push(ax + nx, 0, az + nz, ax - nx, 0, az - nz, bx + nx, 0, bz + nz, bx + nx, 0, bz + nz, ax - nx, 0, az - nz, bx - nx, 0, bz - nz);
      } else if (draw[i]) pos.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mesh = new THREE.Mesh(geo, ribbonMat); mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
    const quadIdx = []; let q = 0; for (let i = 1; i < pts.length; i++) { quadIdx[i] = q; if (draw[i]) q++; }
    return { pts, cum, quadIdx, draw, mesh, total: cum[cum.length - 1] };
  }
  function at(path, t, out) {
    const d = t * path.total, cum = path.cum; let lo = 1, hi = cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < d) lo = m + 1; else hi = m; }
    const i = lo, a = path.pts[i - 1], b = path.pts[i], f = clamp01((d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1));
    out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f;
    return (path.quadIdx[i] + (path.draw[i] && f > 0.5 ? 1 : 0)) * 6;
  }
  const close = (arr) => (arr.length ? [...arr, arr[0]] : arr);
  const outline = close(plaque.getPoints(12).map(toW));
  const serp = (alongX) => {
    const out = [], inset = 0.14, sp = lowPower ? 0.16 : 0.12, hw = PW / 2 - inset, hd = PD / 2 - inset;
    if (alongX) for (let z = -hd, k = 0; z <= hd; z += sp, k++) out.push(k % 2 ? [hw, z] : [-hw, z], k % 2 ? [-hw, z] : [hw, z]);
    else for (let x = -hw, k = 0; x <= hw; x += sp, k++) out.push(k % 2 ? [x, hd] : [x, -hd], k % 2 ? [x, -hd] : [x, hd]);
    return out;
  };
  const textContours = [];
  for (const s of shapes) { const e = s.extractPoints(seg); textContours.push(close(e.shape.map(toW)), ...e.holes.map((h) => close(h.map(toW)))); }
  const paths = { baseA: makePath([outline, serp(true)]), baseB: makePath([outline, serp(false)]), text: makePath(textContours) };

  // ---------- build plate ----------
  const BW = PW + 3.2, BD = PD + 2.6;
  const tex = (() => {
    const s = 1024, k = document.createElement('canvas'); k.width = k.height = s; const g = k.getContext('2d');
    g.fillStyle = '#151821'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
    for (let i = 0; i <= s; i += 32) { g.fillStyle = i % 256 === 0 ? 'rgba(76,201,240,.22)' : 'rgba(120,140,190,.08)'; g.fillRect(i, 0, i % 256 === 0 ? 2 : 1, s); g.fillRect(0, i, s, i % 256 === 0 ? 2 : 1); }
    g.fillStyle = 'rgba(76,201,240,.55)'; g.font = '600 22px "JetBrains Mono", monospace';
    g.fillText('MB-01 · BUILD PLATE · 256×256', 40, s - 40); g.fillText('+', s - 60, 60);
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(BW, 0.08, BD),
    [0, 1, 2, 3, 4, 5].map((i) => i === 2 ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0.15 }) : new THREE.MeshStandardMaterial({ color: 0x0c0e14, roughness: 0.5, metalness: 0.6 })));
  bed.position.y = -0.04; bed.receiveShadow = true; scene.add(bed);

  // ---------- print head + gantry ----------
  const metal = new THREE.MeshStandardMaterial({ color: 0xaab3c5, metalness: 0.85, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1f2a, metalness: 0.4, roughness: 0.55 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd7a34a, metalness: 1, roughness: 0.28 });
  const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !lowPower; g.add(m); return m; };
  const head = new THREE.Group();
  const cone = new THREE.ConeGeometry(0.06, 0.14, 20); cone.rotateX(Math.PI);
  add(head, cone, brass, 0, 0.07, 0);
  add(head, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 6), brass, 0, 0.17, 0);
  add(head, new THREE.BoxGeometry(0.34, 0.18, 0.26), metal, 0, 0.29, 0);
  add(head, new THREE.CylinderGeometry(0.035, 0.035, 0.12, 12), metal, 0, 0.44, 0);
  for (let i = 0; i < 6; i++) add(head, new THREE.BoxGeometry(0.38, 0.022, 0.38), dark, 0, 0.5 + i * 0.05, 0);
  add(head, new THREE.BoxGeometry(0.46, 0.46, 0.1), dark, 0, 0.62, 0.26);
  const fanRing = add(head, new THREE.TorusGeometry(0.15, 0.018, 8, 32), new THREE.MeshBasicMaterial({ color: 0x4cc9f0, toneMapped: false }), 0, 0.62, 0.315);
  add(head, new THREE.BoxGeometry(0.62, 0.52, 0.2), dark, 0, 0.78, -0.3);
  const tipGlow = add(head, new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc27a, toneMapped: false }), 0, 0.005, 0);
  scene.add(head);
  const gantry = new THREE.Group();
  add(gantry, new THREE.BoxGeometry(BW + 0.8, 0.12, 0.14), metal, 0, 0, 0);
  const railL = add(scene, new THREE.BoxGeometry(0.12, 0.12, BD + 0.6), dark, -(BW / 2 + 0.34), 0, 0);
  const railR = add(scene, new THREE.BoxGeometry(0.12, 0.12, BD + 0.6), dark, BW / 2 + 0.34, 0, 0);
  scene.add(gantry);

  // ---------- framing ----------
  let W = 0, H = 0, narrow = false;
  function resize() {
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false);
    narrow = W / H < 0.95;
    camera.aspect = W / H;
    // Desktop: model sits on the right; portrait phones: model in the upper part above the text.
    if (narrow) camera.setViewOffset(W, H, 0, H * 0.2, W, H); else camera.setViewOffset(W, H, -W * 0.2, H * 0.02, W, H);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanH = tanV * camera.aspect;
    const share = narrow ? 0.9 : 0.5;  // fraction of the width the object may use
    dist = (narrow ? 1 : 1.2) * Math.max((PW * 0.62) / (tanH * share), (PD * 0.9 + 1.2) / (tanV * (narrow ? 0.9 : 1.2)));
    scene.fog.near = dist + 3; scene.fog.far = dist + 20;
    camera.updateProjectionMatrix();
  }
  let dist = 10;

  // ---------- frame update ----------
  const tip = new THREE.Vector3(), park = new THREE.Vector3(PW / 2 + 0.6, TOTAL_H + 1.1, -PD / 2 - 0.3);
  let shown = null, lastHud = '';
  function setHud(state, layer, z, pct, printing) {
    if (!hud) return;
    const t = performance.now();
    const noz = printing ? 220 + Math.round(Math.sin(t / 700) * 1.4) : Math.max(28, 220 - Math.round(pct >= 100 ? 120 : 0));
    const key = `${state}|${layer}|${z}|${pct}|${noz}`; if (key === lastHud) return; lastHud = key;
    hudEl.state.textContent = state; hudEl.layer.textContent = `${String(layer).padStart(2, '0')}/${L}`;
    hudEl.z.textContent = `${z.toFixed(2)} mm`; hudEl.noz.textContent = `${noz}°C`; hudEl.bed.textContent = '65°C';
    hudEl.pct.textContent = `${pct}%`; hudEl.bar.style.transform = `scaleX(${pct / 100})`;
  }
  function update(p, time) {
    const pp = clamp01(p / PRINT_END), done = clamp01((p - PRINT_END) / (1 - PRINT_END));
    const lf = pp * L, layer = Math.min(Math.floor(lf), L - 1), within = pp >= 1 ? 1 : lf - layer;
    const finished = pp >= 1;
    U.uClip.value = clip.constant = finished ? TOTAL_H + 0.01 : layer * LH;
    U.uHot.value = 1 - smooth(done);
    const path = layer < BASE_LAYERS ? (layer % 2 ? paths.baseB : paths.baseA) : paths.text;
    if (shown && shown !== path) shown.mesh.visible = false;
    shown = path;
    const count = at(path, within, tip);
    path.mesh.visible = !finished && pp > 0;
    path.mesh.position.y = layer * LH + LH * 0.55;
    path.mesh.geometry.setDrawRange(0, count);
    tip.y = (layer + 1) * LH;
    // before the first layer and after the last one the head lifts away
    const lift = smooth(clamp01(1 - pp * 40));
    if (finished) tip.lerp(park, smooth(done));
    else if (lift > 0) tip.lerp(new THREE.Vector3(tip.x, 0.9, tip.z), lift);
    head.position.copy(tip);
    gantry.position.set(0, tip.y + 0.95, tip.z - 0.3);
    railL.position.y = railR.position.y = tip.y + 0.95;
    nozzleLight.position.set(tip.x, tip.y + 0.04, tip.z);
    const printing = pp > 0 && !finished;
    nozzleLight.intensity = printing ? 1.6 + Math.sin(time / 60) * 0.25 : 0.2 * (1 - done);
    tipGlow.material.color.setHex(printing ? 0xffc27a : 0x3a2a1a);
    fanRing.rotation.z = time / 200;
    // camera: slow orbit across the print, a little lower and closer once done
    const az = -0.5 + p * 0.95, el = 0.62 - p * 0.16, r = dist * (1 - done * 0.08);
    camera.position.set(Math.sin(az) * r * Math.cos(el), Math.sin(el) * r + TOTAL_H * 0.5, Math.cos(az) * r * Math.cos(el));
    camera.lookAt(0, TOTAL_H * 0.45, 0);
    const z = finished ? TOTAL_H * MM : (layer + 1) * LH * MM;
    setHud(finished ? 'DONE ✓' : pp > 0 ? 'PRINTING' : 'READY', finished ? L : pp > 0 ? layer + 1 : 0, pp > 0 ? z : 0, Math.round(pp * 100), printing);
  }

  addEventListener('resize', resize); resize();
  document.documentElement.classList.add('hero-3d');

  if (reduce) {             // no scrubbing: show the finished print, still
    update(1, 0); renderer.render(scene, camera);
    addEventListener('resize', () => { update(1, 0); renderer.render(scene, camera); });
    return;
  }
  let sp = progress(), visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(track);
  (function loop(time) {
    requestAnimationFrame(loop);
    if (!visible) return;
    const target = progress();
    sp += (target - sp) * 0.14; if (Math.abs(target - sp) < 1e-4) sp = target;
    update(sp, time || 0);
    renderer.render(scene, camera);
  })();
}

main().catch((e) => { console.warn('print hero failed', e); document.documentElement.classList.add('no-webgl'); });
