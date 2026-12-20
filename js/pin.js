// Pinned, scroll-scrubbed full-bleed clips: <section class="pin" data-pin="media/pin/<name>" data-count="64">.
// The frame starts as an inset window, opens to full-bleed, scrubs through the clip's frames while the
// giant type drifts and the beats fade in and out. A clip that isn't delivered yet keeps its section hidden.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = (x) => Math.min(1, Math.max(0, x)), ease = (x) => x * x * (3 - 2 * x);
  const pad = (n) => String(n).padStart(3, '0');
  document.querySelectorAll('.pin[data-pin]').forEach((sec) => {
    const dir = sec.dataset.pin, count = +sec.dataset.count || 64;
    const cv = sec.querySelector('canvas'), g = cv.getContext('2d'), frame = sec.querySelector('.frame');
    const lines = [...sec.querySelectorAll('.pin-big span')], beats = [...sec.querySelectorAll('.beat')];
        let imgs = null, cur = 0, last = -1, on = false, sp = 0;
    const load = () => {
      if (imgs) return; imgs = [];
      for (const i of [0, count - 1, ...Array(count).keys()]) {
        if (imgs[i]) continue;
        const im = new Image(); im.decoding = 'async'; im.src = `${dir}/f${pad(i + 1)}.jpg`; im.onload = () => { if (Math.abs(i - cur) < 2) last = -1; }; imgs[i] = im;
      }
    };
    const size = () => { const r = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; last = -1; };
    const draw = (i) => {
      let j = i, im = imgs[j];
      while (j > 0 && !(im && im.complete && im.naturalWidth)) im = imgs[--j];
      if (!(im && im.complete && im.naturalWidth)) return false;
      const s = Math.max(cv.width / im.naturalWidth, cv.height / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
      g.drawImage(im, (cv.width - w) / 2, (cv.height - h) / 2, w, h); return true;
    };
    const progress = () => { const r = sec.getBoundingClientRect(), max = sec.offsetHeight - innerHeight; return max > 0 ? clamp01(-r.top / max) : 0; };
    const render = (p) => {
      const open = ease(clamp01(p / 0.2)), shut = ease(clamp01((p - 0.92) / 0.08)), k = open * (1 - shut * 0.0);
      frame.style.clipPath = `inset(${((1 - k) * 14).toFixed(2)}vh ${((1 - k) * 9).toFixed(2)}vw round ${((1 - k) * 26).toFixed(1)}px)`;
      cv.style.transform = `scale(${(1.14 - 0.14 * ease(p)).toFixed(4)})`;
      lines.forEach((l, i) => { l.style.transform = `translate3d(${((p - 0.5) * (i % 2 ? 1 : -1) * 22).toFixed(2)}vw,0,0)`; });
      for (const b of beats) b.classList.toggle('on', p >= +b.dataset.from && p <= +b.dataset.to);
      const t = p * (count - 1); cur += (t - cur) * 0.2; if (Math.abs(t - cur) < 0.01) cur = t;
      const i = Math.round(cur); if (i !== last && imgs && draw(i)) last = i;
    };
    addEventListener('resize', size);
    // A section stays display:none unless its clip is listed in media/pin/list.js (docs/add-pin.sh adds it),
    // so a clip that isn't delivered yet takes no space and fires no requests.
    if (!(window.PINS || []).includes(dir.split('/').pop())) return;
    sec.classList.add('ready'); size();
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) load(); }, { rootMargin: '900px 0px' }).observe(sec);
    if (reduce) { load(); frame.style.clipPath = 'none'; beats[0] && beats[0].classList.add('on'); setTimeout(() => { cur = count - 1; draw(count - 1); }, 400); }
    if (reduce) return;
    (function loop() { requestAnimationFrame(loop); if (!on || sec.classList.contains('off')) return; render(progress()); })();
  });
})();
