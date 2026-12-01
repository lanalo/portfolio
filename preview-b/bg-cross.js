// Grid between the page and its images. One grid runs over everything; how it
// behaves on the page background, on images, and at the edges between them is
// set by "relation" settings (background grid, halo, invert, knockout, dim,
// edge pull). Marks react to the mouse and to occasional gusts of "wind".
// Tweaking panel with presets: open with ?tweak (remembered), hide with ?notweak.
(() => {
  const DEFAULTS = {
    // marks and motion
    spacing: 17, size: 2, weight: 1.25, shape: 0, grow: 2.1, reach: 80, base: 0.75, peak: 1, pull: 0,
    follow: 0.1, linger: 0.67, fade: 8, gusts: 0.2, gustStrength: 0.7, sway: 3,
    // image + background relation
    bgOpacity: 0, bgSize: 1, imgIdle: 0, halo: 0, blend: 0, dim: 0, edge: 0, edgeGrow: 0,
  };
  // How the grid moves (only touches motion keys)
  const MOTION = {
    Calm:      { spacing: 17, size: 2, weight: 1.25, shape: 0, grow: 2.1, reach: 80, base: 0.75, peak: 1, pull: 0, follow: 0.1, linger: 0.67, fade: 8, gusts: 0.2, gustStrength: 0.7, sway: 3 },
    Spotlight: { spacing: 14, size: 1.5, weight: 1.25, shape: 0, grow: 3, reach: 140, base: 0, peak: 1, pull: 0, follow: 0.25, linger: 0.8, fade: 10, gusts: 0, gustStrength: 0, sway: 0 },
    Magnet:    { spacing: 16, size: 1.8, weight: 1.25, shape: 0, grow: 1.5, reach: 160, base: 0.6, peak: 1, pull: 10, follow: 0.15, linger: 0.7, fade: 8, gusts: 0.1, gustStrength: 0.5, sway: 2 },
    Repel:     { spacing: 16, size: 1.8, weight: 1.25, shape: 0, grow: 0.5, reach: 140, base: 0.7, peak: 1, pull: -12, follow: 0.2, linger: 0.7, fade: 8, gusts: 0.1, gustStrength: 0.5, sway: 2 },
    Windy:     { spacing: 18, size: 2, weight: 1.25, shape: 0, grow: 1.5, reach: 90, base: 0.7, peak: 1, pull: 0, follow: 0.1, linger: 0.5, fade: 6, gusts: 1, gustStrength: 1.2, sway: 7 },
    Dots:      { spacing: 12, size: 1, weight: 1.25, shape: 2, grow: 2.5, reach: 120, base: 0.55, peak: 1, pull: 0, follow: 0.15, linger: 0.6, fade: 8, gusts: 0.2, gustStrength: 0.7, sway: 2 },
    Stitches:  { spacing: 14, size: 2.2, weight: 1.5, shape: 1, grow: 1.5, reach: 100, base: 0.8, peak: 1, pull: 0, follow: 0.12, linger: 0.6, fade: 8, gusts: 0.15, gustStrength: 0.6, sway: 2 },
    Bold:      { spacing: 34, size: 4, weight: 2.5, shape: 0, grow: 5, reach: 160, base: 0.85, peak: 1, pull: 4, follow: 0.12, linger: 0.6, fade: 6, gusts: 0.15, gustStrength: 0.8, sway: 4 },
  };
  // How the grid relates images and background (only touches relation keys)
  const RELATION = {
    'Hover reveal':  { bgOpacity: 0, bgSize: 1, imgIdle: 0, halo: 0, blend: 0, dim: 0, edge: 0, edgeGrow: 0 },
    'Paper & print': { bgOpacity: 0.16, bgSize: 0.8, imgIdle: 0, halo: 0, blend: 0, dim: 0, edge: 0, edgeGrow: 0 },
    'Invert':        { bgOpacity: 0.16, bgSize: 0.8, imgIdle: 0.5, halo: 0, blend: 1, dim: 0, edge: 0, edgeGrow: 0 },
    'Knockout':      { bgOpacity: 0, bgSize: 1, imgIdle: 0, halo: 0, blend: 2, dim: 0, edge: 0, edgeGrow: 0 },
    'Halo':          { bgOpacity: 0, bgSize: 1, imgIdle: 0, halo: 70, blend: 0, dim: 0, edge: 0, edgeGrow: 0 },
    'Dissolve':      { bgOpacity: 0, bgSize: 1, imgIdle: 0, halo: 30, blend: 0, dim: 0.55, edge: 0, edgeGrow: 0 },
    'Edges':         { bgOpacity: 0.14, bgSize: 0.7, imgIdle: 0, halo: 0, blend: 0, dim: 0, edge: 60, edgeGrow: 2 },
    'Continuous':    { bgOpacity: 0.18, bgSize: 1, imgIdle: 0.35, halo: 40, blend: 0, dim: 0.15, edge: 30, edgeGrow: 1 },
  };
  let cfg = { ...DEFAULTS };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('gridcfg') || '{}')); } catch (e) {}

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mk = blend => { const c = document.createElement('canvas'); c.className = 'bg-globe bg-grid' + (blend ? ' bg-grid--diff' : ''); c.setAttribute('aria-hidden', 'true'); document.body.prepend(c); return c; };
  const cv = mk(false), cv2 = mk(true);
  const g = cv.getContext('2d'), g2 = cv2.getContext('2d');
  const TOMATO = '222, 72, 48', INK = '40, 38, 36', PAPER = '231, 231, 229';
  const MEDIA = '.wc__vis, .hero__portrait, .flip, video';
  let W, H, dpr;
  let mx = -9999, my = -9999, sx = -9999, sy = -9999, energy = 0;
  let hoverEl = null, hoverA = 0, dimmed = null;

  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    for (const [c, x] of [[cv, g], [cv2, g2]]) { c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px'; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
  }
  size(); addEventListener('resize', size);
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; energy = 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = -9999; });

  function mark(c, x, y, l) {
    if (cfg.shape === 2) { const r = Math.max(0.4, l * 0.6); c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); return; }
    if (cfg.shape === 1) { const d = l * 0.75; c.moveTo(x - d, y - d); c.lineTo(x + d, y + d); c.moveTo(x - d, y + d); c.lineTo(x + d, y - d); return; }
    c.moveTo(x - l, y); c.lineTo(x + l, y); c.moveTo(x, y - l); c.lineTo(x, y + l);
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

  // distance from a point to a rect (0 inside)
  const rdist = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));

  function draw() {
    g.clearRect(0, 0, W, H); g2.clearRect(0, 0, W, H);
    const rects = [...document.querySelectorAll(MEDIA)].map(el => ({ el, r: el.getBoundingClientRect() }))
      .filter(o => o.r.bottom > -100 && o.r.top < H + 100 && o.r.width > 0);
    const needAll = cfg.bgOpacity > 0.005 || cfg.imgIdle > 0.005;
    if (!needAll && (!hoverEl || hoverA < 0.01)) return;
    const hov = hoverEl && rects.find(o => o.el === hoverEl);
    const S = W < 700 ? Math.max(8, cfg.spacing * 0.85) : cfg.spacing;
    const R = W < 700 ? cfg.reach * 0.75 : cfg.reach;
    const oy = ((scrollY % S) + S) % S;
    const B = { bg: new Map(), img: new Map(), halo: new Map() };
    const put = (m, a, x, y, l) => { const key = Math.round(Math.min(1, a) * 24); if (!key) return; let b = m.get(key); if (!b) m.set(key, b = []); b.push(x, y, l); };
    // only scan the area we need
    let x0 = 0, x1 = W, y0 = 0, y1 = H;
    if (!needAll && hov) { const pad = cfg.halo + S; x0 = hov.r.left - pad; x1 = hov.r.right + pad; y0 = hov.r.top - pad; y1 = hov.r.bottom + pad; }
    for (let y = -oy + S / 2; y < Math.min(y1, H + S); y += S) {
      if (y < y0) continue;
      for (let x = S / 2; x < Math.min(x1, W + S); x += S) {
        if (x < x0) continue;
        const dxm = sx - x, dym = sy - y, d = Math.hypot(dxm, dym);
        let k = d < R ? Math.pow(1 - d / R, 1.6) * energy : 0;
        let X = x, Y = y;
        if (k && cfg.pull && d > 0.01) { X += dxm / d * cfg.pull * k; Y += dym / d * cfg.pull * k; }
        if (gusts.length) { const [gk, gx, gy] = gustAt(x, y); k = Math.min(1, k + gk); X += gx * cfg.sway; Y += gy * cfg.sway; }
        // which image is this mark on (if any)
        let on = null, near = Infinity;
        for (const o of rects) {
          const dd = rdist(o.r, x, y);
          if (dd === 0) { on = o; break; }
          if (dd < near) near = dd;
        }
        if (on) {
          const hv = on === hov ? hoverA : 0;
          const level = cfg.imgIdle + (1 - cfg.imgIdle) * hv;
          const a = level * (cfg.base + k * (cfg.peak - cfg.base));
          if (a > 0.01) put(B.img, a, X, Y, cfg.size + k * cfg.grow);
          continue;
        }
        // halo: the image grid bleeds out past the hovered image's edge
        if (hov && cfg.halo > 0) {
          const dd = rdist(hov.r, x, y);
          if (dd < cfg.halo) {
            const f = 1 - dd / cfg.halo;
            const a = hoverA * f * (cfg.base + k * (cfg.peak - cfg.base));
            if (a > 0.01) { put(B.halo, a, X, Y, (cfg.size + k * cfg.grow) * (0.5 + f * 0.5)); continue; }
          }
        }
        // page background
        if (cfg.bgOpacity > 0.005) {
          const e = cfg.edge > 0 && near < cfg.edge ? 1 - near / cfg.edge : 0;
          const a = cfg.bgOpacity * (1 + k * 1.5 + e * 0.8);
          put(B.bg, a, X, Y, cfg.size * cfg.bgSize + k * cfg.grow * 0.6 + e * cfg.edgeGrow);
        }
      }
    }
    const paint = (c, m, rgb) => {
      c.lineWidth = cfg.weight; c.lineCap = 'butt';
      for (const [key, b] of m) {
        const a = key / 24;
        c.beginPath();
        for (let n = 0; n < b.length; n += 3) mark(c, b[n], b[n + 1], b[n + 2]);
        if (cfg.shape === 2) { c.fillStyle = `rgba(${rgb}, ${a})`; c.fill(); } else { c.strokeStyle = `rgba(${rgb}, ${a})`; c.stroke(); }
      }
    };
    paint(g, B.bg, INK);
    paint(g, B.halo, TOMATO);
    if (cfg.blend === 1) paint(g2, B.img, '255, 255, 255');      // invert what's underneath
    else if (cfg.blend === 2) paint(g, B.img, PAPER);             // punch holes to the paper
    else paint(g, B.img, TOMATO);
  }

  function setDim(el, v) {
    if (dimmed && dimmed !== el) { dimmed.style.opacity = ''; dimmed = null; }
    if (!el) return;
    el.style.opacity = v >= 0.999 ? '' : String(v);
    dimmed = el;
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
    if (el && el !== hoverEl) { if (hoverEl) setDim(hoverEl, 1); hoverEl = el; hoverA = 0; }
    hoverA += ((el ? 1 : 0) - hoverA) * Math.min(1, dt * cfg.fade);
    if (hoverEl) setDim(hoverEl, 1 - cfg.dim * hoverA);
    if (!el && hoverA < 0.01) { if (hoverEl) setDim(hoverEl, 1); hoverEl = null; }
    if (!still) {
      for (const q of gusts) q.t += dt;
      while (gusts.length && gusts[0].t > gusts[0].life) gusts.shift();
      if ((hoverEl || cfg.bgOpacity > 0.005) && Math.random() < cfg.gusts * dt && gusts.length < 3) spawnGust();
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
  let open = false;
  try { open = localStorage.getItem('tweakmode') === '1'; } catch (e) {}
  if (!open) return;
  const REL = [
    ['bgOpacity', 'Grid on background', 0, 0.6, 0.01, ''],
    ['bgSize', 'Background mark size', 0.2, 2, 0.05, '×'],
    ['imgIdle', 'Grid on images (not hovered)', 0, 1, 0.01, ''],
    ['blend', 'On images', 0, 2, 1, ''],
    ['halo', 'Halo past image edge', 0, 200, 1, 'px'],
    ['dim', 'Dim image on hover', 0, 0.9, 0.01, ''],
    ['edge', 'Edge zone around images', 0, 200, 1, 'px'],
    ['edgeGrow', 'Marks grow near edges', 0, 8, 0.1, 'px'],
  ];
  const MOT = [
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
  const F = REL.concat(MOT);
  const LABELS = { shape: ['cross', 'x', 'dot'], blend: ['tomato', 'invert', 'knockout'] };
  const row = ([k, l, mn, mx2, st]) => `<label><span>${l}</span><input type="range" min="${mn}" max="${mx2}" step="${st}" data-k="${k}"><output data-o="${k}"></output></label>`;
  const btns = (set, attr) => '<div class="xtweak__presets">' + Object.keys(set).map(n => `<button type="button" ${attr}="${n}">${n}</button>`).join('') + '</div>';
  const p = document.createElement('div');
  p.className = 'xtweak';
  p.innerHTML = '<div class="xtweak__head"><b>Grid</b><button type="button" data-x="min" aria-label="Minimise">–</button></div>' +
    '<div class="xtweak__body">' +
    '<p class="xtweak__sec">Image + background</p>' + btns(RELATION, 'data-r') + REL.map(row).join('') +
    '<p class="xtweak__sec">Motion</p>' + btns(MOTION, 'data-m') + MOT.map(row).join('') +
    '<div class="xtweak__btns"><button type="button" data-x="gust">Gust</button><button type="button" data-x="copy">Copy settings</button><button type="button" data-x="reset">Reset</button></div>' +
    '<p class="xtweak__hint">Hover an image to see it.</p></div>';
  document.body.appendChild(p);
  const dec = st => st >= 1 ? 0 : st >= 0.1 ? 1 : 2;
  const sync = () => {
    p.querySelectorAll('input').forEach(i => { i.value = cfg[i.dataset.k]; });
    F.forEach(([k, , , , st, u]) => { p.querySelector(`[data-o="${k}"]`).textContent = LABELS[k] ? LABELS[k][cfg[k]] : (+cfg[k]).toFixed(dec(st)) + u; });
  };
  const save = () => { try { localStorage.setItem('gridcfg', JSON.stringify(cfg)); } catch (e) {} };
  sync();
  p.addEventListener('input', e => {
    const k = e.target.dataset.k; if (!k) return;
    cfg[k] = +e.target.value;
    const sel = REL.some(r => r[0] === k) ? '[data-r]' : '[data-m]';
    p.querySelectorAll(sel).forEach(b => b.classList.remove('on'));
    save(); sync();
  });
  p.addEventListener('click', e => {
    const t = e.target, r = t.dataset.r, m = t.dataset.m, x = t.dataset.x;
    if (r) { Object.assign(cfg, RELATION[r]); p.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', b === t)); save(); sync(); }
    if (m) { Object.assign(cfg, MOTION[m]); p.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b === t)); save(); sync(); }
    if (x === 'reset') { cfg = { ...DEFAULTS }; p.querySelectorAll('.on').forEach(b => b.classList.remove('on')); save(); sync(); }
    if (x === 'gust') spawnGust();
    if (x === 'copy') {
      const s = JSON.stringify(cfg);
      (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(
        () => { t.textContent = 'Copied'; setTimeout(() => { t.textContent = 'Copy settings'; }, 1200); },
        () => { t.textContent = 'Copy failed'; });
    }
    if (x === 'min') { p.classList.toggle('is-min'); t.textContent = p.classList.contains('is-min') ? '+' : '–'; }
  });
})();
