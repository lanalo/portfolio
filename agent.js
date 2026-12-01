// Human / Agent toggle. Agent view shows llms.txt as plain markdown.
{
  const main = document.querySelector('main');
  const agent = document.getElementById('agent');
  const pre = agent.querySelector('pre');
  const btns = document.querySelectorAll('.toggle button');
  const copy = document.getElementById('copy-md');
  let loaded = false;

  async function load() {
    if (loaded) return;
    try {
      const res = await fetch('llms.txt');
      if (!res.ok) throw new Error(res.status);
      pre.textContent = await res.text();
      loaded = true;
    } catch (e) {
      pre.textContent = 'Could not load llms.txt. Open it directly: ' + new URL('llms.txt', location.href).href;
    }
  }

  // Full-screen agent view. It opens and closes with a circular wipe that
  // starts from the switch.
  let closeTimer;
  function origin() {
    const t = document.querySelector('.toggle');
    if (!t) return;
    const r = t.getBoundingClientRect();
    agent.style.setProperty('--ox', (r.left + r.width / 2) + 'px');
    agent.style.setProperty('--oy', (r.top + r.height / 2) + 'px');
  }
  function set(next, instant) {
    mode = next;
    const isAgent = mode === 'agent';
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    origin();
    clearTimeout(closeTimer);
    if (isAgent) {
      load();
      agent.hidden = false;
      document.body.classList.add('agent-mode');
      main.setAttribute('aria-hidden', 'true');
      if (instant) agent.classList.add('is-open');
      else requestAnimationFrame(() => requestAnimationFrame(() => agent.classList.add('is-open')));
      agent.scrollTop = 0;
    } else {
      agent.classList.remove('is-open');
      document.body.classList.remove('agent-mode');
      main.removeAttribute('aria-hidden');
      closeTimer = setTimeout(() => { agent.hidden = true; }, instant ? 0 : 700);
    }
    try { localStorage.setItem('view', mode); } catch (e) {}
    if (isAgent && location.hash !== '#agents') history.replaceState(null, '', location.pathname + location.search + '#agents');
    if (!isAgent && location.hash === '#agents') history.replaceState(null, '', location.pathname + location.search);
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'agent') set('human'); });

  // A click anywhere on the switch flips it, whichever side you hit.
  let mode = 'human';
  const flip = () => set(mode === 'agent' ? 'human' : 'agent');
  document.querySelectorAll('.toggle').forEach(t => {
    t.style.cursor = 'pointer';
    t.addEventListener('click', flip);
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent);
      copy.textContent = 'Copied';
    } catch (e) {
      copy.textContent = 'Select and copy';
    }
    setTimeout(() => (copy.textContent = 'Copy markdown'), 1600);
  });

  let start = 'human';
  if (location.hash === '#agents') start = 'agent';
  else { try { if (localStorage.getItem('view') === 'agent') start = 'agent'; } catch (e) {} }
  set(start, true);

  // Mascot blinks every few seconds.
  const eye = document.querySelector('.mascot__eye');
  if (eye && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const blink = () => {
      eye.textContent = '-';
      setTimeout(() => { eye.textContent = '°'; }, 160);
      setTimeout(blink, 2500 + Math.random() * 3500);
    };
    setTimeout(blink, 2000);
  }

  // Selfie flipbook: flicks through snapshots, each landing at a slight tilt.
  // Faster on hover; click to shuffle. Still under reduced motion.
  const flipEl = document.querySelector('.flip');
  if (flipEl) {
    const img = flipEl.querySelector('img');
    // 22 stills (selfies and working photos); the last one is a Live Photo
    // played as a short frame sequence before the flipbook moves on.
    const N = 22, LIVE = N - 1, LIVE_FRAMES = 13;
    const srcs = Array.from({ length: N }, (_, i) => `assets/selfies/${String(i + 1).padStart(2, '0')}.jpg?v=2`);
    const live = Array.from({ length: LIVE_FRAMES }, (_, i) => `assets/selfies/live/${String(i + 1).padStart(2, '0')}.jpg?v=2`);
    srcs.concat(live).forEach(s => { const p = new Image(); p.src = s; });
    let k = 0, fast = false, timer;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = () => {
      k = (k + 1) % N;
      img.src = srcs[k];
      img.style.transform = `rotate(${(Math.random() * 8 - 4).toFixed(1)}deg) translateY(${fast ? -2 : 0}px)`;
    };
    const playLive = (done) => {
      let f = 0;
      const step = () => { img.src = live[f]; f++; if (f < LIVE_FRAMES) timer = setTimeout(step, 90); else timer = setTimeout(done, 500); };
      step();
    };
    const loop = () => {
      show();
      if (k === LIVE && !still) { playLive(loop); return; }
      timer = setTimeout(loop, fast ? 110 : 650);
    };
    if (!still) timer = setTimeout(loop, 650);
    flipEl.addEventListener('pointerenter', () => { fast = true; clearTimeout(timer); if (!still) loop(); });
    flipEl.addEventListener('pointerleave', () => { fast = false; });
    flipEl.addEventListener('click', () => { clearTimeout(timer); k = Math.floor(Math.random() * N) - 1; if (still) show(); else loop(); });
  }

  // Gradient Studies card: shows the real tool (same origin), scaled to fit.
  // Its sliders are driven slowly so the gradient morphs while the controls
  // visibly move; now and then it rolls a new composition with the app's own
  // crossfade. The app saves to localStorage, so that is restored each time.
  const gsFrame = document.querySelector('.wc__live');
  if (gsFrame) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const VW = 1200, VH = 900;
    const fit = () => { const w = gsFrame.parentElement.clientWidth; gsFrame.style.transform = `scale(${w / VW})`; };
    gsFrame.style.width = VW + 'px'; gsFrame.style.height = VH + 'px';
    fit(); new ResizeObserver(fit).observe(gsFrame.parentElement);
    let tries = 0, started = false;
    const tryStart = () => {
      if (started) return;
      let doc;
      try { doc = gsFrame.contentDocument; } catch (e) { return; }
      const cv = doc && doc.readyState !== 'loading' && doc.getElementById('cv');
      if (!cv || !doc.getElementById('k-rotate')) { if (++tries < 60) setTimeout(tryStart, 250); return; }
      started = true;
      gsFrame.classList.add('is-live');
      if (still) return;
      const win = gsFrame.contentWindow, ls = win.localStorage, snap = {};
      try { for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k.startsWith('bloom-field')) snap[k] = ls.getItem(k); } } catch (e) {}
      const restore = () => {
        try {
          for (let i = ls.length - 1; i >= 0; i--) { const k = ls.key(i); if (k.startsWith('bloom-field') && !(k in snap)) ls.removeItem(k); }
          for (const k in snap) ls.setItem(k, snap[k]);
        } catch (e) {}
      };
      // knob id, swing either side of its current value
      const KNOBS = [['k-rotate', 35], ['k-x', 14], ['k-y', 10], ['k-hue', 25], ['k-reach', 15]];
      const els = KNOBS.map(([id, sw]) => { const el = doc.getElementById(id); return el && { el, sw, base: +el.value, min: +el.min, max: +el.max, ph: Math.random() * 6 }; }).filter(Boolean);
      const rebase = () => els.forEach(k => { k.base = +k.el.value; });
      let visible = true, t = 0, last = 0, acc = 0, sinceRoll = 0;
      new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(gsFrame);
      const tick = now => {
        const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
        if (visible && !document.hidden) {
          t += dt; acc += dt; sinceRoll += dt;
          if (acc > 0.08) {
            acc = 0;
            els.forEach((k, i) => {
              const v = Math.max(k.min, Math.min(k.max, Math.round(k.base + k.sw * Math.sin(t * (0.22 + i * 0.07) + k.ph))));
              if (+k.el.value !== v) { k.el.value = v; k.el.dispatchEvent(new win.Event('input', { bubbles: true })); }
            });
          }
          if (sinceRoll > 11) {
            sinceRoll = 0;
            cv.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            setTimeout(() => { rebase(); restore(); }, 300);
          }
          if (Math.floor(t) % 3 === 0 && acc === 0) restore();
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    gsFrame.addEventListener('load', () => { tries = 0; tryStart(); });
    tryStart();
  }

  // Location hover: coordinates scramble and settle; a small dotted globe
  // spins to Belgrade with a pulsing pin, plus the local time there.
  const loc = document.querySelector('.loc');
  if (loc && loc.querySelector('.loc__globe')) {
    const coords = loc.querySelector('.loc__coords');
    const timeEl = loc.querySelector('.loc__time');
    const cv = loc.querySelector('.loc__globe');
    const g = cv.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = 160 * dpr; cv.height = 160 * dpr; g.scale(dpr, dpr);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const LAT = 44.81, LON = 20.46, R = 70, C = 80, rad = Math.PI / 180;
    let raf = 0, t0 = 0, scrambleTimer = 0;

    const fmtTime = () => {
      try {
        return 'Belgrade · ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Belgrade', hour: '2-digit', minute: '2-digit' }).format(new Date()) + ' local time';
      } catch (e) { return 'Belgrade, Serbia'; }
    };
    // Orthographic projection centred on (lat0, lon0).
    function proj(lat, lon, lat0, lon0) {
      const f = lat * rad, l = (lon - lon0) * rad, f0 = lat0 * rad;
      const cosc = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l);
      if (cosc < 0) return null; // far side
      return [C + R * Math.cos(f) * Math.sin(l), C - R * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l)), cosc];
    }
    function frame(now) {
      if (!t0) t0 = now;
      const t = (now - t0) / 1000;
      // Spin in from 90° away and ease onto Belgrade.
      const k = still ? 1 : Math.min(1, t / 1.4), ease = 1 - Math.pow(1 - k, 3);
      const lon0 = LON - 90 * (1 - ease) + (k >= 1 && !still ? Math.sin(t * 0.6) * 6 : 0);
      const lat0 = LAT * ease + 10 * (1 - ease);
      g.clearRect(0, 0, 160, 160);
      g.fillStyle = 'rgba(118,84,196,.08)'; g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.fill();
      // dotted graticule
      for (let lat = -80; lat <= 80; lat += 10) for (let lon = -180; lon < 180; lon += 6) {
        const p = proj(lat, lon, lat0, lon0); if (!p) continue;
        g.fillStyle = `rgba(0,0,0,${0.12 + 0.5 * p[2]})`; g.fillRect(p[0], p[1], 1.2, 1.2);
      }
      for (let lon = -180; lon < 180; lon += 15) for (let lat = -84; lat <= 84; lat += 4) {
        const p = proj(lat, lon, lat0, lon0); if (!p) continue;
        g.fillStyle = `rgba(0,0,0,${0.08 + 0.35 * p[2]})`; g.fillRect(p[0], p[1], 1, 1);
      }
      // Belgrade pin with a pulse
      const b = proj(LAT, LON, lat0, lon0);
      if (b) {
        const pulse = still ? 0 : (t % 1.4) / 1.4;
        g.strokeStyle = `rgba(118,84,196,${1 - pulse})`; g.lineWidth = 1.5;
        g.beginPath(); g.arc(b[0], b[1], 4 + pulse * 14, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#7654c4'; g.beginPath(); g.arc(b[0], b[1], 3.5, 0, Math.PI * 2); g.fill();
      }
      timeEl.textContent = fmtTime();
      raf = requestAnimationFrame(frame);
    }
    function scramble() {
      const target = coords.dataset.text, digits = '0123456789';
      let n = 0;
      clearInterval(scrambleTimer);
      if (still) { coords.textContent = target; return; }
      scrambleTimer = setInterval(() => {
        n++;
        coords.textContent = [...target].map((ch, i) => /\d/.test(ch) && i >= n / 2 ? digits[(Math.random() * 10) | 0] : ch).join('');
        if (n / 2 > target.length) { clearInterval(scrambleTimer); coords.textContent = target; }
      }, 30);
    }
    const open = () => { t0 = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); scramble(); };
    const close = () => { cancelAnimationFrame(raf); };
    loc.addEventListener('pointerenter', open);
    loc.addEventListener('pointerleave', close);
    loc.addEventListener('focus', open);
    loc.addEventListener('blur', close);
  }

  // Tiny always-on globe next to "Based in Belgrade" (bottom-right corner).
  const mini = document.querySelector('.loc__mini');
  if (mini) {
    const m = mini.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1), S = 18, r = 8, c = 9, rad = Math.PI / 180;
    mini.width = S * dpr; mini.height = S * dpr; m.scale(dpr, dpr);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const LAT = 44.81, LON = 20.46;
    const pr = (lat, lon, lon0) => {
      const f = lat * rad, l = (lon - lon0) * rad, f0 = 25 * rad;
      const cosc = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l);
      if (cosc < 0) return null;
      return [c + r * Math.cos(f) * Math.sin(l), c - r * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l))];
    };
    let last = 0;
    const draw = now => {
      if (now - last > 50 || still) {
        last = now;
        const t = now / 1000, lon0 = still ? LON : LON + ((t * 30) % 360) - 180;
        m.clearRect(0, 0, S, S);
        m.strokeStyle = 'rgba(0,0,0,.55)'; m.lineWidth = 1;
        m.beginPath(); m.arc(c, c, r, 0, Math.PI * 2); m.stroke();
        m.fillStyle = 'rgba(0,0,0,.45)';
        for (let lat = -60; lat <= 60; lat += 30) for (let lon = -180; lon < 180; lon += 20) {
          const q = pr(lat, lon, lon0); if (q) m.fillRect(q[0] - .4, q[1] - .4, .8, .8);
        }
        const b = pr(LAT, LON, lon0);
        if (b) {
          const pulse = still ? 0 : (t % 1.2) / 1.2;
          m.fillStyle = `rgba(118,84,196,${1 - pulse * .6})`;
          m.beginPath(); m.arc(b[0], b[1], 1.6 + pulse * 1.6, 0, Math.PI * 2); m.fill();
        }
      }
      if (!still) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
}
