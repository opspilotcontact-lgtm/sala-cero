// Los carteles de la fiesta: tres diseños (neón, crudo, psicodélico) para el DJ elegido.
// Se dibujan en un lienzo; la impresora los saca en papel y esa noche están en la puerta y en la pantalla.

const W = 600, H = 848;   // proporción A
const ESTILO_TXT = { techno: 'TECHNO', house: 'HOUSE', hard: 'HARD TECHNO' };

export function dibujarCartel(c, tipo, dj, noche, x = 0, y = 0, w = W, h = H) {
  c.save(); c.translate(x, y); c.scale(w / W, h / H);
  const nombre = dj?.nombre?.toUpperCase() || 'SIN DJ';
  const genero = ESTILO_TXT[dj?.estilo] || '';
  const fecha = `SÁBADO · NOCHE ${noche}`;
  if (tipo === 'neon') {
    c.fillStyle = '#07060d'; c.fillRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff2bd6'); g.addColorStop(1, '#2bfff0');
    c.strokeStyle = g; c.lineWidth = 6;
    for (let i = 0; i < 9; i++) { c.globalAlpha = 0.12 + i * 0.03; c.strokeRect(30 + i * 22, 30 + i * 22, W - 60 - i * 44, H - 60 - i * 44); }
    c.globalAlpha = 1;
    c.shadowColor = '#ff2bd6'; c.shadowBlur = 30; c.fillStyle = '#ffe9fb';
    c.textAlign = 'center'; c.font = '800 54px system-ui, sans-serif';
    ajustar(c, nombre, W / 2, H * 0.5, W - 120, 92);
    c.shadowColor = '#2bfff0'; c.fillStyle = '#d8fffd'; c.font = '700 34px system-ui, sans-serif';
    c.fillText(genero, W / 2, H * 0.5 + 80);
    c.shadowBlur = 0; c.fillStyle = '#9aa1b2'; c.font = '600 26px system-ui, sans-serif';
    c.fillText(fecha, W / 2, H - 120); c.fillText('SALA CERO', W / 2, H - 80);
  } else if (tipo === 'crudo') {
    c.fillStyle = '#e8e2d4'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    c.fillStyle = '#d21f1f'; c.fillRect(0, H * 0.62, W, 70);
    c.fillStyle = '#111'; c.textAlign = 'left'; c.font = '900 120px "Arial Narrow", Impact, system-ui, sans-serif';
    ajustar(c, nombre, 40, 210, W - 80, 118, 'left');
    c.fillStyle = '#e8e2d4'; c.font = '800 44px Impact, system-ui, sans-serif'; c.fillText(genero, 40, H * 0.62 + 52);
    c.fillStyle = '#111'; c.font = '700 32px system-ui, sans-serif';
    c.fillText(fecha, 40, H - 110); c.fillText('SALA CERO · 23:59', 40, H - 66);
  } else {
    const g = c.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, H * 0.8);
    const cols = ['#ff7a00', '#ff2bd6', '#7a2bff', '#2bd9ff', '#7dffb0', '#ffd23b'];
    cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.lineWidth = 10;
    for (let r = 30; r < 700; r += 34) {
      c.strokeStyle = `rgba(255,255,255,${0.05 + 0.08 * Math.sin(r * 0.05) ** 2})`;
      c.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) {
        const rr = r + 12 * Math.sin(a * 6 + r * 0.03);
        const px = W / 2 + Math.cos(a) * rr, py = H * 0.42 + Math.sin(a) * rr;
        if (a === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.stroke();
    }
    c.textAlign = 'center'; c.fillStyle = '#1b0630'; c.font = 'italic 900 62px Georgia, serif';
    ajustar(c, nombre, W / 2, H * 0.44, W - 100, 70);
    c.font = '800 32px system-ui, sans-serif'; c.fillText(genero, W / 2, H * 0.44 + 70);
    c.font = '700 28px system-ui, sans-serif'; c.fillText(fecha, W / 2, H - 110); c.fillText('SALA CERO', W / 2, H - 70);
  }
  c.restore();
}

function ajustar(c, texto, x, y, ancho, alto, alin = 'center') {
  // reduce la letra si no cabe en una línea; si aun así no cabe, parte en dos
  let tam = parseInt(c.font.match(/(\d+)px/)[1], 10);
  while (c.measureText(texto).width > ancho && tam > 40) { tam -= 4; c.font = c.font.replace(/\d+px/, tam + 'px'); }
  if (c.measureText(texto).width <= ancho) { c.textAlign = alin; c.fillText(texto, x, y); return; }
  const [a, ...b] = texto.split(' ');
  c.textAlign = alin; c.fillText(a, x, y - alto / 2); c.fillText(b.join(' '), x, y + alto / 2);
}

export function lienzoCartel(tipo, dj, noche) {
  const l = document.createElement('canvas'); l.width = W; l.height = H;
  dibujarCartel(l.getContext('2d'), tipo, dj, noche);
  return l;
}
export const PROPORCION = H / W;
