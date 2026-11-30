// Long ASCII fish that follows the pointer, leaves a fading trail,
// and fades away when the pointer stops moving.
// Add ?tweak to the URL to open a panel for tuning it.
{
  const DEFAULTS = {
    tail: 6,          // tail length (characters)
    body: 5,          // body length (rows of scales)
    size: 16,         // font size, px
    opacity: 0.42,    // fish brightness
    follow: 0.06,     // how fast it chases the cursor
    distance: 24,     // gap between fish nose and cursor, px
    trail: 8,         // number of fading copies
    spacing: 4,       // frames between copies
    trailFade: 0.5,   // brightness of the first copy
    wiggle: 0.4,      // up/down bob
    flick: 1,         // tail flick speed
    fadeDelay: 220,   // ms after the mouse stops before fading
    fadeOut: 0.045,   // fade-out speed
    bubbles: 45,      // frames between bubbles (0 = off)
    color: '#f7f7f7'
  };
  const SCHEMA = [
    ['Shape'],
    ['tail', 'Tail length', 1, 24, 1],
    ['body', 'Body length', 1, 12, 1],
    ['size', 'Size', 8, 32, 1],
    ['opacity', 'Brightness', 0.05, 1, 0.01],
    ['color', 'Colour'],
    ['Motion'],
    ['follow', 'Follow speed', 0.01, 0.25, 0.005],
    ['distance', 'Cursor gap', 0, 200, 1],
    ['wiggle', 'Wiggle', 0, 3, 0.05],
    ['flick', 'Tail flick speed', 0, 4, 0.1],
    ['Trail'],
    ['trail', 'Copies', 0, 30, 1],
    ['spacing', 'Spacing', 1, 20, 1],
    ['trailFade', 'Trail brightness', 0, 1, 0.01],
    ['Fade & bubbles'],
    ['fadeDelay', 'Fade delay (ms)', 0, 2000, 10],
    ['fadeOut', 'Fade-out speed', 0.005, 0.3, 0.005],
    ['bubbles', 'Bubble gap (0=off)', 0, 200, 1]
  ];

  const tweaking = /[?&#]tweak\b/.test(location.search + location.hash);
  let cfg = { ...DEFAULTS };
  if (tweaking) { try { Object.assign(cfg, JSON.parse(localStorage.getItem('fishcfg') || '{}')); } catch (e) {} }

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const tank = document.createElement('div');
    tank.className = 'tank';
    tank.setAttribute('aria-hidden', 'true');
    document.body.prepend(tank);

    // ---- Build the fish text from tail + body length ----
    const swap = { '/': '\\', '\\': '/', '(': ')', ')': '(', '{': '}', '}': '{', '<': '>', '>': '<' };
    const mirror = lines => {
      const w = Math.max(...lines.map(l => l.length));
      return lines.map(l => [...l.padEnd(w)].reverse().map(c => swap[c] || c).join(''));
    };
    function build(n, k) {
      const bw = 2 + 2 * k + 5;
      const scales = ') '.repeat(k);
      const in2 = ('  ' + scales).padEnd(bw);
      const in3 = ('  ' + scales).padEnd(bw - 2) + 'o  ';
      const make = (top, mid, bot) => [
        ' '.repeat(n + 4) + '_'.repeat(bw),
        top + ' '.repeat(n + 2) + '/' + in2 + '\\',
        ' ' + mid + '-'.repeat(n) + '{' + in3 + '>',
        bot + ' '.repeat(n + 2) + '\\' + '_'.repeat(bw) + '/'
      ];
      const A = make('\\', '>', '/'), B = make('|', '=', '|');
      return { 1: [A.join('\n'), B.join('\n')], '-1': [mirror(A).join('\n'), mirror(B).join('\n')], w: A[1].length };
    }
    let F = build(cfg.tail, cfg.body);
    // Scale the fish down on narrow screens so it fits.
    const size = () => Math.min(cfg.size, Math.max(8, innerWidth * 0.6 / (F.w * 0.6)));
    const boxW = () => F.w * size() * 0.6;
    const boxH = () => 4 * size() * 1.1;

    let ghosts = [];
    const fish = document.createElement('pre');
    fish.className = 'fish';
    function layout() {
      F = build(cfg.tail, cfg.body);
      ghosts.forEach(g => g.remove());
      ghosts = Array.from({ length: cfg.trail }, (_, i) => {
        const g = document.createElement('pre');
        g.className = 'fish';
        g.style.opacity = String(cfg.trailFade * (1 - (i + 1) / (cfg.trail + 1)));
        tank.insertBefore(g, fish);
        return g;
      });
      tank.style.setProperty('--fish-size', size() + 'px');
      tank.style.setProperty('--fish-color', cfg.color);
      tank.style.setProperty('--fish-alpha', cfg.opacity);
    }
    tank.appendChild(fish);
    layout();
    addEventListener('resize', layout);

    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
    let facing = 1, frame = 0, t = 0, flickAcc = 0, lastMove = -1e9, alpha = 0;
    const hist = [];

    addEventListener('pointermove', e => {
      if (e.target.closest && e.target.closest('.tweak')) return;
      tx = e.clientX; ty = e.clientY;
      lastMove = performance.now();
    }, { passive: true });

    const place = (el, s) => {
      el.textContent = F[s.facing][s.frame];
      el.style.transform = `translate(${s.x - boxW() / 2}px, ${s.y - boxH() / 2}px)`;
    };

    function bubble() {
      const b = document.createElement('span');
      b.className = 'bubble';
      b.textContent = ['o', '°', '.'][Math.floor(Math.random() * 3)];
      b.style.left = (x + facing * (boxW() / 2 + 4)) + 'px';
      b.style.top = (y - 10) + 'px';
      tank.appendChild(b);
      setTimeout(() => b.remove(), 2600);
    }

    function tick(now) {
      t++;
      const moving = now - lastMove < cfg.fadeDelay;
      alpha += ((moving ? 1 : 0) - alpha) * (moving ? 0.12 : cfg.fadeOut);
      tank.style.opacity = alpha.toFixed(3);

      if (alpha > 0.01) {
        const gx = tx - facing * (boxW() / 2 + cfg.distance), gy = ty;
        const dx = gx - x, dy = gy - y;
        x += dx * cfg.follow;
        y += dy * cfg.follow + Math.sin(t / 14) * cfg.wiggle;
        if (dx > 6) facing = 1; else if (dx < -6) facing = -1;
        const speed = Math.hypot(dx, dy);
        flickAcc += cfg.flick * (speed > 60 ? 0.2 : speed > 15 ? 0.1 : 0.05);
        if (flickAcc >= 1) { frame ^= 1; flickAcc = 0; }

        hist.unshift({ x, y, facing, frame });
        const need = cfg.trail * cfg.spacing + 1;
        if (hist.length > need) hist.length = need;
        ghosts.forEach((g, i) => place(g, hist[Math.min((i + 1) * cfg.spacing, hist.length - 1)]));
        place(fish, { x, y, facing, frame });

        if (moving && cfg.bubbles > 0 && t % cfg.bubbles === 0) bubble();
      } else {
        hist.length = 0;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    // ---- Tweak panel (only with ?tweak in the URL) ----
    if (tweaking) {
      const panel = document.createElement('aside');
      panel.className = 'tweak';
      panel.setAttribute('aria-label', 'Fish settings');
      const rows = SCHEMA.map(([key, label, min, max, step]) => {
        if (!label) return `<h4>${key}</h4>`;
        if (key === 'color') return `<label><span>${label}</span><input type="color" data-k="color" value="${cfg.color}"><output></output></label>`;
        return `<label><span>${label}</span><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${cfg[key]}"><output>${cfg[key]}</output></label>`;
      }).join('');
      panel.innerHTML = `
        <div class="tweak__head"><b>Fish</b><button type="button" data-act="min" aria-expanded="true">–</button></div>
        <div class="tweak__body">
          <p class="tweak__hint">Move the mouse over the page to see changes.</p>
          ${rows}
          <div class="tweak__btns">
            <button type="button" data-act="copy">Copy settings</button>
            <button type="button" data-act="reset">Reset</button>
          </div>
        </div>`;
      document.body.appendChild(panel);

      const save = () => { try { localStorage.setItem('fishcfg', JSON.stringify(cfg)); } catch (e) {} };
      const rebuildKeys = ['tail', 'body', 'trail', 'trailFade', 'size', 'color', 'opacity'];
      panel.addEventListener('input', e => {
        const el = e.target, k = el.dataset.k;
        if (!k) return;
        cfg[k] = k === 'color' ? el.value : Number(el.value);
        if (el.nextElementSibling && k !== 'color') el.nextElementSibling.textContent = el.value;
        if (rebuildKeys.includes(k)) layout();
        lastMove = performance.now(); // keep the fish visible while tuning
        save();
      });
      panel.addEventListener('click', async e => {
        const act = e.target.dataset.act;
        if (act === 'min') {
          const open = panel.classList.toggle('is-min');
          e.target.textContent = open ? '+' : '–';
          e.target.setAttribute('aria-expanded', String(!open));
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
