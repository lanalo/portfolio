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

  function set(next) {
    mode = next;
    const isAgent = mode === 'agent';
    main.hidden = isAgent;
    agent.hidden = !isAgent;
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    if (isAgent) load();
    try { localStorage.setItem('view', mode); } catch (e) {}
    if (isAgent && location.hash !== '#agents') history.replaceState(null, '', '#agents');
    if (!isAgent && location.hash === '#agents') history.replaceState(null, '', location.pathname);
    window.scrollTo(0, 0);
  }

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
  set(start);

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
}
