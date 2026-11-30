// ASCII heatmap. Moving the pointer heats the grid behind the page;
// heat spreads, rises a little and cools. Hot cells use dense symbols,
// cool cells thin ones, cold cells are empty.
// Add ?tweak to the URL to open a panel for tuning it.
{
  const DEFAULTS = {
    cell: 14,         // symbol size, px
    opacity: 0.6,     // brightness of the hottest symbols
    heat: 0.55,       // heat added by the pointer
    radius: 2.5,      // heat spot radius, in cells
    boost: 4,         // extra radius when the mouse moves fast
    fullAt: 1200,     // mouse speed (px/s) that counts as "fast"
    spread: 0.35,     // how much heat spreads to neighbours
    cooling: 0.93,    // how much heat is kept each frame (lower = cools faster)
    rise: 0.15,       // heat drifting upward
    ramp: ' .:-=+*#%@',
    color: '#f7f7f7',
    hot: '#ffb38a'    // colour of the hottest symbols
  };
  const SCHEMA = [
    ['Look'],
    ['cell', 'Symbol size', 8, 28, 1],
    ['opacity', 'Brightness', 0.05, 1, 0.01],
    ['color', 'Cool colour'],
    ['hot', 'Hot colour'],
    ['ramp', 'Symbols (cold → hot)'],
    ['Heat'],
    ['heat', 'Heat amount', 0.05, 2, 0.05],
    ['radius', 'Spot size', 0.5, 8, 0.25],
    ['boost', 'Bigger when fast', 0, 12, 0.25],
    ['fullAt', 'Fast at (px/s)', 200, 4000, 50],
    ['Spread & cooling'],
    ['spread', 'Spread', 0, 0.9, 0.01],
    ['cooling', 'Heat kept', 0.8, 0.995, 0.001],
    ['rise', 'Rise', 0, 0.6, 0.01]
  ];

  const tweaking = /[?&#]tweak\b/.test(location.search + location.hash);
  let cfg = { ...DEFAULTS };
  if (tweaking) {
    try {
      const saved = JSON.parse(localStorage.getItem('heatcfg') || '{}');
      for (const k in DEFAULTS) if (k in saved) cfg[k] = saved[k];
    } catch (e) {}
  }

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const canvas = document.createElement('canvas');
    canvas.className = 'tank';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    const ctx = canvas.getContext('2d');

    let cols, rows, cw, ch, H, T, dpr;
    let colors = [];

    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    function palette() {
      const a = hex(cfg.color), b = hex(cfg.hot), n = cfg.ramp.length;
      colors = [...cfg.ramp].map((_, i) => {
        const f = i / Math.max(1, n - 1);
        const mix = Math.max(0, (f - 0.55) / 0.45); // only the hot end gets tinted
        const c = a.map((v, k) => Math.round(v + (b[k] - v) * mix));
        const alpha = cfg.opacity * (0.25 + 0.75 * f);
        return `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
      });
    }

    function layout() {
      dpr = Math.min(2, devicePixelRatio || 1);
      const size = Math.min(cfg.cell, Math.max(8, innerWidth / 40));
      cw = size * 0.62; ch = size * 1.05;
      cols = Math.ceil(innerWidth / cw);
      rows = Math.ceil(innerHeight / ch);
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      canvas.style.width = innerWidth + 'px';
      canvas.style.height = innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${size}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = 'top';
      H = new Float32Array(cols * rows);
      T = new Float32Array(cols * rows);
      palette();
    }
    layout();
    addEventListener('resize', layout);
    document.fonts && document.fonts.ready.then(layout);

    // Pointer: add heat along the path, more and wider when fast.
    let lx = null, ly = null, lt = 0;
    function deposit(px, py, m) {
      const r = cfg.radius + cfg.boost * m;
      const cx = px / cw, cy = py / ch;
      const r2 = r * r, R = Math.ceil(r * 1.8);
      const amt = cfg.heat * (0.35 + 0.65 * m);
      for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(rows - 1, Math.ceil(cy + R)); y++) {
        for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(cols - 1, Math.ceil(cx + R)); x++) {
          const dx = x - cx, dy = (y - cy) * (ch / cw); // keep spots round
          const d2 = dx * dx + dy * dy;
          if (d2 > r2 * 3.2) continue;
          H[y * cols + x] += amt * Math.exp(-d2 / (r2 * 0.6));
        }
      }
    }
    let active = false;
    addEventListener('pointermove', e => {
      if (e.target.closest && e.target.closest('.tweak')) return;
      const now = performance.now();
      const x = e.clientX, y = e.clientY;
      if (lx !== null) {
        const dt = Math.max(8, now - lt) / 1000;
        const dist = Math.hypot(x - lx, y - ly);
        const m = Math.min(1, dist / dt / cfg.fullAt);
        // Fill in the path so fast moves leave a continuous streak.
        const steps = Math.max(1, Math.ceil(dist / (cw * 1.5)));
        for (let i = 1; i <= steps; i++) {
          deposit(lx + (x - lx) * i / steps, ly + (y - ly) * i / steps, m);
        }
        // Scale per-step heat so long streaks aren't over-bright.
        if (steps > 1) for (let i = 0; i < H.length; i++) if (H[i] > 1.6) H[i] = 1.6;
      }
      lx = x; ly = y; lt = now;
      active = true;
    }, { passive: true });
    addEventListener('pointerleave', () => { lx = null; });

    function simulate() {
      const s = cfg.spread, rise = cfg.rise, keep = cfg.cooling;
      let any = false;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const l = x > 0 ? H[i - 1] : 0, r = x < cols - 1 ? H[i + 1] : 0;
          const u = y > 0 ? H[i - cols] : 0, d = y < rows - 1 ? H[i + cols] : 0;
          let v = H[i] * (1 - s) + s * (l + r + u + d) / 4;
          v = v * (1 - rise) + d * rise; // heat drifts up from below
          v *= keep;
          if (v < 0.01) v = 0; else any = true;
          T[i] = v;
        }
      }
      const tmp = H; H = T; T = tmp;
      return any;
    }

    function draw() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const ramp = cfg.ramp, n = ramp.length - 1;
      // Draw by level so the colour changes only once per symbol.
      for (let lv = 1; lv <= n; lv++) {
        ctx.fillStyle = colors[lv];
        const sym = ramp[lv];
        const lo = lv / (n + 1), hi = (lv + 1) / (n + 1);
        for (let i = 0; i < H.length; i++) {
          const h = H[i] > 1 ? 0.999 : H[i];
          if (h >= lo && (h < hi || lv === n)) {
            ctx.fillText(sym, (i % cols) * cw, ((i / cols) | 0) * ch);
          }
        }
      }
    }

    function tick() {
      if (active) {
        active = simulate();
        draw();
        if (!active) ctx.clearRect(0, 0, innerWidth, innerHeight);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    // ---- Tweak panel (only with ?tweak in the URL) ----
    if (tweaking) {
      const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const panel = document.createElement('aside');
      panel.className = 'tweak';
      panel.setAttribute('aria-label', 'Heatmap settings');
      const controls = SCHEMA.map(([key, label, min, max, step]) => {
        if (!label) return `<h4>${key}</h4>`;
        if (key === 'color' || key === 'hot') return `<label><span>${label}</span><input type="color" data-k="${key}" value="${cfg[key]}"><output></output></label>`;
        if (key === 'ramp') return `<label class="tweak__wide"><span>${label}</span><input type="text" data-k="ramp" value="${esc(cfg.ramp)}" spellcheck="false"></label>`;
        return `<label><span>${label}</span><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${cfg[key]}"><output>${cfg[key]}</output></label>`;
      }).join('');
      panel.innerHTML = `
        <div class="tweak__head"><b>Heatmap</b><button type="button" data-act="min" aria-expanded="true">–</button></div>
        <div class="tweak__body">
          <p class="tweak__hint">Move the mouse over the page to add heat.</p>
          ${controls}
          <div class="tweak__btns">
            <button type="button" data-act="copy">Copy settings</button>
            <button type="button" data-act="reset">Reset</button>
          </div>
        </div>`;
      document.body.appendChild(panel);

      const save = () => { try { localStorage.setItem('heatcfg', JSON.stringify(cfg)); } catch (e) {} };
      panel.addEventListener('input', e => {
        const el = e.target, k = el.dataset.k;
        if (!k) return;
        if (k === 'color' || k === 'hot') cfg[k] = el.value;
        else if (k === 'ramp') { if (el.value.length < 2) return; cfg.ramp = el.value; }
        else { cfg[k] = Number(el.value); el.nextElementSibling.textContent = el.value; }
        if (k === 'cell') layout(); else palette();
        save();
      });
      panel.addEventListener('click', async e => {
        const act = e.target.dataset.act;
        if (act === 'min') {
          const min = panel.classList.toggle('is-min');
          e.target.textContent = min ? '+' : '–';
          e.target.setAttribute('aria-expanded', String(!min));
        }
        if (act === 'reset') {
          cfg = { ...DEFAULTS }; save(); layout();
          panel.querySelectorAll('[data-k]').forEach(i => {
            i.value = cfg[i.dataset.k];
            if (i.type === 'range') i.nextElementSibling.textContent = i.value;
          });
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
}
