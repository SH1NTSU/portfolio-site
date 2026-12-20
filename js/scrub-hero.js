// Scroll-scrubbed hero: frames of a Gemini-generated 3D-printing clip drawn on a sticky canvas.
// Scrolling forward prints, scrolling back rewinds. Phones get a lighter, pre-cropped 9:16 set.
(() => {
  const SETS = {
    wide: { dir: 'hero', count: 150 }, // 1920x1080 frames (docs/frames.sh output)
    tall: { dir: 'hero-m', count: 150 }, // 720x1280 centre crop for portrait phones
  };
  const LAYERS = 21;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const track = document.getElementById('hero-track'), cv = document.getElementById('hero-canvas'), g = cv.getContext('2d');
  const beats = [...track.querySelectorAll('.beat')], hint = track.querySelector('.scroll-hint');
  const hud = document.getElementById('hud'), $ = (k) => hud.querySelector(`[data-k="${k}"]`);
  const pad = (n) => String(n).padStart(3, '0');
  let set = null, imgs = [], cur = 0, last = -1, pt = -1, lastHud = '';

  const pick = () => (innerWidth / innerHeight < 0.95 && SETS.tall.count ? SETS.tall : SETS.wide);
  const load = (s) => {
    set = s; imgs = []; last = -1; if (!s.count) return;
    cv.style.backgroundImage = `url(${s.dir}/poster.jpg)`;
    document.documentElement.classList.add('hero-video');
    // A coarse pass (every 8th frame) goes first so any scroll position paints quickly, then every second
    // frame, then the rest; draw() blends the nearest loaded frames until they arrive.
    const all = [...Array(s.count).keys()];
    const order = reduce ? [s.count - 1] : [0, s.count - 1, ...all.filter((i) => i % 8 === 0), ...all.filter((i) => i % 2 === 0), ...all];
    for (const i of order) {
      if (imgs[i]) continue;
      const im = new Image(); im.decoding = 'async'; im.src = `${s.dir}/f${pad(i + 1)}.webp`;
      im.onload = () => { if (Math.abs(i - cur) < 9) last = -1; }; imgs[i] = im;
    }
  };
  const size = () => {
    const r = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; last = -1;
    const s = pick(); if (s !== set) load(s);
  };
  const ok = (im) => im && im.complete && im.naturalWidth;
  const blit = (im, alpha) => {   // cover-fit, aspect ratio kept
    const narrow = cv.width / cv.height < 0.95;
    const s = Math.max(cv.width / im.naturalWidth, cv.height / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
    g.globalAlpha = alpha; g.imageSmoothingQuality = 'high';
    g.drawImage(im, (cv.width - w) / 2, narrow ? (cv.height - h) * 0.35 : (cv.height - h) / 2, w, h);
  };
  // Draws position c (fractional) as a cross-fade of the two nearest loaded frames, so scrubbing never steps.
  const draw = (c) => {
    let a = Math.floor(c), b = Math.ceil(c);
    while (a > 0 && !ok(imgs[a])) a--;
    while (b < set.count - 1 && !ok(imgs[b])) b++;
    if (!ok(imgs[a])) return false;
    blit(imgs[a], 1); if (b > a && ok(imgs[b])) blit(imgs[b], (c - a) / (b - a));
    return true;
  };
  const progress = () => { const r = track.getBoundingClientRect(), max = track.offsetHeight - innerHeight; return max > 0 ? Math.min(1, Math.max(0, -r.top / max)) : 0; };
  const setHud = (p) => {
    const pp = Math.min(1, p / 0.92), done = pp >= 1, layer = done ? LAYERS : Math.floor(pp * LAYERS);
    const state = done ? 'DONE ✓' : pp > 0.01 ? 'PRINTING' : 'READY';
    const key = `${state}${layer}${Math.round(pp * 100)}`; if (key === lastHud) return; lastHud = key;
    $('state').textContent = state; $('pct').textContent = Math.round(pp * 100) + '%';
    $('layer').textContent = `${pad(layer).slice(1)}/${LAYERS}`; $('z').textContent = (layer * 0.2).toFixed(2) + ' mm';
    $('noz').textContent = done ? '180°C' : '220°C'; $('bed').textContent = '65°C';
    $('bar').style.transform = `scaleX(${pp})`;
  };

  addEventListener('resize', size); size();
  if (reduce) beats[0].classList.add('on');
  (function tick() {
    requestAnimationFrame(tick);
    const p = reduce ? 1 : progress();
    if (set && set.count) {
      const target = p * (set.count - 1);
      const goal = target === pt ? Math.round(target) : target; pt = target;   // settle on a whole frame at rest
      cur += (goal - cur) * 0.14; if (Math.abs(goal - cur) < 0.004) cur = goal;
      if (cur !== last && draw(cur)) last = cur;
    }
    if (!reduce) for (const b of beats) b.classList.toggle('on', p >= +b.dataset.from && p <= +b.dataset.to);
    hint.style.opacity = p > 0.03 ? 0 : 1;
    setHud(reduce ? 1 : p);
  })();
})();
