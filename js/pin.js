// Pinned, scroll-scrubbed full-bleed clips: <section class="pin" data-pin="media/pin/<name>" data-count="96">.
// The frame starts as an inset window, opens to full-bleed, scrubs through the clip's frames while the
// giant type drifts and the beats fade in and out. A clip that isn't delivered yet keeps its section hidden.
// Everything follows one eased playhead (not the raw scroll position), so it glides to a stop. Needs js/scroll.js.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = (x) => Math.min(1, Math.max(0, x)), ease = (x) => x * x * (3 - 2 * x);
  document.querySelectorAll('.pin[data-pin]').forEach((sec) => {
    const name = sec.dataset.pin, count = +sec.dataset.count || 96;
    const cv = sec.querySelector('canvas'), frame = sec.querySelector('.frame'), fr = Frames(cv);
    const lines = [...sec.querySelectorAll('.pin-big span')], beats = [...sec.querySelectorAll('.beat')];
    let loaded = false, on = false, sp = -1, pt = -1, then = 0;
    // Phones get the 9:16 pre-cropped set.
    const load = () => { if (loaded) return; loaded = true; fr.load(innerWidth / innerHeight < 0.95 ? name + '-m' : name, count, reduce ? [count - 1] : null); };
    const progress = () => { const r = sec.getBoundingClientRect(), max = sec.offsetHeight - innerHeight; return max > 0 ? clamp01(-r.top / max) : 0; };
    const render = (now) => {
      const p = progress(), k = easeK(0.1, now - then); then = now;
      // Eased follow of the scroll; once scrolling stops the playhead settles on a whole frame (no ghosting at rest).
      const still = p === pt, goal = still ? Math.round(p * (count - 1)) / (count - 1) : p; pt = p;
      const dirn = goal - sp; sp = sp < 0 ? goal : sp + (goal - sp) * k; if (Math.abs(goal - sp) < 2e-5) sp = goal;
      const open = ease(clamp01(sp / 0.2));
      frame.style.clipPath = `inset(${((1 - open) * 14).toFixed(2)}vh ${((1 - open) * 9).toFixed(2)}vw round ${((1 - open) * 26).toFixed(1)}px)`;
      cv.style.transform = `scale(${(1.14 - 0.14 * ease(sp)).toFixed(4)})`;
      lines.forEach((l, i) => { l.style.transform = `translate3d(${((sp - 0.5) * (i % 2 ? 1 : -1) * 22).toFixed(3)}vw,0,0)`; });
      for (const b of beats) b.classList.toggle('on', sp >= +b.dataset.from && sp <= +b.dataset.to);
      fr.tick(sp * (count - 1), dirn);
    };
    addEventListener('resize', () => fr.size());
    // A section stays display:none unless its clip is listed in media/pin/list.js (docs/add-pin.sh adds it),
    // so a clip that isn't delivered yet takes no space and fires no requests.
    if (!(window.PINS || []).includes(name.split('/').pop())) return;
    sec.classList.add('ready'); fr.size();
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) load(); else { fr.release(); sp = -1; } }, { rootMargin: '900px 0px' }).observe(sec);
    if (reduce) { frame.style.clipPath = 'none'; beats[0] && beats[0].classList.add('on'); }
    (function loop(now) { requestAnimationFrame(loop); if (!on || sec.classList.contains('off')) return; if (reduce) fr.tick(count - 1, 1); else render(now); })(performance.now());
  });
})();
