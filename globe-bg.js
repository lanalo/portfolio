// Background globe: a large, faint dotted globe that slowly turns behind
// the page, with a pulsing pin on Belgrade. Still under reduced motion.
{
  const LAT = 44.81, LON = 20.46, rad = Math.PI / 180;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas');
  cv.className = 'bg-globe';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const g = cv.getContext('2d');
  let W, H, R, CX, CY, dpr;
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.46;
    CX = W > 900 ? W * 0.68 : W * 0.5; CY = H * 0.52;
  }
  size();
  addEventListener('resize', size);

  function proj(lat, lon, lat0, lon0) {
    const f = lat * rad, l = (lon - lon0) * rad, f0 = lat0 * rad;
    const cosc = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l);
    if (cosc < 0) return null;
    return [CX + R * Math.cos(f) * Math.sin(l), CY - R * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l)), cosc];
  }

  let last = 0;
  function frame(now) {
    if (now - last > 33 || still) { // ~30fps is plenty for a slow turn
      last = now;
      const t = now / 1000;
      const lon0 = still ? LON : LON + Math.sin(t * 0.06) * 28; // sways gently, Serbia always facing you
      const lat0 = 30;
      g.clearRect(0, 0, W, H);
      const dot = Math.max(1, R / 220);
      for (let lat = -80; lat <= 80; lat += 10) for (let lon = -180; lon < 180; lon += 3) {
        const p = proj(lat, lon, lat0, lon0); if (!p) continue;
        g.fillStyle = `rgba(118,84,196,${0.05 + 0.22 * p[2]})`;
        g.fillRect(p[0], p[1], dot, dot);
      }
      for (let lon = -180; lon < 180; lon += 15) for (let lat = -84; lat <= 84; lat += 2) {
        const p = proj(lat, lon, lat0, lon0); if (!p) continue;
        g.fillStyle = `rgba(118,84,196,${0.04 + 0.16 * p[2]})`;
        g.fillRect(p[0], p[1], dot * 0.8, dot * 0.8);
      }
      const b = proj(LAT, LON, lat0, lon0);
      if (b) {
        // Soft glow over Serbia
        const glow = g.createRadialGradient(b[0], b[1], 0, b[0], b[1], R * 0.28);
        glow.addColorStop(0, 'rgba(118,84,196,.28)');
        glow.addColorStop(1, 'rgba(118,84,196,0)');
        g.fillStyle = glow; g.beginPath(); g.arc(b[0], b[1], R * 0.28, 0, Math.PI * 2); g.fill();
        // Three rings rippling out, staggered
        if (!still) for (let k = 0; k < 3; k++) {
          const p = ((t + k * 0.8) % 2.4) / 2.4;
          g.strokeStyle = `rgba(118,84,196,${0.7 * (1 - p)})`; g.lineWidth = 2;
          g.beginPath(); g.arc(b[0], b[1], 6 + p * R * 0.32, 0, Math.PI * 2); g.stroke();
        }
        // The pin, breathing
        const beat = still ? 1 : 1 + 0.25 * Math.sin(t * 4);
        g.fillStyle = 'rgba(118,84,196,.9)';
        g.beginPath(); g.arc(b[0], b[1], 6 * beat, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(b[0], b[1], 2.2, 0, Math.PI * 2); g.fill();
      }
    }
    if (!still) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
