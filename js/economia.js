import { FAMILIA } from './sesion.js';
// La economía cerrada de Sala Cero (fórmulas del doc «Sala de fiestas VR — definición del juego»).
// Números de partida: se afinan jugando.

export const AFORO = 150;
export const CAJA_INICIAL = 1500;
export const FIJO_NOCHE = 300;          // personal y luz
export const COSTE_COPA = 2;

// DJs inventados por noche
export const DJS = {
  1: [
    { id: 'brisa', nombre: 'Hermanos Brisa', estilo: 'house', oyentes: 22000, cache: 200, tiron: 0.75, frase: 'Público fiel de barrio. Ambiente de sonrisa.' },
    { id: 'kerr', nombre: 'Nadia Kerr', estilo: 'techno', oyentes: 48000, cache: 400, tiron: 1.0, frase: 'Vende bien en salas pequeñas.' },
    { id: 'volta', nombre: 'VOLTA', estilo: 'hard', oyentes: 120000, cache: 900, tiron: 1.5, frase: 'Llena cualquier sitio. Caro.' },
  ],
  2: [
    { id: 'marasol', nombre: 'Mara Sol', estilo: 'house', oyentes: 29000, cache: 260, tiron: 0.98, frase: 'Sube como la espuma en la costa.' },
    { id: 'kobalt', nombre: 'Kobalt', estilo: 'techno', oyentes: 62000, cache: 520, tiron: 1.3, frase: 'Técnico, oscuro, siempre puntual.' },
    { id: 'hexa', nombre: 'HEXA', estilo: 'hard', oyentes: 156000, cache: 1170, tiron: 1.95, frase: 'El nombre del que habla todo el mundo.' },
  ],
};

// carteles: el estilo encaja más o menos con el género (1,15 encaja · 1,0 neutro · 0,8 choca)
export const CARTELES = [
  { id: 'neon', nombre: 'Neón', coste: 80, encaje: { techno: 1.0, house: 1.0, hard: 1.15 } },
  { id: 'crudo', nombre: 'Crudo', coste: 50, encaje: { techno: 1.15, house: 0.8, hard: 1.0 } },
  { id: 'psico', nombre: 'Psicodélico', coste: 120, encaje: { techno: 0.8, house: 1.15, hard: 0.8 } },
];

export const ENTRADAS = [8, 12, 16];
export const COPAS = [6, 8, 10];
export const PROMOS = [{ coste: 0, factor: 1.0 }, { coste: 100, factor: 1.15 }, { coste: 250, factor: 1.3 }];
export const EXTRAS = [
  { id: 'nada', nombre: 'Nada', coste: () => 0 },
  { id: 'agua', nombre: 'Agua gratis en barra', coste: () => 60, energia: 0.05, copas: 0.9 },
  { id: 'chupito', nombre: 'Chupito de bienvenida', coste: n => n * 1, energia: 0.05, copas: 1 },
];

// efectos: se compran una vez y quedan para siempre
export const EFECTOS = [
  { id: 'humo', nombre: 'Máquina de humo', nivel: 1, precio: 120, nota: 'Los haces se ven en el aire' },
  { id: 'laser', nombre: 'Láser', nivel: 1, precio: 300, nota: 'Foco láser en la mesa de luces' },
  { id: 'co2', nombre: 'Cañones de CO2', nivel: 1, precio: 250, nota: 'Chorro de frío donde lo pongas en la mesa de luces' },
  { id: 'pantallas', nombre: 'Pantallas 360°', nivel: 1, precio: 800, nota: 'Las paredes de la sala pasan a ser pantalla' },
];

// imprevistos: cada víspera Tito plantea uno con dos salidas
// opción: coste (pagas antes de abrir) · publico (×) · energia (+) · costeCopa · aforo (máximo) · invitados (entradas gratis)
export const EVENTOS = [
  { id: 'rider', texto: 'El técnico de sonido pide una hora más de prueba para que tu tema suene redondo.',
    a: { texto: 'Se la pago (80 €)', coste: 80, energia: 0.06, nota: 'Suenas mejor: la sala arranca más arriba' },
    b: { texto: 'Con lo que hay', energia: -0.05, nota: 'La mezcla sale algo plana' } },
  { id: 'lluvia', texto: 'Dan lluvia para el sábado. La cola se va a mojar.',
    a: { texto: 'Alquilo carpa (150 €)', coste: 150, nota: 'Nadie se va de la cola' },
    b: { texto: 'Me la juego', publico: 0.85, nota: 'Un 15 % menos de público' } },
  { id: 'influencer', texto: 'Una influencer quiere entrar gratis con 5 amigos y subir stories.',
    a: { texto: 'Que pasen', invitados: 6, publico: 1.12, nota: '6 entradas gratis, +12 % de público' },
    b: { texto: 'Que paguen', nota: 'Todo igual' } },
  { id: 'vecinos', texto: 'Los vecinos se quejaron del ruido. Amenazan con llamar.',
    a: { texto: 'Insonorizo la puerta (200 €)', coste: 200, nota: 'Puedes darle caña' },
    b: { texto: 'Bajo el volumen al final', energia: -0.07, nota: 'La sala se enfría un poco' } },
  { id: 'bebidas', texto: 'El de las bebidas ofrece un lote barato si pago hoy.',
    a: { texto: 'Compro el lote (100 €)', coste: 100, costeCopa: 1, nota: 'Cada copa te cuesta 1 € en vez de 2' },
    b: { texto: 'No, gracias', nota: 'Todo igual' } },
  { id: 'portero', texto: 'Para aforo completo falta un portero esta noche.',
    a: { texto: 'Lo contrato (120 €)', coste: 120, nota: 'Aforo completo: 150' },
    b: { texto: 'Sin portero', aforo: 110, nota: 'Como mucho entran 110' } },
];
export const eventoDe = d => EVENTOS.find(e => e.id === d.evento?.id) || null;
export const opcionDe = d => { const e = eventoDe(d); return e && d.evento.opcion ? e[d.evento.opcion] : {}; };

export function nuevaPartida() {
  return { noche: 1, caja: CAJA_INICIAL, reputacion: 1.0, nivel: 1, inventario: {}, historial: [], eventos: [] };
}

// decisiones por defecto de una víspera (con su imprevisto, sin repetir los ya vistos)
export function nuevasDecisiones(partida) {
  const vistos = partida.eventos || [];
  const libres = EVENTOS.filter(e => !vistos.includes(e.id));
  const ev = (libres.length ? libres : EVENTOS)[Math.floor(Math.random() * (libres.length || EVENTOS.length))];
  return { dj: null, cartel: null, impreso: false, entrada: 12, copa: 8, promo: 0, extra: 'nada', compras: {}, evento: { id: ev.id, opcion: null } };
}

// el artista eres tú: tu tema cierra la noche. El tirón crece con las noches; el directo cuesta su equipo de sonido
export function artistaDe(partida) {
  const t = partida.tema, n = Math.min(2, partida.noche);
  return { id: 'tu', nombre: t?.titulo || 'Tu tema', estilo: FAMILIA[t?.estilo] || 'techno', oyentes: 0,
    cache: n === 1 ? 220 : 320, tiron: n === 1 ? 0.95 : 1.25, frase: '' };
}
export const djDe = (partida, d) => (d.dj === 'tu' ? artistaDe(partida) : DJS[Math.min(2, partida.noche)].find(x => x.id === d.dj) || null);
export const cartelDe = d => CARTELES.find(c => c.id === d.cartel) || null;

// gasto comprometido antes de abrir (lo que no depende de cuánta gente venga)
export function gastosPrevistos(partida, d) {
  const dj = djDe(partida, d), cartel = cartelDe(d);
  let g = FIJO_NOCHE + (dj?.cache || 0) + (cartel?.coste || 0) + PROMOS[d.promo].coste;
  for (const id of Object.keys(d.compras)) g += EFECTOS.find(e => e.id === id).precio;
  const extra = EXTRAS.find(e => e.id === d.extra);
  if (extra.id === 'agua') g += extra.coste();
  g += opcionDe(d).coste || 0;
  return g;
}

// gente estimada sin azar (la que muestra el portátil)
export function estimarAsistencia(partida, d, dj = djDe(partida, d)) {
  if (!dj) return 0;
  const cartel = cartelDe(d), encaje = cartel ? cartel.encaje[dj.estilo] : 1;
  const op = opcionDe(d);
  const bruto = 100 * dj.tiron * encaje * PROMOS[d.promo].factor * Math.pow(12 / d.entrada, 1.2) * partida.reputacion * (op.publico || 1);
  return Math.min(op.aforo || AFORO, Math.round(bruto));
}

// al abrir puertas: se sortea el azar y se fija la gente
export function abrirPuertas(partida, d, azar = 0.85 + Math.random() * 0.3) {
  const dj = djDe(partida, d), cartel = cartelDe(d);
  const encaje = cartel ? cartel.encaje[dj.estilo] : 1;
  const op = opcionDe(d);
  const bruto = 100 * dj.tiron * encaje * PROMOS[d.promo].factor * Math.pow(12 / d.entrada, 1.2) * partida.reputacion * azar * (op.publico || 1);
  const asistencia = Math.max(8, Math.min(op.aforo || AFORO, Math.round(bruto)));
  const extra = EXTRAS.find(e => e.id === d.extra);
  const inv = { ...partida.inventario, ...d.compras };
  const energiaInicial = Math.max(0.15, 0.35 + (extra.energia || 0) + (inv.humo ? 0.05 : 0) + (op.energia || 0));
  return { asistencia, azar, encaje, energiaInicial, inventario: inv, estilo: dj.estilo };
}

// acierto de la mesa de luces (0..1): reglas de técnico
export function aciertoLuces(programa) {
  let p = 0, total = 0;
  const regla = (ok, peso = 1) => { total += peso; if (ok) p += peso; };
  for (const id of ['drop', 'drop2']) {
    const e = programa[id];
    regla(e.foco !== 'wash', 2);            // en el drop, haces o láser
    regla(e.estrobo);                      // y estrobo
    regla(e.entrada === 'blackout' || e.entrada === 'corte');
  }
  regla(!programa.break.estrobo); regla(programa.break.foco === 'wash');
  regla(programa.intro.entrada === 'fade'); regla(!programa.intro.estrobo);
  regla(programa.final.entrada === 'fade');
  // que no todo tenga el mismo color
  regla(new Set(Object.values(programa).map(e => e.colores[0])).size >= 3);
  return p / total;
}

// la caja al amanecer
export function cerrarNoche(partida, d, puertas, actuacion, programa) {
  const dj = djDe(partida, d), extra = EXTRAS.find(e => e.id === d.extra);
  const n = puertas.asistencia;
  const copasPP = 1.5 * (0.5 + actuacion.energiaMedia) * Math.pow(8 / d.copa, 1.5) * (extra.copas || 1);
  const copas = Math.round(n * copasPP);
  const luces = aciertoLuces(programa);
  const nota = 0.6 * actuacion.precision + 0.25 * luces + 0.15 * (n / AFORO);
  const op = opcionDe(d), invitados = Math.min(n, op.invitados || 0);
  const lineas = [
    { t: `Entradas ${n - invitados} × ${d.entrada} €`, v: (n - invitados) * d.entrada },
    { t: `Barra ${copas} copas × ${d.copa} €`, v: copas * d.copa },
    { t: `Coste de las copas`, v: -copas * (op.costeCopa ?? COSTE_COPA) },
    { t: dj.id === 'tu' ? 'Sonido en directo' : `DJ ${dj.nombre}`, v: -dj.cache },
    { t: `Cartel ${cartelDe(d)?.nombre || '—'}`, v: -(cartelDe(d)?.coste || 0) },
    { t: 'Personal y luz', v: -FIJO_NOCHE },
  ];
  if (PROMOS[d.promo].coste) lineas.push({ t: 'Promoción en redes', v: -PROMOS[d.promo].coste });
  if (extra.id !== 'nada') lineas.push({ t: extra.nombre, v: -(extra.id === 'agua' ? extra.coste() : extra.coste(n)) });
  for (const id of Object.keys(d.compras)) { const e = EFECTOS.find(x => x.id === id); lineas.push({ t: e.nombre, v: -e.precio }); }
  if (op.coste) lineas.push({ t: op.texto.replace(/ \(.*\)$/, ''), v: -op.coste });
  const beneficio = lineas.reduce((a, l) => a + l.v, 0);
  const repAntes = partida.reputacion;
  const repDespues = Math.max(0.5, Math.min(2, repAntes * (0.85 + 0.3 * nota)));
  return { lineas, beneficio, copas, nota, luces, precision: actuacion.precision, energiaMedia: actuacion.energiaMedia, asistencia: n, repAntes, repDespues };
}

export function aplicarCierre(partida, d, cierre) {
  partida.caja += cierre.beneficio;
  partida.reputacion = cierre.repDespues;
  Object.assign(partida.inventario, d.compras);
  partida.historial.push({ noche: partida.noche, ...cierre });
  (partida.eventos ||= []).push(d.evento?.id);
  partida.noche++;
  partida.nivel = Math.min(3, partida.noche);
}

export const euros = v => `${v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString('es-ES')} €`;
export const miles = v => v.toLocaleString('es-ES');
