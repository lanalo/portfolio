// Background grid, in a few versions to choose from.
// Pick one with ?bg=dots | graph | blueprint | cells | cross | globe | none (remembered).
// Still under reduced motion: the grid is drawn once, without the movement.
{
  const MODES = ['dots', 'graph', 'blueprint', 'cells', 'cross', 'globe', 'none'];
  const q = new URLSearchParams(location.search).get('bg');
  let mode = 'dots';
  try { mode = localStorage.getItem('bggrid') || mode; } catch (e) {}
  if (MODES.includes(q)) { mode = q; try { localStorage.setItem('bggrid', q); } catch (e) {} }
  if (!MODES.includes(mode)) mode = 'dots';

  // Chooser so the versions can be compared (preview only).
  const pick = document.createElement('div');
  pick.className = 'bgpick';
  pick.innerHTML = '<span>Background</span>' + MODES.map(m =>
    `<a href="?bg=${m}" class="${m === mode ? 'on' : ''}">${m}</a>`).join('');
  document.body.appendChild(pick);

  if (mode === 'globe') {
    const s = document.createElement('script'); s.src = 'globe-bg.js'; document.body.appendChild(s);
  } else if (mode !== 'none') {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cv = document.createElement('canvas');
    cv.className = 'bg-globe bg-grid';
    cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv);
    const g = cv.getContext('2d');
    const INK = '40, 38, 36';
    let W, H, dpr, sx = -999, sy = -999;
    function size() {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size(); addEventListener('resize', size);
    // Grid scrolls with the page, so it feels like paper under the content.
    const off = () => scrollY;

    const near = (x, y, r) => { const d = Math.hypot(x - sx, y - sy); return d < r ? 1 - d / r : 0; };

    const DRAW = {
      // 1. Dots: a fine dot grid; a slow swell of larger dots drifts across it.
      dots(t) {
        const s = W < 700 ? 18 : 24, oy = off() % s;
        for (let y = -oy; y < H + s; y += s) for (let x = s / 2; x < W; x += s) {
          const k = near(x, y, 160);
          g.fillStyle = `rgba(${INK}, ${0.16 + k * 0.45})`;
          const r = 0.9 + k * 1.8;
          g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      },
      // 2. Graph: graph paper with a soft band of light that sweeps down it.
      graph(t) {
        const s = W < 700 ? 20 : 28, oy = off() % s;
        const band = (t * 90) % (H + 400) - 200;
        for (let x = 0.5; x < W; x += s) { g.fillStyle = `rgba(${INK}, .07)`; g.fillRect(x, 0, 1, H); }
        for (let y = -oy + 0.5; y < H; y += s) {
          const k = Math.max(0, 1 - Math.abs(y - band) / 160);
          g.fillStyle = `rgba(${INK}, ${0.07 + k * 0.12})`; g.fillRect(0, y, W, 1);
        }
      },
      // 3. Blueprint: minor and major lines, like a drawing sheet, with
      //    ruler ticks that drift slowly along the edges.
      blueprint(t) {
        const s = W < 700 ? 12 : 16, M = 5, oy = off() % (s * M);
        let n = 0;
        for (let x = 0.5, i = 0; x < W; x += s, i++) { g.fillStyle = `rgba(${INK}, ${i % M ? 0.045 : 0.11})`; g.fillRect(x, 0, 1, H); }
        for (let y = -oy + 0.5, j = 0; y < H; y += s, j++) { g.fillStyle = `rgba(${INK}, ${j % M ? 0.045 : 0.11})`; g.fillRect(0, y, W, 1); }
        if (sx > 0) {
          g.fillStyle = `rgba(${INK}, .22)`;
          g.fillRect(Math.round(sx) + 0.5, 0, 1, 14); g.fillRect(Math.round(sx) + 0.5, H - 14, 1, 14);
          g.fillRect(0, Math.round(sy) + 0.5, 14, 1); g.fillRect(W - 14, Math.round(sy) + 0.5, 14, 1);
        }
      },
      // 4. Cells: an outlined square grid where a few cells quietly fill in
      //    and fade out, nothing else moves.
      cells(t) {
        const s = W < 700 ? 28 : 40, oy = off() % s, cols = Math.ceil(W / s), rows = Math.ceil(H / s) + 1;
        g.strokeStyle = `rgba(${INK}, .07)`; g.lineWidth = 1;
        g.beginPath();
        for (let x = 0.5; x < W; x += s) { g.moveTo(x, 0); g.lineTo(x, H); }
        for (let y = -oy + 0.5; y < H; y += s) { g.moveTo(0, y); g.lineTo(W, y); }
        g.stroke();
        const row0 = Math.floor(off() / s);
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const h = Math.sin((i * 127.1 + (j + row0) * 311.7)) * 43758.5453, r = h - Math.floor(h);
          if (r > 0.93) {
            const a = Math.max(0, Math.sin(t * 0.6 + r * 60)) * 0.09;
            if (a > 0.003) { g.fillStyle = `rgba(${INK}, ${a})`; g.fillRect(i * s + 1, j * s - oy + 1, s - 1, s - 1); }
          }
        }
      },
      // 5. Cross: small plus marks at each intersection, which turn a little
      //    as a slow wave passes, like iron filings.
      cross(t) {
        const s = W < 700 ? 30 : 40, oy = off() % s, L = 3.5;
        g.strokeStyle = `rgba(${INK}, .2)`; g.lineWidth = 1;
        g.beginPath();
        for (let y = -oy; y < H + s; y += s) for (let x = s / 2; x < W; x += s) {
          const k = near(x, y, 220), a = k ? Math.atan2(sy - y, sx - x) * k * 0.5 : 0;
          const c = Math.cos(a) * (L + k * 3), sn = Math.sin(a) * (L + k * 3);
          g.moveTo(x - c, y - sn); g.lineTo(x + c, y + sn);
          g.moveTo(x + sn, y - c); g.lineTo(x - sn, y + c);
        }
        g.stroke();
      },
    };

    let t = 0, last = 0;
    const frame = now => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
      // No cursor tracking: a slow, wandering point drives the subtle motion.
      sx = W * (0.5 + 0.38 * Math.sin(t * 0.13)); sy = H * (0.5 + 0.34 * Math.sin(t * 0.09 + 1.3));
      g.clearRect(0, 0, W, H);
      DRAW[mode](t);
      if (!still) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    if (still) addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true });
  }
}
