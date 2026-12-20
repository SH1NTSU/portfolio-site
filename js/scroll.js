// Shared scroll feel. 1) Lenis eases wheel and trackpad input into one continuous scroll (desktop only:
// phones keep native touch scrolling, and prefers-reduced-motion keeps the browser's own scroll).
// 2) Frames(): a frame player for the scroll-scrubbed canvases. Frames are decoded off the main thread
// around the playhead before they are needed, and only decoded bitmaps are ever drawn.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && window.Lenis && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.lenis = new Lenis({ lerp: 0.1, smoothWheel: true, anchors: true, autoRaf: true });
  }
  // Frame-rate independent easing factor: k per 60 Hz frame, scaled to the real frame time.
  window.easeK = (k, dt) => 1 - Math.pow(1 - k, Math.min(dt, 100) / 16.667);

  const AHEAD = 20, BEHIND = 8, PARALLEL = 4;
  window.Frames = (cv, alignY) => {
    const g = cv.getContext('2d'), pad = (n) => String(n).padStart(3, '0');
    let imgs = [], bmp = [], pend = new Set(), count = 0, gen = 0, dirty = true, last = -1;
    const ready = (im) => im && im.complete && im.naturalWidth;
    const close = (b) => b && b.close && b.close();
    const release = () => { bmp.forEach(close); bmp = []; dirty = true; last = -1; };
    // Coarse pass first (every 8th frame), then every second, then the rest, so any position paints early.
    const load = (dir, n, only) => {
      release(); gen++; pend = new Set(); count = n; imgs = [];
      const all = [...Array(n).keys()];
      for (const i of only || [0, n - 1, ...all.filter((i) => i % 8 === 0), ...all.filter((i) => i % 2 === 0), ...all]) {
        if (imgs[i]) continue;
        const im = new Image(); im.decoding = 'async'; im.src = `${dir}/f${pad(i + 1)}.webp`; imgs[i] = im;
      }
    };
    const decode = (i) => {
      const im = imgs[i], my = gen; pend.add(i);
      (window.createImageBitmap ? createImageBitmap(im) : im.decode().then(() => im)).then((b) => {
        if (my !== gen) return close(b);
        pend.delete(i); if (bmp[i]) return close(b); bmp[i] = b; dirty = true;
      }, () => { if (my === gen) pend.delete(i); });
    };
    // Decode the frames around position c, nearest first and further in the direction of travel; free the rest.
    const prime = (c, dirn) => {
      const s = dirn < 0 ? -1 : 1, base = Math.round(c);
      const lo = Math.max(0, base - (s > 0 ? BEHIND : AHEAD)), hi = Math.min(count - 1, base + (s > 0 ? AHEAD : BEHIND));
      const inWin = bmp.slice(lo, hi + 1).some(Boolean);   // a stand-in outside the window is kept until the window has a frame
      if (inWin) for (let i = 0; i < bmp.length; i++) if (bmp[i] && (i < lo - 4 || i > hi + 4)) { close(bmp[i]); bmp[i] = null; }
      for (let d = 0; d <= AHEAD && pend.size < PARALLEL; d++) {
        for (const i of d ? [base + d * s, base - d * s] : [base]) {
          if (i < lo || i > hi || bmp[i] || pend.has(i) || !ready(imgs[i]) || pend.size >= PARALLEL) continue;
          decode(i);
        }
      }
      // While the clip is still downloading, the nearest loaded frame outside the window stands in.
      if (!pend.size && !inWin) {
        for (let d = 1; d < count; d++) {
          if (bmp[base - d] || bmp[base + d]) break;
          const i = [base - d, base + d].find((j) => ready(imgs[j])); if (i !== undefined) { decode(i); break; }
        }
      }
    };
    const blit = (b, alpha) => {   // cover-fit, aspect ratio kept
      const s = Math.max(cv.width / b.width, cv.height / b.height), w = b.width * s, h = b.height * s;
      g.globalAlpha = alpha; g.imageSmoothingQuality = 'high';
      g.drawImage(b, (cv.width - w) / 2, (cv.height - h) * (alignY ? alignY() : 0.5), w, h);
    };
    // Position c is fractional: neighbouring decoded frames are blended, so there is no stepping between frames.
    const draw = (c) => {
      let a = Math.floor(c), b = Math.ceil(c);
      while (a >= 0 && !bmp[a]) a--;
      while (b < count && !bmp[b]) b++;
      const A = bmp[a], B = bmp[b];
      if (!A && !B) return false;
      if (A && B && b - a <= 2 && b > a) { blit(A, 1); blit(B, (c - a) / (b - a)); }
      else { blit(!A || (B && b - c < c - a) ? B : A, 1); if (Math.min(A ? c - a : 9, B ? b - c : 9) > 1) cv._miss = (cv._miss || 0) + 1; }   // drew a stand-in
      return true;
    };
    return {
      load, release,
      size() { const r = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; dirty = true; },
      tick(c, dirn) { if (!count) return; prime(c, dirn); if ((dirty || c !== last) && draw(c)) { last = c; dirty = false; } cv._ph = c; },
    };
  };
})();
