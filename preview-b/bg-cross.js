// Background: a grid of small crosses that react to the mouse. Crosses near
// the pointer enlarge and darken, then ease back. No rotation. Scrolls with
// the page. Now and then a gust ripples across part of the grid, like wind.
// Still under reduced motion.
// Tweaking panel: open with ?tweak (remembered), close for good with ?notweak.
{
  const DEFAULTS = { spacing: 24, size: 1.5, grow: 3, reach: 180, rest: 0.16, active: 0.45, follow: 0.18, linger: 0.35, gusts: 0.2, gustStrength: 0.7, sway: 3 };
  let cfg = { ...DEFAULTS };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('crosscfg') || '{}')); } catch (e) {}

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas');
  cv.className = 'bg-globe bg-grid';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const g = cv.getContext('2d');
  const INK = '40, 38, 36';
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
    const oy = scrollY % S;
    g.lineWidth = 1; g.lineCap = 'butt';
    g.strokeStyle = `rgba(${INK}, ${cfg.rest})`;
    g.beginPath();
    const act = [];
    for (let y = -oy + S / 2; y < H + S; y += S) for (let x = S / 2; x < W; x += S) {
      const d = Math.hypot(x - sx, y - sy);
      let k = d < R ? Math.pow(1 - d / R, 1.6) * energy : 0;
      let X = x, Y = y;
      if (gusts.length) { const [gk, gx, gy] = gustAt(x, y); k = Math.min(1, k + gk); X += gx * cfg.sway; Y += gy * cfg.sway; }
      if (k > 0.02) act.push(X, Y, k); else plus(X, Y, cfg.size);
    }
    g.stroke();
    for (let n = 0; n < act.length; n += 3) {
      const x = act[n], y = act[n + 1], k = act[n + 2];
      g.strokeStyle = `rgba(${INK}, ${cfg.rest + k * (cfg.active - cfg.rest)})`;
      g.beginPath(); plus(x, y, cfg.size + k * cfg.grow); g.stroke();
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
      for (const q of gusts) q.t += dt;
      while (gusts.length && gusts[0].t > gusts[0].life) gusts.shift();
      if (!document.hidden && Math.random() < cfg.gusts * dt && gusts.length < 3) spawnGust();
      draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // ---------- tweaking panel ----------
  const qs = new URLSearchParams(location.search);
  try {
    if (qs.has('tweak')) localStorage.setItem('tweakmode', '1');
    if (qs.has('notweak')) localStorage.removeItem('tweakmode');
  } catch (e) {}
  let on = false;
  try { on = localStorage.getItem('tweakmode') === '1'; } catch (e) {}
  if (on) {
    const F = [
      ['spacing', 'Spacing', 10, 60, 1, 'px'],
      ['size', 'Cross size', 0.5, 6, 0.1, 'px'],
      ['grow', 'Grow near mouse', 0, 12, 0.1, 'px'],
      ['reach', 'Reach', 40, 500, 5, 'px'],
      ['rest', 'Opacity at rest', 0, 0.6, 0.01, ''],
      ['active', 'Opacity near mouse', 0, 1, 0.01, ''],
      ['follow', 'Follow speed', 0.02, 1, 0.01, ''],
      ['linger', 'Glow while resting', 0, 1, 0.01, ''],
      ['gusts', 'Gusts per second', 0, 1, 0.01, ''],
      ['gustStrength', 'Gust strength', 0, 1.5, 0.01, ''],
      ['sway', 'Gust sway', 0, 10, 0.1, 'px'],
    ];
    const p = document.createElement('div');
    p.className = 'xtweak';
    p.innerHTML = '<div class="xtweak__head"><b>Crosses</b><button type="button" data-x="min" aria-label="Minimise">–</button></div>' +
      '<div class="xtweak__body">' + F.map(([k, l, mn, mx2, st]) =>
        `<label><span>${l}</span><input type="range" min="${mn}" max="${mx2}" step="${st}" data-k="${k}"><output data-o="${k}"></output></label>`).join('') +
      '<div class="xtweak__btns"><button type="button" data-x="gust">Gust</button><button type="button" data-x="copy">Copy settings</button><button type="button" data-x="reset">Reset</button></div></div>';
    document.body.appendChild(p);
    const dec = st => st >= 1 ? 0 : st >= 0.1 ? 1 : 2;
    const sync = () => {
      p.querySelectorAll('input').forEach(i => { i.value = cfg[i.dataset.k]; });
      F.forEach(([k, , , , st, u]) => { p.querySelector(`[data-o="${k}"]`).textContent = (+cfg[k]).toFixed(dec(st)) + u; });
    };
    const save = () => { try { localStorage.setItem('crosscfg', JSON.stringify(cfg)); } catch (e) {} };
    sync();
    p.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; cfg[k] = +e.target.value; save(); sync(); draw(); });
    p.addEventListener('click', e => {
      const x = e.target.dataset.x;
      if (x === 'reset') { cfg = { ...DEFAULTS }; save(); sync(); draw(); }
      if (x === 'gust') spawnGust();
      if (x === 'copy') {
        const t = JSON.stringify(cfg);
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
          () => { e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy settings'; }, 1200); },
          () => { e.target.textContent = 'Copy failed'; });
      }
      if (x === 'min') { p.classList.toggle('is-min'); e.target.textContent = p.classList.contains('is-min') ? '+' : '–'; }
    });
  }
}
