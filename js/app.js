// Sala Cero · v0: víspera en realidad mixta (creas tu tema) + noche en la sala + caja al amanecer.
// Flujo: vispera → transicion → (calibrar) → listo ⇄ tocando → entreTemas → … → finNoche → amanecer → vispera
// La sesión es de realidad mixta (passthrough) si las gafas la ofrecen: la víspera se ve sobre tu mesa real
// y la noche tapa la habitación con la sala (fondo opaco). Sin realidad mixta, la víspera va en un cuarto virtual.
// En el PC: «Probar en el PC» (ratón para la víspera, teclado para la batería).
import * as THREE from 'three';
import { Motor } from './audio.js';
import { setlist, setlistDura, Base } from './tema.js';
import { Bateria, TECLAS } from './bateria.js';
import { Guia } from './guia.js';
import { Sala } from './sala.js';
import { Panel } from './panel.js';
import { Luces, PROGRAMA_BASE } from './luces.js';
import { Vispera } from './vispera.js';
import { Climax } from './climax.js';
import { temaPropio } from './sesion.js';
import { Revelado } from './revelado.js';
import { Menu } from './menu.js';
import { LuzMR } from './luzmr.js';
import { FxSala } from './fx.js';
import { nuevaPartida, abrirPuertas, cerrarNoche, aplicarCierre } from './economia.js';
import { DIFICULTADES, dificultadGuardada, guardarDificultad, notasDificultad, estrellas, textoEstrellas, apuntarRecord } from './puntos.js';

const $ = id => document.getElementById(id);
const CLAVE_DESFASE = 'salacero.desfase';
const CAL_BEAT = 0.5;                       // calibración a 120 BPM
const NIEBLA = new THREE.FogExp2('#06060c', 0.045);
const FONDO_SALA = new THREE.Color('#030306');

// ---------- escena ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: true, powerPreference: 'high-performance', alpha: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.xr.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.02, 120);
scene.add(camera);

// fundido a negro pegado a la cabeza (transiciones)
const fundido = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 8), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false }));
fundido.renderOrder = 999; fundido.visible = false; camera.add(fundido);

const mundo = new THREE.Group(); scene.add(mundo);       // la sala + el kit
const motor = new Motor();
const sala = new Sala(mundo);
const climax = new Climax(sala.g);
const fx = new FxSala(sala.g);
const revelado = new Revelado(sala.g);
// menú de pausa: qué se puede hacer depende del momento
const menu = new Menu(scene, camera, motor, {
  pausable: () => ['tocando', 'calibrar'].includes(J.estado),
  dificultad: id => { J.dificultad = id; guardarDificultad(id); pintarOpciones(); },
  dificultadActual: () => J.dificultad,
  disponibles: () => {
    const l = [];
    if (J.estado === 'tocando' && !J.demo) {
      l.push(['repetir', 'Repetir el tema', () => { menu.cerrar(); base.detener(); empezarTema(); }]);
      l.push(['terminar', 'Terminar el tema', () => { menu.cerrar(); terminarTema(); }]);
    }
    if (mundo.visible && ['listo', 'entreTemas'].includes(J.estado)) l.push(['recal', 'Recalibrar', () => { menu.cerrar(); empezarCalibracion(); }]);
    if (renderer.xr.isPresenting) l.push(['colocar', escritorio.visible ? 'Recolocar la mesa' : 'Recolocar la batería', () => { menu.cerrar(); if (escritorio.visible) colocarEscritorio(); else colocarKit(); }]);
    l.push(['salir', 'Salir a la portada', () => salirAPortada()]);
    return l;
  },
});
async function salirAPortada() {
  // la partida se guarda al amanecer; lo de esta víspera o esta noche se pierde (como en un corte de luz)
  menu.cerrar();
  try { await renderer.xr.getSession()?.end(); } catch { /* sin sesión */ }
  location.reload();
}
const bateria = new Bateria(mundo, motor, alGolpe);
const guia = new Guia(bateria);
bateria.variante = (pieza, t) => J.estado === 'tocando' ? guia.variante(pieza, t) : pieza;
const panel = new Panel(mundo);
panel.colocar(bateria.h);
const base = new Base(motor);
const luces = new Luces();
const escritorio = new THREE.Group(); scene.add(escritorio);
const vispera = new Vispera(escritorio, motor, { alAbrir: abrirLaNoche, alSiguiente: siguienteVispera });
const luzMR = new LuzMR(scene);
vispera.conectarLuz(luzMR);

// ---------- estado ----------
const J = {
  estado: 'portada', modo: null,                   // modo: 'ar' | 'vr' | 'pc'
  desfase: parseFloat(localStorage.getItem(CLAVE_DESFASE)) || 0,
  calibrado: localStorage.getItem(CLAVE_DESFASE) !== null,
  partida: cargarPartida(), decisiones: null, programa: null, puertas: null,
  temas: [], iTema: 0, tema: null, t0: 0, tFin: 0,
  energia: 0.4, energiaSuma: 0, energiaN: 0, subidon: 0,
  golpe: 0, flash: 0, subidonDisparado: null, dropFinal: false,
  cal: null, mensaje: '', juicio: null, golpeLuz: new Set(),
  resultados: [], hasta: 0, trans: null, dificultad: dificultadGuardada(),
};
// portada: la sala de fondo
escritorio.visible = false; scene.background = FONDO_SALA; scene.fog = NIEBLA;
camera.position.set(0.05, 1.55, 0.45); camera.lookAt(0.05, 1.0, -1.0);

function cargarPartida() {
  try { const p = JSON.parse(localStorage.getItem('salacero.partida')); if (p && p.noche) return p; } catch { /* partida nueva */ }
  return nuevaPartida();
}
function guardarPartida() { localStorage.setItem('salacero.partida', JSON.stringify(J.partida)); }

function guardarDesfase(d) { J.desfase = d; J.calibrado = true; localStorage.setItem(CLAVE_DESFASE, String(d)); }

// qué se ve en cada fase
function verVispera() {
  escritorio.visible = true; mundo.visible = false;
  const passthrough = J.modo === 'ar';
  scene.background = passthrough ? null : new THREE.Color('#0d0b09');
  scene.fog = null;
  vispera.cuarto.visible = !passthrough;
  vispera.mesa.visible = !passthrough || !mesaReal;
  vispera.luzRM.visible = passthrough;
  if (J.modo === 'pc') { camera.position.set(0, 1.25, 0.36); camera.lookAt(0, 0.72, -0.2); }
}
function verSala() {
  escritorio.visible = false; mundo.visible = true;
  scene.background = FONDO_SALA; scene.fog = NIEBLA;
  NIEBLA.density = J.puertas?.inventario?.humo ? 0.045 : 0.02;
  if (J.modo === 'pc') { camera.position.set(0.05, 1.55, 0.45); camera.lookAt(0.05, 1.0, -1.0); }
}

// ---------- víspera ----------
function empezarVispera() {
  J.estado = 'vispera';
  vispera.empezar(J.partida);
  if (J.partida.noche > 2) vispera.finDelCorte();       // corte terminado: la pantalla final (tu tema, WAV, volver a empezar)
  verVispera();
  // la primera vez: bienvenida con lo básico (qué es, la víspera, la noche)
  if (menu.primeraVez && !J.demo) setTimeout(() => menu.abrir('bienvenida'), 600);
}
function abrirLaNoche(decisiones, programa) {
  J.decisiones = JSON.parse(JSON.stringify(decisiones));
  J.programa = JSON.parse(JSON.stringify(programa));
  J.puertas = abrirPuertas(J.partida, J.decisiones);
  // la sala calienta con temas de tu familia de estilo y tu tema cierra la noche (en la noche 2, el del techo)
  const calientan = setlist(J.puertas.estilo, J.partida.noche).slice(0, J.partida.noche === 1 ? 1 : 2);
  J.temas = [...calientan, temaPropio(J.partida.tema)];
  luces.programa = J.programa; luces.inv = J.puertas.inventario;
  sala.configurar({ asistencia: J.puertas.asistencia, humo: !!J.puertas.inventario.humo, cartel: vispera.cartelTextura, pantallas: !!J.puertas.inventario.pantallas });
  climax.reiniciar(); fx.reiniciar(); J.climaxVisto = null;
  J.iTema = 0; J.resultados = []; J.energia = J.puertas.energiaInicial; J.energiaSuma = 0; J.energiaN = 0;
  // la noche llama: 2,4 s de luces locas en tu habitación y el bombo tras la puerta; luego el fundido
  J.estado = 'llamada'; vispera.fiesta = { t: 0 };
  const beat = 60 / 128, t0 = motor.ahora + 0.05;
  for (let i = 0; i < 5; i++) motor.latido(t0 + i * beat, 0.6 + 0.1 * i);
}
function entrarEnLaSala() {
  motor.aplauso(motor.ahora + 0.2, 3, 0.3);
  J.entrando = true;
  fundir('#000', () => { vispera.fiesta = null; verSala(); if (renderer.xr.isPresenting) colocarKit(); },
    () => { if (J.calibrado) { J.estado = 'listo'; J.mensaje = ''; } else empezarCalibracion(); });
}
// fundido a un color: a mitad cambia de escena, al final sigue el juego
function fundir(color, alMedio, alFinal, sube = 1.2) {
  fundido.material.color.set(color);
  J.estado = 'transicion'; J.trans = { t: 0, cambiado: false, alMedio, alFinal, sube, entrada: !!J.entrando }; J.entrando = false;
}
// partida nueva conservando tu capa del estudio (es trabajo tuyo, no de la partida)
function partidaNueva() { const p = nuevaPartida(); if (J.partida?.estudio) p.estudio = J.partida.estudio; return p; }
function siguienteVispera() {
  if (J.partida.noche > 2) { J.partida = partidaNueva(); guardarPartida(); }
  empezarVispera();
}

// ---------- noche ----------
function empezarCalibracion() {
  base.detener(); guia.vaciar(); J.tema = null;
  const t = motor.ahora + 0.6, clics = [];
  for (let i = 0; i < 12; i++) { const tc = t + i * CAL_BEAT; motor.click(tc, i % 4 === 0); if (i >= 4) clics.push(tc); }
  J.cal = { clics, golpes: [], fin: t + 12 * CAL_BEAT + 0.4 };
  J.estado = 'calibrar';
}
function terminarCalibracion() {
  const difs = [];
  for (const g of J.cal.golpes) {
    let mejor = null;
    for (const c of J.cal.clics) if (mejor === null || Math.abs(g - c) < Math.abs(g - mejor)) mejor = c;
    if (mejor !== null && Math.abs(g - mejor) < 0.3) difs.push(g - mejor);
  }
  J.cal = null; J.estado = 'listo';
  if (difs.length < 5) { J.mensaje = `No pillé bastantes golpes. Pulsa ${teclaRecal()} para calibrar otra vez.`; return; }
  difs.sort((a, b) => a - b);
  guardarDesfase(THREE.MathUtils.clamp(difs[Math.floor(difs.length / 2)], -0.05, 0.3));
  J.mensaje = `Calibrado: ${Math.round(J.desfase * 1000)} ms de retraso.`;
}
function empezarTema() {
  const tema = J.temas[J.iTema];
  const t0 = motor.ahora + 0.4 + 4 * tema.beat;
  for (let i = 0; i < 4; i++) motor.click(t0 - (4 - i) * tema.beat, i === 0);
  Object.assign(J, { tema, t0, tFin: t0 + tema.duracion, juicio: null, dropFinal: false, mensaje: '' });
  J.subidon = 0; J.golpeLuz.clear(); J.co2Hecho = new Set(); J.seccionId = null;
  // el último tema de la noche 2 es el del techo
  J.climax = J.partida.noche === 2 && J.iTema === J.temas.length - 1;
  climax.reiniciar(); climax.activo = J.climax;
  revelado.mostrar(tema.propio ? tema : null);
  sala.fijarTitulo(tema.titulo);
  base.empezar(tema, t0);
  // primer tema de la noche 1: ventanas más anchas y pistas en el panel
  J.tutorial = !J.demo && J.partida.noche === 1 && J.iTema === 0;
  const dif = DIFICULTADES[J.dificultad];
  // la dificultad también simplifica tu tema; lo que no tocas lo toca la máquina por debajo
  const tuyas = notasDificultad(tema, J.demo ? 'normal' : J.dificultad);
  const clave = n => `${n.paso}|${n.pieza}`, quedan = new Set(tuyas.map(clave));
  J.relleno = { notas: tema.notas.filter(n => !quedan.has(clave(n))), i: 0, t0, paso: tema.paso };
  guia.cargar({ ...tema, notas: tuyas }, t0, J.desfase,
    { ventana: J.tutorial ? Math.max(0.18, dif.ventana) : dif.ventana, perfecto: J.tutorial ? Math.max(0.065, dif.perfecto) : dif.perfecto, anticipo: dif.anticipo });
  J.estado = 'tocando';
}
// la batería que la dificultad te quita suena sola, más floja, para que el tema no se quede cojo
function programarRelleno() {
  const R = J.relleno; if (!R || J.estado !== 'tocando') return;
  const hasta = motor.ahora + 0.15;
  while (R.i < R.notas.length) {
    const n = R.notas[R.i], t = R.t0 + n.paso * R.paso;
    if (t > hasta) break;
    if (t > motor.ahora - 0.02) motor.golpe(n.pieza, n.pieza === 'bombo' ? 0.6 : 0.42, t);
    R.i++;
  }
}
function terminarTema() {
  J.relleno = null;
  base.detener(); revelado.mostrar(null);
  const s = guia.stats;
  const r = { titulo: J.tema.titulo, estilo: J.tema.estiloNombre, precision: guia.precision, rachaMax: s.rachaMax, perfectos: s.perfectos, bien: s.bien, fallos: s.fallos, rellenos: s.rellenos };
  r.estrellas = estrellas(r.precision);
  if (!J.demo) Object.assign(r, apuntarRecord(J.tema, J.dificultad, r));
  J.resultados.push(r);
  motor.aplauso(motor.ahora + 0.1, 5, (0.4 + 0.8 * guia.precision) * (0.4 + 0.6 * J.puertas.asistencia / 150));
  J.iTema++; J.tema = null;
  if (J.demo) { J.iTema %= J.temas.length; J.estado = 'entreTemas'; J.hasta = motor.ahora + 3; return; }
  if (J.climax) {
    // en el último golpe vuelve la luz normal y estás otra vez en tu habitación
    J.climaxVisto = { entera: climax.entera };
    J.climax = false;
    fundir('#ffffff', () => { climax.reiniciar(); amanecer(); }, () => { J.estado = 'amanecer'; }, 0.5);
    return;
  }
  if (J.iTema >= J.temas.length) { J.estado = 'finNoche'; J.hasta = motor.ahora + 8; return; }
  J.estado = 'entreTemas'; J.hasta = motor.ahora + 5.5;
}
function amanecer() {
  const precision = J.resultados.reduce((a, r) => a + r.precision, 0) / Math.max(1, J.resultados.length);
  const energiaMedia = J.energiaN ? J.energiaSuma / J.energiaN : J.energia;
  const cierre = cerrarNoche(J.partida, J.decisiones, J.puertas, { precision, energiaMedia }, J.programa);
  cierre.temas = J.resultados.map(r => ({ titulo: r.titulo, estrellas: r.estrellas, nuevo: r.nuevo }));
  cierre.dificultad = DIFICULTADES[J.dificultad].nombre;
  aplicarCierre(J.partida, J.decisiones, cierre);
  guardarPartida();
  J.estado = 'amanecer';
  vispera.amanecer(J.partida, cierre, J.climaxVisto);
  verVispera();
}

// ---------- golpes ----------
const COLOR_JUICIO = { perfecto: '#7dffb0', bien: '#7fb2ff', fallo: '#ff6b6b', relleno: '#ff2bd6' };
const TEXTO_JUICIO = { perfecto: 'PERFECTO', bien: 'BIEN', fallo: 'FALLO', relleno: 'RELLENO' };

function alGolpe(pieza, vel, t) {
  if (J.estado === 'calibrar') { J.cal.golpes.push(t); return; }
  if (pieza === 'crash' && J.estado === 'listo') { empezarTema(); return; }
  if (pieza === 'crash' && J.estado === 'finNoche') { amanecer(); return; }
  if (J.estado !== 'tocando') return;
  if (pieza === 'bombo' && J.climax && J.seccionId === 'break') { climax.golpe(vel); motor.crujido(t, vel); }
  const r = guia.juzgar(pieza, t);
  if (r.tipo === 'perfecto') { J.energia += 0.006; J.subidon += 0.0045; }
  else if (r.tipo === 'bien') { J.energia += 0.003; J.subidon += 0.002; }
  else if (r.tipo === 'relleno') { J.energia += 0.003; J.subidon += 0.025 * vel; }
  if (r.tipo !== 'extra') J.juicio = { tipo: r.tipo, t: performance.now() };
  if (pieza === 'crash' && r.nota) {
    const s = J.tema.seccionEn(r.nota.paso);
    if ((s.id === 'drop' || s.id === 'drop2') && r.nota.paso === s.inicio && !J.golpeLuz.has(s.id)) { J.golpeLuz.add(s.id); J.golpe = 1; }
    else if (s.id === 'drop' || s.id === 'drop2') fx.blinder(0.55);         // cada crash acertado en un drop: blinders
  }
  J.energia = Math.min(1, J.energia); J.subidon = Math.min(1, J.subidon);
}

// ---------- entrada ----------
const btnRM = $('btnRM'), btnVR = $('btnVR'), btnPC = $('btnPC');
if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-ar').then(v => { btnRM.disabled = !v; }).catch(() => { });
  navigator.xr.isSessionSupported('immersive-vr').then(v => { btnVR.disabled = !v; }).catch(() => { });
}
const mandos = [0, 1].map(i => {
  const c = renderer.xr.getController(i); scene.add(c);
  bateria.conectarMando(c);
  c.userData.botones = [];
  c.addEventListener('connected', e => { c.userData.fuente = e.data; });
  c.addEventListener('disconnected', () => { c.userData.fuente = null; });
  c.addEventListener('squeezestart', () => { if (escritorio.visible) vispera.agarrar(c); });
  c.addEventListener('squeezeend', () => vispera.soltar(c));
  return c;
});

async function entrarXR(modo) {
  motor.iniciar(); menu.aplicarVolumen();
  try {
    const opciones = modo === 'ar'
      ? { requiredFeatures: ['local-floor'], optionalFeatures: ['plane-detection'] }
      : { optionalFeatures: ['local-floor'] };
    const s = await navigator.xr.requestSession(modo === 'ar' ? 'immersive-ar' : 'immersive-vr', opciones);
    renderer.xr.setReferenceSpaceType('local-floor');
    renderer.xr.setFoveation(1);
    await renderer.xr.setSession(s);
    s.addEventListener('end', () => { $('portada').hidden = false; J.estado = 'portada'; base.detener(); });
    $('portada').hidden = true;
    J.modo = modo; colocarPendiente = true; buscarMesa = modo === 'ar' ? 8 : 0; mesaReal = false;
    empezarVispera();
  } catch (err) { aviso('No se pudo entrar: ' + (err?.message || err)); }
}
btnRM.addEventListener('click', () => entrarXR('ar'));
btnVR.addEventListener('click', () => entrarXR('vr'));
// ?demo: escuchar los estilos duros seguidos con un batería automático
const DEMO = new URLSearchParams(location.search).has('demo');
if (DEMO) btnPC.textContent = 'Escuchar los estilos';
function empezarDemo() {
  J.demo = true; J.desfase = 0;
  J.puertas = { asistencia: 150, inventario: { humo: true, laser: true, co2: true, pantallas: true }, energiaInicial: 0.6, estilo: 'hard' };
  J.temas = setlistDura(); J.iTema = 0; J.resultados = []; J.energia = 0.6;
  J.programa = JSON.parse(JSON.stringify(PROGRAMA_BASE));
  for (const id of ['drop', 'drop2']) J.programa[id].foco = 'laser';
  luces.programa = J.programa; luces.inv = J.puertas.inventario;
  sala.configurar({ asistencia: 150, humo: true, pantallas: true }); fx.reiniciar();
  verSala(); empezarTema();
}
function tocarSolo() {
  // programa los golpes con precisión de muestra y los juzga como si los tocaras
  const ahora = motor.ahora;
  for (const n of guia.notas) {
    if (n.t > ahora + 0.12) break;
    if (n.auto) {
      if (!n.visto && n.t <= ahora) { n.visto = true; const pz = bateria.piezas[n.pieza === 'charlesAbierto' ? 'charles' : n.pieza]; if (pz) pz.brillo = 1; }
      continue;
    }
    n.auto = true;
    const v = n.pieza === 'bombo' ? 0.95 : 0.75 + Math.random() * 0.2;
    motor.golpe(n.pieza, v, n.t);
    alGolpe(n.pieza === 'charlesAbierto' ? 'charles' : n.pieza, v, n.t + J.desfase);
  }
}
btnPC.addEventListener('click', () => {
  motor.iniciar(); menu.aplicarVolumen(); $('portada').hidden = true; $('teclas').hidden = false;
  if (DEMO) { J.modo = 'pc'; empezarDemo(); return; }
  J.modo = 'pc';
  escritorio.position.set(0, 0.74, 0);
  empezarVispera();
});
const teclaRecal = () => renderer.xr.isPresenting ? 'B' : 'C';

// ---------- portada: dificultad y partida ----------
function pintarOpciones() {
  for (const b of document.querySelectorAll('#opciones .dif')) b.setAttribute('aria-pressed', String(b.dataset.dif === J.dificultad));
  const p = J.partida;
  $('txtPartida').textContent = p.noche > 2 ? `Corte terminado · caja ${Math.round(p.caja)} € · tu tema «${p.tema?.titulo ?? '—'}»`
    : p.noche > 1 || p.historial?.length ? `Partida guardada: víspera de la noche ${p.noche} · caja ${Math.round(p.caja)} €` : 'Partida nueva';
  $('btnReset').hidden = !(p.noche > 1 || p.historial?.length);
  $('btnReset').textContent = 'Empezar de cero'; $('btnReset').dataset.seguro = '';
}
for (const b of document.querySelectorAll('#opciones .dif')) b.addEventListener('click', () => { J.dificultad = b.dataset.dif; guardarDificultad(J.dificultad); pintarOpciones(); });
// dos pulsaciones para no borrar la partida sin querer (sin diálogos del navegador: en las gafas molestan)
$('btnReset').addEventListener('click', () => {
  const b = $('btnReset');
  if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro? Pulsa otra vez'; return; }
  J.partida = partidaNueva(); guardarPartida(); pintarOpciones();
});
pintarOpciones();

// ---------- colocar ----------
let colocarPendiente = false, buscarMesa = 0, mesaReal = false;
function cabezaYDireccion() {
  const cab = new THREE.Vector3(); camera.getWorldPosition(cab);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0;
  if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
  return { cab, dir, yaw: Math.atan2(-dir.x, -dir.z) };
}
function colocarKit() {
  const { cab, yaw } = cabezaYDireccion();
  mundo.position.set(cab.x, 0, cab.z); mundo.rotation.set(0, yaw, 0);
  bateria.ajustarAltura(THREE.MathUtils.clamp(cab.y * 0.56, 0.55, 1.1));
  panel.colocar(bateria.h);
}
function colocarEscritorio(sobre = null) {
  const { cab, dir, yaw } = cabezaYDireccion();
  const p = sobre || cab.clone().addScaledVector(dir, 0.55).setY(cab.y > 1.35 ? 0.74 : Math.max(0.55, cab.y - 0.5));
  escritorio.position.copy(p); escritorio.rotation.set(0, yaw, 0);
}
function buscarMesaEn(frame) {
  const det = frame?.detectedPlanes; if (!det || !det.size) return;
  const ref = renderer.xr.getReferenceSpace(); if (!ref) return;
  const { cab, dir } = cabezaYDireccion();
  let mejor = null;
  for (const p of det) {
    if (p.orientation !== 'horizontal' || !p.polygon?.length) continue;
    let pose = null; try { pose = frame.getPose(p.planeSpace, ref); } catch { pose = null; }
    if (!pose) continue;
    const M = new THREE.Matrix4().fromArray(pose.transform.matrix);
    const c = p.polygon.reduce((s, q) => s.add(new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(M)), new THREE.Vector3()).multiplyScalar(1 / p.polygon.length);
    if (c.y < 0.45 || c.y > 1.15) continue;
    const v = c.clone().sub(cab).setY(0), d = v.length();
    if (d > 2.2) continue;
    const coste = d + (v.dot(dir) < d * 0.6 ? 2 : 0);   // mejor la que tienes delante
    if (!mejor || coste < mejor.coste) mejor = { c, coste };
  }
  if (mejor) {
    buscarMesa = 0; mesaReal = true;
    // el escritorio, sobre tu mesa, en el borde más cercano a ti
    const haciaMi = cab.clone().sub(mejor.c).setY(0); const d = haciaMi.length();
    const p = mejor.c.clone().addScaledVector(haciaMi.normalize(), Math.max(0, d - 0.55));
    colocarEscritorio(p.setY(mejor.c.y + 0.002));
    verVispera();
  }
}

// botones A/X (4) recolocar · B (5, derecho) recalibrar · Y (5, izquierdo) menú
function leerBotones(dt) {
  bateria.activa = mundo.visible && !menu.abierto;
  for (const c of mandos) {
    const gp = c.userData.fuente?.gamepad; if (!gp) continue;
    const prev = c.userData.botones;
    // en la víspera, un mando que sujeta el ratón, el teléfono o la hoja usa sus botones para eso
    const ocupado = escritorio.visible && !menu.abierto && vispera.manos.mando(c, gp, prev, dt);
    gp.buttons.forEach((b, i) => {
      if (b.pressed && !prev[i]) {
        const izq = c.userData.fuente?.handedness === 'left';
        if (i === 5 && izq) { menu.alternar(); }
        else if (menu.abierto || ocupado) { /* menú abierto u objeto en la mano: nada más */ }
        else if (i === 4) { if (escritorio.visible) colocarEscritorio(); else colocarKit(); }
        else if (i === 5 && ['listo', 'entreTemas', 'calibrar'].includes(J.estado)) empezarCalibracion();
      }
      prev[i] = b.pressed;
    });
  }
}

// ---------- escritorio (PC) ----------
addEventListener('keydown', e => {
  if (e.repeat) return;
  if ((e.code === 'Escape' || e.code === 'KeyM') && motor.ctx) { e.preventDefault(); menu.alternar(); return; }
  if (menu.abierto) return;
  if (escritorio.visible && vispera.tecla(e.code)) { e.preventDefault(); return; }
  const pieza = TECLAS[e.code];
  if (pieza && mundo.visible) { e.preventDefault(); if (motor.ctx) bateria.golpear(pieza, 0.85); return; }
  if (e.code === 'KeyC' && motor.ctx && ['listo', 'entreTemas'].includes(J.estado)) empezarCalibracion();
});
const ray = new THREE.Raycaster(), puntero = new THREE.Vector2();
$('lienzo').addEventListener('pointerdown', e => {
  if (!motor.ctx || renderer.xr.isPresenting) return;
  puntero.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(puntero, camera);
  if (menu.abierto) { menu.clic(ray); return; }
  if (escritorio.visible) { vispera.clic(ray); return; }
  const h = ray.intersectObjects(bateria.objetivosRaton(), false)[0];
  if (h) bateria.golpear(h.object.userData.pieza, 0.85);
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});
setInterval(() => { base.programar(); programarRelleno(); }, 25);
function aviso(t) { const a = $('aviso'); a.textContent = t; a.hidden = false; setTimeout(() => { a.hidden = true; }, 6000); }

// ---------- bucle ----------
const reloj = new THREE.Clock();
const errores = new Set();
renderer.setAnimationLoop((_, frame) => {
  const dt = Math.min(0.05, reloj.getDelta());
  try { paso(dt, frame); } catch (err) {
    const k = String(err?.message || err);
    if (!errores.has(k)) { errores.add(k); console.error('Sala Cero: error en el fotograma', err); }
  }
  renderer.render(scene, camera);
});

const puntas = () => bateria.palillos.filter(p => p.fuente).map((p, i) => ({ id: i, pos: p.punta.getWorldPosition(new THREE.Vector3()) }));

function paso(dt, frame) {
  if (colocarPendiente && renderer.xr.isPresenting) { colocarPendiente = false; colocarEscritorio(); colocarKit(); verVispera(); }
  if (buscarMesa > 0) { buscarMesa -= dt; buscarMesaEn(frame); }
  if (renderer.xr.isPresenting) leerBotones(dt);
  base.programar(); programarRelleno();

  // con el menú abierto, las baquetas solo tocan el menú
  const pts = puntas();
  menu.paso(dt, pts);
  if (escritorio.visible) vispera.paso(dt, menu.abierto ? [] : pts, camera);
  if (J.estado === 'llamada' && vispera.fiesta && vispera.fiesta.t > 2.4) entrarEnLaSala();
  // receptores de luz: solo con el escritorio; los planos reales solo en realidad mixta
  luzMR.g.visible = escritorio.visible;
  if (J.modo === 'ar' && frame) luzMR.actualizarPlanos(frame, renderer.xr.getReferenceSpace());
  else luzMR.suelo.visible = false;
  if (mundo.visible && !menu.abierto) bateria.paso(dt);

  // transición habitación → sala
  if (J.trans) {
    const tr = J.trans; tr.t += dt;
    fundido.visible = true;
    fundido.material.opacity = tr.t < tr.sube ? tr.t / tr.sube : Math.max(0, 1 - (tr.t - tr.sube - 0.4) / 1.2);
    if (tr.t >= tr.sube && !tr.cambiado) { tr.cambiado = true; tr.alMedio?.(); }
    if (tr.t >= tr.sube + 1.6) { fundido.visible = false; J.trans = null; tr.alFinal?.(); }
  }

  const ahora = motor.ahora, oido = ahora - motor.latencia();
  let seccion = null, fase = 0, activo = false, pOido = null;

  if (J.estado === 'calibrar' && ahora > J.cal.fin) terminarCalibracion();
  if (J.estado === 'entreTemas' && ahora > J.hasta) J.estado = 'listo';
  if (J.demo && J.estado === 'listo') empezarTema();
  if (J.demo && J.estado === 'tocando') tocarSolo();
  if (J.estado === 'finNoche' && ahora > J.hasta) amanecer();

  if (J.estado === 'tocando') {
    const T = J.tema;
    const fallos = guia.paso(ahora, oido);
    if (fallos.length) { J.energia -= 0.03 * fallos.length; J.subidon -= 0.03 * fallos.length; J.juicio = { tipo: 'fallo', t: performance.now() }; }
    J.energia = THREE.MathUtils.clamp(J.energia + (0.4 - J.energia) * dt * 0.04, 0, 1);
    J.subidon = THREE.MathUtils.clamp(J.subidon, 0, 1);
    J.energiaSuma += J.energia * dt; J.energiaN += dt;
    pOido = (oido - J.t0) / T.paso;
    if (pOido >= 0) {
      const s = T.seccionEn(Math.min(Math.floor(pOido), T.total - 1));
      seccion = s; activo = true;
      fase = (((oido - J.t0) / T.beat) % 1 + 1) % 1;
      if (s.id !== J.seccionId) {
        const drop = s.id === 'drop' || s.id === 'drop2';
        if (drop) motor.ovacion(motor.ahora + 0.05, (0.3 + 0.7 * J.energia) * (0.3 + 0.7 * J.puertas.asistencia / 150));
        // el efecto que pusiste en la mesa de luces para esta parte
        const ef = J.programa?.[s.id]?.efecto ?? (drop ? 'blinders' : 'nada'), todo = ef === 'todo';
        if (ef === 'blinders' || todo) fx.blinder(1);
        if ((ef === 'confeti' || todo) && !J.climax) fx.confetiYa();          // la noche del techo ya tiene sus escombros
        if ((ef === 'co2' || todo) && J.puertas.inventario.co2 && !J.co2Hecho.has(s.id)) { J.co2Hecho.add(s.id); sala.disparoCO2(); motor.co2(); }
      }
      J.seccionId = s.id;
      if (s.id === 'drop2' && !J.dropFinal) {
        J.dropFinal = true;
        const lleno = J.subidon >= 0.8;
        if (lleno) { J.subidonDisparado = performance.now(); J.subidon = 0.3; }
        if (J.climax) { climax.abrir(lleno); motor.derrumbe(motor.ahora, lleno ? 1 : 0.6); J.golpe = 1; }
      }
      // en el break del techo, las grietas avanzan solas un poco aunque no toques
      if (J.climax && s.id === 'break') climax.grieta = Math.max(climax.grieta, 0.35 * (pOido - s.inicio) / (s.fin - s.inicio));
    }
    if (oido > J.tFin + 1.2) terminarTema();
  } else if (J.estado === 'calibrar') {
    fase = ((((ahora - J.cal.clics[0]) / CAL_BEAT) % 1) + 1) % 1;
  }

  J.flash = 0;
  if (J.subidonDisparado) {
    const dtS = (performance.now() - J.subidonDisparado) / 1000, b = J.tema ? J.tema.beat : 0.47;
    J.flash = dtS < b * 4 ? (Math.floor(dtS / (b / 4)) % 2 ? 0 : 1) : 0;
    if (dtS >= b * 4) J.subidonDisparado = null;
  }
  J.golpe = Math.max(0, J.golpe - dt * 2.5);

  // el público: detrás de la puerta durante el fundido de entrada, dentro en la sala; más callado mientras suena un tema
  const gente = J.puertas ? J.puertas.asistencia / 150 : 0;
  if (J.estado === 'llamada') motor.publico(0.6 * gente, 0.05);
  else if (J.trans && J.trans.entrada) motor.publico(0.8 * gente, J.trans.t < J.trans.sube ? 0.1 * J.trans.t : 1);
  else if (!mundo.visible) motor.publico(0, 0);
  else if (J.estado === 'tocando') motor.publico(0.35 * gente, 1);
  else motor.publico(0.75 * gente, 1);

  // etiquetas en la batería: calibración y arranque de la noche 1
  const etiquetas = mundo.visible && !J.demo && (J.estado === 'calibrar' ||
    (J.partida.noche === 1 && ((J.estado === 'listo' && J.iTema === 0) || (J.estado === 'tocando' && J.tutorial && ['intro', 'subida', null].includes(J.seccionId)))));
  bateria.mostrarEtiquetas(etiquetas, J.estado === 'calibrar' ? 'caja' : J.estado === 'listo' ? 'crash' : pistaTutorial()?.pieza);

  if (mundo.visible) {
    luces.paso(activo ? J.tema : null, pOido, fase, dt);
    // brazos arriba: en los drops con la sala caliente, y todos con la criatura
    const enDrop = activo && (seccion?.id === 'drop' || seccion?.id === 'drop2');
    const objetivo = climax.abierto ? 0.5 + 0.5 * climax.presencia : enDrop ? Math.max(0, (J.energia - 0.55) * 2) : 0;
    sala.brazos += (objetivo - sala.brazos) * Math.min(1, dt * 2);
    climax.paso({ t: reloj.elapsedTime, fase, colA: luces.colA, colB: luces.colB, haces: Math.max(0.4, luces.beam) }, dt);
    sala.paso({ t: reloj.elapsedTime, fase, energia: J.energia, activo, luz: luces, golpe: J.golpe, flash: J.flash }, dt);
    if (J.estado === 'tocando' && J.tema?.propio) revelado.paso(pOido);
    else if (J.estado === 'listo' && J.temas[J.iTema]?.propio) { if (revelado.tema !== J.temas[J.iTema]) revelado.mostrar(J.temas[J.iTema]); revelado.paso(-1); }
    else if (revelado.tema) revelado.mostrar(null);
    fx.paso({ t: reloj.elapsedTime, dt, fase, seccion: seccion?.id, energia: J.energia, activo, colA: luces.colA, colB: luces.colB,
      humo: !!J.puertas?.inventario?.humo, gente: sala.gente, n: sala.publico.count });
    dibujarPanel(seccion);
  } else espejoHTML();
}

const q = v => Math.round(v * 40) / 40;
const pct = v => `${Math.round(v * 100)} %`;
function dibujarPanel(seccion) {
  const e = { titulo: `Sala Cero · Noche ${J.partida.noche}` };
  switch (J.estado) {
    case 'transicion': e.texto = 'Abriendo puertas…'; break;
    case 'calibrar':
      e.titulo = 'Calibración';
      e.texto = `Golpea la CAJA con cada clic.\nEmpieza tras 4 clics de cuenta.\nGolpes: ${J.cal.golpes.length} / 8`;
      break;
    case 'listo': {
      const T = J.temas[J.iTema];
      if (J.partida.noche === 1 && J.iTema === 0 && !J.demo) {
        e.texto = (J.mensaje ? J.mensaje + '\n' : '') + `${J.puertas.asistencia} personas esperan.\nGolpea el CRASH (el platillo naranja, arriba a la izquierda) para empezar.\nCuando un anillo se cierra sobre una pieza, golpéala.`;
        break;
      }
      e.texto = (J.mensaje ? J.mensaje + '\n' : '') +
        `${J.puertas.asistencia} personas en la sala · tema ${J.iTema + 1} de ${J.temas.length}\n${T.propio ? 'TU TEMA: ' : ''}«${T.titulo}» · ${T.estiloNombre} ${T.bpm} BPM · ${DIFICULTADES[J.dificultad].nombre}\nGolpea el CRASH para empezar.\n` +
        `${renderer.xr.isPresenting ? 'A recoloca la batería · ' : ''}${teclaRecal()} recalibra.`;
      break;
    }
    case 'tocando': {
      const s = guia.stats;
      e.titulo = `«${J.tema.titulo}»`;
      e.seccion = seccion?.nombre || '';
      e.energia = q(J.energia); e.subidon = q(J.subidon); e.precision = Math.round(guia.precision * 100) / 100; e.racha = s.racha;
      if (J.juicio && performance.now() - J.juicio.t < 350) { e.juicio = TEXTO_JUICIO[J.juicio.tipo]; e.juicioColor = COLOR_JUICIO[J.juicio.tipo]; }
      if (seccion?.id === 'break' && !e.juicio) e.texto = J.climax ? '¡El techo cruje! Dale al BOMBO' : 'Break: toca libre, carga el subidón';
      const pista = pistaTutorial();
      if (pista) e.texto = pista.texto;            // en el tutorial la pista se ve también al fallar
      break;
    }
    case 'entreTemas': {
      const r = J.resultados[J.resultados.length - 1];
      e.titulo = `Fin de «${r.titulo}»`;
      const rec = r.nuevo ? (r.record ? `¡Récord nuevo! (antes ${pct(r.record.precision)})` : 'Primer récord en este tema') : r.record ? `Récord: ${pct(r.record.precision)}` : '';
      e.texto = `${textoEstrellas(r.estrellas)}  Precisión ${pct(r.precision)} · racha máxima ${r.rachaMax}\n${rec}\nPerfectos ${r.perfectos} · bien ${r.bien} · fallos ${r.fallos} · rellenos ${r.rellenos}\nEl DJ pincha el siguiente…`;
      break;
    }
    case 'finNoche': {
      e.titulo = `Fin de la noche ${J.partida.noche}`;
      e.texto = J.resultados.map(r => `${textoEstrellas(r.estrellas)} «${r.titulo}»: ${pct(r.precision)}${r.nuevo ? ' · récord' : ''}`).join('\n') +
        `\nEnergía de la sala ${pct(J.energia)}\nCierra la caja: golpea el CRASH (o espera).`;
      break;
    }
  }
  panel.dibujar(e);
  espejoHTML([e.titulo, e.seccion, e.juicio, e.texto].filter(Boolean).join(' · '));
}
function espejoHTML(t) {
  const h = $('estado'); if (!h || renderer.xr.isPresenting) return;
  if (t === undefined) t = J.estado === 'amanecer' ? 'Amanecer · el ticket de caja sale por la impresora' : J.estado === 'vispera' ? `Víspera de la noche ${J.partida.noche} · toca el portátil, la hoja y el teléfono` : '';
  if (h.textContent !== t) h.textContent = t;
}

// ganchos para pruebas desde la consola
window.__sala = { menu, fx, revelado, J, motor, guia, bateria, base, luces, vispera, sala, climax, camera, empezarTema, empezarCalibracion, guardarDesfase, terminarTema, amanecer, abrirLaNoche };

// pistas del primer tema: qué entra en cada momento
function pistaTutorial() {
  if (!J.tutorial || J.estado !== 'tocando' || !J.tema) return null;
  const T = J.tema, p = (motor.ahora - motor.latencia() - J.t0) / T.paso;
  if (p < 0) return { pieza: 'bombo', texto: 'Cuenta de 4… el primero es el BOMBO: aprieta el GATILLO' };
  const s = T.seccionEn(Math.floor(p)), c = Math.floor((p - s.inicio) / 16);
  if (s.id === 'intro') return c < 4 ? { pieza: 'bombo', texto: 'BOMBO: aprieta el GATILLO cuando el anillo rosa se cierre' }
    : { pieza: 'charles', texto: 'Ahora el CHARLES (amarillo) entre bombo y bombo' };
  if (s.id === 'subida') return c < 4 ? { pieza: 'charles', texto: 'Sigue: bombo con el gatillo, charles con la baqueta' }
    : { pieza: 'caja', texto: 'Entra la CAJA (roja) en el 2 y el 4' };
  if (s.id === 'drop' && c < 2) return { pieza: 'crash', texto: '¡DROP! El CRASH al empezar dispara el golpe de luz' };
  return null;
}
