// Snake-style ASCII fish. It never stops and never turns back on itself:
// the nose leads, the body follows the exact path, and it steers in
// right angles toward the cursor. Fades out when the pointer stops.
// Add ?tweak to the URL to open a panel for tuning it.
{
  const DEFAULTS = {
    tail: 13,         // tail stalk length (characters)
    body: 1,          // body size (scales)
    size: 16,         // font size, px
    opacity: 0.63,    // brightness
    speed: 14,        // cells per second
    wiggle: 1.45,     // side-to-side swim wave
    fadeDelay: 1880,  // ms after the mouse stops before fading
    fadeOut: 0.19,    // fade-out speed
    bubbles: 131,     // frames between bubbles (0 = off)
    color: '#f7f7f7'
  };
  const SCHEMA = [
    ['Shape'],
    ['tail', 'Tail length', 0, 40, 1],
    ['body', 'Body length', 0, 10, 1],
    ['size', 'Size', 8, 32, 1],
    ['opacity', 'Brightness', 0.05, 1, 0.01],
    ['color', 'Colour'],
    ['Motion'],
    ['speed', 'Speed', 2, 40, 1],
    ['wiggle', 'Swim wave', 0, 4, 0.05],
    ['Fade & bubbles'],
    ['fadeDelay', 'Fade delay (ms)', 0, 4000, 10],
    ['fadeOut', 'Fade-out speed', 0.005, 0.3, 0.005],
    ['bubbles', 'Bubble gap (0=off)', 0, 300, 1]
  ];

  const tweaking = /[?&#]tweak\b/.test(location.search + location.hash);
  let cfg = { ...DEFAULTS };
  if (tweaking) {
    try {
      const saved = JSON.parse(localStorage.getItem('fishcfg') || '{}');
      for (const k in DEFAULTS) if (k in saved) cfg[k] = saved[k];
    } catch (e) {}
  }

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const tank = document.createElement('div');
    tank.className = 'tank';
    tank.setAttribute('aria-hidden', 'true');
    document.body.prepend(tank);

    // Directions: R, D, L, U
    const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    // Glyphs per part, indexed by direction R, D, L, U
    const G = {
      nose:  ['>', 'v', '<', '^'],
      eye:   ['o', 'o', 'o', 'o'],
      scale: ['(', 'n', ')', 'u'],
      stalk: ['-', '|', '-', '|'],
      fin1:  ['<', '^', '>', 'v'],
      fin2:  ['>', 'v', '<', '^']
    };
    const parts = () => {
      const p = ['nose', 'eye'];
      for (let i = 0; i < cfg.body * 2 + 1; i++) p.push('scale');
      for (let i = 0; i < cfg.tail; i++) p.push('stalk');
      p.push('fin1', 'fin2');
      return p;
    };

    // Cell size, scaled down on narrow screens.
    const size = () => Math.min(cfg.size, Math.max(9, innerWidth / 34));
    let cw, ch, cols, rows;
    function grid() {
      cw = size() * 0.62; ch = size() * 0.95;
      cols = Math.max(10, Math.floor(innerWidth / cw));
      rows = Math.max(10, Math.floor(innerHeight / ch));
    }

    let segs = [], P = [];
    function layout() {
      grid();
      P = parts();
      segs.forEach(s => s.remove());
      segs = P.map(() => {
        const s = document.createElement('span');
        s.className = 'seg';
        tank.appendChild(s);
        return s;
      });
      tank.style.setProperty('--fish-size', size() + 'px');
      tank.style.setProperty('--fish-color', cfg.color);
      tank.style.setProperty('--fish-alpha', cfg.opacity);
    }
    layout();
    addEventListener('resize', layout);

    // Path history, newest first. Each entry {c, r, d}.
    let dir = 0;
    let head = { c: Math.floor(cols / 3), r: Math.floor(rows / 2), d: dir };
    const path = [head];
    let tc = head.c, tr = head.r;
    let lastMove = -1e9, alpha = 0, acc = 0, prev = performance.now(), t = 0;

    addEventListener('pointermove', e => {
      if (e.target.closest && e.target.closest('.tweak')) return;
      tc = Math.floor(e.clientX / cw);
      tr = Math.floor(e.clientY / ch);
      lastMove = performance.now();
    }, { passive: true });

    // Pick the next direction like Snake: right angles only, never reverse.
    function steer() {
      const [vx, vy] = DIRS[dir];
      const dx = tc - head.c, dy = tr - head.r;
      const horizontal = vx !== 0;
      // Still heading toward the target along this axis? Keep going.
      if (horizontal && dx !== 0 && Math.sign(dx) === vx) return;
      if (!horizontal && dy !== 0 && Math.sign(dy) === vy) return;
      // Otherwise turn onto the other axis, toward the target if possible.
      if (horizontal) {
        if (dy !== 0) dir = dy > 0 ? 1 : 3;
        else if (dx !== 0) dir = Math.random() < 0.5 ? 1 : 3; // overshot: loop back round
      } else {
        if (dx !== 0) dir = dx > 0 ? 0 : 2;
        else if (dy !== 0) dir = Math.random() < 0.5 ? 0 : 2;
      }
      // On target (dx = dy = 0): keep swimming straight. It never stops.
    }

    function step() {
      steer();
      const [vx, vy] = DIRS[dir];
      head = {
        c: (head.c + vx + cols) % cols, // wrap round the screen edges
        r: (head.r + vy + rows) % rows,
        d: dir
      };
      path.unshift(head);
      if (path.length > P.length) path.length = P.length;
    }

    function bubble() {
      const b = document.createElement('span');
      b.className = 'bubble';
      b.textContent = ['o', '°', '.'][Math.floor(Math.random() * 3)];
      b.style.left = (head.c * cw + DIRS[dir][0] * cw) + 'px';
      b.style.top = (head.r * ch - 6) + 'px';
      tank.appendChild(b);
      setTimeout(() => b.remove(), 2600);
    }

    function draw() {
      segs.forEach((s, i) => {
        if (i >= path.length) { s.textContent = ''; return; }
        const p = path[i];
        // Swim wave: sideways offset that grows toward the tail.
        const amp = cfg.wiggle * 2.2 * (i / P.length);
        const off = Math.sin(t * 0.12 - i * 0.55) * amp;
        const [vx, vy] = DIRS[p.d];
        s.textContent = G[P[i]][p.d];
        s.style.transform = `translate(${p.c * cw - vy * off}px, ${p.r * ch + vx * off}px)`;
      });
    }

    function tick(now) {
      const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
      t++;
      const moving = now - lastMove < cfg.fadeDelay;
      alpha += ((moving ? 1 : 0) - alpha) * (moving ? 0.12 : cfg.fadeOut);
      tank.style.opacity = alpha.toFixed(3);

      if (alpha > 0.01) {
        acc += dt * cfg.speed;
        while (acc >= 1) { step(); acc -= 1; }
        draw();
        if (moving && cfg.bubbles > 0 && t % cfg.bubbles === 0) bubble();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    // ---- Tweak panel (only with ?tweak in the URL) ----
    if (tweaking) {
      const panel = document.createElement('aside');
      panel.className = 'tweak';
      panel.setAttribute('aria-label', 'Fish settings');
      const controls = SCHEMA.map(([key, label, min, max, step]) => {
        if (!label) return `<h4>${key}</h4>`;
        if (key === 'color') return `<label><span>${label}</span><input type="color" data-k="color" value="${cfg.color}"><output></output></label>`;
        return `<label><span>${label}</span><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${cfg[key]}"><output>${cfg[key]}</output></label>`;
      }).join('');
      panel.innerHTML = `
        <div class="tweak__head"><b>Fish</b><button type="button" data-act="min" aria-expanded="true">–</button></div>
        <div class="tweak__body">
          <p class="tweak__hint">Move the mouse over the page to see changes.</p>
          ${controls}
          <div class="tweak__btns">
            <button type="button" data-act="copy">Copy settings</button>
            <button type="button" data-act="reset">Reset</button>
          </div>
        </div>`;
      document.body.appendChild(panel);

      const save = () => { try { localStorage.setItem('fishcfg', JSON.stringify(cfg)); } catch (e) {} };
      const rebuildKeys = ['tail', 'body', 'size', 'color', 'opacity'];
      panel.addEventListener('input', e => {
        const el = e.target, k = el.dataset.k;
        if (!k) return;
        cfg[k] = k === 'color' ? el.value : Number(el.value);
        if (k !== 'color') el.nextElementSibling.textContent = el.value;
        if (rebuildKeys.includes(k)) layout();
        lastMove = performance.now();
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
