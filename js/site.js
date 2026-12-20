// Page behaviour for v3: loader, lazy looping clips, collage parallax, the routing animation, reveals.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => x * x * (3 - 2 * x);

  /* ---------- Loader: a nozzle draws "MB" in one line, then the orange wipes away. Once per session. ---------- */
  const loader = document.getElementById('loader');
  if (loader && !document.documentElement.classList.contains('no-loader')) {
    const path = loader.querySelector('path'), dot = loader.querySelector('circle'), pct = loader.querySelector('[data-pct]');
    const len = path.getTotalLength(), DUR = 1000, t0 = performance.now();
    path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      try { sessionStorage.setItem('mb-loaded', '1'); } catch (e) {}
      loader.classList.add('out'); setTimeout(() => loader.remove(), 600);
    };
    (function draw(now) {
      if (done) return;
      const k = clamp01((now - t0) / DUR), e = ease(k), pt = path.getPointAtLength(len * e);
      path.style.strokeDashoffset = len * (1 - e); dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
      pct.textContent = Math.round(k * 100) + '%';
      if (k < 1) requestAnimationFrame(draw); else setTimeout(finish, 180);
    })(t0);
    loader.addEventListener('click', finish); addEventListener('keydown', finish, { once: true }); addEventListener('wheel', finish, { once: true, passive: true }); addEventListener('touchmove', finish, { once: true, passive: true });
    setTimeout(finish, 1500);
  } else if (loader) loader.remove();

  /* ---------- Clips: load when near the viewport, play only while visible; a missing file shows a marked placeholder ---------- */
  const hoverOnly = matchMedia('(hover: hover)').matches;   // turntables spin on hover; on touch they play while visible
  const vio = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) {
      if (!v.src && !reduce) { v.src = v.dataset.src; v.load(); }
      if (!reduce && !(hoverOnly && v.dataset.hover !== undefined)) v.play().catch(() => {});
    } else if (!v.paused) v.pause();
  }), { rootMargin: '300px 0px' });
  document.querySelectorAll('video[data-src]').forEach((v) => {
    const miss = () => v.closest('.clip').classList.add('missing');
    v.addEventListener('error', miss);
    const p = new Image(); p.onerror = miss; p.src = v.poster;   // no poster on disk = clip not delivered yet
    if (hoverOnly && v.dataset.hover !== undefined && !reduce) { const t = v.closest('.print') || v; t.addEventListener('mouseenter', () => v.play().catch(() => {})); t.addEventListener('mouseleave', () => v.pause()); }
    vio.observe(v);
  });

  /* ---------- Collage parallax (desktop only) ---------- */
  const tiles = [...document.querySelectorAll('.tile[data-speed]')], wideQ = matchMedia('(min-width: 861px)');
  if (tiles.length && !reduce) {
    const move = () => {
      if (!wideQ.matches) return;
      for (const t of tiles) { const r = t.parentElement.getBoundingClientRect(), off = (r.top + r.height / 2 - innerHeight / 2) * +t.dataset.speed; t.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0)`; }
    };
    addEventListener('scroll', move, { passive: true }); addEventListener('resize', move); move();
  }

  /* ---------- Routing: one task, split into pieces, each sent to the model that fits ---------- */
  const route = document.getElementById('route');
  if (route) {
    const PIECES = [
      ['Plan the sections', 'Claude Opus', 'hard thinking'],
      ['Write the page', 'Claude Sonnet', 'the build'],
      ['Tidy and rename', 'Claude Haiku', 'small edits'],
      ['Search the repo', 'Qwen · local', 'free, on my Mac'],
      ['Generate the clips', 'Gemini Omni', 'video'],
    ];
    const stage = route.querySelector('.stage'), svg = route.querySelector('svg'), box = route.querySelector('.rt-els'), caps = [...route.querySelectorAll('.rt-cap span')];
    const NS = 'http://www.w3.org/2000/svg';
    const el = (cls, html) => { const d = document.createElement('div'); d.className = 'rt ' + cls; d.innerHTML = html; box.appendChild(d); return d; };
    const line = (cls) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('pathLength', '1'); p.setAttribute('class', cls); p.style.strokeDasharray = cls ? '.012 .02' : '1'; svg.appendChild(p); return p; };
    const items = PIECES.map(([job, model, why]) => ({ a: line(''), b: line(''), back: line('back'), node: el('rt-node', `<b>${model}</b><i>${why}</i>`), chip: el('rt-chip', job) }));
    const task = el('rt-task', '<small>TASK</small><span>Build portfolio v3</span>'), tSmall = task.querySelector('small'), tText = task.querySelector('span');
    let W = 0, H = 0, T, wide = true, lastP = -1;
    const at = (e, x, y, s = 1) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${s.toFixed(3)})`; };
    const curve = (p, q) => wide ? `M${p.x} ${p.y} C${(p.x + q.x) / 2} ${p.y} ${(p.x + q.x) / 2} ${q.y} ${q.x} ${q.y}` : `M${p.x} ${p.y} C${p.x} ${(p.y + q.y) / 2} ${q.x} ${p.y} ${q.x} ${q.y}`;
    const layout = () => {
      W = stage.clientWidth; H = stage.clientHeight; wide = W / H >= 1; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      T = wide ? { x: W * 0.17, y: H * 0.5 } : { x: W * 0.5, y: H * 0.23 };
      items.forEach((it, i) => {
        const y = wide ? H * (0.22 + i * 0.115) : H * (0.37 + i * 0.1);
        it.B = { x: W * (wide ? 0.43 : 0.27), y }; it.C = { x: W * (wide ? 0.78 : 0.72), y };
        it.a.setAttribute('d', curve(T, it.B)); it.b.setAttribute('d', `M${it.B.x} ${y} L${it.C.x} ${y}`);
        at(it.node, it.C.x, it.C.y);
        const ex = Math.min(W * 0.97, it.C.x + it.node.offsetWidth / 2), bx = Math.min(W - 4, ex + (wide ? 14 : 8) + i * 5);
        it.back.setAttribute('d', wide ? `M${ex} ${y} C${bx} ${y} ${bx} ${H * 0.81} ${W * 0.6} ${H * 0.81} S${T.x} ${H * 0.78} ${T.x} ${T.y}` : `M${ex} ${y} Q${bx} ${y} ${bx} ${y - 12} L${bx} ${T.y + 30} Q${bx} ${T.y} ${bx - 30} ${T.y} L${T.x} ${T.y}`);
      });
      lastP = -1;
    };
    const frame = (p) => {
      if (Math.abs(p - lastP) < 0.0005) return; lastP = p;
      let landed = 0;
      items.forEach((it, i) => {
        const s = ease(clamp01((p - 0.1 - i * 0.02) / 0.2)), t = ease(clamp01((p - 0.38 - i * 0.045) / 0.22)), r = ease(clamp01((p - 0.8 - i * 0.015) / 0.12));
        const x = t > 0 ? it.B.x + (it.C.x - it.B.x) * t : T.x + (it.B.x - T.x) * s, y = t > 0 ? it.B.y : T.y + (it.B.y - T.y) * s;
        at(it.chip, x, y, 0.6 + 0.4 * s); it.chip.style.opacity = s * (1 - clamp01((t - 0.85) / 0.15));
        it.a.style.strokeDashoffset = 1 - s; it.b.style.strokeDashoffset = 1 - t; it.back.style.opacity = r * 0.55;
        it.node.style.opacity = 0.35 + 0.65 * clamp01(s * 2); it.node.classList.toggle('hot', t >= 0.999);
        if (r >= 0.999) landed++;
      });
      at(task, T.x, T.y, 0.85 + 0.15 * ease(clamp01(p / 0.08)));
      const fin = landed === items.length;
      tSmall.textContent = p > 0.8 ? `MISSION BOARD · ${landed}/${items.length}` : 'TASK'; tText.textContent = fin ? 'Done ✓' : 'Build portfolio v3';
      const stageNo = p < 0.1 ? 0 : p < 0.38 ? 1 : p < 0.8 ? 2 : 3; caps.forEach((c, i) => c.classList.toggle('on', i === stageNo));
    };
    const prog = () => { const r = route.getBoundingClientRect(), max = route.offsetHeight - innerHeight; return max > 0 ? clamp01(-r.top / max) : 1; };
    addEventListener('resize', layout); layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    if (reduce) frame(1); else {
      let on = false, sp = 0; new IntersectionObserver(([e]) => (on = e.isIntersecting), { rootMargin: '100px' }).observe(route);
      (function loop() { requestAnimationFrame(loop); if (!on) return; const t = prog(); sp += (t - sp) * 0.18; if (Math.abs(t - sp) < 1e-4) sp = t; frame(sp); })();
      addEventListener('scroll', () => { if (document.hidden) frame(sp = prog()); }, { passive: true }); // background tabs get no animation frames
      frame(0);
    }
  }

  /* ---------- Vision tile: a small "repo brain" (illustrative) ---------- */
  const bc = document.getElementById('brain');
  if (bc) {
    const bg = bc.getContext('2d');
    const nodes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .0007, vy: (Math.random() - .5) * .0007, pulse: 0 }));
    const bsize = () => { const r = Math.min(devicePixelRatio || 1, 2); bc.width = bc.clientWidth * r; bc.height = bc.clientHeight * r; };
    let brainOn = false; new IntersectionObserver(([e]) => (brainOn = e.isIntersecting)).observe(bc);
    const drawBrain = () => {
      const W = bc.width, H = bc.height, dpr = Math.min(devicePixelRatio || 1, 2); bg.clearRect(0, 0, W, H);
      if (Math.random() < .05) nodes[Math.random() * nodes.length | 0].pulse = 1;
      for (const n of nodes) { if (!reduce) { n.x += n.vx; n.y += n.vy; } if (n.x < 0 || n.x > 1) n.vx *= -1; if (n.y < 0 || n.y > 1) n.vy *= -1; n.pulse *= .96; }
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j], d = Math.hypot((a.x - b.x) * W, (a.y - b.y) * H), lim = W * .22;
        if (d < lim) { bg.strokeStyle = a.pulse + b.pulse > .3 ? `rgba(255,90,31,${(1 - d / lim) * .9})` : `rgba(244,242,237,${(1 - d / lim) * .35})`; bg.beginPath(); bg.moveTo(a.x * W, a.y * H); bg.lineTo(b.x * W, b.y * H); bg.stroke(); }
      }
      for (const n of nodes) { bg.fillStyle = n.pulse > .1 ? '#FF5A1F' : '#F4F2ED'; bg.beginPath(); bg.arc(n.x * W, n.y * H, (1.6 + n.pulse * 4) * dpr, 0, 7); bg.fill(); }
    };
    addEventListener('resize', bsize); bsize();
    if (reduce) drawBrain(); else (function brain() { requestAnimationFrame(brain); if (brainOn) drawBrain(); })();
  }

  /* ---------- Reveal on scroll, stack marquees ---------- */
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  const fill = (id, words) => { const html = words.map((w) => `<span>${w}</span>`).join(''); const m = document.getElementById(id); if (m) m.innerHTML = html + html; };
  fill('m1', ['Zig', 'C++', 'TypeScript', 'Go', 'Rust', 'Python', 'React', 'Next.js', 'Swift', 'three.js']);
  fill('m2', ['ESP32', 'MQTT', 'Bambu Lab A1', 'Blender', 'build123d', 'PostgreSQL', 'Docker', 'Linux / NixOS', 'Neovim', 'MCP']);
})();
