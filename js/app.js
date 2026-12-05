// Sala Cero · F0: la batería. Arranque, sesión VR, calibración de latencia y el flujo de un tema.
// Estados: espera → calibrar → listo → cuenta → tocando → fin (→ listo).
import * as THREE from 'three';
import { Motor } from './audio.js';
import { BEAT, PASO, TOTAL_PASOS, SECCIONES, seccionEn, generarNotas, Base } from './tema.js';
import { Bateria, TECLAS } from './bateria.js';
import { Guia } from './guia.js';
import { Sala } from './sala.js';
import { Panel } from './panel.js';

const $ = id => document.getElementById(id);
const CLAVE_DESFASE = 'salacero.desfase';

// ---------- escena ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.xr.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#030306');
scene.fog = new THREE.FogExp2('#06060c', 0.045);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.03, 120);
camera.position.set(0.05, 1.55, 0.45);
camera.lookAt(0.05, 1.0, -1.0);

const mundo = new THREE.Group(); scene.add(mundo);       // sala + kit: se orienta hacia donde mira el jugador
const motor = new Motor();
const sala = new Sala(mundo);
const bateria = new Bateria(mundo, motor, alGolpe);
const guia = new Guia(bateria);
const panel = new Panel(mundo);
panel.colocar(bateria.h);
const base = new Base(motor);
const NOTAS = generarNotas();

// ---------- estado del juego ----------
const J = {
  estado: 'espera',
  desfase: parseFloat(localStorage.getItem(CLAVE_DESFASE)) || 0,
  calibrado: localStorage.getItem(CLAVE_DESFASE) !== null,
  t0: 0, tFin: 0,
  energia: 0.4, subidon: 0,
  golpe: 0, estrobo: 0,             // luces
  cal: null,                        // { clics: [t], golpes: [t] }
  mensaje: '', juicio: null,
  golpeLuz: new Set(),              // índices de sección donde ya saltó
};

function guardarDesfase(d) { J.desfase = d; J.calibrado = true; localStorage.setItem(CLAVE_DESFASE, String(d)); }

// ---------- flujo ----------
function empezarCalibracion() {
  base.detener(); guia.vaciar();
  const t = motor.ahora + 0.6;
  const clics = [];
  for (let i = 0; i < 12; i++) { const tc = t + i * BEAT; motor.click(tc, i % 4 === 0); if (i >= 4) clics.push(tc); }
  J.cal = { clics, golpes: [], fin: t + 12 * BEAT + 0.4 };
  J.estado = 'calibrar';
}
function terminarCalibracion() {
  const difs = [];
  for (const g of J.cal.golpes) {
    let mejor = null;
    for (const c of J.cal.clics) if (mejor === null || Math.abs(g - c) < Math.abs(g - mejor)) mejor = c;
    if (mejor !== null && Math.abs(g - mejor) < 0.3) difs.push(g - mejor);
  }
  J.cal = null;
  if (difs.length < 5) { J.estado = 'listo'; J.mensaje = 'No pillé bastantes golpes.\nPulsa B (o C) para calibrar otra vez.'; return; }
  difs.sort((a, b) => a - b);
  const mediana = difs[Math.floor(difs.length / 2)];
  guardarDesfase(THREE.MathUtils.clamp(mediana, -0.05, 0.3));
  J.estado = 'listo';
  J.mensaje = `Calibrado: ${Math.round(J.desfase * 1000)} ms de retraso.`;
}
function empezarTema() {
  const t0 = motor.ahora + 0.4 + 4 * BEAT;
  for (let i = 0; i < 4; i++) motor.click(t0 - (4 - i) * BEAT, i === 0);
  J.t0 = t0; J.tFin = t0 + TOTAL_PASOS * PASO;
  J.energia = 0.4; J.subidon = 0; J.golpeLuz.clear(); J.juicio = null; J.dropFinal = false;
  base.empezar(t0);
  guia.cargar(NOTAS, t0, J.desfase);
  J.estado = 'tocando';
}
function terminarTema() {
  base.detener();
  J.estado = 'fin';
}

// ---------- golpes ----------
const COLOR_JUICIO = { perfecto: '#7dffb0', bien: '#7fb2ff', fallo: '#ff6b6b', relleno: '#ff2bd6' };
const TEXTO_JUICIO = { perfecto: 'PERFECTO', bien: 'BIEN', fallo: 'FALLO', relleno: 'RELLENO' };

function alGolpe(pieza, vel, t) {
  if (J.estado === 'calibrar') { J.cal.golpes.push(t); return; }
  if (J.estado === 'listo' || J.estado === 'fin' || J.estado === 'espera') {
    if (pieza === 'crash' && J.estado !== 'espera') empezarTema();
    return;
  }
  if (J.estado !== 'tocando') return;
  const r = guia.juzgar(pieza, t);
  if (r.tipo === 'perfecto') { J.energia += 0.006; J.subidon += 0.0045; }
  else if (r.tipo === 'bien') { J.energia += 0.003; J.subidon += 0.002; }
  else if (r.tipo === 'relleno') { J.energia += 0.003; J.subidon += 0.025 * vel; }
  if (r.tipo !== 'extra') J.juicio = { tipo: r.tipo, t: performance.now() };
  // golpe de luz: el crash del primer tiempo de un drop
  if (pieza === 'crash' && r.nota) {
    const s = seccionEn(r.nota.paso);
    if ((s.id === 'drop' || s.id === 'drop2') && r.nota.paso === s.inicio && !J.golpeLuz.has(s.id)) {
      J.golpeLuz.add(s.id);
      J.golpe = 1;
    }
  }
  J.energia = Math.min(1, J.energia); J.subidon = Math.min(1, J.subidon);
}

// ---------- XR ----------
const btnVR = $('btnVR'), btnPC = $('btnPC');
if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(v => { btnVR.disabled = !v; }).catch(() => { });
const mandos = [0, 1].map(i => {
  const c = renderer.xr.getController(i); scene.add(c);
  bateria.conectarMando(c);
  c.userData.botones = [];
  c.addEventListener('connected', e => { c.userData.fuente = e.data; });
  c.addEventListener('disconnected', () => { c.userData.fuente = null; });
  return c;
});

btnVR.addEventListener('click', async () => {
  motor.iniciar();
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    renderer.xr.setReferenceSpaceType('local-floor');
    renderer.xr.setFoveation(1);
    await renderer.xr.setSession(s);
    s.addEventListener('end', () => { $('portada').hidden = false; });
    $('portada').hidden = true;
    colocarPendiente = true;
    entrar();
  } catch (err) { aviso('No se pudo entrar en VR: ' + (err?.message || err)); }
});
btnPC.addEventListener('click', () => { motor.iniciar(); $('portada').hidden = true; $('teclas').hidden = false; entrar(); });

function entrar() {
  if (J.calibrado) { J.estado = 'listo'; J.mensaje = ''; }
  else empezarCalibracion();
}

// colocar el kit y la sala delante del jugador, a su altura
let colocarPendiente = false;
function colocar() {
  const cab = new THREE.Vector3(); camera.getWorldPosition(cab);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0;
  if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
  mundo.position.set(cab.x, 0, cab.z);
  mundo.rotation.set(0, Math.atan2(-dir.x, -dir.z), 0);
  // altura de la caja ~56 % de la altura de los ojos (de pie o sentado)
  bateria.ajustarAltura(THREE.MathUtils.clamp(cab.y * 0.56, 0.55, 1.1));
  panel.colocar(bateria.h);
}

// botones A/X (4) recolocar · B/Y (5) recalibrar
function leerBotones() {
  for (const c of mandos) {
    const gp = c.userData.fuente?.gamepad; if (!gp) continue;
    const prev = c.userData.botones;
    gp.buttons.forEach((b, i) => {
      if (b.pressed && !prev[i]) {
        if (i === 4) colocar();
        if (i === 5 && J.estado !== 'tocando') empezarCalibracion();
      }
      prev[i] = b.pressed;
    });
  }
}

// ---------- escritorio ----------
addEventListener('keydown', e => {
  if (e.repeat) return;
  const pieza = TECLAS[e.code];
  if (pieza) { e.preventDefault(); if (motor.ctx) bateria.golpear(pieza, 0.85); return; }
  if (e.code === 'KeyC' && motor.ctx && J.estado !== 'tocando') empezarCalibracion();
  if (e.code === 'Escape' && J.estado === 'tocando') terminarTema();
});
const ray = new THREE.Raycaster(), puntero = new THREE.Vector2();
$('lienzo').addEventListener('pointerdown', e => {
  if (!motor.ctx || renderer.xr.isPresenting) return;
  puntero.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(puntero, camera);
  const h = ray.intersectObjects(bateria.objetivosRaton(), false)[0];
  if (h) bateria.golpear(h.object.userData.pieza, 0.85);
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});
setInterval(() => base.programar(), 25);   // en VR el bucle de la sesión también programa

function aviso(t) { const a = $('aviso'); a.textContent = t; a.hidden = false; setTimeout(() => { a.hidden = true; }, 6000); }

// ---------- bucle ----------
const reloj = new THREE.Clock();
const errores = new Set();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, reloj.getDelta());
  try { paso(dt); } catch (err) {
    const k = String(err?.message || err);
    if (!errores.has(k)) { errores.add(k); console.error('Sala Cero: error en el fotograma', err); }
  }
  renderer.render(scene, camera);
});

function paso(dt) {
  if (colocarPendiente && renderer.xr.isPresenting) { colocarPendiente = false; colocar(); }
  if (renderer.xr.isPresenting) leerBotones();
  base.programar();
  bateria.paso(dt);

  const ahora = motor.ahora, oido = ahora - motor.latencia();
  let seccion = 'calma', fase = 0, activo = false;

  if (J.estado === 'calibrar' && ahora > J.cal.fin) terminarCalibracion();

  if (J.estado === 'tocando') {
    const fallos = guia.paso(ahora, oido);
    if (fallos.length) { J.energia -= 0.03 * fallos.length; J.subidon -= 0.03 * fallos.length; J.juicio = { tipo: 'fallo', t: performance.now() }; }
    J.energia = THREE.MathUtils.clamp(J.energia + (0.4 - J.energia) * dt * 0.04, 0, 1);
    J.subidon = THREE.MathUtils.clamp(J.subidon, 0, 1);
    const pasoAct = Math.floor((oido - J.t0) / PASO);
    if (pasoAct >= 0) {
      const s = seccionEn(Math.min(pasoAct, TOTAL_PASOS - 1));
      seccion = s.id; activo = true;
      fase = (((oido - J.t0) / BEAT) % 1 + 1) % 1;
      // el subidón se dispara al entrar el drop final si el medidor está lleno (con crash o sin él)
      if (s.id === 'drop2' && !J.dropFinal) {
        J.dropFinal = true;
        if (J.subidon >= 0.8) { J.subidonDisparado = performance.now(); J.subidon = 0.3; }
      }
    }
    if (oido > J.tFin + 1.2) terminarTema();
  } else if (J.estado === 'calibrar') {
    fase = ((((ahora - (J.cal.clics[0] - 4 * BEAT)) / BEAT) % 1) + 1) % 1;
  }

  // estrobo del subidón: 8 Hz durante 1 compás
  if (J.subidonDisparado) {
    const dtS = (performance.now() - J.subidonDisparado) / 1000;
    J.estrobo = dtS < BEAT * 4 ? (Math.floor(dtS * 16) % 2 ? 0 : 0.9) : 0;
    if (dtS >= BEAT * 4) J.subidonDisparado = null;
  }
  J.golpe = Math.max(0, J.golpe - dt * 2.5);

  sala.paso({ t: reloj.elapsedTime, fase, seccion, energia: J.energia, estrobo: J.estrobo, golpe: J.golpe, activo }, dt);
  dibujarPanel(seccion);
}

const q = v => Math.round(v * 40) / 40;
function dibujarPanel(seccion) {
  const e = { titulo: 'Sala Cero · F0' };
  const keyB = renderer.xr.isPresenting ? 'B' : 'C';
  switch (J.estado) {
    case 'espera': e.texto = 'Cargando…'; break;
    case 'calibrar': {
      const n = J.cal.golpes.length;
      e.titulo = 'Calibración';
      e.texto = `Golpea la CAJA con cada clic.\nEmpieza tras 4 clics de cuenta.\nGolpes: ${n} / 8`;
      break;
    }
    case 'listo':
      e.texto = (J.mensaje ? J.mensaje + '\n' : '') + `Golpea el CRASH para empezar el tema.\n${renderer.xr.isPresenting ? 'A recoloca la batería · ' : ''}${keyB} recalibra.`;
      break;
    case 'tocando': {
      const s = guia.stats;
      e.seccion = SECCIONES.find(x => x.id === seccion)?.nombre || '';
      e.energia = q(J.energia); e.subidon = q(J.subidon); e.precision = Math.round(guia.precision * 100) / 100; e.racha = s.racha;
      if (J.juicio && performance.now() - J.juicio.t < 350) { e.juicio = TEXTO_JUICIO[J.juicio.tipo]; e.juicioColor = COLOR_JUICIO[J.juicio.tipo]; }
      if (seccion === 'break') e.texto = e.juicio ? '' : 'Break: toca libre, carga el subidón';
      break;
    }
    case 'fin': {
      const s = guia.stats;
      e.titulo = 'Fin del tema';
      e.texto = `Precisión ${Math.round(guia.precision * 100)} %  ·  racha máxima ${s.rachaMax}\nPerfectos ${s.perfectos} · bien ${s.bien} · fallos ${s.fallos} · rellenos ${s.rellenos}\nGolpea el CRASH para repetir.`;
      break;
    }
  }
  panel.dibujar(e);
  // espejo en HTML para el escritorio
  const h = $('estado'); if (h && !renderer.xr.isPresenting) {
    const t = [e.titulo, e.seccion, e.juicio, e.texto].filter(Boolean).join(' · ');
    if (h.textContent !== t) h.textContent = t;
  }
}

// ganchos para pruebas desde la consola
window.__sala = { J, motor, guia, bateria, base, empezarTema, empezarCalibracion, guardarDesfase };
