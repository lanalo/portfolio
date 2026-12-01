// Image grid: hover an image, video or card visual and a tomato grid of small
// marks fades in over it. The marks react to the mouse (grow, brighten, pull
// or push) and now and then a gust ripples across them like wind.
// Tweaking panel with presets: open with ?tweak (remembered), hide with ?notweak.
(() => {
  const DEFAULTS = { spacing: 17, size: 2, grow: 2.1, reach: 80, base: 0.75, peak: 1, pull: 0, follow: 0.1, linger: 0.67, gusts: 0.2, gustStrength: 0.7, sway: 3, fade: 8, weight: 1.25, shape: 0 };
  const PRESETS = {
    Calm:      { ...DEFAULTS },
    Spotlight: { spacing: 14, size: 1.5, grow: 3, reach: 140, base: 0, peak: 1, pull: 0, follow: 0.25, linger: 0.8, gusts: 0, gustStrength: 0, sway: 0, fade: 10, weight: 1.25, shape: 0 },
    Magnet:    { spacing: 16, size: 1.8, grow: 1.5, reach: 160, base: 0.6, peak: 1, pull: 10, follow: 0.15, linger: 0.7, gusts: 0.1, gustStrength: 0.5, sway: 2, fade: 8, weight: 1.25, shape: 0 },
    Repel:     { spacing: 16, size: 1.8, grow: 0.5, reach: 140, base: 0.7, peak: 1, pull: -12, follow: 0.2, linger: 0.7, gusts: 0.1, gustStrength: 0.5, sway: 2, fade: 8, weight: 1.25, shape: 0 },
    Windy:     { spacing: 18, size: 2, grow: 1.5, reach: 90, base: 0.7, peak: 1, pull: 0, follow: 0.1, linger: 0.5, gusts: 1, gustStrength: 1.2, sway: 7, fade: 6, weight: 1.25, shape: 0 },
    Dots:      { spacing: 12, size: 1, grow: 2.5, reach: 120, base: 0.55, peak: 1, pull: 0, follow: 0.15, linger: 0.6, gusts: 0.2, gustStrength: 0.7, sway: 2, fade: 8, weight: 1.25, shape: 2 },
    Stitches:  { spacing: 14, size: 2.2, grow: 1.5, reach: 100, base: 0.8, peak: 1, pull: 0, follow: 0.12, linger: 0.6, gusts: 0.15, gustStrength: 0.6, sway: 2, fade: 8, weight: 1.5, shape: 1 },
    Bold:      { spacing: 34, size: 4, grow: 5, reach: 160, base: 0.85, peak: 1, pull: 4, follow: 0.12, linger: 0.6, gusts: 0.15, gustStrength: 0.8, sway: 4, fade: 6, weight: 2.5, shape: 0 },
  };
  let cfg = { ...DEFAULTS };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('gridcfg') || '{}')); } catch (e) {}

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas');
  cv.className = 'bg-globe bg-grid';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const g = cv.getContext('2d');
  const TOMATO = '222, 72, 48';
  const MEDIA = '.wc__vis, .hero__portrait, .flip, video';
  let W, H, dpr;
  let mx = -9999, my = -9999, sx = -9999, sy = -9999, energy = 0;
  let hoverEl = null, hoverA = 0;

  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size(); addEventListener('resize', size);
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; energy = 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = -9999; });

  function mark(x, y, l) {
    if (cfg.shape === 2) { const r = Math.max(0.4, l * 0.6); g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); return; }
    if (cfg.shape === 1) { const d = l * 0.75; g.moveTo(x - d, y - d); g.lineTo(x + d, y + d); g.moveTo(x - d, y + d); g.lineTo(x + d, y - d); return; }
    g.moveTo(x - l, y); g.lineTo(x + l, y); g.moveTo(x, y - l); g.lineTo(x, y + l);
  }

  // Gusts: a soft wave front travelling across a patch of the grid.
  const gusts = [];
  function spawnGust() {
    const a = Math.random() * Math.PI * 2, span = Math.max(W, H);
    gusts.push({ ox: W * (0.15 + Math.random() * 0.7), oy: H * (0.15 + Math.random() * 0.7), dx: Math.cos(a), dy: Math.sin(a),
      t: 0, life: 3 + Math.random() * 2, speed: span / 4.5, width: 50 + Math.random() * 50, area: 160 + Math.random() * 220, amp: 0.6 + Math.random() * 0.4 });
  }
  function gustAt(x, y) {
    let k = 0, px = 0, py = 0;
    for (const q of gusts) {
      const rx = x - q.ox, ry = y - q.oy;
      const along = rx * q.dx + ry * q.dy, across = -rx * q.dy + ry * q.dx;
      const front = (q.t - q.life / 2) * q.speed, env = Math.sin(Math.PI * Math.min(1, q.t / q.life));
      const w = Math.exp(-((along - front) ** 2) / (q.width ** 2)) * Math.exp(-(across ** 2) / (q.area ** 2)) * q.amp * env * cfg.gustStrength;
      const r = w * Math.cos((along - front) / q.width * 2.2);
      k += Math.max(0, r); px += q.dx * r; py += q.dy * r;
    }
    return [k, px, py];
  }

  function draw() {
    g.clearRect(0, 0, W, H);
    if (!hoverEl || hoverA < 0.01) return;
    const hr = hoverEl.getBoundingClientRect();
    const S = W < 700 ? Math.max(8, cfg.spacing * 0.85) : cfg.spacing;
    const R = W < 700 ? cfg.reach * 0.75 : cfg.reach;
    g.save();
    g.beginPath(); g.rect(hr.left, hr.top, hr.width, hr.height); g.clip();
    g.lineWidth = cfg.weight; g.lineCap = 'butt';
    const oy = ((scrollY % S) + S) % S; // anchored to the page so it scrolls with it
    const buckets = new Map();
    const y0 = hr.top - S, y1 = Math.min(hr.bottom + S, H + S);
    for (let y = -oy + S / 2; y < y1; y += S) {
      if (y < y0) continue;
      for (let x = S / 2; x < hr.right + S; x += S) {
        if (x < hr.left - S) continue;
        const dxm = sx - x, dym = sy - y, d = Math.hypot(dxm, dym);
        let k = d < R ? Math.pow(1 - d / R, 1.6) * energy : 0;
        let X = x, Y = y;
        if (k && cfg.pull && d > 0.01) { X += dxm / d * cfg.pull * k; Y += dym / d * cfg.pull * k; }
        if (gusts.length) { const [gk, gx, gy] = gustAt(x, y); k = Math.min(1, k + gk); X += gx * cfg.sway; Y += gy * cfg.sway; }
        const a = (cfg.base + k * (cfg.peak - cfg.base)) * hoverA;
        if (a < 0.01) continue;
        const key = Math.round(a * 20);
        let b = buckets.get(key); if (!b) buckets.set(key, b = []);
        b.push(X, Y, cfg.size + k * cfg.grow);
      }
    }
    for (const [key, b] of buckets) {
      const a = key / 20;
      g.beginPath();
      for (let n = 0; n < b.length; n += 3) mark(b[n], b[n + 1], b[n + 2]);
      if (cfg.shape === 2) { g.fillStyle = `rgba(${TOMATO}, ${a})`; g.fill(); }
      else { g.strokeStyle = `rgba(${TOMATO}, ${a})`; g.stroke(); }
    }
    g.restore();
  }

  let last = 0;
  const frame = now => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (mx > -9000) {
      if (sx < -9000) { sx = mx; sy = my; }
      sx += (mx - sx) * cfg.follow; sy += (my - sy) * cfg.follow;
    }
    energy = mx < -9000 ? Math.max(0, energy - dt * 2) : Math.max(cfg.linger, energy - dt * 0.5);
    const el = mx > -9000 ? document.elementsFromPoint(mx, my).find(e => e.matches && e.matches(MEDIA)) : null;
    if (el && el !== hoverEl) { hoverEl = el; hoverA = 0; }
    hoverA += ((el ? 1 : 0) - hoverA) * Math.min(1, dt * cfg.fade);
    if (!el && hoverA < 0.01) hoverEl = null;
    if (!still) {
      for (const q of gusts) q.t += dt;
      while (gusts.length && gusts[0].t > gusts[0].life) gusts.shift();
      if (hoverEl && Math.random() < cfg.gusts * dt && gusts.length < 3) spawnGust();
    }
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // ---------- tweaking panel ----------
  const qs = new URLSearchParams(location.search);
  try {
    if (qs.has('tweak')) localStorage.setItem('tweakmode', '1');
    if (qs.has('notweak')) localStorage.removeItem('tweakmode');
  } catch (e) {}
  let on = false;
  try { on = localStorage.getItem('tweakmode') === '1'; } catch (e) {}
  if (!on) return;
  const F = [
    ['spacing', 'Spacing', 6, 60, 1, 'px'],
    ['size', 'Mark size', 0.3, 8, 0.1, 'px'],
    ['weight', 'Line weight', 0.5, 4, 0.05, 'px'],
    ['shape', 'Shape', 0, 2, 1, ''],
    ['grow', 'Grow near mouse', 0, 12, 0.1, 'px'],
    ['reach', 'Reach', 20, 500, 5, 'px'],
    ['base', 'Opacity away from mouse', 0, 1, 0.01, ''],
    ['peak', 'Opacity near mouse', 0, 1, 0.01, ''],
    ['pull', 'Pull (+) / push (−)', -30, 30, 0.5, 'px'],
    ['follow', 'Follow speed', 0.02, 1, 0.01, ''],
    ['linger', 'Stay active when still', 0, 1, 0.01, ''],
    ['fade', 'Fade in / out speed', 1, 20, 0.5, ''],
    ['gusts', 'Gusts per second', 0, 2, 0.01, ''],
    ['gustStrength', 'Gust strength', 0, 2, 0.01, ''],
    ['sway', 'Gust sway', 0, 15, 0.1, 'px'],
  ];
  const p = document.createElement('div');
  p.className = 'xtweak';
  p.innerHTML = '<div class="xtweak__head"><b>Image grid</b><button type="button" data-x="min" aria-label="Minimise">–</button></div>' +
    '<div class="xtweak__body"><div class="xtweak__presets">' + Object.keys(PRESETS).map(n => `<button type="button" data-p="${n}">${n}</button>`).join('') + '</div>' +
    F.map(([k, l, mn, mx2, st]) => `<label><span>${l}</span><input type="range" min="${mn}" max="${mx2}" step="${st}" data-k="${k}"><output data-o="${k}"></output></label>`).join('') +
    '<div class="xtweak__btns"><button type="button" data-x="gust">Gust</button><button type="button" data-x="copy">Copy settings</button><button type="button" data-x="reset">Reset</button></div>' +
    '<p class="xtweak__hint">Hover an image to see it.</p></div>';
  document.body.appendChild(p);
  const dec = st => st >= 1 ? 0 : st >= 0.1 ? 1 : 2;
  const SHAPES = ['cross', 'x', 'dot'];
  const sync = () => {
    p.querySelectorAll('input').forEach(i => { i.value = cfg[i.dataset.k]; });
    F.forEach(([k, , , , st, u]) => { p.querySelector(`[data-o="${k}"]`).textContent = k === 'shape' ? SHAPES[cfg.shape] : (+cfg[k]).toFixed(dec(st)) + u; });
  };
  const save = () => { try { localStorage.setItem('gridcfg', JSON.stringify(cfg)); } catch (e) {} };
  sync();
  p.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; cfg[k] = +e.target.value; p.querySelectorAll('[data-p]').forEach(b => b.classList.remove('on')); save(); sync(); });
  p.addEventListener('click', e => {
    const pr = e.target.dataset.p, x = e.target.dataset.x;
    if (pr) { cfg = { ...PRESETS[pr] }; save(); sync(); p.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b === e.target)); }
    if (x === 'reset') { cfg = { ...DEFAULTS }; save(); sync(); }
    if (x === 'gust') spawnGust();
    if (x === 'copy') {
      const t = JSON.stringify(cfg);
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
        () => { e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy settings'; }, 1200); },
        () => { e.target.textContent = 'Copy failed'; });
    }
    if (x === 'min') { p.classList.toggle('is-min'); e.target.textContent = p.classList.contains('is-min') ? '+' : '–'; }
  });
})();
