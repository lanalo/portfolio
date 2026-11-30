// Long ASCII fish that follows the pointer, leaves a fading trail,
// and fades away when the pointer stops moving.
{
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const tank = document.createElement('div');
    tank.className = 'tank';
    tank.setAttribute('aria-hidden', 'true');
    document.body.prepend(tank);

    // Right-facing frames (tail flicks between them). Left is mirrored.
    const R = [
      [
        '     _______________ ',
        '\\   /  ) ) ) )      \\',
        ' >-{  ) ) ) )    o  >',
        '/   \\_______________/'
      ],
      [
        '     _______________ ',
        '|   /  ) ) ) )      \\',
        ' =-{  ) ) ) )    o  >',
        '|   \\_______________/'
      ]
    ];
    const swap = { '/': '\\', '\\': '/', '(': ')', ')': '(', '{': '}', '}': '{', '<': '>', '>': '<' };
    const mirror = lines => {
      const w = Math.max(...lines.map(l => l.length));
      return lines.map(l => [...l.padEnd(w)].reverse().map(c => swap[c] || c).join(''));
    };
    const FRAMES = {
      1: R.map(f => f.join('\n')),
      '-1': R.map(f => mirror(f).join('\n'))
    };
    const W = 21 * 9.6, H = 4 * 17.6; // approx. glyph box at 16px mono

    const GHOSTS = 5, GAP = 5;
    const ghosts = Array.from({ length: GHOSTS }, (_, i) => {
      const g = document.createElement('pre');
      g.className = 'fish fish--ghost';
      g.style.opacity = String(0.5 * (1 - (i + 1) / (GHOSTS + 1)));
      tank.appendChild(g);
      return g;
    });
    const fish = document.createElement('pre');
    fish.className = 'fish';
    tank.appendChild(fish);

    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
    let facing = 1, frame = 0, t = 0, lastMove = -1e9, alpha = 0;
    const hist = [];

    addEventListener('pointermove', e => {
      tx = e.clientX; ty = e.clientY;
      lastMove = performance.now();
    }, { passive: true });

    const place = (el, s) => {
      el.textContent = FRAMES[s.facing][s.frame];
      el.style.transform = `translate(${s.x - W / 2}px, ${s.y - H / 2}px)`;
    };

    function bubble() {
      const b = document.createElement('span');
      b.className = 'bubble';
      b.textContent = ['o', '°', '.'][Math.floor(Math.random() * 3)];
      b.style.left = (x + facing * (W / 2 + 4)) + 'px';
      b.style.top = (y - 10) + 'px';
      tank.appendChild(b);
      setTimeout(() => b.remove(), 2600);
    }

    function tick(now) {
      t++;
      const moving = now - lastMove < 220;

      // Fade in fast while the pointer moves, fade out gently once it stops.
      alpha += ((moving ? 1 : 0) - alpha) * (moving ? 0.12 : 0.045);
      tank.style.opacity = alpha.toFixed(3);

      if (alpha > 0.01) {
        // Swim to a spot just behind the cursor, so it never covers it.
        const gx = tx - facing * (W / 2 + 24), gy = ty;
        const dx = gx - x, dy = gy - y;
        x += dx * 0.06;
        y += dy * 0.06 + Math.sin(t / 14) * 0.4;
        if (dx > 6) facing = 1; else if (dx < -6) facing = -1;
        const speed = Math.hypot(dx, dy);
        if (t % (speed > 60 ? 5 : speed > 15 ? 10 : 20) === 0) frame ^= 1;

        hist.unshift({ x, y, facing, frame });
        if (hist.length > GHOSTS * GAP + 1) hist.pop();
        ghosts.forEach((g, i) => place(g, hist[Math.min((i + 1) * GAP, hist.length - 1)]));
        place(fish, { x, y, facing, frame });

        if (moving && t % 45 === 0) bubble();
      } else {
        // Hidden: clear the trail so it starts clean next time.
        hist.length = 0;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
}
