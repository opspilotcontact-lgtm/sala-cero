// Los carteles de la fiesta: tres diseños (neón, crudo, psicodélico) que personalizas en el portátil:
// colores, letra, un dibujo de fondo y una frase. Se dibujan en un lienzo; la impresora los saca en papel
// y esa noche están en la puerta y en la pantalla.

const W = 600, H = 848;   // proporción A
const ESTILO_TXT = { techno: 'TECHNO', house: 'HOUSE', hard: 'HARD TECHNO' };

// opciones del editor (la primera de cada lista es la del diseño)
export const PALETAS_CARTEL = [
  { id: 'suyos', nombre: 'Suyos', cols: null },
  { id: 'fuego', nombre: 'Fuego', cols: ['#ff3b1f', '#ffb02b', '#fff1c9'] },
  { id: 'hielo', nombre: 'Hielo', cols: ['#2bd9ff', '#2b4cff', '#e3f8ff'] },
  { id: 'acido', nombre: 'Ácido', cols: ['#b6ff2b', '#2bff8a', '#f4ffd0'] },
  { id: 'rosa', nombre: 'Rosa', cols: ['#ff2bd6', '#7a2bff', '#ffe0f7'] },
  { id: 'oro', nombre: 'Oro', cols: ['#ffd23b', '#ff8a3b', '#fff6d6'] },
];
export const LETRAS_CARTEL = [
  { id: 'suya', nombre: 'Suya', f: null },
  { id: 'palo', nombre: 'Palo seco', f: (t, it = '') => `${it} 800 ${t}px system-ui, sans-serif` },
  { id: 'gorda', nombre: 'Gorda', f: (t, it = '') => `${it} 900 ${t}px Impact, "Arial Black", system-ui, sans-serif` },
  { id: 'serif', nombre: 'Clásica', f: (t, it = 'italic') => `${it} 900 ${t}px Georgia, serif` },
  { id: 'maquina', nombre: 'Máquina', f: (t, it = '') => `${it} 700 ${t}px "Courier New", monospace` },
];
export const DIBUJOS_CARTEL = [
  { id: 'nada', nombre: 'Nada' }, { id: 'circulo', nombre: 'Sol' }, { id: 'rayo', nombre: 'Rayo' },
  { id: 'ojo', nombre: 'Ojo' }, { id: 'ondas', nombre: 'Ondas' }, { id: 'rejilla', nombre: 'Rejilla' },
];
export const FRASES_CARTEL = [
  '', 'HASTA QUE SALGA EL SOL', 'ESTRENO: «{tema}»', 'SIN MÓVILES EN LA PISTA', 'ANTES DE LA 1: MITAD DE PRECIO',
  'SONIDO GORDO · LUCES A TOPE', 'NOCHE LARGA', 'TRAE A QUIEN QUIERAS',
];
export const opcionesCartel = () => ({ paleta: 0, letra: 0, dibujo: 0, frase: 0 });

// opc: { paleta, letra, dibujo, frase } (índices) · tema: título de tu tema (para la frase de estreno)
export function dibujarCartel(c, tipo, dj, noche, x = 0, y = 0, w = W, h = H, opc = null, tema = '') {
  const o = { ...opcionesCartel(), ...(opc || {}) };
  const pal = PALETAS_CARTEL[o.paleta]?.cols, letra = LETRAS_CARTEL[o.letra]?.f, dib = DIBUJOS_CARTEL[o.dibujo]?.id || 'nada';
  const frase = (FRASES_CARTEL[o.frase] || '').replace('{tema}', (tema || '').toUpperCase());
  c.save(); c.translate(x, y); c.scale(w / W, h / H);
  c.beginPath(); c.rect(0, 0, W, H); c.clip();
  const nombre = dj?.nombre?.toUpperCase() || 'SIN DJ';
  const genero = ESTILO_TXT[dj?.estilo] || '';
  const fecha = `SÁBADO · NOCHE ${noche}`;
  const fuente = (porDefecto, tam) => (letra ? letra(tam) : porDefecto.replace('$', tam));
  let tinta = '#ffe9fb';
  if (tipo === 'neon') {
    const [a, b, t] = pal || ['#ff2bd6', '#2bfff0', '#ffe9fb']; tinta = t;
    c.fillStyle = '#07060d'; c.fillRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, a); g.addColorStop(1, b);
    c.strokeStyle = g; c.lineWidth = 6;
    for (let i = 0; i < 9; i++) { c.globalAlpha = 0.12 + i * 0.03; c.strokeRect(30 + i * 22, 30 + i * 22, W - 60 - i * 44, H - 60 - i * 44); }
    c.globalAlpha = 1;
    dibujo(c, dib, a, b, 0.55);
    c.shadowColor = a; c.shadowBlur = 30; c.fillStyle = t;
    c.textAlign = 'center'; c.font = fuente('800 $px system-ui, sans-serif', 54);
    ajustar(c, nombre, W / 2, H * 0.5, W - 120, 92);
    c.shadowColor = b; c.fillStyle = t; c.font = '700 34px system-ui, sans-serif';
    c.fillText(genero, W / 2, H * 0.5 + 80);
    c.shadowBlur = 0; c.fillStyle = '#9aa1b2'; c.font = '600 26px system-ui, sans-serif';
    c.fillText(fecha, W / 2, H - 120); c.fillText('SALA CERO', W / 2, H - 80);
  } else if (tipo === 'crudo') {
    const [a, b] = pal || ['#d21f1f', '#111111']; tinta = '#111';
    c.fillStyle = '#e8e2d4'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(0,0,0,${((i * 7919) % 100) / 2000})`; c.fillRect((i * 131) % W, (i * 977) % H, 2, 2); }
    dibujo(c, dib, a, b, 0.35);
    c.fillStyle = a; c.fillRect(0, H * 0.62, W, 70);
    c.fillStyle = '#111'; c.textAlign = 'left'; c.font = fuente('900 $px "Arial Narrow", Impact, system-ui, sans-serif', 120);
    ajustar(c, nombre, 40, 210, W - 80, 118, 'left');
    c.fillStyle = '#e8e2d4'; c.font = '800 44px Impact, system-ui, sans-serif'; c.fillText(genero, 40, H * 0.62 + 52);
    c.fillStyle = '#111'; c.font = '700 32px system-ui, sans-serif';
    c.fillText(fecha, 40, H - 110); c.fillText('SALA CERO · 23:59', 40, H - 66);
  } else {
    const cols = pal ? [pal[0], pal[1], pal[2], pal[0], pal[1], pal[2]] : ['#ff7a00', '#ff2bd6', '#7a2bff', '#2bd9ff', '#7dffb0', '#ffd23b'];
    tinta = '#1b0630';
    const g = c.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, H * 0.8);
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
    dibujo(c, dib, '#1b0630', '#ffffff', 0.3);
    c.textAlign = 'center'; c.fillStyle = '#1b0630'; c.font = fuente('italic 900 $px Georgia, serif', 62);
    ajustar(c, nombre, W / 2, H * 0.44, W - 100, 70);
    c.font = '800 32px system-ui, sans-serif'; c.fillText(genero, W / 2, H * 0.44 + 70);
    c.font = '700 28px system-ui, sans-serif'; c.fillText(fecha, W / 2, H - 110); c.fillText('SALA CERO', W / 2, H - 70);
  }
  // la frase, en una franja propia sobre la fecha
  if (frase) {
    const yf = tipo === 'crudo' ? H * 0.62 + 128 : H - 190;
    c.font = '800 26px system-ui, sans-serif'; c.textAlign = tipo === 'crudo' ? 'left' : 'center';
    let tam = 26; while (c.measureText(frase).width > W - 80 && tam > 16) { tam -= 2; c.font = `800 ${tam}px system-ui, sans-serif`; }
    c.fillStyle = tipo === 'neon' ? (pal ? pal[0] : '#ff2bd6') : tinta;
    if (tipo === 'neon') { c.shadowColor = c.fillStyle; c.shadowBlur = 14; }
    c.fillText(frase, tipo === 'crudo' ? 40 : W / 2, yf);
    c.shadowBlur = 0;
  }
  c.restore();
}

// dibujo de fondo, detrás del nombre
function dibujo(c, id, a, b, alfa) {
  if (id === 'nada') return;
  c.save(); c.globalAlpha = alfa; c.strokeStyle = a; c.fillStyle = a; c.lineCap = 'round'; c.lineJoin = 'round';
  const cx = W / 2, cy = H * 0.42;
  if (id === 'circulo') {
    c.beginPath(); c.arc(cx, cy, 190, 0, Math.PI * 2); c.fill();
    c.strokeStyle = b; c.lineWidth = 8;
    for (let k = 0; k < 24; k++) { const an = k / 24 * Math.PI * 2; c.beginPath(); c.moveTo(cx + Math.cos(an) * 215, cy + Math.sin(an) * 215); c.lineTo(cx + Math.cos(an) * 290, cy + Math.sin(an) * 290); c.stroke(); }
  } else if (id === 'rayo') {
    c.beginPath(); c.moveTo(cx + 60, 80); c.lineTo(cx - 120, cy + 20); c.lineTo(cx - 5, cy + 20); c.lineTo(cx - 70, H - 230); c.lineTo(cx + 140, cy - 70); c.lineTo(cx + 20, cy - 70); c.closePath(); c.fill();
  } else if (id === 'ojo') {
    c.lineWidth = 14;
    c.beginPath(); c.moveTo(cx - 250, cy); c.quadraticCurveTo(cx, cy - 230, cx + 250, cy); c.quadraticCurveTo(cx, cy + 230, cx - 250, cy); c.stroke();
    c.beginPath(); c.arc(cx, cy, 80, 0, Math.PI * 2); c.fill();
    c.fillStyle = b; c.beginPath(); c.arc(cx, cy, 34, 0, Math.PI * 2); c.fill();
  } else if (id === 'ondas') {
    c.lineWidth = 7;
    for (let k = 0; k < 12; k++) {
      c.strokeStyle = k % 2 ? b : a; c.beginPath();
      for (let x = 0; x <= W; x += 8) { const y = 120 + k * 52 + 26 * Math.sin(x * 0.025 + k * 0.7); if (x === 0) c.moveTo(x, y); else c.lineTo(x, y); }
      c.stroke();
    }
  } else if (id === 'rejilla') {
    // suelo en perspectiva hacia un horizonte
    c.lineWidth = 3; const hz = H * 0.36;
    for (let k = -10; k <= 10; k++) { c.beginPath(); c.moveTo(cx, hz); c.lineTo(cx + k * 90, H); c.stroke(); }
    for (let k = 1; k < 12; k++) { const y = hz + (H - hz) * Math.pow(k / 11, 2); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.strokeStyle = b; c.lineWidth = 5; c.beginPath(); c.moveTo(0, hz); c.lineTo(W, hz); c.stroke();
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

export function lienzoCartel(tipo, dj, noche, opc = null, tema = '') {
  const l = document.createElement('canvas'); l.width = W; l.height = H;
  dibujarCartel(l.getContext('2d'), tipo, dj, noche, 0, 0, W, H, opc, tema);
  return l;
}
export const PROPORCION = H / W;
