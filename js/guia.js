// La guía y el juicio: anillos de luz que se cierran sobre cada pad justo en el momento del golpe,
// y la nota de cada golpe (perfecto, bien, fallo). El desfase medido en la calibración se resta
// a la hora del golpe antes de juzgarlo.
import * as THREE from 'three';

const pad = p => p === 'charlesAbierto' ? 'charles' : p;
export const VENTANA = 0.13;         // s: más lejos de una nota, el golpe no cuenta para ella
export const PERFECTO = 0.045;
const ANTICIPO = 1.1;               // s que tarda un anillo en cerrarse (Aprendiz: más)
const POOL = 64;

export class Guia {
  constructor(bateria) {
    this.bat = bateria;
    this.notas = []; this.t0 = 0; this.desfase = 0;
    const geo = new THREE.RingGeometry(0.93, 1, 48); geo.rotateX(-Math.PI / 2);
    this.anillos = [];
    for (let i = 0; i < POOL; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.visible = false; m.renderOrder = 5;
      this.anillos.push(m);
    }
    // el borde fijo de cada pad: dónde tiene que estar el anillo al golpear
    for (const p of Object.values(bateria.piezas)) {
      const borde = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      borde.scale.setScalar(p.r); borde.position.y = 0.002; p.ancla.add(borde); p.borde = borde; borde.visible = false;
    }
    this.reiniciar();
  }

  reiniciar() {
    this.stats = { perfectos: 0, bien: 0, fallos: 0, rellenos: 0, racha: 0, rachaMax: 0, total: 0 };
    this.ultimo = null;            // { tipo, t }
    this.miss = 0;
  }

  // ventana y perfecto se pueden ensanchar (el primer tema de la noche 1 es más generoso)
  cargar(tema, t0, desfase, { ventana = VENTANA, perfecto = PERFECTO, anticipo = ANTICIPO } = {}) {
    this.ventana = ventana; this.perfecto = perfecto; this.anticipo = anticipo;
    this.tema = tema;
    this.notas = tema.notas.map(n => ({ ...n, t: t0 + n.paso * tema.paso, estado: null }));
    this.t0 = t0; this.desfase = desfase; this.miss = 0;
    this.reiniciar();
    this.stats.total = this.notas.length;
  }

  vaciar() {
    this.notas = []; for (const a of this.anillos) a.visible = false;
    for (const p of Object.values(this.bat.piezas)) if (p.borde) p.borde.visible = false;
  }

  // devuelve { tipo, nota? } — tipo: perfecto | bien | relleno | extra
  juzgar(pieza, tGolpe) {
    const t = tGolpe - this.desfase;
    let mejor = null, dmin = this.ventana;
    for (const n of this.notas) {
      if (n.t > t + this.ventana) break;
      if (n.estado || pad(n.pieza) !== pieza) continue;
      const d = Math.abs(n.t - t);
      if (d <= dmin) { dmin = d; mejor = n; }
    }
    const s = this.stats;
    let r;
    if (mejor) {
      mejor.estado = dmin <= this.perfecto ? 'perfecto' : 'bien';
      if (mejor.estado === 'perfecto') s.perfectos++; else s.bien++;
      s.racha++; s.rachaMax = Math.max(s.rachaMax, s.racha);
      r = { tipo: mejor.estado, nota: mejor, temprano: t < mejor.t };
    } else {
      const paso = Math.floor((t - this.t0) / this.tema.paso);
      if (this.tema && paso >= 0 && this.tema.seccionEn(paso).id === 'break') { s.rellenos++; r = { tipo: 'relleno' }; }
      else r = { tipo: 'extra' };
    }
    if (r.tipo !== 'extra') this.ultimo = { ...r, t: tGolpe };
    return r;
  }

  // ahoraJuicio: reloj de audio; ahoraVisual: lo que se está oyendo (reloj menos latencia de salida)
  // devuelve las notas que acaban de fallarse
  paso(ahoraJuicio, ahoraVisual) {
    const fallos = [];
    const t = ahoraJuicio - this.desfase;
    for (let i = this.miss; i < this.notas.length; i++) {
      const n = this.notas[i];
      if (n.t + this.ventana >= t) break;
      if (!n.estado) { n.estado = 'fallo'; this.stats.fallos++; this.stats.racha = 0; fallos.push(n); this.ultimo = { tipo: 'fallo', t: ahoraJuicio }; }
      this.miss = i + 1;
    }
    // anillos: solo el del próximo golpe de cada pad (sin anillos amontonados), y el borde fijo
    // del pad solo aparece cuando le toca a ese pad
    let k = 0;
    const ant = this.anticipo || ANTICIPO, conAnillo = new Set();
    for (let i = this.miss; i < this.notas.length && k < POOL; i++) {
      const n = this.notas[i];
      const falta = n.t - ahoraVisual;
      if (falta > ant) break;
      if (n.estado || falta < -0.06) continue;
      const pz = pad(n.pieza);
      if (conAnillo.has(pz)) continue;
      const p = this.bat.piezas[pz]; if (!p) continue;
      conAnillo.add(pz);
      const a = this.anillos[k++];
      if (a.parent !== p.ancla) p.ancla.add(a);
      const x = Math.max(0, falta) / ant;                    // 1 → 0
      a.scale.setScalar(p.r * (1 + 1.6 * x));
      a.position.y = 0.004;
      a.material.color.set(p.color);
      a.material.opacity = 0.25 + 0.75 * (1 - x);
      a.visible = true;
    }
    for (; k < POOL; k++) this.anillos[k].visible = false;
    for (const [id, p] of Object.entries(this.bat.piezas)) if (p.borde) p.borde.visible = conAnillo.has(id);
    return fallos;
  }

  // qué sonido toca un golpe en este pad ahora (charles abierto si la nota más cercana lo pide)
  variante(pieza, tGolpe) {
    if (pieza !== 'charles') return pieza;
    const t = tGolpe - this.desfase;
    let mejor = null, dmin = this.ventana;
    for (let i = this.miss; i < this.notas.length; i++) {
      const n = this.notas[i];
      if (n.t > t + this.ventana) break;
      if (n.estado || pad(n.pieza) !== 'charles') continue;
      const d = Math.abs(n.t - t); if (d <= dmin) { dmin = d; mejor = n; }
    }
    return mejor ? mejor.pieza : pieza;
  }

  get precision() {
    const s = this.stats, juzgadas = s.perfectos + s.bien + s.fallos;
    return juzgadas ? (s.perfectos + s.bien * 0.6) / juzgadas : 0;
  }
}
