// Everything that answers the mouse outside the hero (the hero is js/hero-arm.js). One eased pointer drives it all:
//   .react-type   big headings: letters stretch towards the pointer
//   [data-depth]  clips around the statement drift with the pointer and the scroll
//   [data-words]  the statement inks in word by word as it scrolls past
//   #brain        the Vision graph turns with the pointer and lights up around it
//   .spin         turntables: the pointer's position across the tile sets the angle
//   #strip        photos slide sideways with the scroll and shift inside their frames with the pointer
//   .door         the clip behind opens from the point where the pointer comes in
// Off-screen parts do no work. With prefers-reduced-motion everything is drawn once, at rest.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), $$ = (s) => [...document.querySelectorAll(s)];
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, sx: innerWidth / 2, sy: innerHeight / 2, live: false };
  if (fine) addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.live = true; }, { passive: true });
  const jobs = [];   // { el, on, run(now, dt) }
  const job = (el, run) => { const j = { el, on: false, run }; jobs.push(j); new IntersectionObserver(([e]) => (j.on = e.isIntersecting), { rootMargin: '80px' }).observe(el); return j; };

  /* ---------- Headings: each letter stretches most where the pointer is ---------- */
  $$('.react-type').forEach((h) => {
    const lines = h.children.length ? [...h.children] : [h], text = h.getAttribute('aria-label') || h.textContent, letters = [];
    h.setAttribute('aria-label', text);
    for (const l of lines) {
      const words = l.textContent.split(' '); l.textContent = ''; l.setAttribute('aria-hidden', 'true');
      if (l === h) l.removeAttribute('aria-hidden');
      words.forEach((w, i) => { const s = document.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true'); for (const c of w) { const b = document.createElement('i'); b.textContent = c; s.append(b); letters.push({ b, s: 1 }); } if (i) l.append(' '); l.append(s); });
    }
    if (reduce || !fine) return;
    const grow = h.closest('.page-head, .work') ? 0.13 : 0.26;   // less where something sits right above
    job(h, (now, dt) => {
      const r = h.getBoundingClientRect(), size = parseFloat(getComputedStyle(h).fontSize), reach = size * 1.5, k = 1 - Math.exp(-dt * 11);
      const near = mouse.live && mouse.y > r.top - reach && mouse.y < r.bottom + reach && mouse.x > r.left - reach && mouse.x < r.right + reach;
      if (!near && !h._warm) return;
      const boxes = letters.map(({ b }) => [r.left + b.parentNode.offsetLeft + b.offsetLeft + b.offsetWidth / 2, r.top + b.parentNode.offsetTop + b.offsetTop + b.offsetHeight / 2]);
      let moving = false;
      letters.forEach((l, i) => {
        const dx = (boxes[i][0] - mouse.sx) / reach, dy = (boxes[i][1] - mouse.sy) / (reach * 1.2), g = near ? 1 + grow * Math.exp(-(dx * dx + dy * dy) * 3.2) : 1;
        l.s += (g - l.s) * k; if (Math.abs(l.s - 1) > 0.002) moving = true;
        l.b.style.transform = l.s > 1.002 ? `scaleY(${l.s.toFixed(3)})` : '';
      });
      h._warm = moving || near;
    });
  });

  /* ---------- Statement ---------- */
  $$('[data-words]').forEach((p) => {
    const words = p.textContent.trim().split(/\s+/);     p.innerHTML = words.map((w) => `<span>${w}</span>`).join(' ');
    if (reduce) return;
    const spans = [...p.children]; p.classList.add('inking');
    job(p, () => { const r = p.getBoundingClientRect(), t = clamp((innerHeight * 0.86 - r.top) / (r.height + innerHeight * 0.28), 0, 1) * spans.length; spans.forEach((s, i) => { s.style.opacity = clamp(0.14 + (t - i) * 0.86, 0.14, 1).toFixed(2); }); });
  });
  $$('.depth').forEach((box) => {
    const items = [...box.children]; if (reduce) return;
    job(box, () => {
      if (innerWidth <= 860) return items.forEach((i) => (i.style.transform = ''));
      const r = box.getBoundingClientRect(), mx = mouse.sx / innerWidth - 0.5, my = mouse.sy / innerHeight - 0.5, off = r.top + r.height / 2 - innerHeight / 2;
      for (const i of items) { const d = +i.dataset.depth; i.style.transform = `perspective(900px) translate3d(${(-mx * 70 * d).toFixed(1)}px, ${(off * i.dataset.speed - my * 46 * d).toFixed(1)}px, 0) rotateY(${(mx * 12).toFixed(2)}deg) rotateX(${(-my * 10).toFixed(2)}deg)`; }
    });
  });

  /* ---------- Photo strip ---------- */
  const strip = document.getElementById('strip');
  if (strip && !reduce) {
    new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); pics.forEach((i) => (i.loading = 'eager')); }, { rootMargin: '1500px' }).observe(strip);   // the rail moves sideways, so lazy loading alone comes too late
    const rail = strip.querySelector('.rail'), pics = [...rail.querySelectorAll('img')]; let x = 0, lean = 0;
    job(strip, (now, dt) => {
      const r = strip.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight), 0, 1), was = x, goal = -p * Math.max(0, rail.scrollWidth - innerWidth);
      x = goal; const speed = (x - was) / dt / innerWidth; lean += (clamp(speed * 2.2, -5, 5) - lean) * (1 - Math.exp(-dt * 7));
      rail.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) skewX(${lean.toFixed(2)}deg)`;
      const mx = mouse.sx / innerWidth - 0.5, my = mouse.sy / innerHeight - 0.5;
      for (const i of pics) { const f = i.parentNode, c = (f.offsetLeft + f.offsetWidth / 2 + x) / innerWidth - 0.5; i.style.transform = `translate3d(${clamp(-mx * 7 - c * 4, -6, 6).toFixed(2)}%, ${clamp(-my * 8, -6, 6).toFixed(2)}%, 0)`; }
    });
  }

  /* ---------- Vision: a repository as a graph on a sphere of folders ---------- */
  const bc = document.getElementById('brain');
  if (bc) {
    const g = bc.getContext('2d'); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const nodes = [], links = [], gold = Math.PI * (3 - Math.sqrt(5));
    for (let f = 0; f < 22; f++) {
      const y = 1 - (f + 0.5) / 11, a = gold * f, q = Math.sqrt(1 - y * y), hub = nodes.length;
      nodes.push({ p: [Math.cos(a) * q * 0.72, y * 0.72, Math.sin(a) * q * 0.72], r: 3.4, heat: 0 });
      if (f) links.push([hub, nodes.findIndex((n, i) => n.r > 3 && i >= ((rnd() * f) | 0) * 8)]);
      const c = nodes[hub].p; for (let i = 0; i < 9; i++) { nodes.push({ p: c.map((v) => v * 1.18 + (rnd() - 0.5) * 0.52), r: 1.5, heat: 0 }); links.push([hub, nodes.length - 1]); }
    }
    let W = 0, H = 0, d = 1, ax = 0.2, ay = 0, spin = 0;
    const size = () => { d = Math.min(devicePixelRatio || 1, 2); W = bc.clientWidth; H = bc.clientHeight; bc.width = W * d; bc.height = H * d; };
    const paint = (now, dt) => {
      const r = bc.getBoundingClientRect(), mx = mouse.sx - r.left, my = mouse.sy - r.top, k = 1 - Math.exp(-dt * 4);
      spin += dt * 0.09; ay += ((mouse.sx / innerWidth - 0.5) * 1.7 - ay) * k; ax += ((mouse.sy / innerHeight - 0.5) * 0.9 - ax) * k;
      const cy = Math.cos(ay + spin), sy = Math.sin(ay + spin), cx = Math.cos(ax), sx = Math.sin(ax), wide = W > 860, R = wide ? Math.min(W * 0.36, H * 0.62) : W * 0.55, ox = W * (wide ? 0.68 : 0.5), oy = H * (wide ? 0.5 : 0.36), cool = Math.exp(-dt * 1.3);
      for (const n of nodes) {
        const [x, y, z] = n.p, x1 = x * cy + z * sy, z1 = z * cy - x * sy, y1 = y * cx - z1 * sx, z2 = z1 * cx + y * sx, s = 2.6 / (2.6 - z2);
        n.x = ox + x1 * R * s; n.y = oy + y1 * R * s; n.z = z2; n.k = s;
        if (mouse.live) { const q = Math.hypot(n.x - mx, n.y - my); if (q < 120) n.heat = Math.max(n.heat, 1 - q / 120); }
        n.heat *= cool;
      }
      if (Math.random() < dt * 1.6) { const f = ((Math.random() * 22) | 0) * 10; for (let i = 0; i < 10; i++) nodes[f + i].heat = 0.9; }   // an agent at work in one folder
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      for (const [a, b] of links) { const A = nodes[a], B = nodes[b], h = Math.max(A.heat, B.heat), f = clamp(0.5 + (A.z + B.z) * 0.3, 0.12, 1); g.strokeStyle = h > 0.08 ? `rgba(255,90,31,${(0.2 + h * 0.8) * f})` : `rgba(244,242,237,${0.24 * f})`; g.lineWidth = 0.8 + h; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); }
      for (const n of nodes) { const f = clamp(0.55 + n.z * 0.5, 0.18, 1); g.fillStyle = n.heat > 0.08 ? `rgba(255,90,31,${Math.max(f, n.heat)})` : `rgba(244,242,237,${f})`; g.beginPath(); g.arc(n.x, n.y, n.r * n.k * (1 + n.heat * 1.3), 0, 7); g.fill(); }
    };
    new ResizeObserver(() => { size(); paint(0, 0.016); }).observe(bc); size();
    if (!reduce) job(bc, paint);
  }

  /* ---------- Turntables: 48 frames in an 8 x 6 sheet ---------- */
  $$('.spin').forEach((t, n) => {
    const cv = t.querySelector('canvas'), g = cv.getContext('2d'), S = 440, N = 48; cv.width = cv.height = S;
    let img = null, a = n * 9 + 4, v = 0, shown = -1, over = false, px = 0;
    const show = () => { const f = ((Math.round(a) % N) + N) % N; if (f === shown || !img || !img.naturalWidth) return; shown = f; g.drawImage(img, (f % 8) * S, ((f / 8) | 0) * S, S, S, 0, 0, S, S); };
    new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); const im = new Image(); im.src = t.dataset.spin; im.decode().then(() => { img = im; show(); }, () => {}); }, { rootMargin: '900px' }).observe(t);
    if (reduce) return;
    t.addEventListener('pointerenter', (e) => { over = true; px = e.clientX; }); t.addEventListener('pointerleave', () => (over = false)); t.addEventListener('pointercancel', () => (over = false));
    t.addEventListener('pointermove', (e) => { v += (e.clientX - px) / cv.clientWidth * N * 1.6; px = e.clientX; }, { passive: true });
    job(t, (now, dt) => { if (!over) v += dt * 0.9; const s = v * (1 - Math.exp(-dt * 7)); a += s; v -= s; show(); });
  });

  /* ---------- Doors ---------- */
  $$('.door').forEach((el) => { const at = (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--x', `${e.clientX - r.left}px`); el.style.setProperty('--y', `${e.clientY - r.top}px`); }; el.addEventListener('pointerenter', at); el.addEventListener('pointerleave', at); });

  /* ---------- The menu steps aside while reading down and comes back on the way up ---------- */
  const nav = document.querySelector('nav'); let lastY = scrollY;
  addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - lastY) < 6) return; nav.classList.toggle('away', y > lastY && y > 200); lastY = y; }, { passive: true });

  if (reduce) return;
  let then = performance.now();
  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop); const dt = clamp((now - then) / 1000, 0.001, 0.05), k = 1 - Math.exp(-dt * 9); then = now;
    mouse.sx += (mouse.x - mouse.sx) * k; mouse.sy += (mouse.y - mouse.sy) * k;
    for (const j of jobs) if (j.on) j.run(now, dt);
  });
})();
