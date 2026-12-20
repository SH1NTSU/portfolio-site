// Scroll-scrubbed hero: frames of a Gemini-generated 3D-printing clip drawn on a sticky canvas.
// Scrolling forward prints, scrolling back rewinds. Phones get a lighter, pre-cropped 9:16 set.
(() => {
  const SETS = {
    wide: { dir: 'hero', count: 150 }, // 1920x1080 frames (docs/frames.sh output)
    tall: { dir: 'hero-m', count: 150 }, // 720x1280 centre crop for portrait phones
  };
  const LAYERS = 21;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const track = document.getElementById('hero-track'), cv = document.getElementById('hero-canvas');
  const beats = [...track.querySelectorAll('.beat')], hint = track.querySelector('.scroll-hint');
  const hud = document.getElementById('hud'), $ = (k) => hud.querySelector(`[data-k="${k}"]`);
  const pad = (n) => String(n).padStart(3, '0');
  const fr = Frames(cv, () => (cv.width / cv.height < 0.95 ? 0.35 : 0.5));
  let set = null, cur = -1, pt = -1, then = 0, lastHud = '';

  const pick = () => (innerWidth / innerHeight < 0.95 && SETS.tall.count ? SETS.tall : SETS.wide);
  const load = (s) => {
    set = s; cur = -1; if (!s.count) return;
    cv.style.backgroundImage = `url(${s.dir}/poster.jpg)`;
    document.documentElement.classList.add('hero-video');
    fr.load(s.dir, s.count, reduce ? [s.count - 1] : null);
  };
  const size = () => { fr.size(); const s = pick(); if (s !== set) load(s); };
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
  (function tick(now) {
    requestAnimationFrame(tick);
    const p = reduce ? 1 : progress(), k = easeK(0.1, now - then); then = now;
    if (set && set.count) {
      // Eased playhead: it follows the scroll and glides to a stop on a whole frame. Off screen it frees its bitmaps.
      const target = p * (set.count - 1), goal = target === pt ? Math.round(target) : target; pt = target;
      const dirn = goal - cur; cur = cur < 0 || reduce ? goal : cur + (goal - cur) * k; if (Math.abs(goal - cur) < 0.002) cur = goal;
      if (track.getBoundingClientRect().bottom < -innerHeight) fr.release(); else fr.tick(cur, dirn);
    }
    const ep = set && set.count && !reduce ? cur / (set.count - 1) : p;
    if (!reduce) for (const b of beats) b.classList.toggle('on', ep >= +b.dataset.from && ep <= +b.dataset.to);
    hint.style.opacity = ep > 0.03 ? 0 : 1;
    setHud(reduce ? 1 : ep);
  })(performance.now());
})();
