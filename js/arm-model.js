// The Vision Arm design model, shared by the home page hero (js/hero-arm.js) and the simulator (arm/index.html).
// buildArm(parent, M) adds the arm to `parent` and returns its joints. M is the material set: white (shell),
// graphite, dark, alu, glow, rubber, warm, lensGlass. Sizes are millimetres. "three" comes from the page's import map.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const D = Math.PI / 180;

export const mesh = (geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0]) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); parent.add(m); return m;
};
export const group = (parent, pos = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); return g; };
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const rbox = (x, y, z, r = 2) => new RoundedBoxGeometry(x, y, z, 3, r);
export const cylZ = (r, len, seg = 48) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
export const cylX = (r, len, seg = 48) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
export const cylY = (r, len, seg = 48) => new THREE.CylinderGeometry(r, r, len, seg);
export const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const std = (color, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

export function textTex(text, { w = 512, h = 96, color = '#ff5a1f', font = '800 54px Helvetica, Arial, sans-serif', spacing = '10px', bg = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
  if ('letterSpacing' in x) x.letterSpacing = spacing;
  x.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Tapered link: round ends r0 at x=0 and r1 at x=len, extruded `depth` along Z.
function linkGeo(len, r0, r1, depth) {
  const s = new THREE.Shape();
  s.moveTo(0, -r0); s.lineTo(len, -r1);
  s.absarc(len, 0, r1, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0, r0);
  s.absarc(0, 0, r0, Math.PI / 2, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 2.5, bevelSize: 2.5, bevelSegments: 4, curveSegments: 40 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// Joint hub (servo housing) along Z with status rings on both caps.
function hub(M, parent, r, len, pos) {
  const g = group(parent, pos);
  mesh(cylZ(r, len, 64), M.white, g);
  for (const s of [-1, 1]) {
    mesh(cylZ(r * 0.86, 2, 64), M.graphite, g, [0, 0, s * (len / 2 + 1)]);
    mesh(new THREE.TorusGeometry(r * 0.62, 0.9, 12, 64), M.glow, g, [0, 0, s * (len / 2 + 2.1)]);
    mesh(cylZ(r * 0.28, 1.6, 32), M.alu, g, [0, 0, s * (len / 2 + 2.6)]);
  }
  return g;
}


export function buildArm(parent, M) {
  // ---------- the arm ----------
  // Base housing (static): J1 servo, ESP32 + PCA9685 inside, BB race on top.
  const baseG = group(parent);
  mesh(lathe([[0, 0], [61, 0], [64, 0.8], [65, 3], [65, 42], [63.5, 45.5], [60, 46], [0, 46]]), M.graphite, baseG);
  mesh(new THREE.TorusGeometry(65.25, 0.9, 12, 128), M.glow, baseG, [0, 38, 0], [Math.PI / 2, 0, 0]);
  mesh(cylY(63, 1.8, 96), M.dark, baseG, [0, 46.9, 0]);
  mesh(box(4, 10, 16), M.dark, baseG, [-64.5, 8, 0]);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(65.3, 65.3, 11, 48, 1, true, 25 * D, 40 * D),
    new THREE.MeshBasicMaterial({ map: textTex('VISION'), transparent: true, toneMapped: false, side: THREE.FrontSide }));
  badge.position.y = 22; baseG.add(badge);
  const cable = new THREE.CatmullRomCurve3([[-66, 8, 0], [-100, 4, 0], [-170, 3, -40], [-330, 3, -90], [-520, 3, -60]].map((p) => new THREE.Vector3(...p)));
  mesh(new THREE.TubeGeometry(cable, 80, 3, 10), M.dark, baseG);

  // J1: turntable + shoulder tower
  const yawG = group(parent, [0, 47.7, 0]);
  mesh(lathe([[0, 0], [64, 0], [65, 1], [65, 8], [64, 9], [0, 9]]), M.white, yawG);
  const tower = new THREE.Shape();
  tower.moveTo(-28, 6); tower.lineTo(28, 6); tower.lineTo(28, 42.3);
  tower.absarc(0, 42.3, 28, 0, Math.PI, false); tower.lineTo(-28, 6);
  const towerGeo = new THREE.ExtrudeGeometry(tower, { depth: 54, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelSegments: 4, curveSegments: 40 });
  towerGeo.translate(0, 0, -27);
  mesh(towerGeo, M.white, yawG);
  hub(M, yawG, 31, 76, [0, 42.3, 0]); // J2 servo housing

  // J2: upper arm
  const shoulderG = group(yawG, [0, 42.3, 0]);
  mesh(linkGeo(140, 22, 17, 38), M.white, shoulderG);
  const armText = textTex('VISION ARM', { color: '#2b3037' });
  for (const s of [-1, 1]) {
    const p = mesh(new THREE.PlaneGeometry(84, 15), new THREE.MeshStandardMaterial({ map: armText, transparent: true, roughness: 0.5 }), shoulderG, [72, 0, s * 21.7], [0, s > 0 ? 0 : Math.PI, 0]);
    p.castShadow = false;
    mesh(box(70, 1.2, 0.4), M.glow, shoulderG, [72, -10, s * 21.75]);
  }
  hub(M, shoulderG, 25, 58, [140, 0, 0]); // J3 servo housing

  // J3: forearm + accessory rail
  const elbowG = group(shoulderG, [140, 0, 0]);
  mesh(linkGeo(140, 17, 13, 30), M.white, elbowG);
  const railG = group(elbowG, [75, 19, 0]); railG.rotation.z = -0.0286;
  mesh(rbox(82, 4, 12, 1), M.graphite, railG);
  for (let x = -35; x <= 35; x += 10) mesh(cylY(1.3, 0.6, 12), M.dark, railG, [x, 2.1, 0]);
  // fume fan
  const fanG = group(railG, [-20, 18, 0]);
  mesh(rbox(8, 30, 30, 2), M.graphite, fanG);
  mesh(box(10, 4, 10), M.graphite, fanG, [0, -16, 0]);
  mesh(new THREE.TorusGeometry(12.5, 0.6, 8, 40), M.alu, fanG, [4.4, 0, 0], [0, Math.PI / 2, 0]);
  const blades = group(fanG, [4.2, 0, 0]);
  mesh(cylX(4, 2.2, 24), M.dark, blades);
  for (let i = 0; i < 5; i++) {
    const p = group(blades); p.rotation.x = (i * 72) * D;
    mesh(box(0.8, 9, 5), std(0x3a414b, 0.5), p, [0, 7.5, 0], [0, 0.45, 0]);
  }
  // work light
  const lightG = group(railG, [26, 7, 0]); lightG.rotation.z = -25 * D;
  mesh(rbox(18, 9, 14, 2), M.graphite, lightG);
  mesh(cylX(4.6, 1, 32), M.warm, lightG, [9.4, -0.5, 0]);
  const spot = new THREE.SpotLight(0xfff0d6, 0, 700, 0.55, 0.6, 0);
  spot.position.set(10, 0, 0); lightG.add(spot);
  const spotTarget = group(lightG, [120, -40, 0]); spot.target = spotTarget;
  hub(M, elbowG, 18, 44, [140, 0, 0]); // J4 servo housing

  // J4 wrist pitch -> J5 roll -> J6 gripper
  const wristG = group(elbowG, [140, 0, 0]);
  const rollG = group(wristG);
  mesh(cylX(14, 26, 48), M.graphite, rollG, [27, 0, 0]);
  mesh(new THREE.TorusGeometry(11, 0.8, 10, 48), M.glow, rollG, [40.6, 0, 0], [0, Math.PI / 2, 0]);
  mesh(rbox(14, 26, 124, 2.5), M.white, rollG, [47, 0, 0]);
  for (const y of [-8, 8]) mesh(cylZ(2, 124, 16), M.alu, rollG, [55.5, y, 0]);
  const fingers = [-1, 1].map((s) => {
    const g = group(rollG);
    mesh(box(56, 18, 2), M.rubber, g, [88, 0, s * 1]);
    mesh(rbox(63, 20, 7, 1.5), M.white, g, [86.5, 0, s * 5.5]);
    mesh(rbox(12, 26, 16, 2), M.graphite, g, [55.5, 0, s * 10]);
    return { g, s };
  });
  // wrist camera (the drone cam) on top of the roll housing
  const camG = group(rollG, [24, 21, 0]);
  mesh(rbox(20, 16, 22, 2), M.dark, camG);
  mesh(box(6, 8, 10), M.graphite, camG, [0, -10, 0]);
  mesh(cylX(6, 5, 32), M.dark, camG, [12.5, 0, 0]);
  mesh(cylX(4, 0.6, 32), M.lensGlass, camG, [15.2, 0, 0]);
  const wristCam = new THREE.PerspectiveCamera(64, 4 / 3, 3, 3000);
  wristCam.position.set(15.6, 0, 0); wristCam.rotation.y = -Math.PI / 2; camG.add(wristCam);
  return { baseG, yawG, shoulderG, elbowG, wristG, rollG, camG, railG, fingers, blades, spot, wristCam };
}

// Inverse kinematics: gripper centre at radius r and height h from the base axis, in the vertical plane of `yaw`.
const L1 = 140, L2 = 140, L3 = 98, SH = 90;
export function ik(p) {
  const phi = p.pitch * D;
  let wx = p.r - L3 * Math.cos(phi), wy = p.h - L3 * Math.sin(phi) - SH;
  let d = Math.hypot(wx, wy); const dm = L1 + L2 - 0.5;
  if (d > dm) { wx *= dm / d; wy *= dm / d; d = dm; }
  const a = Math.atan2(wy, wx);
  const b = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const j2 = a + b, ex = L1 * Math.cos(j2), ey = L1 * Math.sin(j2);
  const a2 = Math.atan2(wy - ey, wx - ex);
  return { j1: p.yaw * D, j2, j3: a2 - j2, j4: phi - a2, j5: p.roll * D, grip: p.grip };
}

