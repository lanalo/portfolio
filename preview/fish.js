// Snake-style ASCII fish. It never stops and never flips round: the nose
// leads, the body follows the exact path, and it steers smoothly toward
// the cursor at any angle. Fades out when the pointer stops.
// Add ?tweak to the URL to open a panel for tuning it.
{
  const DEFAULTS = {
    tail: 13,         // tail stalk length (characters)
    body: 1,          // body size (scales)
    size: 16,         // font size, px
    opacity: 0.63,    // brightness
    speed: 160,       // cruising speed, px per second
    chase: 2.5,       // extra speed when the cursor is far away
    turn: 7,          // how sharply it can turn (radians per second)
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
    ['speed', 'Speed', 40, 600, 5],
    ['chase', 'Catch-up boost', 0, 6, 0.1],
    ['turn', 'Turning', 1, 20, 0.5],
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
      const saved = JSON.parse(localStorage.getItem('fishcfg2') || '{}');
      for (const k in DEFAULTS) if (k in saved) cfg[k] = saved[k];
    } catch (e) {}
  }

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const tank = document.createElement('div');
    tank.className = 'tank';
    tank.setAttribute('aria-hidden', 'true');
    document.body.prepend(tank);

    // Glyphs drawn facing right, then rotated to follow the path.
    const G = { nose: '>', eye: 'o', scale: '(', stalk: '-', fin1: '<', fin2: '>' };
    const parts = () => {
      const p = ['nose', 'eye'];
      for (let i = 0; i < cfg.body * 2 + 1; i++) p.push('scale');
      for (let i = 0; i < cfg.tail; i++) p.push('stalk');
      p.push('fin1', 'fin2');
      return p;
    };

    // Character size, scaled down on narrow screens.
    const size = () => Math.min(cfg.size, Math.max(9, innerWidth / 34));
    let gap = 10;

    let segs = [], P = [];
    function layout() {
      gap = size() * 0.62;
      P = parts();
      segs.forEach(s => s.remove());
      segs = P.map(ch => {
        const s = document.createElement('span');
        s.className = 'seg';
        s.textContent = G[ch];
        tank.appendChild(s);
        return s;
      });
      tank.style.setProperty('--fish-size', size() + 'px');
      tank.style.setProperty('--fish-color', cfg.color);
      tank.style.setProperty('--fish-alpha', cfg.opacity);
    }
    layout();
    addEventListener('resize', layout);

    // Head position and heading. The trail is the path the nose has
    // taken, newest point first; the body is laid out along it.
    let x = innerWidth * 0.3, y = innerHeight * 0.5, a = 0;
    let trail = [];
    for (let i = 0; i < 200; i++) trail.push({ x: x - i * 2, y });
    let tx = x + 200, ty = y;
    let lastMove = -1e9, alpha = 0, prev = performance.now(), t = 0;

    addEventListener('pointermove', e => {
      if (e.target.closest && e.target.closest('.tweak')) return;
      tx = e.clientX; ty = e.clientY;
      lastMove = performance.now();
    }, { passive: true });

    function move(dt) {
      const dx = tx - x, dy = ty - y, dist = Math.hypot(dx, dy);
      // Turn toward the cursor, limited by the turning rate. Never reverses on the spot.
      let diff = Math.atan2(dy, dx) - a;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const maxTurn = cfg.turn * dt;
      a += Math.max(-maxTurn, Math.min(maxTurn, diff));
      // Always swimming; faster when the cursor is far away.
      const v = cfg.speed * (1 + cfg.chase * Math.min(dist, 500) / 500);
      x += Math.cos(a) * v * dt;
      y += Math.sin(a) * v * dt;
      trail.unshift({ x, y });
      // Keep just enough path for the body.
      const need = P.length * gap + 40;
      let len = 0;
      for (let i = 1; i < trail.length; i++) {
        len += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
        if (len > need) { trail.length = i + 1; break; }
      }
    }

    function bubble() {
      const b = document.createElement('span');
      b.className = 'bubble';
      b.textContent = ['o', '°', '.'][Math.floor(Math.random() * 3)];
      b.style.left = (x + Math.cos(a) * gap) + 'px';
      b.style.top = (y + Math.sin(a) * gap - 6) + 'px';
      tank.appendChild(b);
      setTimeout(() => b.remove(), 2600);
    }

    function draw() {
      // Walk along the trail, dropping one character every `gap` px.
      let i = 0, j = 0, walked = 0;
      let px = trail[0].x, py = trail[0].y;
      const half = size() / 2;
      for (const s of segs) {
        const want = i * gap;
        while (j < trail.length - 1) {
          const nx = trail[j + 1].x, ny = trail[j + 1].y;
          const d = Math.hypot(nx - px, ny - py);
          if (walked + d >= want) {
            const f = d ? (want - walked) / d : 0;
            px += (nx - px) * f; py += (ny - py) * f;
            walked = want;
            break;
          }
          walked += d; px = nx; py = ny; j++;
        }
        // Direction of the body at this point (toward the head).
        const ref = trail[Math.max(0, j - 2)];
        let ang = i === 0 ? a : Math.atan2(ref.y - py, ref.x - px);
        if (!isFinite(ang)) ang = a;
        // Swim wave: sideways offset that grows toward the tail.
        const amp = cfg.wiggle * 2.2 * (i / P.length);
        const off = Math.sin(t * 0.12 - i * 0.55) * amp;
        const ox = -Math.sin(ang) * off, oy = Math.cos(ang) * off;
        s.style.transform = `translate(${px + ox - half * 0.62}px, ${py + oy - half}px) rotate(${ang}rad)`;
        i++;
      }
    }

    function tick(now) {
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      t++;
      const moving = now - lastMove < cfg.fadeDelay;
      alpha += ((moving ? 1 : 0) - alpha) * (moving ? 0.12 : cfg.fadeOut);
      tank.style.opacity = alpha.toFixed(3);

      if (alpha > 0.01) {
        move(dt);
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

      const save = () => { try { localStorage.setItem('fishcfg2', JSON.stringify(cfg)); } catch (e) {} };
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
