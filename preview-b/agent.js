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
    const N = 19, srcs = Array.from({ length: N }, (_, i) => `assets/selfies/${String(i + 1).padStart(2, '0')}.jpg`);
    srcs.forEach(s => { const p = new Image(); p.src = s; });
    let k = 0, fast = false, timer;
    const show = () => {
      k = (k + 1) % N;
      img.src = srcs[k];
      img.style.transform = `rotate(${(Math.random() * 8 - 4).toFixed(1)}deg) translateY(${fast ? -2 : 0}px)`;
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = () => { show(); timer = setTimeout(loop, fast ? 110 : 650); };
    if (!still) timer = setTimeout(loop, 650);
    flipEl.addEventListener('pointerenter', () => { fast = true; clearTimeout(timer); if (!still) loop(); });
    flipEl.addEventListener('pointerleave', () => { fast = false; });
    flipEl.addEventListener('click', () => { k = Math.floor(Math.random() * N) - 1; show(); });
  }
}
