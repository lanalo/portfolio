// Snake-style ASCII fish. The nose leads and the body follows the exact
// path, steering smoothly toward the cursor at any angle. It grows longer
// (more symbols) when the mouse moves fast and dissolves as the mouse slows.
// Add ?tweak to the URL to open a panel for tuning it.
{
  const DEFAULTS = {
    tail: 13,         // tail stalk length (characters)
    body: 1,          // body size (scales)
    size: 16,         // font size at rest, px
    opacity: 0.63,    // brightness
    speed: 160,       // cruising speed, px per second
    chase: 2.5,       // extra speed when the cursor is far away
    turn: 7,          // how sharply it can turn (radians per second)
    wiggle: 1.45,     // side-to-side swim wave
    growTail: 20,     // extra tail symbols at full mouse speed
    growBody: 3,      // extra scales at full mouse speed
    fullAt: 900,      // mouse speed (px/s) for full length and full visibility
    dissolve: 0.08,   // how quickly it dissolves / reappears
    bubbles: 131,     // frames between bubbles (0 = off)
    color: '#f7f7f7'
  };
  const SCHEMA = [
    ['Shape'],
    ['tail', 'Tail length', 0, 40, 1],
    ['body', 'Body length', 0, 10, 1],
    ['size', 'Size at rest', 8, 32, 1],
    ['opacity', 'Brightness', 0.05, 1, 0.01],
    ['color', 'Colour'],
    ['Motion'],
    ['speed', 'Speed', 40, 600, 5],
    ['chase', 'Catch-up boost', 0, 6, 0.1],
    ['turn', 'Turning', 1, 20, 0.5],
    ['wiggle', 'Swim wave', 0, 4, 0.05],
    ['Mouse speed'],
    ['growTail', 'Extra tail when fast', 0, 60, 1],
    ['growBody', 'Extra body when fast', 0, 12, 1],
    ['fullAt', 'Full at (px/s)', 100, 3000, 50],
    ['dissolve', 'Dissolve speed', 0.01, 0.4, 0.005],
    ['Bubbles'],
    ['bubbles', 'Bubble gap (0=off)', 0, 300, 1]
  ];

  const tweaking = /[?&#]tweak\b/.test(location.search + location.hash);
  let cfg = { ...DEFAULTS };
  if (tweaking) {
    try {
      const saved = JSON.parse(localStorage.getItem('fishcfg4') || '{}');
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
    // The fish's symbols. g (0..1) adds extra body and tail when the mouse is fast.
    const parts = (g = 0) => {
      const p = ['nose', 'eye'];
      const nb = cfg.body * 2 + 1 + Math.round(cfg.growBody * g);
      const nt = cfg.tail + Math.round(cfg.growTail * g);
      for (let i = 0; i < nb; i++) p.push('scale');
      for (let i = 0; i < nt; i++) p.push('stalk');
      p.push('fin1', 'fin2');
      return p;
    };

    // Character size at rest, scaled down on narrow screens.
    const size = () => Math.min(cfg.size, Math.max(9, innerWidth / 34));
    let gap = 10;

    let segs = [], P = [], th = [];
    function layout() {
      gap = size() * 0.62;
      const MAX = parts(1);
      P = parts(0);
      segs.forEach(s => s.remove());
      segs = MAX.map(() => {
        const s = document.createElement('span');
        s.className = 'seg';
        tank.appendChild(s);
        return s;
      });
      // Each character dissolves at its own moment; the tail goes first.
      th = MAX.map((_, i) => 0.1 + 0.55 * (i / MAX.length) + Math.random() * 0.3);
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
    let px0 = null, py0 = null, pt0 = 0;
    let mouseV = 0;           // smoothed mouse speed, px/s
    let vis = 0, grow = 0;    // 0..1 visibility, 0..1 extra length
    let prev = performance.now(), t = 0;

    addEventListener('pointermove', e => {
      if (e.target.closest && e.target.closest('.tweak')) return;
      const now = performance.now();
      if (px0 !== null) {
        const dt = Math.max(8, now - pt0) / 1000;
        const inst = Math.hypot(e.clientX - px0, e.clientY - py0) / dt;
        mouseV = Math.max(mouseV, mouseV * 0.6 + inst * 0.4);
      }
      px0 = e.clientX; py0 = e.clientY; pt0 = now;
      tx = e.clientX; ty = e.clientY;
    }, { passive: true });

    function move(dt) {
      const dx = tx - x, dy = ty - y, dist = Math.hypot(dx, dy);
      // Steer toward the cursor; once close, glide straight through
      // instead of circling round it.
      if (dist > 70) {
        let diff = Math.atan2(dy, dx) - a;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const maxTurn = cfg.turn * dt;
        a += Math.max(-maxTurn, Math.min(maxTurn, diff));
      }
      const v = cfg.speed * (1 + cfg.chase * Math.min(dist, 500) / 500) * (0.4 + 0.6 * vis);
      x += Math.cos(a) * v * dt;
      y += Math.sin(a) * v * dt;
      trail.unshift({ x, y });
      const need = segs.length * gap + 40;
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

    const DUST = ['.', '·', ':', "'"];
    function draw() {
      const g = gap;
      let i = 0, j = 0, walked = 0;
      let px = trail[0].x, py = trail[0].y;
      const half = size() / 2;
      for (const s of segs) {
        if (i >= P.length) { if (s.style.opacity !== '0') s.style.opacity = '0'; i++; continue; }
        const want = i * g;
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
        const ref = trail[Math.max(0, j - 2)];
        let ang = i === 0 ? a : Math.atan2(ref.y - py, ref.x - px);
        if (!isFinite(ang)) ang = a;
        const amp = cfg.wiggle * 2.2 * (i / P.length);
        const off = Math.sin(t * 0.12 - i * 0.55) * amp;
        let ox = -Math.sin(ang) * off, oy = Math.cos(ang) * off;

        // Dissolve: solid above its threshold, dust just below, gone after.
        const k = (vis - th[i]) / 0.18;
        let op, ch = G[P[i]];
        if (k >= 1) op = 1;
        else if (k > 0) { op = k; }
        else if (k > -1) {
          op = (1 + k) * 0.6;
          ch = DUST[(i + (t >> 3)) % DUST.length];
          const drift = (1 - (1 + k)) * 6; // dust drifts upward as it fades
          oy -= drift; ox += Math.sin(i * 1.7) * drift * 0.5;
        } else op = 0;
        if (s.textContent !== ch) s.textContent = ch;
        s.style.opacity = op.toFixed(3);
        s.style.transform = `translate(${px + ox - half * 0.62}px, ${py + oy - half}px) rotate(${ang}rad)`;
        i++;
      }
    }

    function tick(now) {
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      t++;
      mouseV *= Math.pow(0.02, dt);                  // mouse speed decays when it slows
      const m = Math.min(1, mouseV / cfg.fullAt);    // 0 = still, 1 = fast
      vis += (Math.min(1, m * 1.6) - vis) * cfg.dissolve;
      // Grow longer when fast, shrink back when slow. Fins stay at the end.
      grow += (m - grow) * 0.08;
      const nextP = parts(grow);
      if (nextP.length !== P.length) P = nextP;
      tank.style.opacity = vis > 0.005 ? '1' : '0';

      if (vis > 0.005) {
        move(dt);
        draw();
        if (m > 0.2 && cfg.bubbles > 0 && t % cfg.bubbles === 0) bubble();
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

      const save = () => { try { localStorage.setItem('fishcfg4', JSON.stringify(cfg)); } catch (e) {} };
      const rebuildKeys = ['tail', 'body', 'size', 'color', 'opacity', 'growTail', 'growBody'];
      const nudge = () => { mouseV = cfg.fullAt; };
      panel.addEventListener('input', e => {
        const el = e.target, k = el.dataset.k;
        if (!k) return;
        cfg[k] = k === 'color' ? el.value : Number(el.value);
        if (k !== 'color') el.nextElementSibling.textContent = el.value;
        if (rebuildKeys.includes(k)) layout();
        nudge();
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
