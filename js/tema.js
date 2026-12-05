// El tema: estructura por partes, la base generada (sin batería) y la partitura que toca el jugador.
// Todo tema tiene las mismas 5 partes (el drop sale dos veces): así la mesa de luces sirve para cualquiera.

export const BPM = 128;
export const BEAT = 60 / BPM;
export const PASO = BEAT / 4;          // una semicorchea

const SECC = [
  { id: 'intro', nombre: 'Intro', compases: 8 },
  { id: 'subida', nombre: 'Subida', compases: 8 },
  { id: 'drop', nombre: 'Drop', compases: 16 },
  { id: 'break', nombre: 'Break', compases: 8 },
  { id: 'drop2', nombre: 'Drop final', compases: 16 },
  { id: 'final', nombre: 'Final', compases: 8 },
];
let acum = 0;
export const SECCIONES = SECC.map(s => { const r = { ...s, inicio: acum, fin: acum + s.compases * 16 }; acum = r.fin; return r; });
export const TOTAL_PASOS = acum;

export function seccionEn(paso) {
  for (const s of SECCIONES) if (paso < s.fin) return s;
  return SECCIONES[SECCIONES.length - 1];
}

// La menor: A, A, F, G cada cuatro compases
const RAIZ = [55, 55, 43.65, 49];
const ACORDES = [[220, 261.63, 329.63], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]];
const PENTA = [440, 523.25, 587.33, 659.25, 783.99, 880];

// ---------- partitura del jugador ----------
export function generarNotas() {
  const n = [];
  const nota = (paso, pieza) => n.push({ paso, pieza });
  for (const s of SECCIONES) {
    for (let c = 0; c < s.compases; c++) {
      const b = s.inicio + c * 16;
      const ultimo = c === s.compases - 1;
      const relleno = (s.id === 'subida' && ultimo) || ((s.id === 'drop' || s.id === 'drop2') && c % 8 === 7);
      switch (s.id) {
        case 'intro':
          for (let t = 0; t < 4; t++) nota(b + t * 4, 'bombo');
          if (c >= 4) for (let t = 0; t < 4; t++) nota(b + t * 4 + 2, 'charles');
          break;
        case 'subida':
        case 'drop':
        case 'drop2': {
          const platillo = s.id === 'drop2' ? 'ride' : 'charles';
          for (let t = 0; t < 4; t++) nota(b + t * 4, 'bombo');
          if (c % 4 === 0 && s.id !== 'subida') nota(b, 'crash');      // el primero es el «golpe de luz»
          if (relleno) {
            nota(b + 2, platillo); nota(b + 6, platillo);
            nota(b + 4, 'caja');
            if (s.id === 'drop2' && ultimo) { nota(b + 8, 'caja'); nota(b + 10, 'caja'); }
            else nota(b + 10, platillo);
            nota(b + 12, 'tom1'); nota(b + 14, 'tom2');
          } else {
            for (let t = 0; t < 4; t++) nota(b + t * 4 + 2, platillo);
            if (s.id !== 'subida' || c >= 4) { nota(b + 4, 'caja'); nota(b + 12, 'caja'); }
          }
          break;
        }
        case 'break': break;                                          // libre: lo que toques es relleno
        case 'final':
          if (c < 6) for (let t = 0; t < 4; t++) nota(b + t * 4, 'bombo');
          if (c < 4) for (let t = 0; t < 4; t++) nota(b + t * 4 + 2, 'charles');
          if (ultimo) { nota(b, 'crash'); nota(b, 'bombo'); }
          break;
      }
    }
  }
  return n.sort((a, b) => a.paso - b.paso);
}

// ---------- la base: se programa por adelantado sobre el reloj de audio ----------
export class Base {
  constructor(motor) { this.m = motor; this.t0 = null; this.sig = 0; }
  empezar(t0) { this.t0 = t0; this.sig = 0; }
  detener() { this.t0 = null; }
  get sonando() { return this.t0 !== null; }

  programar(margen = 0.18) {
    if (this.t0 === null) return;
    const hasta = this.m.ahora + margen;
    while (this.sig < TOTAL_PASOS && this.t0 + this.sig * PASO < hasta) {
      this.#paso(this.sig, this.t0 + this.sig * PASO);
      this.sig++;
    }
  }

  #paso(p, t) {
    const m = this.m, s = seccionEn(p);
    const c = Math.floor((p - s.inicio) / 16), i = p % 16, sub = i % 4;
    const compas = Math.floor(p / 16), k = compas % 4;
    const avance = (p - s.inicio) / (s.fin - s.inicio);         // 0..1 dentro de la parte

    if (s.id !== 'break' && sub === 0 && !(s.id === 'final' && c >= 6)) m.duck(t);

    // bajo
    let corte = 0;
    if (s.id === 'intro' && c >= 4) corte = 320;
    else if (s.id === 'subida') corte = 320 + 1300 * avance;
    else if (s.id === 'drop') corte = 950;
    else if (s.id === 'drop2') corte = 1450;
    else if (s.id === 'final' && c < 6) corte = 800 * (1 - avance) + 200;
    if (corte) {
      const rodante = s.id === 'drop' || s.id === 'drop2';
      if (rodante ? sub !== 0 : sub === 2) m.bajo(t, RAIZ[k] * (rodante && sub === 3 ? 2 : 1), PASO * 0.9, corte);
    }

    // acordes cortos en los drops
    if ((s.id === 'drop' || s.id === 'drop2') && (i === 6 || i === 14 || (s.id === 'drop2' && i === 10))) m.stab(t, ACORDES[k], s.id === 'drop2' ? 3400 : 2400);

    // colchón en la intro y en el break
    if ((s.id === 'intro' && c < 4 || s.id === 'break') && i === 0 && c % 2 === 0) m.pad(t, ACORDES[k], BEAT * 8);
    if (s.id === 'break' && c >= 4 && (i === 6 || i === 14)) m.stab(t, ACORDES[k], 900 + 2000 * (c - 4) / 4);

    // subidas de ruido antes de cada drop
    if ((s.id === 'subida' || s.id === 'break') && c === 4 && i === 0) m.riser(t, BEAT * 16);

    // arpegio en el drop final
    if (s.id === 'drop2' && sub !== 1) m.arp(t, PENTA[(i * 3 + compas) % PENTA.length]);
  }
}
