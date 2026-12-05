// Tu capa para la base: un riff de 16 pasos (guitarra, piano o synth) y un bajo propio opcional.
// Se graba y se edita en la víspera (pestaña Estudio del portátil) y esa noche suena en los drops
// de todos los temas, siguiendo los acordes de cada uno.

export const INSTRUMENTOS = [
  { id: 'guitarra', nombre: 'Guitarra' },
  { id: 'piano', nombre: 'Piano' },
  { id: 'synth', nombre: 'Synth' },
  { id: 'micro', nombre: 'Tu voz' },
];
// filas de la rejilla, de abajo arriba: grados sobre la raíz del acorde que suene
export const GRADOS = [
  { id: '1', nombre: '1ª', semi: () => 0 },
  { id: '2', nombre: '2ª', semi: () => 2 },
  { id: '3', nombre: '3ª', semi: menor => (menor ? 3 : 4) },
  { id: '5', nombre: '5ª', semi: () => 7 },
  { id: '7', nombre: '7ª', semi: () => 10 },
  { id: '8', nombre: '8ª', semi: () => 12 },
];
export const AJUSTES = [
  { id: 'brillo', nombre: 'Brillo', valores: ['Oscuro', 'Medio', 'Brillante'] },
  { id: 'dist', nombre: 'Distorsión', valores: ['Limpia', 'Crunch', 'A tope'] },
  { id: 'eco', nombre: 'Eco', valores: ['No', 'Poco', 'Mucho'] },
  { id: 'sala', nombre: 'Sala', valores: ['Seca', 'Media', 'Catedral'] },
  { id: 'octava', nombre: 'Octava', valores: ['Grave', 'Media', 'Aguda'] },
  { id: 'donde', nombre: 'Dónde suena', valores: ['Drops', '+ Break', 'Todo'] },
];

export function nuevaCapa() {
  return { instrumento: 'guitarra', riff: Array(16).fill(-1), bajo: Array(16).fill(0), brillo: 1, dist: 1, eco: 1, sala: 1, octava: 1, donde: 0, reves: false };
}
// capas guardadas con versiones anteriores: completa lo que falte
export const completarCapa = capa => Object.assign(nuevaCapa(), capa || {});
// ¿suena tu capa en esta sección del tema? (c = compás dentro de la sección)
export function suenaCapa(capa, seccion, c) {
  if (seccion === 'drop' || seccion === 'drop2') return true;
  if (seccion === 'subida') return c >= 4;
  if (seccion === 'final') return c < 4 || capa.donde === 2;
  if (seccion === 'break') return capa.donde >= 1;
  return capa.donde === 2;                                       // intro
}
export const notasCapa = capa => (capa?.riff || []).filter(g => g >= 0).length;
export const bajoActivo = capa => (capa?.bajo || []).some(b => b > 0);
export const capaActiva = capa => !!capa && (notasCapa(capa) > 0 || bajoActivo(capa));

// frecuencia de un paso del riff sobre un acorde { raiz (MIDI), menor }
export function frecuenciaRiff(capa, fila, acorde) {
  const midi = acorde.raiz + 12 * (capa.octava - 1) + GRADOS[fila].semi(acorde.menor);
  return 440 * Math.pow(2, (midi - 69) / 12);
}
// cuánto dura cada nota: hasta la siguiente (máx. 4 pasos)
export function duracionPasos(riff, i) {
  for (let k = 1; k <= 4; k++) if (riff[(i + k) % 16] >= 0) return k;
  return 4;
}

// «Inspírame»: un riff con sentido rítmico (acentos en los tiempos, notas de paso)
export function inspirar(capa, instrumento = capa.instrumento) {
  const r = Math.random;
  const patrones = [
    [0, -1, 0, -1, 3, -1, 0, 3, -1, 0, -1, 4, 3, -1, 0, -1],     // riff de quintas
    [0, 0, -1, 0, -1, 0, 3, -1, 0, 0, -1, 0, 5, -1, 4, -1],      // galope
    [2, -1, 3, -1, 2, -1, 0, -1, 2, -1, 3, -1, 4, -1, 3, -1],    // melodía
    [0, -1, -1, 5, -1, -1, 3, -1, -1, 0, -1, -1, 4, -1, 3, -1],  // sincopado
  ];
  const base = patrones[Math.floor(r() * patrones.length)];
  capa.instrumento = instrumento;
  capa.riff = base.map(g => (g >= 0 && r() < 0.12 ? Math.min(5, g + 1) : g));
  if (r() < 0.6) capa.bajo = Array.from({ length: 16 }, (_, i) => (i % 4 === 2 ? 1 : i % 8 === 7 ? 2 : 0));
  return capa;
}
