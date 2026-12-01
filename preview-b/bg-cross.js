// Background: a grid of small crosses that react to the mouse. Crosses near
// the pointer grow a little, darken and turn toward it, like iron filings,
// then ease back. Scrolls with the page. Still under reduced motion.
{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas');
  cv.className = 'bg-globe bg-grid';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const g = cv.getContext('2d');
  const INK = '40, 38, 36';
  let W, H, dpr, S, L, R;
  let mx = -9999, my = -9999, sx = -9999, sy = -9999, energy = 0;

  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = W < 700 ? 22 : 28;   // spacing
    L = 2;                   // half arm length at rest
    R = W < 700 ? 140 : 200; // reach of the pointer
  }
  size(); addEventListener('resize', () => { size(); draw(); });

  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; energy = 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = -9999; });

  function draw() {
    g.clearRect(0, 0, W, H);
    const oy = scrollY % S;
    g.lineWidth = 1; g.lineCap = 'round';
    // Two passes: resting crosses in one faint path, active ones drawn individually.
    g.strokeStyle = `rgba(${INK}, .16)`;
    g.beginPath();
    const active = [];
    for (let y = -oy + S / 2; y < H + S; y += S) for (let x = S / 2; x < W; x += S) {
      const d = Math.hypot(x - sx, y - sy);
      const k = d < R ? Math.pow(1 - d / R, 1.6) * energy : 0;
      if (k > 0.02) { active.push([x, y, k]); continue; }
      g.moveTo(x - L, y); g.lineTo(x + L, y); g.moveTo(x, y - L); g.lineTo(x, y + L);
    }
    g.stroke();
    for (const [x, y, k] of active) {
      const a = Math.atan2(sy - y, sx - x) * k * 0.6 + k * 0.8;
      const len = L + k * 2.5, c = Math.cos(a) * len, s = Math.sin(a) * len;
      g.strokeStyle = `rgba(${INK}, ${0.16 + k * 0.4})`;
      g.beginPath();
      g.moveTo(x - c, y - s); g.lineTo(x + c, y + s);
      g.moveTo(x + s, y - c); g.lineTo(x - s, y + c);
      g.stroke();
    }
  }

  if (still) {
    draw();
    addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });
  } else {
    let last = 0;
    const frame = now => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (mx > -9000) {
        if (sx < -9000) { sx = mx; sy = my; }
        sx += (mx - sx) * 0.18; sy += (my - sy) * 0.18;
      }
      // Settles after movement but stays a little alive while the pointer rests; fades if it leaves.
      energy = mx < -9000 ? Math.max(0, energy - dt * 2) : Math.max(0.35, energy - dt * 0.5);
      draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
