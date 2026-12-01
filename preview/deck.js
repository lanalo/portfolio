// Hero deck: three cards (colour back, portrait, name) start stacked and
// slightly turned. Scrolling through the tall hero deals them out: the name
// card lifts and slides right, the portrait settles, the back card peeks out
// between them, and the tagline comes up. Static (dealt) under reduced motion.
(() => {
  const hero = document.querySelector('.hero.deck');
  if (!hero) return;
  const back = hero.querySelector('.dcard--back'), photo = hero.querySelector('.dcard--photo'),
        id = hero.querySelector('.dcard--id'), sub = hero.querySelector('.hero__sub');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const seg = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const lerp = (a, b, t) => a + (b - a) * t;
  let ticking = false;
  function update() {
    ticking = false;
    const r = hero.getBoundingClientRect();
    const total = hero.offsetHeight - innerHeight;
    const p = still ? 1 : clamp(-r.top / Math.max(1, total));
    const cw = photo.offsetWidth, gap = Math.max(16, cw * 0.12);
    // phases: lift 0–.3, deal .2–.75, settle .7–1
    const lift = seg(p, 0, .3), deal = seg(p, .2, .75), settle = seg(p, .7, 1);
    photo.style.transform = `translate(${lerp(0, -cw * .02, deal)}px, ${lerp(10, 0, settle)}px) rotate(${lerp(-4, -1.5, deal)}deg)`;
    back.style.transform = `translate(${lerp(14, (cw + gap) / 2, deal)}px, ${lerp(16, -18, deal)}px) rotate(${lerp(7, 3, deal)}deg) scale(${lerp(.98, .92, deal)})`;
    id.style.transform = `translate(${lerp(18, cw + gap, deal)}px, ${lerp(22, 0, deal) - Math.sin(lift * Math.PI) * 28 * (1 - deal)}px) rotate(${lerp(5, 1.5, deal) - lift * 3 * (1 - deal)}deg) scale(${1 + Math.sin(deal * Math.PI) * .05})`;
    const sh = 8 + Math.sin(deal * Math.PI) * 26;
    id.style.boxShadow = `0 ${sh}px ${sh * 2}px rgba(0,0,0,${.12 + Math.sin(deal * Math.PI) * .1})`;
    sub.style.opacity = String(lerp(.25, 1, seg(p, .45, .9)));
    sub.style.transform = `translateY(${lerp(24, 0, seg(p, .45, .9))}px)`;
  }
  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', req);
  update();
})();
