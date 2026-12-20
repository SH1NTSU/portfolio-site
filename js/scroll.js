// Shared scroll feel. 1) Lenis eases wheel and trackpad input into one continuous scroll (desktop only:
// phones keep native touch scrolling, and prefers-reduced-motion keeps the browser's own scroll).
// 2) Frames(): a frame player for the scroll-scrubbed canvases. It plays the clip's H.264 stream through WebCodecs
// (48 fps, real in-between frames), or the WebP frame set where WebCodecs is missing. Frames are decoded off the
// main thread around the playhead before they are needed, and only decoded bitmaps are ever drawn.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && window.Lenis && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.lenis = new Lenis({ lerp: 0.1, smoothWheel: true, anchors: true, autoRaf: true });
  }
  // Frame-rate independent easing factor: k per 60 Hz frame, scaled to the real frame time.
  window.easeK = (k, dt) => 1 - Math.pow(1 - k, Math.min(dt, 100) / 16.667);

  const AHEAD = 20, BEHIND = 8, PARALLEL = 4, VAHEAD = 16;
  window.Frames = (cv, alignY) => {
    const g = cv.getContext('2d'), pad = (n) => String(n).padStart(3, '0');
    let imgs = [], bmp = [], pend = new Set(), count = 0, n0 = 0, gen = 0, dirty = true, last = -1, vid = null;
    const ready = (im) => im && im.complete && im.naturalWidth;
    const close = (b) => b && b.close && b.close();
    const release = () => { bmp.forEach(close); bmp = []; dirty = true; last = -1; if (vid) { vid.ep++; vid.have.clear(); } };
    // WebP frames (fallback). Coarse pass first (every 8th frame), then every second, then the rest, so any position paints early.
    const loadImgs = (dir, n, only) => {
      vid = null; count = n; imgs = [];
      const all = [...Array(n).keys()];
      for (const i of only || [0, n - 1, ...all.filter((i) => i % 8 === 0), ...all.filter((i) => i % 2 === 0), ...all]) {
        if (imgs[i]) continue;
        const im = new Image(); im.decoding = 'async'; im.src = `${dir}/f${pad(i + 1)}.webp`; imgs[i] = im;
      }
    };
    // Video stream (docs/scrub.sh): <dir>/scrub.h264 is raw H.264 with a keyframe every `gop` frames, scrub.json its index.
    // It is decoded with WebCodecs one keyframe group at a time around the playhead, so every frame is a real, sharp frame.
    const loadVideo = async (dir, my) => {
      const m = await (await fetch(`${dir}/scrub.json`)).json();
      const cfg = { codec: m.codec, codedWidth: m.w, codedHeight: m.h, optimizeForLatency: true };
      if (!(await VideoDecoder.isConfigSupported(cfg)).supported) throw 0;
      const res = await fetch(`${dir}/scrub.h264`); if (!res.ok || !res.body) throw 0;
      if (my !== gen) return;
      const offs = [0]; for (const s of m.sizes) offs.push(offs[offs.length - 1] + s);
      const v = { n: m.sizes.length, gop: m.gop, offs, buf: new Uint8Array(offs[offs.length - 1]), got: 0, busy: false, cfg, dec: null, ep: 0, dep: 0, have: new Set() };
      release(); vid = v; count = v.n;
      for (const rd = res.body.getReader(); ;) {   // streamed: the first frames can play while the rest downloads
        const { done, value } = await rd.read(); if (done) break;
        v.buf.set(value.subarray(0, v.buf.length - v.got), v.got); v.got += value.length; dirty = true;
      }
    };
    const load = (dir, n, only) => {
      release(); const my = ++gen; pend = new Set(); n0 = n; count = 0; vid = null;
      const fallback = () => { if (my === gen) { release(); loadImgs(dir, n, only); } };
      if (only || !window.VideoDecoder || !window.EncodedVideoChunk) return loadImgs(dir, n, only);
      loadVideo(dir, my).catch(fallback);
      cv._fallback = fallback;
    };
    const mkDec = (v) => {
      v.dec = new VideoDecoder({
        output: (f) => {
          const i = f.timestamp, ep = v.dep;
          const keep = (b) => { if (vid !== v || v.ep !== ep || bmp[i] || !v.have.has(Math.floor(i / v.gop))) return close(b); bmp[i] = b; dirty = true; };
          createImageBitmap(f).then((b) => { f.close(); keep(b); }, () => keep(f));
        },
        error: () => { if (vid === v && cv._fallback) cv._fallback(); },
      });
      v.dec.configure(v.cfg);
    };
    const decodeGop = (v, k) => {
      v.busy = true; v.have.add(k); v.dep = v.ep;
      if (!v.dec || v.dec.state !== 'configured') mkDec(v);
      for (let i = k * v.gop, end = Math.min(v.n, i + v.gop); i < end; i++) {
        v.dec.decode(new EncodedVideoChunk({ type: i % v.gop ? 'delta' : 'key', timestamp: i, data: v.buf.subarray(v.offs[i], v.offs[i + 1]) }));
      }
      v.dec.flush().then(() => { v.busy = false; }, () => { v.busy = false; });
    };
    // Keep the keyframe groups around position c decoded, nearest first and further in the direction of travel.
    const primeV = (v, c, dirn) => {
      const s = dirn < 0 ? -1 : 1, base = Math.min(count - 1, Math.max(0, Math.round(c))), G = v.gop;
      const g0 = Math.floor(Math.max(0, base - (s > 0 ? BEHIND : VAHEAD)) / G), g1 = Math.floor(Math.min(count - 1, base + (s > 0 ? VAHEAD : BEHIND)) / G), gb = Math.floor(base / G);
      if (bmp.slice(g0 * G, (g1 + 1) * G).some(Boolean)) {
        for (const k of [...v.have]) if (k < g0 - 1 || k > g1 + 1) { for (let i = k * G; i < (k + 1) * G; i++) { close(bmp[i]); bmp[i] = null; } v.have.delete(k); }
      }
      if (v.busy) return;
      for (let d = 0; d <= g1 - g0; d++) {
        for (const k of d ? [gb + d * s, gb - d * s] : [gb]) {
          if (k < g0 || k > g1 || v.have.has(k) || v.offs[Math.min(v.n, (k + 1) * G)] > v.got) continue;
          return decodeGop(v, k);
        }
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
      if (vid) return primeV(vid, c, dirn);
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
      const bw = b.displayWidth || b.width, bh = b.displayHeight || b.height, s = Math.max(cv.width / bw, cv.height / bh), w = bw * s, h = bh * s;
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
      // c is in the caller's frame units (0..n-1 of load); the stream has its own, denser frame count. A whole c is a
      // playhead at rest: it snaps to a whole frame so a still picture is never a blend of two.
      tick(c, dirn) { if (!count) return; const whole = Math.abs(c - Math.round(c)) < 1e-6; c = n0 > 1 ? c / (n0 - 1) * (count - 1) : c; if (whole) c = Math.round(c); prime(c, dirn); if ((dirty || c !== last) && draw(c)) { last = c; dirty = false; } cv._ph = c; },
    };
  };
})();
