import { bajoActivo, frecuenciaRiff, duracionPasos, suenaCapa } from './estudio.js';
// Los temas: un solo motor con 3 estilos (techno, house y hard techno). Todos tienen las mismas partes
// (intro, subida, drop, break, drop final y final), así la mesa de luces sirve para cualquiera.
// Cada tema trae su tempo, su tonalidad, la base (sin batería) y la partitura que toca el jugador.

const ESTRUCTURA = [
  { id: 'intro', nombre: 'Intro', compases: 8 },
  { id: 'subida', nombre: 'Subida', compases: 8 },
  { id: 'drop', nombre: 'Drop', compases: 16 },
  { id: 'break', nombre: 'Break', compases: 8 },
  { id: 'drop2', nombre: 'Drop final', compases: 16 },
  { id: 'final', nombre: 'Final', compases: 8 },
];

export const ESTILOS = {
  techno: { nombre: 'Techno', bpm: 128 },
  house: { nombre: 'House', bpm: 122 },
  hard: { nombre: 'Hard techno', bpm: 145 },
  industrial: { nombre: 'Industrial', bpm: 150 },
  acid: { nombre: 'Hard acid', bpm: 148 },
  schranz: { nombre: 'Schranz', bpm: 156 },
  melodico: { nombre: 'Techno melódico', bpm: 124 },
  breaks: { nombre: 'Breaks', bpm: 132 },
};
// breaks: bombo partido (no a negras) · posiciones dentro del compás
const BOMBO_BREAKS = c => (c % 2 === 1 ? [0, 6, 10] : [0, 10]);
// melódico: una melodía de 16 pasos por tema (índice sobre el arpegio del acorde; -1 = silencio)
function melodia(semilla) {
  const r = azar(semilla), pasos = [0, 3, 6, 8, 11, 14];
  return Array.from({ length: 16 }, (_, i) => (pasos.includes(i) ? Math.floor(r() * 4) : -1));
}
// la familia dura comparte rellenos de toms a semicorcheas
const DUROS = new Set(['hard', 'industrial', 'acid', 'schranz']);

// generador pseudoaleatorio con semilla (cada tema suena igual cada vez)
function azar(semilla) {
  let h = 2166136261;
  for (const ch of semilla) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
// patrón acid de 16 pasos: nota (semitonos sobre el bajo), acento, ligado o silencio
function patronAcid(semilla) {
  const r = azar(semilla), notas = [0, 0, 0, 12, 0, 3, 7, 10, 12, 15];
  return Array.from({ length: 16 }, (_, i) => ({
    n: i % 4 === 0 ? 0 : notas[Math.floor(r() * notas.length)],
    acento: i % 4 === 2 || r() < 0.2 ? 1 : 0,
    ligado: r() < 0.25,
    silencio: i % 4 !== 0 && r() < 0.18,
  }));
}

// progresiones de 4 compases: raíz del bajo (Hz) y acorde (Hz)
export const nota = n => 440 * Math.pow(2, (n - 69) / 12);       // MIDI → Hz
const acorde = (raiz, tipo) => (tipo === 'm' ? [0, 3, 7] : [0, 4, 7]).map(i => nota(raiz + i));
export const PROGRESIONES = {
  am: [[45, 'm'], [45, 'm'], [41, 'M'], [43, 'M']],         // La m · Fa · Sol
  dm: [[50, 'm'], [46, 'M'], [48, 'M'], [45, 'm']],         // Re m · Si b · Do · La m
  fm: [[41, 'm'], [44, 'M'], [39, 'M'], [41, 'm']],         // Fa m · La b · Mi b · Fa m
  em: [[40, 'm'], [40, 'm'], [36, 'M'], [38, 'M']],         // Mi m · Do · Re
};

export function crearTema({ titulo, estilo = 'techno', tono = 'am', variante = 0, bpm = ESTILOS[estilo].bpm, largos = null }) {
  const beat = 60 / bpm, paso = beat / 4;
  let acum = 0;
  const secciones = ESTRUCTURA.map(s0 => {
    const s = largos?.[s0.id] ? { ...s0, compases: largos[s0.id] } : s0;
    const r = { ...s, inicio: acum, fin: acum + s.compases * 16 }; acum = r.fin; return r;
  });
  const prog = PROGRESIONES[tono].map(([r, t]) => ({ bajo: nota(r - 12), acorde: acorde(r + 12, t), arp: acorde(r + 24, t), raiz: r + 12, menor: t === 'm' }));
  const tema = {
    titulo, estilo, variante, estiloNombre: ESTILOS[estilo].nombre, bpm, beat, paso, secciones, total: acum, prog,
    duracion: acum * paso,
    seccionEn(p) { for (const s of secciones) if (p < s.fin) return s; return secciones[secciones.length - 1]; },
  };
  if (estilo === 'acid') tema.acid = patronAcid(titulo + tono);
  if (estilo === 'melodico') tema.melodia = melodia(titulo + tono);
  tema.notas = generarNotas(tema);
  return tema;
}

// ---------- partitura del jugador ----------
function generarNotas(tema) {
  const n = [], est = tema.estilo, va = tema.variante;
  const nota = (paso, pieza) => n.push({ paso, pieza });
  for (const s of tema.secciones) {
    for (let c = 0; c < s.compases; c++) {
      const b = s.inicio + c * 16;
      const ultimo = c === s.compases - 1;
      const drop = s.id === 'drop' || s.id === 'drop2';
      const relleno = (s.id === 'subida' && ultimo) || (drop && c % 8 === 7);
      // platillo del pulso: house usa charles abierto en el contratiempo, hard el ride en el drop final
      const platillo = s.id === 'drop2' && est !== 'house' ? 'ride' : est === 'house' && drop ? 'charlesAbierto' : 'charles';
      switch (s.id) {
        case 'intro':
          for (let t = 0; t < 4; t++) nota(b + t * 4, 'bombo');
          if (c >= 4) for (let t = 0; t < 4; t++) nota(b + t * 4 + 2, 'charles');
          break;
        case 'subida': case 'drop': case 'drop2':
          if (est === 'breaks' && s.id !== 'subida' && !relleno) {
            // breakbeat: bombo partido, caja en 2 y 4 con fantasma, charles a corcheas salteadas
            for (const k of BOMBO_BREAKS(c)) nota(b + k, 'bombo');
            nota(b + 4, 'caja'); nota(b + 12, 'caja');
            if (c % 4 === 3) nota(b + 15, 'caja');
            for (const k of [2, 8, 14]) nota(b + k, platillo);
            if (c % 4 === 0 && s.id !== 'subida') nota(b, 'crash');
            if (s.id === 'drop2' && c % 2 === 1) nota(b + 7, 'charles');
            break;
          }
          for (let t = 0; t < 4; t++) nota(b + t * 4, 'bombo');
          if (c % 4 === 0 && s.id !== 'subida') nota(b, 'crash');       // el primero es el «golpe de luz»
          if (relleno) {
            nota(b + 2, platillo); nota(b + 6, platillo); nota(b + 4, 'caja');
            if (s.id === 'drop2' && ultimo) { nota(b + 8, 'caja'); nota(b + 10, 'caja'); }
            else nota(b + 10, platillo);
            if (va === 1) { nota(b + 8, 'tom1'); nota(b + 9, 'tom1'); }
            if (DUROS.has(est)) { nota(b + 12, 'tom1'); nota(b + 13, 'tom1'); nota(b + 14, 'tom2'); nota(b + 15, 'tom2'); }
            else { nota(b + 12, 'tom1'); nota(b + 14, 'tom2'); }
          } else {
            for (let t = 0; t < 4; t++) nota(b + t * 4 + 2, platillo);
            if (s.id !== 'subida' || c >= 4) { nota(b + 4, 'caja'); nota(b + 12, 'caja'); }
            // hard techno: semicorcheas de charles en el drop; house: charles cerrado extra antes del 3
            if (est === 'hard' && s.id === 'drop' && c % 2 === 1) { nota(b + 7, 'charles'); nota(b + 15, 'charles'); }
            if (est === 'house' && drop && c % 2 === 1) nota(b + 7, 'charles');
            // industrial: charles a contrapié y toms al final de cada frase de 4
            if (est === 'industrial' && drop) {
              if (c % 2 === 1) { nota(b + 7, 'charles'); nota(b + 15, 'charles'); }
              if (c % 4 === 3) { nota(b + 13, 'tom1'); nota(b + 14, 'tom2'); }
            }
            // melódico: charles a semicorchea antes del compás y tom de respuesta al final de cada frase
            if (est === 'melodico' && drop) {
              if (c % 2 === 1) nota(b + 15, 'charles');
              if (c % 4 === 3) nota(b + 14, 'tom2');
            }
            // acid: semicorchea de charles antes de cada tiempo par
            if (est === 'acid' && drop) { nota(b + 7, 'charles'); nota(b + 15, 'charles'); }
            // schranz: doble bombo (gatillo) al final de cada compás y caja picada en el drop final
            if (est === 'schranz' && drop) {
              nota(b + 14, 'bombo');
              if (s.id === 'drop2' && c % 2 === 1) nota(b + 10, 'caja');
            }
            // segundo tema: caja fantasma antes del compás y tom en el contratiempo del 4 cada 4 compases
            if (va === 1 && drop && c % 2 === 1) nota(b + 14, 'caja');
            if (va === 1 && drop && c % 4 === 2) nota(b + 15, 'tom2');
          }
          break;
        case 'break': break;                                             // libre: lo que toques es relleno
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
  constructor(motor) { this.m = motor; this.t0 = null; this.sig = 0; this.tema = null; }
  empezar(tema, t0) { this.tema = tema; this.t0 = t0; this.sig = 0; this.m.ajustarEco(tema.beat); }
  detener() { this.t0 = null; }
  get sonando() { return this.t0 !== null; }

  programar(margen = 0.18) {
    if (this.t0 === null) return;
    const T = this.tema, hasta = this.m.ahora + margen;
    while (this.sig < (this.limite ?? T.total) && this.t0 + this.sig * T.paso < hasta) {
      this.#paso(this.sig, this.t0 + this.sig * T.paso);
      this.sig++;
    }
  }

  #paso(p, t) {
    const m = this.m, T = this.tema, est = T.estilo, s = T.seccionEn(p);
    const c = Math.floor((p - s.inicio) / 16), i = p % 16, sub = i % 4;
    const compas = Math.floor(p / 16), ch = T.prog[compas % 4];
    const avance = (p - s.inicio) / (s.fin - s.inicio);
    const drop = s.id === 'drop' || s.id === 'drop2';

    const partido = est === 'breaks' && drop;
    if (partido ? BOMBO_BREAKS(c).includes(i) : s.id !== 'break' && sub === 0 && !(s.id === 'final' && c >= 6)) m.duck(t, T.beat);

    // bajo
    let corte = 0;
    if (s.id === 'intro' && c >= 4) corte = 320;
    else if (s.id === 'subida') corte = 320 + 1300 * avance;
    else if (s.id === 'drop') corte = 950;
    else if (s.id === 'drop2') corte = 1450;
    else if (s.id === 'final' && c < 6) corte = 800 * (1 - avance) + 200;
    // tu tema: el bajo suena donde lo pusiste en la mezcla
    const mz = T.mezcla;
    if (mz) corte = !mz.bajo[s.id] ? 0 : corte || (s.id === 'break' ? 600 : s.id === 'intro' ? 320 : 500);
    const capa = T.capa, propio = capa && bajoActivo(capa) && (mz ? true : drop);
    if (corte && propio) { if (capa.bajo[i]) m.bajo(t, ch.bajo * (capa.bajo[i] === 2 ? 2 : 1), T.paso * 1.4, corte * 1.1, DUROS.has(est)); }
    else if (corte) {
      if (est === 'house') { if (sub === 2 || (drop && i === 7)) m.bajo(t, ch.bajo * (i === 7 ? 2 : 1), T.paso * 1.6, corte * 0.8); }
      else if (est === 'hard') { if (sub !== 0) m.bajo(t, ch.bajo, T.paso * 0.7, corte * 1.2, true); }    // retumbe
      else if (est === 'melodico') { if (drop ? sub !== 0 : sub === 2) m.bajo(t, ch.bajo, T.paso * 0.8, corte * 0.85); }   // rodante y suave
      else if (est === 'breaks') {
        // bajo largo que dialoga con el bombo partido
        if (drop ? [0, 3, 10, 13].includes(i) : sub === 2) m.bajo(t, ch.bajo * (i === 13 ? 2 : 1), T.paso * (drop ? 2.6 : 1.4), corte * 1.1);
      }
      else if (est === 'industrial') { if (sub !== 0) m.rumble(t, ch.bajo, T.paso * 0.85, corte); }
      else if (est === 'schranz') { if (sub >= 2) m.rumble(t, ch.bajo * (sub === 3 && drop ? 2 : 1), T.paso * 0.7, corte * 1.3); }  // galope
      else if (est === 'acid') {
        if (sub === 2) m.bajo(t, ch.bajo, T.paso * 1.2, 180);                                   // sub limpio debajo
        const a = T.acid[i], prev = T.acid[(i + 15) % 16];
        if (!a.silencio) {
          // el filtro se abre durante el tema: el «chillido» crece hacia el drop final
          const lfo = 0.5 + 0.5 * Math.sin((p / 16) * Math.PI / 4);
          const corteAcid = s.id === 'drop2' ? 1300 + 1600 * lfo : drop ? 700 + 900 * lfo : corte * 0.7;
          m.acid(t, ch.bajo * 2 * Math.pow(2, a.n / 12), T.paso * (a.ligado ? 1.1 : 0.55), corteAcid, s.id === 'drop2' ? 18 : 13, a.acento,
            prev.ligado && !prev.silencio ? ch.bajo * 2 * Math.pow(2, prev.n / 12) : null);
        }
      }
      else {
        const rodante = drop;
        if (rodante ? sub !== 0 : sub === 2) m.bajo(t, ch.bajo * (rodante && sub === 3 ? 2 : 1), T.paso * 0.9, corte);
      }
    }

    // acordes
    if (mz ? mz.acordes[s.id] : drop) {
      if (est === 'house') { if (i === 2 || i === 6 || i === 10 || i === 14) m.organo(t, ch.acorde, T.paso * 1.5); }
      else if (est === 'hard') { if (i === 0 && c % 2 === 0) m.stab(t, ch.acorde, 4200); }
      else if (est === 'industrial') {
        if (i === 6 || i === 14) m.metalazo(t, i === 14 ? 1 : 0.6, 2600);
        if (i === 0 && c % 2 === 0) m.stabDuro(t, ch.acorde, 2600);
        if (i === 12 && c % 4 === 3) m.estallido(t, T.beat);
        if (s.id === 'drop2' && i === 0 && c % 2 === 0) m.sirena(t, ch.acorde[0], T.beat * 3.5);
      }
      else if (est === 'schranz') {
        if (sub === 2) m.metalazo(t, 0.45 + (i === 14 ? 0.4 : 0), 3400);             // bucle de chapa a contratiempo
        if (i === 0) m.stabDuro(t, ch.acorde, s.id === 'drop2' ? 4200 : 2800);
        if (s.id === 'drop2' && i === 12 && c % 2 === 1) m.estallido(t, T.beat * 0.8);
      }
      else if (est === 'acid') { if (s.id === 'drop2' && i === 0 && c % 4 === 0) m.stabDuro(t, ch.acorde, 3600); }
      else if (est === 'melodico') {
        // colchón abierto y arpegio en corcheas; en el drop final entra la melodía principal
        if (i === 0 && c % 2 === 0) m.pad(t, ch.acorde, T.beat * 8);
        if (sub === 0 || sub === 2) m.arp(t, ch.arp[[0, 1, 2, 1, 0, 2, 1, 2][i / 2]] * (c % 2 ? 2 : 1));
        const n = T.melodia[i];
        if (s.id === 'drop2' && n >= 0) {
          const f = n === 3 ? ch.arp[0] * 2 : ch.arp[n];
          m.instrumento('synth', t, f, T.paso * 2.6, { brillo: 1, dist: 0, eco: 2, sala: 2 });
        }
      }
      else if (est === 'breaks') {
        // stab de rave y, en el drop final, el piano de rave sobre el bombo partido
        if (i === 6 || i === 14) m.stab(t, ch.acorde, s.id === 'drop2' ? 3600 : 2800);
        if (s.id === 'drop2' && [0, 3, 10].includes(i)) for (const f of ch.acorde) m.instrumento('piano', t, f * 2, T.paso * 2.5, { brillo: 2, dist: 0, eco: 1, sala: 1 });
      }
      else if (i === 6 || i === 14 || (s.id === 'drop2' && i === 10)) m.stab(t, ch.acorde, s.id === 'drop2' ? 3400 : 2400);
    }

    // tu capa del estudio: en los drops, en la segunda mitad de la subida y al principio del final
    if (capa && capa.riff[i] >= 0 && (mz ? mz.melodia[s.id] : suenaCapa(capa, s.id, c))) {
      const vol = s.id === 'subida' || s.id === 'intro' ? 0.6 : 1;
      m.instrumento(capa.instrumento, t, frecuenciaRiff(capa, capa.riff[i], ch), T.paso * duracionPasos(capa.riff, i) * 0.95,
        { brillo: capa.brillo, dist: capa.dist, eco: Math.round(capa.eco * vol), sala: capa.sala, reves: capa.reves });
    }

    // tu estribillo y tu voz: dos pistas más que suenan a la vez que la melodía, donde las pongas en la mezcla
    for (const [pista, id] of [[T.capaB, 'estribillo'], [T.capaV, 'voz']]) {
      if (mz && pista && pista.riff[i] >= 0 && mz[id]?.[s.id]) {
        m.instrumento(pista.instrumento, t, frecuenciaRiff(pista, pista.riff[i], ch), T.paso * duracionPasos(pista.riff, i) * 0.95,
          { brillo: pista.brillo, dist: pista.dist, eco: pista.eco, sala: pista.sala, reves: pista.reves });
      }
    }

    // colchón en la intro y en el break
    const colchon = mz ? mz.pad[s.id] : (s.id === 'intro' && c < 4 || s.id === 'break');
    if (colchon && i === 0 && c % 2 === 0) m.pad(t, ch.acorde, T.beat * 8);
    const cb = s.compases - 4;                                       // los últimos 4 compases de la parte
    if (s.id === 'break' && c >= cb && (i === 6 || i === 14) && (!mz || mz.acordes.break || mz.pad.break)) m.stab(t, ch.acorde, 900 + 2000 * (c - cb) / 4);

    // subidas de ruido antes de cada drop (4 compases antes)
    if ((s.id === 'subida' || s.id === 'break') && c === Math.max(0, cb) && i === 0) m.riser(t, T.beat * 4 * Math.min(4, s.compases));

    // arpegio en el drop final (en hard, a semicorcheas completas)
    const arp = mz ? mz.arp[s.id] : s.id === 'drop2' && !['industrial', 'acid', 'schranz', 'melodico', 'breaks'].includes(est);
    if (arp && (est === 'hard' || sub !== 1)) m.arp(t, ch.arp[(i * 2 + compas) % 3] * (i % 8 < 4 ? 1 : 2));
  }
}

// la noche 1: dos temas del mismo estilo (el del DJ elegido)
export function setlist(estilo = 'techno', noche = 1) {
  const tonos = { techno: ['am', 'fm'], house: ['dm', 'em'], hard: ['em', 'fm'] }[estilo];
  if (estilo === 'hard') {
    if (noche === 1) return [
      crearTema({ titulo: 'Apertura', estilo: 'hard', tono: 'em' }),
      crearTema({ titulo: 'Hierro', estilo: 'industrial', tono: 'fm', variante: 1 }),
    ];
    return [
      crearTema({ titulo: 'Lleno', estilo: 'acid', tono: 'am' }),
      crearTema({ titulo: 'Hielo', estilo: 'schranz', tono: 'em', variante: 1 }),
      crearTema({ titulo: 'Techo', estilo: 'industrial', tono: 'fm', variante: 1 }),
    ];
  }
  // techno se cruza con el melódico; house con los breaks
  const primo = estilo === 'house' ? 'breaks' : 'melodico';
  if (noche === 1) return [
    crearTema({ titulo: 'Apertura', estilo, tono: tonos[0] }),
    crearTema({ titulo: 'Bombo Cero', estilo: primo, tono: tonos[1], variante: 1 }),
  ];
  // noche 2: calentar, el CO2 y el techo
  const otro = ['am', 'dm', 'fm', 'em'].find(t => !tonos.includes(t));
  return [
    crearTema({ titulo: 'Lleno', estilo, tono: tonos[1] }),
    crearTema({ titulo: 'Hielo', estilo: primo, tono: otro, variante: 1 }),
    crearTema({ titulo: 'Techo', estilo, tono: tonos[0], variante: 1 }),
  ];
}

// demo: un tema de cada estilo duro, para escucharlos seguidos (?demo en la portada)
export function setlistDura() {
  return [
    crearTema({ titulo: 'Hard', estilo: 'hard', tono: 'em', variante: 1 }),
    crearTema({ titulo: 'Industrial', estilo: 'industrial', tono: 'fm', variante: 1 }),
    crearTema({ titulo: 'Acid', estilo: 'acid', tono: 'am', variante: 1 }),
    crearTema({ titulo: 'Schranz', estilo: 'schranz', tono: 'em', variante: 1 }),
    crearTema({ titulo: 'Melódico', estilo: 'melodico', tono: 'fm', variante: 1 }),
    crearTema({ titulo: 'Breaks', estilo: 'breaks', tono: 'dm', variante: 1 }),
  ];
}
