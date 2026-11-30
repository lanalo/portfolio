// ASCII heatmap. Moving the pointer heats the grid behind the page;
// heat spreads, rises and cools. Hot cells use dense symbols.
// Optional effects: thermal colours, flicker, hidden text, resting
// texture, flow with the mouse, click bursts, heat from hovered elements.
// Add ?tweak to the URL to open the panel.
{
  const SYMBOLS = {
    classic: ' .:-=+*#%@',
    blocks: ' ░▒▓█',
    bubbles: ' .oO@',
    braille: ' ⠁⠃⠇⡇⣇⣧⣷⣿',
    binary: ' 01'
  };
  const MOTION = {
    default: { spread: 0.35, cooling: 0.965, rise: 0.15, radius: 2.5 },
    flame:   { spread: 0.2,  cooling: 0.97,  rise: 0.45, radius: 2.5 },
    ink:     { spread: 0.7,  cooling: 0.985, rise: 0,    radius: 3 },
    sharp:   { spread: 0.05, cooling: 0.94,  rise: 0,    radius: 1.25 }
  };
  const THERMAL = ['#3a4fb8', '#7b45b0', '#d0507a', '#f08a3c', '#ffd27a', '#ffffff'];

  const DEFAULTS = {
    symbols: 'custom', ramp: ' LLV', motion: 'ink', palette: 'thermal',
    cell: 10, opacity: 0.4, color: '#f7f7f7', hot: '#ffb38a',
    heat: 0.75, radius: 2.5, boost: 1.5, fullAt: 1850,
    spread: 0.3, cooling: 0.995, rise: 0.14,
    flicker: true, flickerAmt: 0.5,
    reveal: false, message: 'Lana Loncar · Ship into the structure you have · One surface, one goal · Monetization is part of the journey · Order from beginner to advanced · ',
    ambient: false, ambientAmt: 0.12,
    flow: false, flowAmt: 0.6,
    bursts: true, burstAmt: 1,
    hoverHeat: false, hoverAmt: 0.9
  };

  // [type, key, label, extra, options]  h = heading, sel, txt, col, chk, rng
  const SCHEMA = [
    ['h', 'Presets'],
    ['sel', 'symbols', 'Symbols', { classic: 'Classic  .:-=+*#%@', blocks: 'Blocks  ░▒▓█', bubbles: 'Bubbles  .oO@', braille: 'Braille  ⠁⠃⠇⣿', binary: 'Binary  01', custom: 'Custom…' }],
    ['txt', 'ramp', 'Custom symbols (cold → hot)', null, { show: c => c.symbols === 'custom' }],
    ['sel', 'motion', 'Motion', { default: 'Default', flame: 'Flame / smoke', ink: 'Ink in water', sharp: 'Sharp trail' }],
    ['sel', 'palette', 'Colours', { two: 'Two colours', thermal: 'Thermal camera', mono: 'Mono' }],
    ['h', 'Look'],
    ['rng', 'cell', 'Symbol size', [8, 28, 1]],
    ['rng', 'opacity', 'Brightness', [0.05, 1, 0.01]],
    ['col', 'color', 'Cool colour', null, { show: c => c.palette !== 'thermal' }],
    ['col', 'hot', 'Hot colour', null, { show: c => c.palette === 'two' }],
    ['h', 'Heat'],
    ['rng', 'heat', 'Heat amount', [0.05, 2, 0.05]],
    ['rng', 'radius', 'Spot size', [0.5, 8, 0.25]],
    ['rng', 'boost', 'Bigger when fast', [0, 12, 0.25]],
    ['rng', 'fullAt', 'Fast at (px/s)', [200, 4000, 50]],
    ['h', 'Spread & cooling'],
    ['rng', 'spread', 'Spread', [0, 0.9, 0.01]],
    ['rng', 'cooling', 'Heat kept', [0.8, 0.995, 0.001]],
    ['rng', 'rise', 'Rise', [0, 0.6, 0.01]],
    ['h', 'Effects'],
    ['chk', 'flicker', 'Flicker'],
    ['rng', 'flickerAmt', '↳ amount', [0.05, 1, 0.05], { show: c => c.flicker }],
    ['chk', 'reveal', 'Hidden text'],
    ['txt', 'message', '↳ text', null, { show: c => c.reveal }],
    ['chk', 'ambient', 'Resting texture'],
    ['rng', 'ambientAmt', '↳ amount', [0.02, 0.4, 0.01], { show: c => c.ambient }],
    ['chk', 'flow', 'Flow with mouse'],
    ['rng', 'flowAmt', '↳ amount', [0.1, 2, 0.05], { show: c => c.flow }],
    ['chk', 'bursts', 'Click bursts'],
    ['rng', 'burstAmt', '↳ size', [0.3, 3, 0.1], { show: c => c.bursts }],
    ['chk', 'hoverHeat', 'Page gives off heat'],
    ['rng', 'hoverAmt', '↳ amount', [0.05, 1, 0.05], { show: c => c.hoverHeat }]
  ];

  // ?tweak turns the panel on and keeps it on across pages; ?notweak turns it off.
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
    let colors = [], RAMP = [...SYMBOLS.classic];

    // ---- Colours ----
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const lerp = (a, b, f) => a.map((v, k) => Math.round(v + (b[k] - v) * f));
    function gradient(stops, f) {
      const s = stops.map(hex), p = f * (s.length - 1), i = Math.min(s.length - 2, Math.floor(p));
      return lerp(s[i], s[i + 1], p - i);
    }
    function palette() {
      const set = cfg.symbols === 'custom' ? cfg.ramp : SYMBOLS[cfg.symbols];
      RAMP = [...(set && set.length > 1 ? set : SYMBOLS.classic)];
      const n = RAMP.length;
      colors = RAMP.map((_, i) => {
        const f = i / Math.max(1, n - 1);
        let c;
        if (cfg.palette === 'thermal') c = gradient(THERMAL, f);
        else if (cfg.palette === 'mono') c = hex(cfg.color);
        else c = lerp(hex(cfg.color), hex(cfg.hot), Math.max(0, (f - 0.55) / 0.45));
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

    // ---- Adding heat ----
    function deposit(px, py, r, amt) {
      const cx = px / cw, cy = py / ch;
      const r2 = r * r, R = Math.ceil(r * 1.8), ar = ch / cw;
      const y0 = Math.max(0, Math.floor(cy - R / ar)), y1 = Math.min(rows - 1, Math.ceil(cy + R / ar));
      const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(cols - 1, Math.ceil(cx + R));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx, dy = (y - cy) * ar; // keep spots round
          const d2 = dx * dx + dy * dy;
          if (d2 > r2 * 3.2) continue;
          const i = y * cols + x;
          H[i] = Math.min(1.6, H[i] + amt * Math.exp(-d2 / (r2 * 0.6)));
        }
      }
    }

    let lx = null, ly = null, lt = 0, active = false;
    const wind = [0, 0];
    const onPanel = e => e.target.closest && e.target.closest('.tweak');
    addEventListener('pointermove', e => {
      if (onPanel(e)) return;
      const now = performance.now(), x = e.clientX, y = e.clientY;
      if (lx !== null) {
        const dt = Math.max(8, now - lt) / 1000;
        const dist = Math.hypot(x - lx, y - ly);
        const m = Math.min(1, dist / dt / cfg.fullAt);
        const r = cfg.radius + cfg.boost * m, amt = cfg.heat * (0.35 + 0.65 * m);
        const steps = Math.max(1, Math.ceil(dist / (cw * 1.5)));
        for (let i = 1; i <= steps; i++) deposit(lx + (x - lx) * i / steps, ly + (y - ly) * i / steps, r, amt / Math.sqrt(steps));
        // Mouse velocity in cells per frame, for the flow effect.
        wind[0] = wind[0] * 0.7 + ((x - lx) / cw) / (dt * 60) * 0.3;
        wind[1] = wind[1] * 0.7 + ((y - ly) / ch) / (dt * 60) * 0.3;
      }
      lx = x; ly = y; lt = now;
      active = true;
    }, { passive: true });
    document.addEventListener('pointerleave', () => { lx = null; });

    // Click bursts: an expanding ring of heat.
    const bursts = [];
    addEventListener('pointerdown', e => {
      if (!cfg.bursts || onPanel(e)) return;
      bursts.push({ x: e.clientX, y: e.clientY, r: 0, max: 160 * cfg.burstAmt });
      active = true;
    });

    // Heat from hovered page elements.
    const HOT = '.case, .btn, .link-row, .row, .pov li, .proof li, .acts > div, .reel video';
    let hovered = null;
    document.addEventListener('pointerover', e => { hovered = (e.target.closest && e.target.closest(HOT)) || null; });

    function emit(dt) {
      for (let k = bursts.length - 1; k >= 0; k--) {
        const b = bursts[k];
        b.r += 520 * dt;
        const n = Math.max(8, Math.ceil(2 * Math.PI * b.r / (cw * 1.5)));
        const fade = 1 - b.r / b.max;
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2;
          deposit(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, 1.2, 0.5 * fade);
        }
        if (b.r >= b.max) bursts.splice(k, 1);
      }
      if (cfg.hoverHeat && hovered) {
        const r = hovered.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) {
          const step = cw * 2.5, amt = cfg.hoverAmt * 0.18;
          for (let x = r.left; x <= r.right; x += step) { deposit(x, r.top, 1, amt); deposit(x, r.bottom, 1, amt); }
          for (let y = r.top; y <= r.bottom; y += step) { deposit(r.left, y, 1, amt); deposit(r.right, y, 1, amt); }
          active = true;
        }
      }
    }

    // ---- Simulation ----
    function simulate() {
      const s = cfg.spread, rise = cfg.rise, keep = cfg.cooling;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const l = x > 0 ? H[i - 1] : 0, r = x < cols - 1 ? H[i + 1] : 0;
          const u = y > 0 ? H[i - cols] : 0, d = y < rows - 1 ? H[i + cols] : 0;
          let v = H[i] * (1 - s) + s * (l + r + u + d) / 4;
          v = v * (1 - rise) + d * rise;
          T[i] = v * keep;
        }
      }
      let out = T;
      // Flow: carry heat along the mouse's direction of travel.
      const ax = Math.max(-0.9, Math.min(0.9, wind[0] * cfg.flowAmt * 0.25));
      const ay = Math.max(-0.9, Math.min(0.9, wind[1] * cfg.flowAmt * 0.25));
      if (cfg.flow && Math.abs(ax) + Math.abs(ay) > 0.01) {
        const g = (xx, yy) => (xx < 0 || yy < 0 || xx >= cols || yy >= rows) ? 0 : T[yy * cols + xx];
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            const sx = x - ax, sy = y - ay;
            const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
            H[y * cols + x] = (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy)
                            + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
          }
        }
        out = H;
      } else {
        const tmp = H; H = T; T = tmp; out = H;
      }
      wind[0] *= 0.94; wind[1] *= 0.94;
      let any = false;
      for (let i = 0; i < out.length; i++) { if (out[i] < 0.01) out[i] = 0; else any = true; }
      return any;
    }

    // ---- Drawing ----
    const hash = (i, k) => { let h = (i * 374761393 + k * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    let buckets = [];
    function draw(now) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const n = RAMP.length - 1;
      if (buckets.length !== n + 1) buckets = Array.from({ length: n + 1 }, () => []);
      buckets.forEach(b => (b.length = 0));
      const amb = cfg.ambient ? cfg.ambientAmt : 0, slot = (now / 90) | 0, s = now / 1000;
      const msg = cfg.message || ' ';
      for (let i = 0; i < H.length; i++) {
        let h = H[i];
        if (amb) {
          const x = i % cols, y = (i / cols) | 0;
          h += amb * (0.5 + 0.5 * Math.sin(x * 0.19 + s * 0.6) * Math.sin(y * 0.31 - s * 0.45) * Math.sin((x + y) * 0.07 + s * 0.3));
        }
        if (h < 1 / (n + 1)) continue;
        let lv = Math.min(n, Math.floor(h * (n + 1)));
        if (cfg.flicker && h > 0.2 && hash(i, slot) < cfg.flickerAmt * Math.min(1, h)) {
          lv = Math.max(1, Math.min(n, lv + (hash(i + 7, slot) < 0.5 ? -1 : 1)));
        }
        buckets[lv].push(i);
      }
      for (let lv = 1; lv <= n; lv++) {
        const b = buckets[lv];
        if (!b.length) continue;
        ctx.fillStyle = colors[lv];
        for (const i of b) {
          const sym = cfg.reveal ? msg[i % msg.length] : RAMP[lv];
          if (sym !== ' ') ctx.fillText(sym, (i % cols) * cw, ((i / cols) | 0) * ch);
        }
      }
    }

    let prev = performance.now(), frame = 0, cleared = true;
    function tick(now) {
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now; frame++;
      emit(dt);
      if (bursts.length) active = true;
      if (active) {
        active = simulate() || bursts.length > 0;
        draw(now); cleared = false;
      } else if (cfg.ambient) {
        if (frame % 3 === 0) { draw(now); cleared = false; } // resting texture, gently
      } else if (!cleared) {
        ctx.clearRect(0, 0, innerWidth, innerHeight); cleared = true;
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

      function controls() {
        return SCHEMA.map(([type, key, label, extra, opts]) => {
          if (type === 'h') return `<h4>${key}</h4>`;
          const hidden = opts && opts.show && !opts.show(cfg) ? ' hidden' : '';
          if (type === 'sel') return `<label class="tweak__wide"${hidden}><span>${label}</span><select data-k="${key}">${Object.entries(extra).map(([v, l]) => `<option value="${v}"${cfg[key] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
          if (type === 'txt') return `<label class="tweak__wide"${hidden}><span>${label}</span><input type="text" data-k="${key}" value="${esc(cfg[key])}" spellcheck="false"></label>`;
          if (type === 'col') return `<label${hidden}><span>${label}</span><input type="color" data-k="${key}" value="${cfg[key]}"><output></output></label>`;
          if (type === 'chk') return `<label class="tweak__chk"${hidden}><span>${label}</span><input type="checkbox" data-k="${key}"${cfg[key] ? ' checked' : ''}></label>`;
          const [min, max, step] = extra;
          return `<label${hidden}><span>${label}</span><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${cfg[key]}"><output>${cfg[key]}</output></label>`;
        }).join('');
      }
      panel.innerHTML = `
        <div class="tweak__head"><b>Heatmap</b><span><button type="button" data-act="min" aria-expanded="true" title="Minimise">–</button><button type="button" data-act="close" title="Turn off tweak mode">×</button></span></div>
        <div class="tweak__body">
          <p class="tweak__hint">Move the mouse over the page to add heat.</p>
          <div class="tweak__controls"></div>
          <div class="tweak__btns">
            <button type="button" data-act="copy">Copy settings</button>
            <button type="button" data-act="reset">Reset</button>
          </div>
        </div>`;
      document.body.appendChild(panel);
      const box = panel.querySelector('.tweak__controls');
      const render = () => { box.innerHTML = controls(); };
      render();

      const save = () => { try { localStorage.setItem('heatcfg', JSON.stringify(cfg)); } catch (e) {} };
      const rerenderKeys = ['symbols', 'motion', 'palette', 'flicker', 'reveal', 'ambient', 'flow', 'bursts', 'hoverHeat'];
      panel.addEventListener('input', e => {
        const el = e.target, k = el.dataset.k;
        if (!k) return;
        if (el.type === 'checkbox') cfg[k] = el.checked;
        else if (el.type === 'range') { cfg[k] = Number(el.value); el.nextElementSibling.textContent = el.value; }
        else if (k === 'ramp' && el.value.length < 2) return;
        else cfg[k] = el.value;
        if (k === 'motion') Object.assign(cfg, MOTION[cfg.motion]);
        if (k === 'symbols' && cfg.symbols !== 'custom') cfg.ramp = SYMBOLS[cfg.symbols];
        if (k === 'cell') layout(); else palette();
        if (rerenderKeys.includes(k)) render();
        active = true;
        save();
      });
      panel.addEventListener('click', async e => {
        const act = e.target.dataset.act;
        if (act === 'min') {
          const min = panel.classList.toggle('is-min');
          e.target.textContent = min ? '+' : '–';
          e.target.setAttribute('aria-expanded', String(!min));
        }
        if (act === 'close') {
          try { localStorage.removeItem('tweakmode'); } catch (err) {}
          panel.remove();
        }
        if (act === 'reset') { cfg = { ...DEFAULTS }; save(); layout(); render(); }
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
