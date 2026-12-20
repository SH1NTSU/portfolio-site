// Exploded view: an (illustrative) ESP32 sensor node comes apart into labelled parts on scroll.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const track = document.getElementById('teardown');
const cv = document.getElementById('teardown-canvas');
const labelBox = document.getElementById('teardown-labels');
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);

if (track && cv) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !lowPower, alpha: true }); } catch { renderer = null; }
  if (renderer) init(renderer);
}

function init(renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d5cc, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 8, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(-6, 2, -6); scene.add(rim);

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
  const petg = mat(0xff5a1f, { roughness: 0.45 }), petgDark = mat(0x0b0b0b, { roughness: 0.7 });
  const pcb = mat(0x161616, { roughness: 0.5 }), metal = mat(0xe9e7e1, { metalness: 0.9, roughness: 0.3 });
  const chip = mat(0x111318, { roughness: 0.4 }), gold = mat(0xff5a1f, { metalness: 1, roughness: 0.3 });

  const screenTex = (() => {
    const k = document.createElement('canvas'); k.width = 256; k.height = 128; const g = k.getContext('2d');
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#ff5a1f';
    g.font = '700 46px "JetBrains Mono", monospace'; g.fillText('21.4°', 18, 64);
    g.font = '500 20px "JetBrains Mono", monospace'; g.fillText('RH 48%  ● WiFi', 20, 104);
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  const edge = new THREE.LineBasicMaterial({ color: 0x0b0b0b });
  const parts = [];
  const part = (label, note, build, y, dy, dx = 0) => {
    const g = new THREE.Group(); build(g); g.position.y = y; scene.add(g);
    const el = document.createElement('div'); el.className = 'tlabel mono';
    el.innerHTML = `<b>${label}</b><span>${note}</span>`; labelBox.appendChild(el);
    g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), edge)); });
    parts.push({ g, y, dy, dx, el });
  };
  const box = (g, w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };

  part('Bottom shell', 'PETG · printed on the A1', (g) => {
    g.add(new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.5, 2.1, 4, 0.14), petgDark));
    for (const [x, z] of [[-1.4, -0.85], [1.4, -0.85], [-1.4, 0.85], [1.4, 0.85]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16), gold); b.position.set(x, 0.27, z); g.add(b); }
  }, 0, -1.25);
  part('LiPo cell', '3.7 V · placeholder capacity', (g) => {
    g.add(new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.2, 1.05, 3, 0.06), mat(0xf4f2ed, { metalness: 0.6, roughness: 0.35 })));
    box(g, 0.3, 0.04, 0.08, mat(0xff5a1f), -0.98, 0, 0.3); box(g, 0.3, 0.04, 0.08, chip, -0.98, 0, 0.15);
  }, 0.36, -0.45);
  part('ESP32 board', 'Wi-Fi MCU · my C++ firmware', (g) => {
    box(g, 2.3, 0.05, 1.25, pcb);
    box(g, 0.72, 0.1, 0.6, metal, 0.55, 0.075, 0); box(g, 0.3, 0.03, 0.6, mat(0x2a2a2a), 1.03, 0.04, 0);
    box(g, 0.25, 0.06, 0.25, chip, -0.35, 0.05, 0.2); box(g, 0.18, 0.05, 0.14, chip, -0.75, 0.05, -0.25);
    box(g, 0.2, 0.08, 0.16, metal, -1.08, 0.06, 0);
    const pin = new THREE.BoxGeometry(0.035, 0.16, 0.035), pins = new THREE.InstancedMesh(pin, gold, 38), m4 = new THREE.Matrix4();
    for (let i = 0; i < 19; i++) for (let s = 0; s < 2; s++) { m4.makeTranslation(-0.95 + i * 0.1, -0.1, s ? 0.55 : -0.55); pins.setMatrixAt(i * 2 + s, m4); }
    g.add(pins);
  }, 0.62, 0.25);
  part('Sensor', 'temp + humidity over I²C', (g) => {
    box(g, 0.55, 0.04, 0.45, mat(0xff5a1f)); box(g, 0.14, 0.06, 0.14, metal, 0, 0.05, 0);
  }, 0.74, 0.95, 1.35);
  part('OLED 0.96″', 'I²C display', (g) => {
    box(g, 1.2, 0.05, 0.7, pcb);
    const s = box(g, 1.02, 0.03, 0.5, mat(0x000000, { emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 1.1, map: screenTex }), 0, 0.04, 0);
    s.rotation.y = 0;
  }, 0.86, 1.4);
  part('Top shell', 'PETG · window for the screen', (g) => {
    g.add(new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.3, 2.1, 4, 0.12), petg));
    box(g, 1.06, 0.02, 0.54, mat(0x0b0b0b, { roughness: 0.1, metalness: 0.2 }), 0, 0.15, 0);
  }, 1.1, 2.2);
  part('4× M3 screws', 'into heat-set inserts', (g) => {
    for (const [x, z] of [[-1.4, -0.85], [1.4, -0.85], [-1.4, 0.85], [1.4, 0.85]]) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 10), metal); s.position.set(x, -0.3, z); g.add(s);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16), metal); h.position.set(x, 0, z); g.add(h);
    }
  }, 1.32, 3.1);

  let W = 0, H = 0, narrow = false;
  const resize = () => {
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); narrow = W / H < 0.95; camera.aspect = W / H;
    if (narrow) camera.setViewOffset(W, H, W * 0.1, H * 0.12, W, H); else camera.setViewOffset(W, H, -W * 0.12, -H * 0.03, W, H);
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  const v = new THREE.Vector3();
  const progress = () => { const r = track.getBoundingClientRect(), max = track.offsetHeight - innerHeight; return max > 0 ? clamp01(-r.top / max) : 0; };
  function frame(p) {
    const e = smooth(clamp01((p - 0.12) / 0.6));
    const tanV = Math.tan(THREE.MathUtils.degToRad(15)), fitH = (1.6 + e * 4.6) / (narrow ? 1.4 : 1.45), fitW = 2.2 / (narrow ? 0.55 : 0.6);
    const r = Math.max(fitH / tanV, fitW / (tanV * camera.aspect)) * 1.15;
    const az = 0.65 - p * 0.9, el = 0.42 - e * 0.18;
    camera.position.set(Math.sin(az) * r * Math.cos(el), Math.sin(el) * r + 0.6 + e * 0.6, Math.cos(az) * r * Math.cos(el));
    camera.lookAt(0, 0.6 + e * 0.6, 0);
    camera.updateMatrixWorld();
    for (const q of parts) {
      q.g.position.set(q.dx * e, q.y + q.dy * e, 0);
      q.g.rotation.y = (q.dx ? 0.4 : 0) * e;
      v.set(q.g.position.x + 1.7, q.g.position.y, q.g.position.z).project(camera);
      const x = Math.min((v.x * 0.5 + 0.5) * W, W - (q.w ||= q.el.offsetWidth) - 6), y = (-v.y * 0.5 + 0.5) * H, a = clamp01((e - 0.55) / 0.3);
      q.el.style.transform = `translate(${x | 0}px, ${y | 0}px)`; q.el.style.opacity = a;
    }
    renderer.render(scene, camera);
  }
  if (reduce) { frame(1); addEventListener('resize', () => frame(1)); return; }
  let sp = 0, visible = false;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: '100px' }).observe(track);
  (function loop() {
    requestAnimationFrame(loop);
    if (!visible) return;
    const t = progress(); sp += (t - sp) * 0.14; if (Math.abs(t - sp) < 1e-4) sp = t;
    frame(sp);
  })();
}
