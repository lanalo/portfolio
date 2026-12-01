// Accent colour options (haze, portrait, pin). Pick with ?color=<name>
// (remembered). The chooser is for comparing on the preview only.
{
  const C = {
    violet: '118, 84, 196',
    cobalt: '40, 74, 205',
    tomato: '222, 72, 48',
    moss: '78, 122, 62',
    ochre: '204, 148, 36',
    pink: '226, 98, 160',
    ink: '34, 32, 30',
  };
  const q = new URLSearchParams(location.search).get('color');
  let c = 'violet';
  try { c = localStorage.getItem('accent') || c; } catch (e) {}
  if (q in C) { c = q; try { localStorage.setItem('accent', q); } catch (e) {} }
  if (!(c in C)) c = 'violet';
  document.documentElement.style.setProperty('--haze', C[c]);
  const pick = document.createElement('div');
  pick.className = 'bgpick colorpick';
  pick.innerHTML = '<span>Colour</span>' + Object.keys(C).map(k =>
    `<a href="?color=${k}" class="${k === c ? 'on' : ''}" style="--sw: rgb(${C[k]})"><i></i>${k}</a>`).join('');
  const mount = () => document.body.appendChild(pick);
  document.body ? mount() : addEventListener('DOMContentLoaded', mount);
}
