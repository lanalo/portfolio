// ASCII fish that follows the pointer. Wanders on its own on touch screens.
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tank = document.createElement('div');
  tank.className = 'tank';
  tank.setAttribute('aria-hidden', 'true');
  const fish = document.createElement('pre');
  fish.className = 'fish';
  tank.appendChild(fish);
  document.body.prepend(tank);

  // Two tail frames per direction for a little wiggle.
  const RIGHT = [
    '   ______\n\\ /      \\\n X     o  >\n/ \\______/',
    '   ______\n| /      \\\n }     o  >\n| \\______/'
  ];
  const LEFT = [
    ' ______\n/      \\ /\n<  o     X\n\\______/ \\',
    ' ______\n/      \\ |\n<  o     {\n\\______/ |'
  ];

  let x = innerWidth * 0.7, y = innerHeight * 0.6;
  let tx = x, ty = y;
  let facing = 1, frame = 0, t = 0, lastMove = 0;

  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    tx = e.clientX; ty = e.clientY; lastMove = performance.now();
  }, { passive: true });

  function bubble() {
    const b = document.createElement('span');
    b.className = 'bubble';
    b.textContent = ['o', '°', '.'][Math.floor(Math.random() * 3)];
    b.style.left = (x + facing * 46) + 'px';
    b.style.top = (y - 20) + 'px';
    tank.appendChild(b);
    setTimeout(() => b.remove(), 2600);
  }

  function draw() {
    fish.textContent = (facing > 0 ? RIGHT : LEFT)[frame];
    fish.style.transform = `translate(${x - 40}px, ${y - 30}px)`;
  }

  if (reduce) { draw(); }
  else {
    function tick(now) {
      t += 1;
      // Idle for 3s (or touch device): drift around the screen.
      if (now - lastMove > 3000) {
        tx = innerWidth * (0.5 + 0.35 * Math.sin(t / 420));
        ty = innerHeight * (0.55 + 0.25 * Math.sin(t / 260));
      }
      // Stop a little behind the cursor, so it never covers it.
      const gx = tx - facing * 60, gy = ty + 6;
      const dx = gx - x, dy = gy - y;
      x += dx * 0.035;
      y += dy * 0.035 + Math.sin(t / 18) * 0.25;
      if (dx > 4) facing = 1; else if (dx < -4) facing = -1;
      const speed = Math.hypot(dx, dy);
      if (t % (speed > 40 ? 8 : 22) === 0) frame ^= 1;
      if (t % 90 === 0) bubble();
      draw();
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
}
