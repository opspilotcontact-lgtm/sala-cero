// «Tu tema» en el portátil: un asistente de 5 pasos (Estilo, Partes, Batería, Pistas, Mezcla)
// con un reproductor que toca el tema con tu batería, entero o una parte en bucle.
// Pistas: melodía, estribillo y voz, cada una con su instrumento; suenan las tres a la vez.
// Mezcla: dónde entra cada cosa (base y pistas) a lo largo del tema.
import { rect } from './ui.js';
import { Base, ESTILOS } from './tema.js';
import { PARTES, PIEZAS, CAPAS, PISTAS, ESTILOS_TEMA, TONOS, cambiarEstilo, plantillaBateria, temaPropio, dificultadTema, nombreAlAzar, nuevoTema, completarTema } from './sesion.js';
import { INSTRUMENTOS } from './estudio.js';

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const PASOS = ['Estilo', 'Partes', 'Batería', 'Pistas', 'Mezcla'];
const AYUDA = [
  'Elige el estilo: trae su tempo, sus acordes y una plantilla de batería y base. Luego lo cambias todo.',
  'Las partes del tema y cuánto dura cada una. Toca un bloque para alargarlo o acortarlo.',
  'Esto es lo que vas a tocar esta noche. Pinta golpes en cada parte y escúchala en bucle.',
  '',
  'Aquí lo juntas todo: qué suena en cada parte. Encender y apagar es lo que hace subir y bajar a la gente.',
];
const COLOR_PARTE = { intro: '#3b4a7a', subida: '#5b3b8a', drop: '#b8326a', break: '#2f6b74', drop2: '#d9437a', final: '#3b4a7a' };

export class SesionUI {
  constructor(vispera, estudio) {
    this.v = vispera; this.estudio = estudio;
    this.parteBat = 'drop'; this.base = null; this.prev = null; this.pista = 'melodia';
  }
  get tema() { return completarTema(this.v.partida.tema); }
  get paso() { return Math.min(PASOS.length - 1, this.tema.paso || 0); }
  set paso(p) { this.tema.paso = Math.max(0, Math.min(PASOS.length - 1, p)); }
  // el teclado de la mesa pinta en Pistas
  get conEstudio() { return this.paso === 3; }
  irAPista(id) { this.pista = id; this.paso = 3; }

  #tocado() { this.v.tic(); this.v.repintar(); }
  #cambio() { if (this.tema.listo) { this.tema.listo = false; this.v.temaCambiado?.(); } }

  // ---------- reproductor ----------
  // parte: en bucle (null = el tema entero) · compases: solo los primeros N de la parte
  // forzar: una pista que suena en esa parte aunque en la mezcla esté apagada (para oírla mientras la compones)
  escuchar(parte = null, { compases = null, forzar = null } = {}) {
    const m = this.v.motor; if (!m.ctx) return;
    this.estudio.parar(); this.parar();
    const T = temaPropio(this.tema), s = parte ? T.secciones.find(x => x.id === parte) : null;
    if (forzar && parte) { T.mezcla = JSON.parse(JSON.stringify(T.mezcla)); T.mezcla[forzar][parte] = true; }
    const ini = s ? s.inicio : 0, fin = s ? (compases ? Math.min(s.fin, s.inicio + compases * 16) : s.fin) : T.total;
    this.base ||= new Base(m);
    const t0 = m.ahora + 0.12 - ini * T.paso;
    this.base.empezar(T, t0); this.base.sig = ini; this.base.limite = fin;
    this.prev = { T, ini, fin, t0, parte, forzar, iNota: T.notas.findIndex(n => n.paso >= ini) };
    this.v.repintar();
  }
  parar() {
    if (!this.prev) return;
    this.base.detener(); this.base.limite = null; this.prev = null; this.v.repintar();
  }
  get sonando() { return !!this.prev; }
  pasoAudio() {
    const P = this.prev; if (!P) return;
    const m = this.v.motor, T = P.T, hasta = m.ahora + 0.15;
    this.base.programar();
    while (P.iNota >= 0 && P.iNota < T.notas.length) {
      const n = T.notas[P.iNota]; if (n.paso >= P.fin) break;
      const t = P.t0 + n.paso * T.paso; if (t > hasta) break;
      m.golpe(n.pieza, n.pieza === 'bombo' ? 0.9 : 0.7, t); P.iNota++;
    }
    if (this.base.sig >= P.fin && (P.iNota < 0 || P.iNota >= T.notas.length || T.notas[P.iNota].paso >= P.fin)) {
      if (!P.parte) { const fin = P.t0 + P.fin * T.paso; if (m.ahora > fin) this.parar(); return; }
      // bucle de la parte
      P.t0 += (P.fin - P.ini) * T.paso; this.base.t0 = P.t0; this.base.sig = P.ini;
      P.iNota = T.notas.findIndex(n => n.paso >= P.ini);
    }
    // repinta la cabeza de reproducción cada compás (cada tiempo en Pistas, que lleva rejilla)
    const comp = Math.floor((m.ahora - P.t0) / (T.paso * (P.forzar ? 4 : 16)));
    if (comp !== P.comp) { P.comp = comp; this.v.repintar(); }
  }
  // parte y compás que suenan ahora (para la cabeza de reproducción)
  get donde() {
    const P = this.prev; if (!P) return null;
    const p = (this.v.motor.ahora - P.t0) / P.T.paso;
    return p < 0 ? null : { paso: p, seccion: P.T.seccionEn(Math.floor(p)), total: P.T.total };
  }

  // ---------- pintar ----------
  pintar(c, s) {
    const W = s.W, t = this.tema;
    const chip = (x, y, w, h, txt, on, accion, color = '#eef0f5', tam = 26) => {
      c.fillStyle = on ? color : '#232633'; rect(c, x, y, w, h, 10); c.fill();
      c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `700 ${tam}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(txt, x + w / 2, y + h / 2 + 1); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      if (accion) s.boton(x, y, w, h, () => { accion(); this.#tocado(); });
    };
    this.chip = chip;
    // barra de pasos + navegación
    PASOS.forEach((nombre, k) => chip(30 + k * 180, 108, 172, 46, `${k + 1} ${nombre}`, this.paso === k, () => { this.paso = k; }, '#ffd23b', 23));
    chip(950, 108, 74, 46, '◀', false, this.paso > 0 ? () => { this.paso--; } : null);
    if (this.paso < PASOS.length - 1) chip(1032, 108, 218, 46, 'Siguiente ▶', true, () => { this.paso++; }, '#7dffb0');
    else chip(1032, 108, 218, 46, t.listo ? '✔ Listo' : '✔ Tema listo', !t.listo, t.listo ? null : () => this.terminar(), '#7dffb0');
    c.fillStyle = '#9aa1b2'; c.font = `italic 500 24px ${SANS}`; c.fillText(AYUDA[this.paso], 30, 186);

    if (this.paso === 0) this.#estilo(c, s, chip);
    else if (this.paso === 1) this.#partes(c, s, chip);
    else if (this.paso === 2) this.#bateria(c, s, chip);
    else if (this.paso === 3) this.#pistas(c, s, chip);
    else this.#base(c, s, chip);
    // escuchar el tema entero (salvo en Pistas, que tiene su propio bucle)
    if (this.paso !== 3) {
      const entero = this.sonando && !this.prev.parte;
      chip(W - 250, 745, 220, 48, entero ? '■ Parar' : '▶ Escuchar todo', entero, () => (entero ? this.parar() : this.escuchar()), '#7dffb0', 24);
    }
  }

  terminar() {
    const t = this.tema; t.listo = true; this.parar();
    this.v.temaListo?.();
  }

  #estilo(c, s, chip) {
    const t = this.tema;
    c.fillStyle = '#eef0f5'; c.font = `700 26px ${SANS}`; c.fillText('Estilo', 30, 232);
    ESTILOS_TEMA.forEach((e, k) => {
      const x = 30 + (k % 4) * 305, y = 248 + Math.floor(k / 4) * 66;
      chip(x, y, 295, 56, `${ESTILOS[e].nombre} · ${ESTILOS[e].bpm}`, t.estilo === e, () => { if (t.estilo !== e) { cambiarEstilo(t, e); this.#cambio(); } }, '#ff2bd6', 24);
    });
    c.fillStyle = '#eef0f5'; c.font = `700 26px ${SANS}`; c.fillText('Acordes', 30, 412);
    TONOS.forEach((o, k) => {
      const x = 30 + k * 305, y = 428, on = t.tono === o.id;
      c.fillStyle = on ? '#3bd1ff' : '#232633'; rect(c, x, y, 295, 78, 10); c.fill();
      c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `700 25px ${SANS}`; c.fillText(o.nombre, x + 16, y + 32);
      c.font = `500 21px ${SANS}`; c.fillText(o.acordes, x + 16, y + 62);
      s.boton(x, y, 295, 78, () => { t.tono = o.id; this.#cambio(); this.#tocado(); });
    });
    c.fillStyle = '#eef0f5'; c.font = `700 26px ${SANS}`; c.fillText('Tempo', 30, 560);
    chip(30, 576, 70, 56, '−', false, () => { t.bpm = Math.max(ESTILOS[t.estilo].bpm - 12, t.bpm - 2); this.#cambio(); });
    c.fillStyle = '#eef0f5'; c.font = `800 34px ${SANS}`; c.textAlign = 'center'; c.fillText(`${t.bpm} BPM`, 185, 615); c.textAlign = 'left';
    chip(270, 576, 70, 56, '+', false, () => { t.bpm = Math.min(ESTILOS[t.estilo].bpm + 12, t.bpm + 2); this.#cambio(); });
    c.fillStyle = '#eef0f5'; c.font = `700 26px ${SANS}`; c.fillText('Título', 400, 560);
    c.font = `800 38px ${SANS}`; c.fillText(`«${t.titulo}»`, 400, 616);
    chip(830, 576, 200, 56, 'Otro nombre', false, () => { t.titulo = nombreAlAzar(t.titulo); this.v.tituloCambiado?.(); });
    chip(1040, 576, 210, 56, 'Tema nuevo', false, () => { const p = this.v.partida; p.tema = nuevoTema(t.estilo, p.tema.melodia); this.v.temaCambiado?.(); }, '#eef0f5', 24);
    c.fillStyle = '#6b7183'; c.font = `500 22px ${SANS}`;
    c.fillText('Cambiar de estilo rehace la batería y la base con su plantilla. Tu melodía y tu estribillo se quedan.', 30, 680);
  }

  #partes(c, s, chip) {
    const t = this.tema, total = PARTES.reduce((a, p) => a + t.largos[p.id], 0), ancho = 1220;
    let x = 30;
    const d = this.donde;
    for (const p of PARTES) {
      const w = ancho * t.largos[p.id] / total - 6;
      c.fillStyle = COLOR_PARTE[p.id]; rect(c, x, 220, w, 130, 12); c.fill();
      c.fillStyle = '#ffffff'; c.font = `800 26px ${SANS}`; c.fillText(p.nombre, x + 14, 258);
      c.font = `600 22px ${SANS}`; c.fillText(`${t.largos[p.id]} compases`, x + 14, 292);
      c.font = `500 18px ${SANS}`; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText('toca para cambiar', x + 14, 330);
      s.boton(x, 220, w, 130, () => { const [a, b] = p.largos; t.largos[p.id] = t.largos[p.id] === a ? b : a; this.#cambio(); this.#tocado(); });
      if (p.id !== 'final') chip(x, 364, w, 46, t.redobles[p.id] ? 'Redoble ✔' : 'Sin redoble', t.redobles[p.id], () => { t.redobles[p.id] = !t.redobles[p.id]; this.#cambio(); }, '#ffd23b', 20);
      c.fillStyle = '#9aa1b2'; c.font = `500 19px ${SANS}`;
      const palabras = p.nota.split(' '); let linea = '', yy = 446;
      for (const pal of palabras) { if (c.measureText(linea + pal).width > w - 6) { c.fillText(linea, x + 2, yy); linea = ''; yy += 24; } linea += pal + ' '; }
      c.fillText(linea, x + 2, yy);
      x += w + 6;
    }
    // cabeza de reproducción
    if (d) { const px = 30 + ancho * d.paso / d.total; c.fillStyle = '#ffffff'; c.fillRect(px, 212, 4, 146); }
    const seg = total * 4 * 60 / t.bpm;
    c.fillStyle = '#eef0f5'; c.font = `700 28px ${SANS}`;
    c.fillText(`Dura ${Math.floor(seg / 60)}:${String(Math.round(seg % 60)).padStart(2, '0')} a ${t.bpm} BPM · ${total} compases`, 30, 600);
    c.fillStyle = '#6b7183'; c.font = `500 22px ${SANS}`;
    c.fillText('El crash del principio de cada drop es el golpe de luz: lo pone el tema solo.', 30, 640);
  }

  #bateria(c, s, chip) {
    const t = this.tema, g = t.bateria[this.parteBat];
    PARTES.forEach((p, k) => chip(30 + k * 152, 208, 144, 44, p.nombre, this.parteBat === p.id, () => { this.parteBat = p.id; if (this.prev?.parte) this.escuchar(p.id); }, '#ffd23b', 22));
    const x0 = 160, cw = 68, y0 = 266, rh = 54, d = this.donde;
    const col = d && this.prev?.parte === this.parteBat ? Math.floor(d.paso) % 16 : -1;
    PIEZAS.forEach((pz, f) => {
      const y = y0 + f * rh;
      c.fillStyle = pz.color; c.font = `700 23px ${SANS}`; c.fillText(pz.nombre, 30, y + 35);
      for (let i = 0; i < 16; i++) {
        const x = x0 + i * cw, on = g[pz.id][i];
        c.fillStyle = on ? pz.color : i === col ? '#2c3042' : i % 4 === 0 ? '#1f222e' : '#171922';
        rect(c, x + 3, y + 3, cw - 6, rh - 6, 6); c.fill();
        s.boton(x, y, cw, rh, () => {
          g[pz.id][i] = on ? 0 : 1; this.#cambio();
          if (!on) this.v.motor.golpe(pz.id, 0.75);
          this.#tocado();
        });
      }
    });
    const yb = y0 + PIEZAS.length * rh + 14;
    const enBucle = this.prev?.parte === this.parteBat;
    chip(30, yb, 260, 48, enBucle ? '■ Parar' : '▶ Escuchar la parte', enBucle, () => (enBucle ? this.parar() : this.escuchar(this.parteBat)), '#7dffb0', 23);
    chip(300, yb, 200, 48, 'Plantilla', false, () => { plantillaBateria(t, this.parteBat); this.#cambio(); }, '#eef0f5', 23);
    chip(510, yb, 160, 48, 'Vaciar', false, () => { for (const pz of PIEZAS) g[pz.id].fill(0); this.#cambio(); }, '#eef0f5', 23);
    const dif = dificultadTema(t);
    c.fillStyle = '#eef0f5'; c.font = `600 23px ${SANS}`;
    c.fillText(this.parteBat === 'break' ? 'Break vacío = tocas libre.' : `Drop final: ${dif.nombre} (${dif.gps.toFixed(1)} golpes/s)`, 690, yb + 32);
  }

  // las tres pistas: pestañas arriba y el estudio (instrumento, rejilla, sonido) debajo
  #pistas(c, s, chip) {
    const t = this.tema;
    PISTAS.forEach((p, k) => {
      const capa = t[p.id], ins = INSTRUMENTOS.find(i => i.id === capa.instrumento)?.nombre || '', n = capa.riff.filter(g => g >= 0).length;
      const x = 30 + k * 300, on = this.pista === p.id;
      c.fillStyle = on ? p.color : '#232633'; rect(c, x, 162, 290, 40, 10); c.fill();
      c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `700 22px ${SANS}`;
      c.fillText(`${p.nombre} · ${n ? `${ins} · ${n} notas` : 'vacía'}`, x + 14, 189);
      s.boton(x, 158, 290, 48, () => { this.pista = p.id; this.estudio.parar(); this.parar(); this.#tocado(); });
    });
    c.fillStyle = '#6b7183'; c.font = `italic 500 20px ${SANS}`; c.fillText('Las tres suenan a la vez', 940, 189);
    this.estudio.cual = this.pista;
    this.estudio.pintar(c, s, 90);
  }

  #base(c, s) {
    const t = this.tema, x0 = 250, cw = 166, y0 = 248, rh = 58, d = this.donde;
    PARTES.forEach((p, k) => {
      c.fillStyle = COLOR_PARTE[p.id]; rect(c, x0 + k * cw + 3, 206, cw - 6, 36, 8); c.fill();
      c.fillStyle = '#fff'; c.font = `700 21px ${SANS}`; c.textAlign = 'center'; c.fillText(p.nombre, x0 + k * cw + cw / 2, 231); c.textAlign = 'left';
    });
    CAPAS.forEach((ca, f) => {
      const y = y0 + f * rh, pista = PISTAS.some(p => p.id === ca.id);
      if (pista && f === 4) { c.fillStyle = '#2c3042'; c.fillRect(30, y - 2, 1220, 2); }
      c.fillStyle = ca.color; c.font = `700 25px ${SANS}`; c.fillText(ca.nombre, 30, y + (pista ? 28 : 37));
      if (pista) {
        // tus pistas: con su instrumento, y un toque lleva a editarla
        const capa = t[ca.id], n = capa.riff.filter(g => g >= 0).length;
        c.fillStyle = '#9aa1b2'; c.font = `500 18px ${SANS}`;
        c.fillText(n ? `${INSTRUMENTOS.find(i => i.id === capa.instrumento)?.nombre} · editar ✎` : 'vacía · componer ✎', 30, y + 50);
        s.boton(20, y, x0 - 24, rh, () => { this.irAPista(ca.id); this.#tocado(); });
      }
      PARTES.forEach((p, k) => {
        const x = x0 + k * cw, on = t.mezcla[ca.id][p.id], aqui = d && d.seccion.id === p.id;
        c.fillStyle = on ? ca.color : aqui ? '#2c3042' : '#1a1c26';
        rect(c, x + 4, y + 4, cw - 8, rh - 8, 8); c.fill();
        if (on) { c.fillStyle = '#0d0e14'; c.font = `700 20px ${SANS}`; c.textAlign = 'center'; c.fillText('suena', x + cw / 2, y + 36); c.textAlign = 'left'; }
        s.boton(x, y, cw, rh, () => { t.mezcla[ca.id][p.id] = !on; this.#cambio(); this.#tocado(); });
      });
    });
    const yb = y0 + CAPAS.length * rh + 30;
    c.fillStyle = '#6b7183'; c.font = `500 22px ${SANS}`;
    const bajo = t.melodia.bajo.some(b => b) ? 'el tuyo (lo pintas en la pista Melodía)' : 'el del estilo';
    c.fillText(`Bajo: ${bajo}. Toca el nombre de una pista para editarla.`, 30, yb);
  }
}
