// La pestaña Estudio del portátil y el teclado sobre la mesa.
// Escuchar: la capa suena en bucle sobre bombo, charles y los acordes del estilo del DJ.
// Grabar: un compás de cuenta y luego 4 vueltas; lo que tocas en el teclado se cuantiza a la rejilla.
import * as THREE from 'three';
import { Superficie, rect } from './ui.js';
import { INSTRUMENTOS, GRADOS, AJUSTES, nuevaCapa, inspirar, frecuenciaRiff, duracionPasos, notasCapa } from './estudio.js';
import { ESTILOS, PROGRESIONES } from './tema.js';

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const TONO = { techno: 'am', house: 'dm', hard: 'em' };
const COLOR_FILA = ['#ff3b5c', '#ff8a3b', '#ffd23b', '#7dffb0', '#3bd1ff', '#b65bff'];
const VUELTAS = 4;

export class EstudioUI {
  constructor(vispera) {
    this.v = vispera;
    this.sonando = false; this.grabando = false; this.fila = -1; this.pulsada = { fila: -1, t: 0 };
    // teclado: seis teclas, una por grado, tumbado delante del portátil
    this.teclado = vispera.toques.añadir(new Superficie({ ancho: 0.3, alto: 0.075, px: 900, nombre: 'teclado' }));
    this.teclado.rapido = true;
    const m = this.teclado.malla; m.rotation.x = -Math.PI / 2; m.position.set(0, 0.004, 0.17);
    const caja = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.008, 0.085), new THREE.MeshStandardMaterial({ color: '#1b1c22', roughness: 0.5 }));
    caja.position.set(0, -0.0001, 0.17); vispera.g.add(caja); vispera.g.add(m);
    this.cajaTeclado = caja;
    this.pintarTeclado();
  }

  get capa() { return (this.v.partida.estudio ||= nuevaCapa()); }
  set visible(v) { this.teclado.malla.visible = this.cajaTeclado.visible = v; if (!v) this.parar(); }

  // tempo y acordes del estilo del DJ contratado (o techno si aún no hay)
  #ritmo() {
    const dj = this.v.dj; const est = dj?.estilo || 'techno';
    const bpm = ESTILOS[est].bpm, paso = 60 / bpm / 4;
    const prog = PROGRESIONES[TONO[est]].map(([r, t]) => ({ raiz: r + 12, menor: t === 'm', bajo: 440 * Math.pow(2, (r - 12 - 69) / 12) }));
    return { bpm, paso, prog };
  }

  // ---------- reproducción ----------
  escuchar() { this.grabando = false; this.#arrancar(); }
  grabar() { this.grabando = true; this.#arrancar(); }
  #arrancar() {
    const m = this.v.motor; if (!m.ctx) return;
    this.r = this.#ritmo(); this.t0 = m.ahora + 0.15; this.sig = 0; this.sonando = true;
    this.cuenta = this.grabando ? 16 : 0;              // un compás de cuenta al grabar
    if (this.grabando) this.capaPrevia = JSON.stringify(this.capa.riff);
    this.v.repintar();
  }
  parar() { if (!this.sonando) return; this.sonando = false; this.grabando = false; this.v.repintar?.(); }

  paso() {
    if (this.pulsada.fila >= 0 && performance.now() - this.pulsada.t > 250) { this.pulsada.fila = -1; this.pintarTeclado(); }
    if (!this.sonando) return;
    const m = this.v.motor, r = this.r, capa = this.capa;
    while (this.t0 + this.sig * r.paso < m.ahora + 0.15) {
      const k = this.sig, t = this.t0 + k * r.paso, i = k % 16;
      const enCuenta = k < this.cuenta;
      const compas = Math.floor((k - this.cuenta) / 16), ch = r.prog[((compas % 4) + 4) % 4];
      if (enCuenta) { if (i % 4 === 0) m.click(t, i === 0); }
      else {
        if (i % 4 === 0) m.golpe('bombo', 0.6, t);
        if (i % 4 === 2) m.golpe('charles', 0.35, t);
        if (this.grabando && i % 4 === 0) m.click(t, i === 0);
        if (capa.riff[i] >= 0) m.instrumento(capa.instrumento, t, frecuenciaRiff(capa, capa.riff[i], ch), r.paso * duracionPasos(capa.riff, i) * 0.95, capa);
        if (capa.bajo[i]) m.bajo(t, ch.bajo * (capa.bajo[i] === 2 ? 2 : 1), r.paso * 1.4, 900);
      }
      this.sig++;
      // la rejilla se repinta en cada tiempo (no en cada paso: en la Quest subir la textura cuesta)
      if (i % 4 === 0) { this.columna = enCuenta ? -1 : i; this.v.repintar(); }
      const total = this.cuenta + 16 * (this.grabando ? VUELTAS : 4);
      if (this.sig >= total) {
        if (this.grabando) this.v.decir?.(`Grabado: ${notasCapa(capa)} notas. Esta noche suena en los drops.`);
        this.parar(); break;
      }
    }
  }

  // tocar una tecla (fila 0..5): suena ya y, si grabas, va a la rejilla
  tocar(fila) {
    const m = this.v.motor, capa = this.capa; if (!m.ctx) return;
    const r = this.r || this.#ritmo();
    const ahora = m.ahora;
    const compas = this.sonando ? Math.floor(Math.max(0, (ahora - this.t0) / r.paso - this.cuenta) / 16) : 0;
    m.instrumento(capa.instrumento, ahora, frecuenciaRiff(capa, fila, r.prog[compas % 4]), r.paso * 2, capa);
    this.pulsada = { fila, t: performance.now() };
    if (this.grabando) {
      // el retraso medido en la calibración de la batería (si la hay) es el más fiel a tu oído y tu mano
      const guardado = parseFloat(localStorage.getItem('salacero.desfase'));
      const p = (ahora - (Number.isFinite(guardado) ? guardado : m.latencia()) - this.t0) / r.paso;
      if (p >= this.cuenta - 0.5) { capa.riff[Math.round(p - this.cuenta + 16) % 16] = fila; }
    }
    this.pintarTeclado();
    if (!this.sonando) this.v.repintar();
  }

  pintarTeclado() {
    this.teclado.pintar((c, s) => {
      const W = s.W, H = s.H, w = W / 6;
      c.fillStyle = '#0d0e14'; c.fillRect(0, 0, W, H);
      GRADOS.forEach((g, f) => {
        const on = this.pulsada.fila === f && performance.now() - this.pulsada.t < 250;
        c.fillStyle = on ? '#ffffff' : COLOR_FILA[f]; rect(c, f * w + 8, 10, w - 16, H - 20, 14); c.fill();
        c.fillStyle = '#0d0e14'; c.font = `800 54px ${SANS}`; c.textAlign = 'center'; c.fillText(g.nombre, f * w + w / 2, H / 2 + 6);
        c.font = `600 26px ${SANS}`; c.fillText(String(f + 1), f * w + w / 2, H - 32); c.textAlign = 'left';
        s.boton(f * w, 0, w, H, () => this.tocar(f));
      });
    });
  }

  // ---------- pestaña del portátil ----------
  pintar(c, s) {
    const capa = this.capa, W = s.W;
    const chip = (x, y, w, h, txt, on, accion, color = '#eef0f5') => {
      c.fillStyle = on ? color : '#232633'; rect(c, x, y, w, h, 10); c.fill();
      c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `700 28px ${SANS}`; c.textAlign = 'center';
      c.fillText(txt, x + w / 2, y + h / 2 + 2); c.textAlign = 'left';
      s.boton(x, y, w, h, () => { accion(); this.v.tic(); this.v.repintar(); });
    };
    // instrumento y transporte
    INSTRUMENTOS.forEach((ins, k) => chip(30 + k * 170, 118, 160, 56, ins.nombre, capa.instrumento === ins.id, () => { capa.instrumento = ins.id; this.tocar(0); }));
    chip(560, 118, 170, 56, this.sonando && !this.grabando ? '■ Parar' : '▶ Escuchar', this.sonando && !this.grabando, () => (this.sonando ? this.parar() : this.escuchar()), '#7dffb0');
    chip(740, 118, 170, 56, this.grabando ? '■ Parar' : '● Grabar', this.grabando, () => (this.grabando ? this.parar() : this.grabar()), '#ff3b5c');
    chip(920, 118, 170, 56, 'Inspírame', false, () => { inspirar(capa); this.escuchar(); });
    chip(1100, 118, 150, 56, 'Borrar', false, () => { capa.riff.fill(-1); capa.bajo.fill(0); });

    // rejilla del riff
    const x0 = 100, cw = 68, y0 = 192, rh = 50;
    for (let f = 5; f >= 0; f--) {
      const y = y0 + (5 - f) * rh;
      c.fillStyle = COLOR_FILA[f]; c.font = `700 26px ${SANS}`; c.fillText(GRADOS[f].nombre, 34, y + 34);
      for (let i = 0; i < 16; i++) {
        const x = x0 + i * cw, on = capa.riff[i] === f, cabeza = this.sonando && this.columna >= 0 && i >= this.columna && i < this.columna + 4;
        c.fillStyle = on ? COLOR_FILA[f] : cabeza ? '#2c3042' : i % 4 === 0 ? '#1f222e' : '#171922';
        rect(c, x + 3, y + 3, cw - 6, rh - 6, 6); c.fill();
        s.boton(x, y, cw, rh, () => { capa.riff[i] = capa.riff[i] === f ? -1 : f; if (capa.riff[i] >= 0) this.tocar(f); this.v.repintar(); });
      }
    }
    // bajo propio: apagado · nota · octava arriba
    const yb = y0 + 6 * rh + 14;
    c.fillStyle = '#9aa1b2'; c.font = `700 26px ${SANS}`; c.fillText('Bajo', 30, yb + 34);
    for (let i = 0; i < 16; i++) {
      const x = x0 + i * cw, v = capa.bajo[i];
      c.fillStyle = v === 2 ? '#ffffff' : v === 1 ? '#9aa1b2' : i % 4 === 0 ? '#1f222e' : '#171922';
      rect(c, x + 3, yb + 3, cw - 6, rh - 6, 6); c.fill();
      if (v === 2) { c.fillStyle = '#0d0e14'; c.font = `700 22px ${SANS}`; c.textAlign = 'center'; c.fillText('8ª', x + cw / 2, yb + 33); c.textAlign = 'left'; }
      s.boton(x, yb, cw, rh, () => { capa.bajo[i] = (capa.bajo[i] + 1) % 3; this.v.tic(); this.v.repintar(); });
    }
    // ajustes de sonido
    const ya = yb + rh + 20, aw = (W - 60 - 4 * 12) / 5;
    AJUSTES.forEach((a, k) => {
      const x = 30 + k * (aw + 12);
      c.fillStyle = '#161821'; rect(c, x, ya, aw, 74, 10); c.fill();
      c.fillStyle = '#9aa1b2'; c.font = `600 22px ${SANS}`; c.fillText(a.nombre, x + 14, ya + 28);
      c.fillStyle = '#eef0f5'; c.font = `700 27px ${SANS}`; c.fillText(a.valores[capa[a.id]], x + 14, ya + 62);
      for (let n = 0; n < 3; n++) { c.fillStyle = n <= capa[a.id] ? '#7dffb0' : '#2c3042'; c.fillRect(x + aw - 60 + n * 16, ya + 48, 10, 14); }
      s.boton(x, ya, aw, 74, () => { capa[a.id] = (capa[a.id] + 1) % 3; this.v.tic(); this.v.repintar(); if (!this.sonando) this.tocar(0); });
    });
    // estado
    c.fillStyle = '#9aa1b2'; c.font = `italic 500 25px ${SANS}`;
    const n = notasCapa(capa);
    const est = this.grabando ? (this.sig < this.cuenta ? 'Cuenta… prepárate' : 'Grabando: toca el teclado de la mesa (o 1-6)')
      : n ? `Tu riff (${n} notas) sonará en los drops de esta noche, sobre los acordes de cada tema.`
        : 'Graba un riff tocando el teclado de la mesa, o pinta notas en la rejilla.';
    c.fillText(est, 30, ya + 112);
  }
}
