// Background: an abstract Pirot kilim (ćilim) being woven, in a few versions.
// Pick one with ?bg=loom | band | medallion | threads | globe (remembered).
// Still under reduced motion: the finished weave is drawn once.
{
  const MODES = ['loom', 'band', 'medallion', 'threads', 'globe'];
  const q = new URLSearchParams(location.search).get('bg');
  let mode = 'loom';
  try { mode = localStorage.getItem('bgmode') || mode; } catch (e) {}
  if (MODES.includes(q)) { mode = q; try { localStorage.setItem('bgmode', q); } catch (e) {} }
  if (!MODES.includes(mode)) mode = 'loom';

  // Little chooser so versions can be compared (preview only).
  const pick = document.createElement('div');
  pick.className = 'bgpick';
  pick.innerHTML = '<span>Background</span>' + MODES.map(m =>
    `<a href="?bg=${m}" class="${m === mode ? 'on' : ''}">${m}</a>`).join('');
  document.body.appendChild(pick);

  if (mode === 'globe') {
    const s = document.createElement('script'); s.src = 'globe-bg.js'; document.body.appendChild(s);
  } else {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cv = document.createElement('canvas');
    cv.className = 'bg-globe bg-cilim';
    cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv);
    const g = cv.getContext('2d');

    // Pirot colours, a little muted so the page stays readable.
    const PALETTES = [
      ['#a8323a', '#1f1c1b', '#efe6d6', '#2f4f7f', '#d3a03c', '#41704f'],
      ['#1f1c1b', '#a8323a', '#efe6d6', '#41704f', '#d3a03c', '#2f4f7f'],
      ['#2f4f7f', '#a8323a', '#efe6d6', '#1f1c1b', '#d3a03c', '#41704f'],
    ];
    let pal = PALETTES[0], P = 22;

    // Motif: stepped lozenges with hooked edges (kuke), alternating per tile,
    // on a field with a narrow striped border every few tiles.
    function colour(i, j) {
      const ti = Math.floor(i / P), tj = Math.floor(j / P);
      const u = ((i % P) + P) % P, v = ((j % P) + P) % P, c = (P - 1) / 2;
      const d = Math.abs(u - c) + Math.abs(v - c);
      const alt = (ti + tj) % 2;
      if (v === 0 || v === P - 1) return pal[1];
      if (v === 2 || v === P - 3) return (u % 4 < 2) ? pal[4] : pal[0];
      if (d < 2) return pal[alt ? 4 : 1];
      if (d < 4) return pal[2];
      if (d < 5) return pal[alt ? 3 : 5];
      if (d < 7) return pal[1];
      if (d < 8.5) return (u + v) % 2 ? pal[2] : pal[0];
      if (d < 9.5) return ((u + v) % 2 === 0) ? pal[1] : pal[0];
      return pal[0];
    }

    let W, H, dpr, S, cols, rows;
    function size() {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      S = mode === 'medallion' ? (W < 700 ? 14 : 26) : (W < 700 ? 6 : 9);
      cols = Math.ceil(W / S) + 1; rows = Math.ceil(H / S) + 1;
    }

    // A woven cell: a block with a hint of weft thread lines.
    function cell(i, j, c, a = 1) {
      const x = i * S, y = j * S;
      g.globalAlpha = a;
      g.fillStyle = c; g.fillRect(x, y, S, S);
      g.globalAlpha = a * 0.18; g.fillStyle = '#000';
      g.fillRect(x, y + S - 1, S, 1);
      g.globalAlpha = 1;
    }
    function warp(alpha) {
      g.globalAlpha = alpha; g.fillStyle = '#6d6a66';
      for (let i = 0; i < cols; i++) g.fillRect(i * S + S / 2, 0, 0.6, H);
      g.globalAlpha = 1;
    }
    const OPACITY = { loom: 0.14, band: 0.2, medallion: 0.2, threads: 0.15 };
    cv.style.opacity = OPACITY[mode];

    let run = null;
    function start() {
      size(); g.clearRect(0, 0, W, H);
      pal = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      run = MODES_RUN[mode]();
      if (still) { run.finish(); run = null; }
    }

    const MODES_RUN = {
      // 1. Loom: warp threads, then the weft goes row by row from the bottom,
      //    a shuttle crossing each row. When full, it fades and starts over.
      loom() {
        warp(0.5);
        let j = rows - 1, i = 0, dir = 1, fade = 0;
        return {
          step(dt) {
            if (fade) { fade -= dt; cv.style.opacity = OPACITY.loom * Math.max(0, fade / 1.5); if (fade <= 0) { cv.style.opacity = OPACITY.loom; start(); } return; }
            let n = Math.max(1, Math.round(cols * dt * 2.2));
            while (n--) {
              const ii = dir > 0 ? i : cols - 1 - i;
              cell(ii, j, colour(ii, j));
              if (++i >= cols) { i = 0; dir = -dir; if (--j < 0) { fade = 1.5; return; } }
            }
            const ii = dir > 0 ? i : cols - 1 - i;
            g.fillStyle = '#efe6d6'; g.fillRect(ii * S, j * S + S * 0.3, S, S * 0.4);
          },
          finish() { warp(0.5); for (let jj = 0; jj < rows; jj++) for (let ii = 0; ii < cols; ii++) cell(ii, jj, colour(ii, jj)); },
        };
      },

      // 2. Band: only a strip of cloth is visible. New rows are woven at the
      //    fell line and the cloth rolls up and fades out above it.
      band() {
        let k = 0, i = 0, dir = 1, acc = 0;
        const fell = () => Math.round(rows * 0.72);
        const draw = () => {
          g.clearRect(0, 0, W, H);
          const f = fell(), span = Math.round(rows * 0.45);
          for (let r = 0; r < span; r++) {
            const j = k - r - 1, y = f - r - 1;
            if (j < 0) break;
            const a = Math.pow(1 - r / span, 1.6);
            for (let ii = 0; ii < cols; ii++) cell(ii, y, colour(ii, j), a);
          }
          g.globalAlpha = 0.35; g.fillStyle = '#6d6a66';
          for (let ii = 0; ii < cols; ii++) g.fillRect(ii * S + S / 2, f * S, 0.6, H - f * S);
          g.globalAlpha = 1;
          const lim = dir > 0 ? i : cols - i;
          for (let ii = 0; ii < cols; ii++) {
            const on = dir > 0 ? ii < lim : ii >= lim;
            if (on) cell(ii, f, colour(ii, k));
          }
          const sx = (dir > 0 ? i : cols - i) * S;
          g.fillStyle = '#efe6d6'; g.fillRect(sx - S, f * S + S * 0.3, S * 2, S * 0.4);
        };
        return {
          step(dt) {
            acc += cols * dt * 1.6;
            while (acc >= 1) { acc--; if (++i >= cols) { i = 0; dir = -dir; k++; } }
            draw();
          },
          finish() { k = Math.round(rows * 0.45); i = 0; draw(); },
        };
      },

      // 3. Medallion: one large lozenge, a single motif, woven from the centre outwards,
      //    ring by ring, held, then unpicked the same way.
      medallion() {
        const ci = Math.floor(cols * (W > 900 ? 0.68 : 0.5)), cj = Math.floor(rows * 0.5);
        const R = Math.floor((P - 1) / 2);
        const off = (P - 1) / 2;
        const col = (i, j) => colour(i - ci + Math.floor(off) + P * 4, j - cj + Math.floor(off) + P * 4);
        const ring = r => { const out = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (Math.abs(i - ci) + Math.abs(j - cj) === r) out.push([i, j]); return out; };
        let r = 0, t = 0, phase = 'weave';
        return {
          step(dt) {
            t += dt;
            if (phase === 'weave' && t > 0.35) { t = 0; for (const [i, j] of ring(r)) cell(i, j, col(i, j)); if (++r > R) { phase = 'hold'; } }
            else if (phase === 'hold' && t > 5) { t = 0; phase = 'unpick'; r = R; }
            else if (phase === 'unpick' && t > 0.2) { t = 0; for (const [i, j] of ring(r)) g.clearRect(i * S, j * S, S, S); if (--r < 0) start(); }
          },
          finish() { for (let rr = 0; rr <= R; rr++) for (const [i, j] of ring(rr)) cell(i, j, col(i, j)); },
        };
      },

      // 4. Threads: drawn as loose weft threads, not blocks. Short runs of
      //    thread appear all over, the pattern builds up, then frays away.
      threads() {
        const total = cols * rows, order = new Uint32Array(total);
        for (let n = 0; n < total; n++) order[n] = n;
        // shuffle by row bands so it reads as weaving, not noise
        const key = new Float32Array(total);
        for (let n = 0; n < total; n++) { const j = Math.floor(n / cols); key[n] = j / rows * 0.6 + Math.random() * 0.4; }
        order.sort((a, b) => key[b] - key[a]);
        const thread = (n, a) => {
          const i = n % cols, j = Math.floor(n / cols), x = i * S, y = j * S;
          g.globalAlpha = a; g.strokeStyle = colour(i, j); g.lineWidth = S * 0.42; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x + 1, y + S * 0.33); g.lineTo(x + S - 1, y + S * 0.33);
          g.moveTo(x + 1, y + S * 0.75); g.lineTo(x + S - 1, y + S * 0.75); g.stroke();
          g.globalAlpha = 1;
        };
        let p = 0, phase = 'weave', t = 0;
        return {
          step(dt) {
            const n = Math.round(total * dt / 14);
            if (phase === 'weave') { for (let m = 0; m < n && p < total; m++) thread(order[p++], 1); if (p >= total) { phase = 'hold'; t = 0; } }
            else if (phase === 'hold') { if ((t += dt) > 3) { phase = 'fray'; p = 0; } }
            else { for (let m = 0; m < n * 2 && p < total; m++) { const q = order[total - 1 - p++]; g.clearRect((q % cols) * S, Math.floor(q / cols) * S, S, S); } if (p >= total) start(); }
          },
          finish() { for (let n = 0; n < total; n++) thread(n, 1); },
        };
      },
    };

    start();
    let last = 0, resizeT;
    addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(start, 200); });
    if (!still) {
      const loop = now => {
        const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
        if (run && !document.hidden) run.step(dt);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }
}
