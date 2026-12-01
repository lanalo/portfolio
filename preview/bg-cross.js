// Background: a grid of small crosses that react to the mouse. Crosses near
// the pointer enlarge and darken, then ease back. No rotation. Scrolls with
// the page. Now and then a gust ripples across part of the grid, like wind.
// Still under reduced motion.
// The grid only shows on images: hover an image, video or card visual and a
// tomato cross grid fades in over it, reacting to the mouse and the gusts.
{
  const DEFAULTS = { spacing: 17, size: 0.7, grow: 1.4, reach: 80, rest: 0.16, active: 0.66, follow: 0.1, linger: 0.67, gusts: 0.2, gustStrength: 0.7, sway: 3 };
  const cfg = { ...DEFAULTS };

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas');
  cv.className = 'bg-globe bg-grid';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const g = cv.getContext('2d');
  const INK = '40, 38, 36';
  const TOMATO = '222, 72, 48';
  const MEDIA = '.wc__vis, .hero__portrait, .flip, .about img, video';
  let rects = [];
  const readRects = () => { rects = [...document.querySelectorAll(MEDIA)].map(e => e.getBoundingClientRect()).filter(r => r.bottom > 0 && r.top < H && r.width > 0); };
  let hoverEl = null, hoverA = 0, hoverR = null;
  const onMedia = (x, y) => { for (const r of rects) if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true; return false; };
  let W, H, dpr;
  let mx = -9999, my = -9999, sx = -9999, sy = -9999, energy = 0;

  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size(); addEventListener('resize', () => { size(); draw(); });

  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; energy = 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = -9999; });

  const plus = (x, y, l) => { g.moveTo(x - l, y); g.lineTo(x + l, y); g.moveTo(x, y - l); g.lineTo(x, y + l); };

  // Gusts: a soft wave front that travels across a patch of the grid,
  // nudging crosses along its path and briefly enlarging them.
  const gusts = [];
  function spawnGust() {
    const a = Math.random() * Math.PI * 2, span = Math.max(W, H);
    gusts.push({
      ox: W * (0.15 + Math.random() * 0.7), oy: H * (0.15 + Math.random() * 0.7),
      dx: Math.cos(a), dy: Math.sin(a),
      t: 0, life: 3 + Math.random() * 2, speed: span / 4.5,
      width: 50 + Math.random() * 50, area: 160 + Math.random() * 220,
      amp: 0.6 + Math.random() * 0.4,
    });
  }
  function gustAt(x, y) {
    let k = 0, px = 0, py = 0;
    for (const q of gusts) {
      const rx = x - q.ox, ry = y - q.oy;
      const along = rx * q.dx + ry * q.dy, across = -rx * q.dy + ry * q.dx;
      const front = (q.t - q.life / 2) * q.speed;
      const env = Math.sin(Math.PI * Math.min(1, q.t / q.life));
      const w = Math.exp(-((along - front) ** 2) / (q.width ** 2)) * Math.exp(-(across ** 2) / (q.area ** 2)) * q.amp * env * cfg.gustStrength;
      // a ripple: crests and a trough behind the front
      const r = w * Math.cos((along - front) / q.width * 2.2);
      k += Math.max(0, r); px += q.dx * r; py += q.dy * r;
    }
    return [k, px, py];
  }

  function draw() {
    const S = W < 700 ? Math.max(12, cfg.spacing * 0.85) : cfg.spacing;
    const R = W < 700 ? cfg.reach * 0.75 : cfg.reach;
    g.clearRect(0, 0, W, H);
    if (!hoverR || hoverA < 0.01) return;
    const hr = hoverR;
    const oy = scrollY % S;
    g.lineWidth = 1.25; g.lineCap = "butt";
    g.strokeStyle = `rgba(${INK}, ${cfg.rest})`;
    g.beginPath();
    const act = [], media = [];
    for (let y = -oy + S / 2; y < H + S; y += S) for (let x = S / 2; x < W; x += S) {
      const d = Math.hypot(x - sx, y - sy);
      let k = d < R ? Math.pow(1 - d / R, 1.6) * energy : 0;
      let X = x, Y = y;
      if (gusts.length) { const [gk, gx, gy] = gustAt(x, y); k = Math.min(1, k + gk); X += gx * cfg.sway; Y += gy * cfg.sway; }
      if (X >= hr.left && X <= hr.right && Y >= hr.top && Y <= hr.bottom) media.push(X, Y, k);
    }
    g.stroke();
    for (let n = 0; n < act.length; n += 3) {
      const x = act[n], y = act[n + 1], k = act[n + 2];
      g.strokeStyle = `rgba(${INK}, ${cfg.rest + k * (cfg.active - cfg.rest)})`;
      g.beginPath(); plus(x, y, cfg.size + k * cfg.grow); g.stroke();
    }
    // On images: tomato, a touch stronger so it reads on any picture.
    for (let n = 0; n < media.length; n += 3) {
      const x = media[n], y = media[n + 1], k = media[n + 2];
      g.strokeStyle = `rgba(${TOMATO}, ${(0.75 + k * 0.25) * hoverA})`;
      g.beginPath(); plus(x, y, cfg.size + 1.3 + k * cfg.grow * 1.5); g.stroke();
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
        sx += (mx - sx) * cfg.follow; sy += (my - sy) * cfg.follow;
      }
      // Settles after movement but stays a little alive while the pointer rests; fades if it leaves.
      energy = mx < -9000 ? Math.max(0, energy - dt * 2) : Math.max(cfg.linger, energy - dt * 0.5);
      // which image is under the pointer; fade the grid in and out on it
      const el = mx > -9000 ? document.elementsFromPoint(mx, my).find(e => e.matches && e.matches(MEDIA)) : null;
      if (el) { hoverEl = el; }
      hoverA += ((el ? 1 : 0) - hoverA) * Math.min(1, dt * 8);
      hoverR = hoverEl ? hoverEl.getBoundingClientRect() : null;
      if (!el && hoverA < 0.01) hoverEl = null;
      for (const q of gusts) q.t += dt;
      while (gusts.length && gusts[0].t > gusts[0].life) gusts.shift();
      if (!document.hidden && Math.random() < cfg.gusts * dt && gusts.length < 3) spawnGust();
      draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
