// Pinned, scroll-scrubbed full-bleed clips: <section class="pin" data-pin="media/pin/<name>" data-count="96">.
// The frame starts as an inset window, opens to full-bleed, scrubs through the clip's frames while the
// giant type drifts and the beats fade in and out. A clip that isn't delivered yet keeps its section hidden.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = (x) => Math.min(1, Math.max(0, x)), ease = (x) => x * x * (3 - 2 * x);
  const pad = (n) => String(n).padStart(3, '0');
  document.querySelectorAll('.pin[data-pin]').forEach((sec) => {
    const name = sec.dataset.pin, count = +sec.dataset.count || 96;
    const cv = sec.querySelector('canvas'), g = cv.getContext('2d'), frame = sec.querySelector('.frame');
    const lines = [...sec.querySelectorAll('.pin-big span')], beats = [...sec.querySelectorAll('.beat')];
    let imgs = null, cur = 0, last = -1, on = false, pt = -1;
    const load = () => {
      if (imgs) return; imgs = [];
      // Phones get the 9:16 pre-cropped set. A coarse pass (every 8th frame) goes first so any scroll
      // position paints quickly; draw() blends the nearest loaded frames until the rest arrive.
      const dir = innerWidth / innerHeight < 0.95 ? name + '-m' : name, all = [...Array(count).keys()];
      for (const i of [0, count - 1, ...all.filter((i) => i % 8 === 0), ...all.filter((i) => i % 2 === 0), ...all]) {
        if (imgs[i]) continue;
        const im = new Image(); im.decoding = 'async'; im.src = `${dir}/f${pad(i + 1)}.webp`; im.onload = () => { if (Math.abs(i - cur) < 9) last = -1; }; imgs[i] = im;
      }
    };
    const size = () => { const r = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; last = -1; };
    const ok = (im) => im && im.complete && im.naturalWidth;
    const blit = (im, alpha) => {   // cover-fit, aspect ratio kept
      const s = Math.max(cv.width / im.naturalWidth, cv.height / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
      g.globalAlpha = alpha; g.imageSmoothingQuality = 'high'; g.drawImage(im, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
    };
    // Draws position c (fractional) as a cross-fade of the two nearest loaded frames, so scrubbing never steps.
    const draw = (c) => {
      let a = Math.floor(c), b = Math.ceil(c);
      while (a > 0 && !ok(imgs[a])) a--;
      while (b < count - 1 && !ok(imgs[b])) b++;
      if (!ok(imgs[a])) return false;
      blit(imgs[a], 1); if (b > a && ok(imgs[b])) blit(imgs[b], (c - a) / (b - a));
      return true;
    };
    const progress = () => { const r = sec.getBoundingClientRect(), max = sec.offsetHeight - innerHeight; return max > 0 ? clamp01(-r.top / max) : 0; };
    const render = (p) => {
      const open = ease(clamp01(p / 0.2)), shut = ease(clamp01((p - 0.92) / 0.08)), k = open * (1 - shut * 0.0);
      frame.style.clipPath = `inset(${((1 - k) * 14).toFixed(2)}vh ${((1 - k) * 9).toFixed(2)}vw round ${((1 - k) * 26).toFixed(1)}px)`;
      cv.style.transform = `scale(${(1.14 - 0.14 * ease(p)).toFixed(4)})`;
      lines.forEach((l, i) => { l.style.transform = `translate3d(${((p - 0.5) * (i % 2 ? 1 : -1) * 22).toFixed(2)}vw,0,0)`; });
      for (const b of beats) b.classList.toggle('on', p >= +b.dataset.from && p <= +b.dataset.to);
      // Eased follow of the scroll position; once scrolling stops it settles on a whole frame (no ghosting at rest).
      const t = p * (count - 1), goal = t === pt ? Math.round(t) : t; pt = t;
      cur += (goal - cur) * 0.14; if (Math.abs(goal - cur) < 0.004) cur = goal;
      if (cur !== last && imgs && draw(cur)) last = cur;
    };
    addEventListener('resize', size);
    // A section stays display:none unless its clip is listed in media/pin/list.js (docs/add-pin.sh adds it),
    // so a clip that isn't delivered yet takes no space and fires no requests.
    if (!(window.PINS || []).includes(name.split('/').pop())) return;
    sec.classList.add('ready'); size();
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) load(); }, { rootMargin: '900px 0px' }).observe(sec);
    if (reduce) { load(); frame.style.clipPath = 'none'; beats[0] && beats[0].classList.add('on'); setTimeout(() => { cur = count - 1; draw(count - 1); }, 400); }
    if (reduce) return;
    (function loop() { requestAnimationFrame(loop); if (!on || sec.classList.contains('off')) return; render(progress()); })();
  });
})();
