// Sala Cero · F1: la noche 1. Arranque, sesión VR, calibración de latencia y una noche de dos temas.
// Estados: espera → calibrar → listo → tocando → entreTemas → listo → tocando → finNoche (→ listo).
// ?estilo=techno|house|hard elige el estilo de la noche (en F2 lo decidirá el DJ elegido en la víspera).
import * as THREE from 'three';
import { Motor } from './audio.js';
import { setlist, Base, ESTILOS } from './tema.js';
import { Bateria, TECLAS } from './bateria.js';
import { Guia } from './guia.js';
import { Sala } from './sala.js';
import { Panel } from './panel.js';
import { Luces, PROGRAMA_BASE } from './luces.js';

const $ = id => document.getElementById(id);
const CLAVE_DESFASE = 'salacero.desfase';
const params = new URLSearchParams(location.search);
const ESTILO = ESTILOS[params.get('estilo')] ? params.get('estilo') : 'techno';
const CAL_BEAT = 0.5;                       // calibración a 120 BPM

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
bateria.variante = (pieza, t) => J.estado === 'tocando' ? guia.variante(pieza, t) : pieza;
const panel = new Panel(mundo);
panel.colocar(bateria.h);
const base = new Base(motor);
const luces = new Luces(PROGRAMA_BASE, { laser: params.has('laser'), humo: true });
const TEMAS = setlist(ESTILO);

// ---------- estado del juego ----------
const J = {
  estado: 'espera',
  desfase: parseFloat(localStorage.getItem(CLAVE_DESFASE)) || 0,
  calibrado: localStorage.getItem(CLAVE_DESFASE) !== null,
  iTema: 0, tema: null, t0: 0, tFin: 0,
  energia: 0.4, subidon: 0,
  golpe: 0, flash: 0, subidonDisparado: null, dropFinal: false,
  cal: null, mensaje: '', juicio: null,
  golpeLuz: new Set(),
  resultados: [], hasta: 0,
};

function guardarDesfase(d) { J.desfase = d; J.calibrado = true; localStorage.setItem(CLAVE_DESFASE, String(d)); }

// ---------- flujo ----------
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
function empezarNoche() {
  J.iTema = 0; J.resultados = []; J.energia = 0.4; J.subidon = 0;
  J.estado = 'listo'; J.mensaje = '';
}
function empezarTema() {
  const tema = TEMAS[J.iTema];
  const t0 = motor.ahora + 0.4 + 4 * tema.beat;
  for (let i = 0; i < 4; i++) motor.click(t0 - (4 - i) * tema.beat, i === 0);
  Object.assign(J, { tema, t0, tFin: t0 + tema.duracion, juicio: null, dropFinal: false, mensaje: '' });
  J.subidon = 0; J.golpeLuz.clear();
  base.empezar(tema, t0);
  guia.cargar(tema, t0, J.desfase);
  J.estado = 'tocando';
}
function terminarTema() {
  base.detener();
  const s = guia.stats;
  J.resultados.push({ titulo: J.tema.titulo, precision: guia.precision, rachaMax: s.rachaMax, perfectos: s.perfectos, bien: s.bien, fallos: s.fallos, rellenos: s.rellenos });
  motor.aplauso(motor.ahora + 0.1, 5, 0.4 + 0.8 * guia.precision);
  J.iTema++;
  if (J.iTema >= TEMAS.length) { J.estado = 'finNoche'; J.tema = null; return; }
  J.estado = 'entreTemas'; J.hasta = motor.ahora + 5.5; J.tema = null;
}

// ---------- golpes ----------
const COLOR_JUICIO = { perfecto: '#7dffb0', bien: '#7fb2ff', fallo: '#ff6b6b', relleno: '#ff2bd6' };
const TEXTO_JUICIO = { perfecto: 'PERFECTO', bien: 'BIEN', fallo: 'FALLO', relleno: 'RELLENO' };

function alGolpe(pieza, vel, t) {
  if (J.estado === 'calibrar') { J.cal.golpes.push(t); return; }
  if (pieza === 'crash' && J.estado === 'listo') { empezarTema(); return; }
  if (pieza === 'crash' && J.estado === 'finNoche') { empezarNoche(); return; }
  if (J.estado !== 'tocando') return;
  const r = guia.juzgar(pieza, t);
  if (r.tipo === 'perfecto') { J.energia += 0.006; J.subidon += 0.0045; }
  else if (r.tipo === 'bien') { J.energia += 0.003; J.subidon += 0.002; }
  else if (r.tipo === 'relleno') { J.energia += 0.003; J.subidon += 0.025 * vel; }
  if (r.tipo !== 'extra') J.juicio = { tipo: r.tipo, t: performance.now() };
  // golpe de luz: el crash del primer tiempo de un drop
  if (pieza === 'crash' && r.nota) {
    const s = J.tema.seccionEn(r.nota.paso);
    if ((s.id === 'drop' || s.id === 'drop2') && r.nota.paso === s.inicio && !J.golpeLuz.has(s.id)) { J.golpeLuz.add(s.id); J.golpe = 1; }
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
  if (J.estado !== 'espera') return;
  if (J.calibrado) empezarNoche(); else empezarCalibracion();
}
const teclaRecal = () => renderer.xr.isPresenting ? 'B' : 'C';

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
  let seccion = null, fase = 0, activo = false, pOido = null;

  if (J.estado === 'calibrar' && ahora > J.cal.fin) terminarCalibracion();
  if (J.estado === 'entreTemas' && ahora > J.hasta) J.estado = 'listo';

  if (J.estado === 'tocando') {
    const T = J.tema;
    const fallos = guia.paso(ahora, oido);
    if (fallos.length) { J.energia -= 0.03 * fallos.length; J.subidon -= 0.03 * fallos.length; J.juicio = { tipo: 'fallo', t: performance.now() }; }
    J.energia = THREE.MathUtils.clamp(J.energia + (0.4 - J.energia) * dt * 0.04, 0, 1);
    J.subidon = THREE.MathUtils.clamp(J.subidon, 0, 1);
    pOido = (oido - J.t0) / T.paso;
    if (pOido >= 0) {
      const s = T.seccionEn(Math.min(Math.floor(pOido), T.total - 1));
      seccion = s; activo = true;
      fase = (((oido - J.t0) / T.beat) % 1 + 1) % 1;
      // el subidón se dispara al entrar el drop final si el medidor está lleno (con crash o sin él)
      if (s.id === 'drop2' && !J.dropFinal) {
        J.dropFinal = true;
        if (J.subidon >= 0.8) { J.subidonDisparado = performance.now(); J.subidon = 0.3; }
      }
    }
    if (oido > J.tFin + 1.2) terminarTema();
  } else if (J.estado === 'calibrar') {
    fase = ((((ahora - J.cal.clics[0]) / CAL_BEAT) % 1) + 1) % 1;
  }

  // estrobo del subidón: semicorcheas durante un compás
  J.flash = 0;
  if (J.subidonDisparado) {
    const dtS = (performance.now() - J.subidonDisparado) / 1000, b = J.tema ? J.tema.beat : 0.47;
    J.flash = dtS < b * 4 ? (Math.floor(dtS / (b / 4)) % 2 ? 0 : 1) : 0;
    if (dtS >= b * 4) J.subidonDisparado = null;
  }
  J.golpe = Math.max(0, J.golpe - dt * 2.5);

  luces.paso(activo ? J.tema : null, pOido, fase, dt);
  sala.paso({ t: reloj.elapsedTime, fase, energia: J.energia, activo, luz: luces, golpe: J.golpe, flash: J.flash }, dt);
  dibujarPanel(seccion);
}

const q = v => Math.round(v * 40) / 40;
const pct = v => `${Math.round(v * 100)} %`;
function dibujarPanel(seccion) {
  const e = { titulo: 'Sala Cero · Noche 1' };
  switch (J.estado) {
    case 'espera': e.texto = 'Cargando…'; break;
    case 'calibrar':
      e.titulo = 'Calibración';
      e.texto = `Golpea la CAJA con cada clic.\nEmpieza tras 4 clics de cuenta.\nGolpes: ${J.cal.golpes.length} / 8`;
      break;
    case 'listo': {
      const T = TEMAS[J.iTema];
      e.texto = (J.mensaje ? J.mensaje + '\n' : '') +
        `Tema ${J.iTema + 1} de ${TEMAS.length}: «${T.titulo}» · ${T.estiloNombre} ${T.bpm} BPM\nGolpea el CRASH para empezar.\n` +
        `${renderer.xr.isPresenting ? 'A recoloca la batería · ' : ''}${teclaRecal()} recalibra.`;
      break;
    }
    case 'tocando': {
      const s = guia.stats;
      e.titulo = `«${J.tema.titulo}»`;
      e.seccion = seccion?.nombre || '';
      e.energia = q(J.energia); e.subidon = q(J.subidon); e.precision = Math.round(guia.precision * 100) / 100; e.racha = s.racha;
      if (J.juicio && performance.now() - J.juicio.t < 350) { e.juicio = TEXTO_JUICIO[J.juicio.tipo]; e.juicioColor = COLOR_JUICIO[J.juicio.tipo]; }
      if (seccion?.id === 'break' && !e.juicio) e.texto = 'Break: toca libre, carga el subidón';
      break;
    }
    case 'entreTemas': {
      const r = J.resultados[J.resultados.length - 1];
      e.titulo = `Fin de «${r.titulo}»`;
      e.texto = `Precisión ${pct(r.precision)} · racha máxima ${r.rachaMax}\nPerfectos ${r.perfectos} · bien ${r.bien} · fallos ${r.fallos} · rellenos ${r.rellenos}\nEl DJ pincha el siguiente…`;
      break;
    }
    case 'finNoche': {
      const media = J.resultados.reduce((a, r) => a + r.precision, 0) / J.resultados.length;
      e.titulo = 'Fin de la noche 1';
      e.texto = J.resultados.map(r => `«${r.titulo}»: ${pct(r.precision)}, racha ${r.rachaMax}`).join('\n') +
        `\nPrecisión de la noche ${pct(media)} · energía de la sala ${pct(J.energia)}\nGolpea el CRASH para repetir la noche.`;
      break;
    }
  }
  panel.dibujar(e);
  const h = $('estado'); if (h && !renderer.xr.isPresenting) {
    const t = [e.titulo, e.seccion, e.juicio, e.texto].filter(Boolean).join(' · ');
    if (h.textContent !== t) h.textContent = t;
  }
}

// ganchos para pruebas desde la consola
window.__sala = { J, motor, guia, bateria, base, luces, TEMAS, empezarTema, empezarCalibracion, empezarNoche, guardarDesfase, terminarTema };
