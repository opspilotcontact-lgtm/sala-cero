// Tu tema: lo creas en la víspera y cierra la noche.
// Estilo, tonalidad y tempo · largo de cada parte · tu batería (lo que vas a tocar) · tus tres pistas
// (melodía, estribillo y voz, que suenan a la vez) · la mezcla: qué suena en cada parte.
// Todo arranca de una plantilla sacada de los patrones reales de cada estilo.
import { crearTema, ESTILOS } from './tema.js';
import { nuevaCapa, completarCapa, inspirar, notasCapa } from './estudio.js';

export const PARTES = [
  { id: 'intro', nombre: 'Intro', largos: [4, 8], nota: 'Entra la gente: bombo y poco más' },
  { id: 'subida', nombre: 'Subida', largos: [4, 8], nota: 'Tensión hacia el drop' },
  { id: 'drop', nombre: 'Drop', largos: [8, 16], nota: 'Todo dentro: el primer golpe de luz' },
  { id: 'break', nombre: 'Break', largos: [4, 8], nota: 'Se para el bombo: carga el subidón' },
  { id: 'drop2', nombre: 'Drop final', largos: [8, 16], nota: 'El momento grande de la noche' },
  { id: 'final', nombre: 'Final', largos: [4, 8], nota: 'Se va apagando' },
];
export const PIEZAS = [
  { id: 'crash', nombre: 'Crash', color: '#ff8a3b' },
  { id: 'ride', nombre: 'Ride', color: '#ffd23b' },
  { id: 'charles', nombre: 'Charles', color: '#7dffb0' },
  { id: 'tom1', nombre: 'Tom 1', color: '#3bd1ff' },
  { id: 'tom2', nombre: 'Tom 2', color: '#5b8cff' },
  { id: 'caja', nombre: 'Caja', color: '#b65bff' },
  { id: 'bombo', nombre: 'Bombo', color: '#ff3b5c' },
];
export const CAPAS = [
  { id: 'bajo', nombre: 'Bajo', color: '#ff3b5c' },
  { id: 'acordes', nombre: 'Acordes', color: '#ff8a3b' },
  { id: 'pad', nombre: 'Colchón', color: '#7a8cff' },
  { id: 'arp', nombre: 'Arpegio', color: '#3bd1ff' },
  { id: 'melodia', nombre: 'Melodía', color: '#7dffb0' },
  { id: 'estribillo', nombre: 'Estribillo', color: '#ff2bd6' },
  { id: 'voz', nombre: 'Voz', color: '#ffd23b' },
];
// tus pistas: cada una con su instrumento y su rejilla; suenan juntas, encima de la base
export const PISTAS = [
  { id: 'melodia', nombre: 'Melodía', color: '#7dffb0' },
  { id: 'estribillo', nombre: 'Estribillo', color: '#ff2bd6' },
  { id: 'voz', nombre: 'Voz', color: '#ffd23b' },
];
export const ESTILOS_TEMA = ['techno', 'melodico', 'house', 'breaks', 'hard', 'industrial', 'acid', 'schranz'];
export const TONOS = [
  { id: 'am', nombre: 'La menor', acordes: 'Lam · Lam · Fa · Sol' },
  { id: 'dm', nombre: 'Re menor', acordes: 'Rem · Sib · Do · Lam' },
  { id: 'fm', nombre: 'Fa menor', acordes: 'Fam · Lab · Mib · Fam' },
  { id: 'em', nombre: 'Mi menor', acordes: 'Mim · Mim · Do · Re' },
];
// la familia decide qué carteles encajan y qué temas de la sala calientan antes del tuyo
export const FAMILIA = { techno: 'techno', melodico: 'techno', house: 'house', breaks: 'house', hard: 'hard', industrial: 'hard', acid: 'hard', schranz: 'hard' };
const TONO_ESTILO = { techno: 'am', melodico: 'fm', house: 'dm', breaks: 'dm', hard: 'em', industrial: 'fm', acid: 'am', schranz: 'em' };
const NOMBRES = ['Bombo Cero', 'Luz de Cabina', 'Hora Punta', 'Sótano', 'Las Cinco', 'Sin Techo', 'Cola Larga', 'Último Metro', 'Calor', 'Pista Llena', 'Neón', 'Frío Fuera'];
export const nombreAlAzar = (antes = '') => { let n; do n = NOMBRES[Math.floor(Math.random() * NOMBRES.length)]; while (n === antes); return n; };

// qué capas suenan por defecto en cada parte
function mezclaInicial(estilo) {
  const m = {}, en = ids => Object.fromEntries(PARTES.map(p => [p.id, ids.includes(p.id)]));
  m.bajo = en(['intro', 'subida', 'drop', 'drop2', 'final']);
  m.acordes = en(['drop', 'drop2']);
  m.pad = en(['intro', 'break']);
  m.arp = en(estilo === 'melodico' ? ['drop', 'drop2'] : ['drop2']);
  m.melodia = en(['drop', 'drop2']);
  m.estribillo = en(['drop2']);
  m.voz = en(['break', 'drop2']);
  return m;
}

// plantilla de batería: un compás representativo de cada parte, sacado de la partitura del estilo
function bateriaInicial(estilo) {
  const T = crearTema({ titulo: 'plantilla', estilo, tono: TONO_ESTILO[estilo], variante: 1 });
  const bat = {};
  // compás de muestra por parte (relativo a su inicio): uno sin redoble y con todo lo que lleva
  const muestra = { intro: 4, subida: 5, drop: 1, break: -1, drop2: 1, final: 0 };
  for (const s of T.secciones) {
    const g = Object.fromEntries(PIEZAS.map(p => [p.id, Array(16).fill(0)]));
    if (muestra[s.id] >= 0) {
      const b = s.inicio + muestra[s.id] * 16;
      for (const n of T.notas) if (n.paso >= b && n.paso < b + 16 && n.pieza !== 'crash') {
        const pz = n.pieza === 'charlesAbierto' ? 'charles' : n.pieza;
        if (g[pz]) g[pz][n.paso - b] = 1;
      }
    }
    bat[s.id] = g;
  }
  return bat;
}

export function nuevoTema(estilo = 'techno', melodia = null) {
  return {
    titulo: nombreAlAzar(), estilo, tono: TONO_ESTILO[estilo], bpm: ESTILOS[estilo].bpm,
    largos: Object.fromEntries(PARTES.map(p => [p.id, p.largos[1]])),
    redobles: { intro: false, subida: true, drop: true, break: false, drop2: true, final: false },
    bateria: bateriaInicial(estilo), mezcla: mezclaInicial(estilo),
    // la plantilla trae melodía y estribillo de muestra (si no hay una tuya de antes): se borran con un toque
    melodia: completarCapa(melodia && notasCapa(melodia) ? melodia : inspirar(nuevaCapa(), 'guitarra')),
    estribillo: completarCapa(inspirar({ ...nuevaCapa(), brillo: 2, dist: 0, eco: 2, sala: 2, octava: 2, bajo: Array(16).fill(0) }, 'synth')),
    voz: vozVacia(),
    paso: 0, listo: false,
  };
}
const vozVacia = () => completarCapa({ instrumento: 'micro', eco: 2, sala: 1, octava: 1 });
// temas guardados antes de la pista de voz
export function completarTema(tema) {
  if (!tema) return tema;
  if (!tema.voz) tema.voz = vozVacia();
  if (!tema.mezcla.voz) tema.mezcla.voz = Object.fromEntries(PARTES.map(p => [p.id, p.id === 'break' || p.id === 'drop2']));
  return tema;
}
// cambiar de estilo rehace batería, base y tempo (la melodía y el estribillo se quedan)
export function cambiarEstilo(tema, estilo) {
  Object.assign(tema, { estilo, tono: TONO_ESTILO[estilo], bpm: ESTILOS[estilo].bpm, bateria: bateriaInicial(estilo), mezcla: mezclaInicial(estilo) });
}
export const plantillaBateria = (tema, parte) => { tema.bateria[parte] = bateriaInicial(tema.estilo)[parte]; };

// la partitura que tocas: tu patrón compás a compás, el crash de entrada en los drops y los redobles
function notasPropias(T, tema) {
  const n = [], hay = new Set(), nota = (paso, pieza) => { const k = `${paso}|${pieza}`; if (!hay.has(k)) { hay.add(k); n.push({ paso, pieza }); } };
  for (const s of T.secciones) {
    const g = tema.bateria[s.id];
    for (let c = 0; c < s.compases; c++) {
      const b = s.inicio + c * 16, ultimo = c === s.compases - 1;
      if (ultimo && tema.redobles[s.id] && s.id !== 'final') {
        // redoble estándar: charles, caja y toms bajando
        for (const k of [0, 4, 8, 12]) nota(b + k, 'bombo');
        nota(b + 2, 'charles'); nota(b + 6, 'charles'); nota(b + 4, 'caja');
        nota(b + 12, 'tom1'); nota(b + 13, 'tom1'); nota(b + 14, 'tom2'); nota(b + 15, 'tom2');
        continue;
      }
      for (const p of PIEZAS) for (let i = 0; i < 16; i++) if (g[p.id][i]) nota(b + i, p.id);
      if (c === 0 && (s.id === 'drop' || s.id === 'drop2')) nota(b, 'crash');        // el golpe de luz
      if (s.id === 'final' && ultimo) { nota(b, 'crash'); nota(b, 'bombo'); }
    }
  }
  return n.sort((a, b) => a.paso - b.paso);
}

// el tema listo para la noche (o para escucharlo en la víspera)
export function temaPropio(tema) {
  completarTema(tema);
  const T = crearTema({ titulo: tema.titulo, estilo: tema.estilo, tono: tema.tono, variante: 1, bpm: tema.bpm, largos: tema.largos });
  T.notas = notasPropias(T, tema);
  T.mezcla = tema.mezcla; T.capa = tema.melodia; T.capaB = tema.estribillo; T.capaV = tema.voz; T.propio = true; T.autor = tema;
  return T;
}

// cuánto cuesta tocarlo: golpes por segundo en el drop final
export function dificultadTema(tema) {
  const g = tema.bateria.drop2; let golpes = 0;
  for (const p of PIEZAS) golpes += g[p.id].reduce((a, b) => a + b, 0);
  const gps = golpes / (16 * 60 / tema.bpm / 4);
  return { gps, nombre: gps < 4.5 ? 'Tranquilo' : gps < 6.5 ? 'Movido' : gps < 8 ? 'Exigente' : 'Bestia' };
}
