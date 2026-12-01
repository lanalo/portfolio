// Glowing haze trail. A soft line of light follows the pointer and fades
// away behind it, so only the most recent stretch of movement is visible.
// Add ?tweak to the URL for a panel to tune it.
{
  const DEFAULTS = {
    color: '#7654c4',  // haze colour
    core: '#ffffff',   // bright centre of the line
    width: 3,          // core line width, px
    glow: 26,          // haze width, px
    blur: 14,          // haze softness, px
    length: 450,       // how long the trail lasts, ms
    lag: 0.12,         // how loosely the trail follows (lower = further behind)
    haze: 0.55         // haze strength
  };
  const SCHEMA = [
    ['h', 'Look'],
    ['col', 'color', 'Haze colour'],
    ['col', 'core', 'Core colour'],
    ['rng', 'width', 'Core width', [0, 10, 0.5]],
    ['rng', 'glow', 'Haze width', [4, 80, 1]],
    ['rng', 'blur', 'Softness', [0, 40, 1]],
    ['rng', 'haze', 'Haze strength', [0.05, 1, 0.05]],
    ['h', 'Trail'],
    ['rng', 'length', 'Trail length (ms)', [100, 2000, 25]],
    ['rng', 'lag', 'Follow tightness', [0.03, 0.5, 0.01]]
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
      const saved = JSON.parse(localStorage.getItem('glowcfg') || '{}');
      for (const k in DEFAULTS) if (k in saved) cfg[k] = saved[k];
    } catch (e) {}
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'glow';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  let dpr = 1;
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  addEventListener('resize', size);

  // The trail follows a point that chases the pointer, so it trails
  // behind the cursor like a tail instead of sitting under it.
  const pts = [];
  let tx = null, ty = null, fx = null, fy = null;
  addEventListener('pointermove', e => {
    if (e.target.closest && e.target.closest('.tweak, .agent')) { tx = null; return; }
    tx = e.clientX; ty = e.clientY;
    if (fx === null) { fx = tx; fy = ty; }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { tx = null; });
  function follow(now) {
    if (tx === null || fx === null) return;
    const dx = tx - fx, dy = ty - fy;
    if (Math.hypot(dx, dy) < 0.4) return;
    fx += dx * cfg.lag; fy += dy * cfg.lag;
    pts.push({ x: fx, y: fy, t: now });
    if (pts.length > 400) pts.shift();
  }

  // Draw the trail as short segments that get thinner and fainter with age.
  function stroke(now, width, alpha, colour) {
    ctx.strokeStyle = colour;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const life = 1 - (now - b.t) / cfg.length;   // 1 = new, 0 = gone
      if (life <= 0) continue;
      ctx.globalAlpha = alpha * life * life;
      ctx.lineWidth = Math.max(0.5, width * (0.35 + 0.65 * life));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  let drawn = false;
  function tick(now) {
    follow(now);
    while (pts.length && now - pts[0].t > cfg.length) pts.shift();
    if (pts.length > 1) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // 1. wide soft haze
      ctx.filter = cfg.blur ? `blur(${cfg.blur}px)` : 'none';
      stroke(now, cfg.glow, cfg.haze, cfg.color);
      // 2. tighter glow
      ctx.filter = cfg.blur ? `blur(${Math.max(1, cfg.blur / 3)}px)` : 'none';
      stroke(now, cfg.glow / 3, Math.min(1, cfg.haze * 1.4), cfg.color);
      // 3. bright core
      ctx.filter = 'none';
      if (cfg.width > 0) stroke(now, cfg.width, 0.9, cfg.core);
      ctx.globalAlpha = 1;
      drawn = true;
    } else if (drawn) {
      ctx.clearRect(0, 0, innerWidth, innerHeight); drawn = false;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---- Tweak panel ----
  if (tweaking) {
    const panel = document.createElement('aside');
    panel.className = 'tweak';
    panel.setAttribute('aria-label', 'Glow trail settings');
    const controls = () => SCHEMA.map(([type, key, label, extra]) => {
      if (type === 'h') return `<h4>${key}</h4>`;
      if (type === 'col') return `<label><span>${label}</span><input type="color" data-k="${key}" value="${cfg[key]}"><output></output></label>`;
      const [min, max, step] = extra;
      return `<label><span>${label}</span><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${cfg[key]}"><output>${cfg[key]}</output></label>`;
    }).join('');
    panel.innerHTML = `
      <div class="tweak__head"><b>Glow trail</b><span><button type="button" data-act="min" aria-expanded="true" title="Minimise">–</button><button type="button" data-act="close" title="Turn off tweak mode">×</button></span></div>
      <div class="tweak__body">
        <p class="tweak__hint">Move the mouse over the page to see it.</p>
        <div class="tweak__controls">${controls()}</div>
        <div class="tweak__btns">
          <button type="button" data-act="copy">Copy settings</button>
          <button type="button" data-act="reset">Reset</button>
        </div>
      </div>`;
    document.body.appendChild(panel);
    const save = () => { try { localStorage.setItem('glowcfg', JSON.stringify(cfg)); } catch (e) {} };
    panel.addEventListener('input', e => {
      const el = e.target, k = el.dataset.k;
      if (!k) return;
      if (el.type === 'range') { cfg[k] = Number(el.value); el.nextElementSibling.textContent = el.value; }
      else cfg[k] = el.value;
      save();
    });
    panel.addEventListener('click', async e => {
      const act = e.target.dataset.act;
      if (act === 'min') { const m = panel.classList.toggle('is-min'); e.target.textContent = m ? '+' : '–'; }
      if (act === 'close') { try { localStorage.removeItem('tweakmode'); } catch (err) {} panel.remove(); }
      if (act === 'reset') { cfg = { ...DEFAULTS }; save(); panel.querySelector('.tweak__controls').innerHTML = controls(); }
      if (act === 'copy') {
        const txt = JSON.stringify(cfg, null, 2);
        try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Copied ✓'; }
        catch (err) { prompt('Copy these settings:', txt); }
        setTimeout(() => (e.target.textContent = 'Copy settings'), 1500);
      }
    });
  }
}
