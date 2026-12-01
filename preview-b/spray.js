// Spray paint. Moving the pointer sprays paint onto the page behind the
// content. Paint builds up where you linger, and heavy spots drip.
// It fades away after a while so the page stays readable.
// Add ?tweak to the URL for a panel to tune it.
{
  const DEFAULTS = {
    color: '#ff3b1f',
    size: 22,        // spray radius, px
    density: 26,     // dots per step
    dot: 1.4,        // dot size, px
    opacity: 0.7,
    drips: true,
    dripAt: 5,       // how much paint builds up before it drips
    fade: 10         // seconds until paint fades away (0 = never)
  };
  const SCHEMA = [
    ['h', 'Paint'],
    ['col', 'color', 'Colour'],
    ['rng', 'size', 'Spray size', [6, 80, 1]],
    ['rng', 'density', 'Density', [4, 80, 1]],
    ['rng', 'dot', 'Dot size', [0.5, 4, 0.1]],
    ['rng', 'opacity', 'Opacity', [0.1, 1, 0.05]],
    ['h', 'Drips & fade'],
    ['chk', 'drips', 'Drips'],
    ['rng', 'dripAt', 'Drip after', [1, 20, 0.5]],
    ['rng', 'fade', 'Fade after (s, 0 = never)', [0, 60, 1]]
  ];

  const q = location.search + location.hash;
  try {
    if (/[?&#]notweak\b/.test(q)) localStorage.removeItem('tweakmode');
    else if (/[?&#]tweak\b/.test(q)) localStorage.setItem('tweakmode', '1');
  } catch (e) {}
  let tweaking = /[?&#]tweak\b/.test(q);
  try { tweaking = tweaking || localStorage.getItem('tweakmode') === '1'; } catch (e) {}

  let cfg = { ...DEFAULTS };
  if (tweaking) {
    try {
      const saved = JSON.parse(localStorage.getItem('spraycfg') || '{}');
      for (const k in DEFAULTS) if (k in saved) cfg[k] = saved[k];
    } catch (e) {}
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The canvas covers the whole page (not just the screen), so paint
  // stays where it was sprayed when you scroll.
  const canvas = document.createElement('canvas');
  canvas.className = 'paint';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const CELL = 10;
  let W = 0, H = 0, cols = 0, load = new Float32Array(0);

  function size() {
    const w = document.documentElement.scrollWidth;
    const h = Math.max(document.documentElement.scrollHeight, innerHeight);
    if (w === W && h === H) return;
    const keep = W && H ? ctx.getImageData(0, 0, Math.min(W, w), Math.min(H, h)) : null;
    W = w; H = h;
    canvas.width = W; canvas.height = H;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    if (keep) ctx.putImageData(keep, 0, 0);
    cols = Math.ceil(W / CELL);
    load = new Float32Array(cols * Math.ceil(H / CELL));
  }
  size();
  new ResizeObserver(size).observe(document.body);
  addEventListener('load', size);

  const drips = [];
  let lastPaint = 0;

  function spray(x, y) {
    ctx.fillStyle = cfg.color;
    const n = cfg.density;
    for (let i = 0; i < n; i++) {
      // Most paint lands near the centre, a little scatters wide.
      const a = Math.random() * Math.PI * 2;
      const r = cfg.size * Math.pow(Math.random(), 1.6);
      const s = cfg.dot * (0.5 + Math.random());
      ctx.globalAlpha = cfg.opacity * (0.25 + Math.random() * 0.6);
      ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, s, s);
    }
    ctx.globalAlpha = 1;
    // Track how much paint sits here; heavy spots start a drip.
    const c = (Math.floor(y / CELL) * cols + Math.floor(x / CELL)) | 0;
    if (c >= 0 && c < load.length) {
      load[c] += n / 40;
      if (cfg.drips && !reduce && load[c] > cfg.dripAt && drips.length < 40 && Math.random() < 0.08) {
        load[c] = 0;
        drips.push({
          x: x + (Math.random() - 0.5) * cfg.size * 0.6, y: y + cfg.size * 0.2,
          w: cfg.dot * (1.2 + Math.random() * 1.4),
          v: 40 + Math.random() * 60, left: 30 + Math.random() * cfg.size * 4
        });
      }
    }
    lastPaint = performance.now();
  }

  let lx = null, ly = null;
  addEventListener('pointermove', e => {
    if (e.target.closest && e.target.closest('.tweak, .agent')) return;
    const x = e.pageX, y = e.pageY;
    if (lx === null) { lx = x; ly = y; }
    const d = Math.hypot(x - lx, y - ly);
    const steps = Math.max(1, Math.ceil(d / (cfg.size * 0.35)));
    for (let i = 1; i <= steps; i++) spray(lx + (x - lx) * i / steps, ly + (y - ly) * i / steps);
    lx = x; ly = y;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { lx = null; });
  addEventListener('scroll', () => { lx = null; }, { passive: true });

  let prev = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    // Drips run down and slow to a stop.
    if (drips.length) {
      ctx.fillStyle = cfg.color;
      for (let i = drips.length - 1; i >= 0; i--) {
        const d = drips[i];
        const step = d.v * dt;
        ctx.globalAlpha = cfg.opacity * 0.9;
        ctx.fillRect(d.x, d.y, d.w, step + 1);
        d.y += step; d.left -= step; d.v *= 0.985;
        d.x += (Math.random() - 0.5) * 0.3;
        if (d.left <= 0 || d.v < 4) {
          ctx.beginPath(); ctx.arc(d.x + d.w / 2, d.y, d.w * 0.9, 0, Math.PI * 2); ctx.fill(); // the bead at the end
          drips.splice(i, 1);
        }
      }
      ctx.globalAlpha = 1;
      lastPaint = now;
    }
    // Fade old paint.
    if (cfg.fade > 0 && lastPaint) {
      const quiet = (now - lastPaint) / 1000;
      if (quiet > cfg.fade) { ctx.clearRect(0, 0, W, H); load.fill(0); lastPaint = 0; }
      else if (quiet > cfg.fade * 0.5) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = Math.min(1, dt * 4 / cfg.fade);
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---- Tweak panel (only with ?tweak in the URL) ----
  if (tweaking) {
    const panel = document.createElement('aside');
    panel.className = 'tweak';
    panel.setAttribute('aria-label', 'Spray paint settings');
    const controls = () => SCHEMA.map(([type, key, label, extra]) => {
      if (type === 'h') return `<h4>${key}</h4>`;
      if (type === 'col') return `<label><span>${label}</span><input type="color" data-k="${key}" value="${cfg[key]}"><output></output></label>`;
      if (type === 'chk') return `<label class="tweak__chk"><span>${label}</span><input type="checkbox" data-k="${key}"${cfg[key] ? ' checked' : ''}></label>`;
      const [min, max, step] = extra;
      return `<label><span>${label}</span><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${cfg[key]}"><output>${cfg[key]}</output></label>`;
    }).join('');
    panel.innerHTML = `
      <div class="tweak__head"><b>Spray paint</b><span><button type="button" data-act="min" aria-expanded="true" title="Minimise">–</button><button type="button" data-act="close" title="Turn off tweak mode">×</button></span></div>
      <div class="tweak__body">
        <p class="tweak__hint">Move the mouse over the page to spray.</p>
        <div class="tweak__controls">${controls()}</div>
        <div class="tweak__btns">
          <button type="button" data-act="wipe">Wipe wall</button>
          <button type="button" data-act="copy">Copy settings</button>
          <button type="button" data-act="reset">Reset</button>
        </div>
      </div>`;
    document.body.appendChild(panel);
    const save = () => { try { localStorage.setItem('spraycfg', JSON.stringify(cfg)); } catch (e) {} };
    panel.addEventListener('input', e => {
      const el = e.target, k = el.dataset.k;
      if (!k) return;
      if (el.type === 'checkbox') cfg[k] = el.checked;
      else if (el.type === 'range') { cfg[k] = Number(el.value); el.nextElementSibling.textContent = el.value; }
      else cfg[k] = el.value;
      save();
    });
    panel.addEventListener('click', async e => {
      const act = e.target.dataset.act;
      if (act === 'min') {
        const min = panel.classList.toggle('is-min');
        e.target.textContent = min ? '+' : '–';
      }
      if (act === 'close') { try { localStorage.removeItem('tweakmode'); } catch (err) {} panel.remove(); }
      if (act === 'wipe') { ctx.clearRect(0, 0, W, H); load.fill(0); drips.length = 0; }
      if (act === 'reset') {
        cfg = { ...DEFAULTS }; save();
        panel.querySelector('.tweak__controls').innerHTML = controls();
      }
      if (act === 'copy') {
        const txt = JSON.stringify(cfg, null, 2);
        try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Copied ✓'; }
        catch (err) { prompt('Copy these settings:', txt); }
        setTimeout(() => (e.target.textContent = 'Copy settings'), 1500);
      }
    });
  }
}
