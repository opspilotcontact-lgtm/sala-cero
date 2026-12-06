// La pestaña Estudio del portátil (paso «Pistas» de tu tema) y el teclado sobre la mesa.
// En el tema: la pista suena dentro del drop final con todo lo demás (base, batería y tus otras pistas).
// Sola: la pista en bucle sobre bombo, caja y charles.
// Grabar: un compás de cuenta y luego 4 vueltas; lo que tocas en el teclado se cuantiza a la rejilla.
import * as THREE from 'three';
import { Superficie, rect } from './ui.js';
import { INSTRUMENTOS, GRADOS, AJUSTES, completarCapa, inspirar, frecuenciaRiff, duracionPasos, notasCapa } from './estudio.js';
import { grabarMicro, guardarMuestra } from './micro.js';
import { PROGRESIONES } from './tema.js';

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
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
    this.#micro();
  }

  // edita una de tus pistas: melodía, estribillo o voz (this.cual lo fija el asistente)
  get capa() {
    const t = this.v.partida.tema, k = this.cual || 'melodia';
    if (!('donde' in t[k])) t[k] = completarCapa(t[k]);
    return t[k];
  }

  // ---------- el micro de la mesa ----------
  #micro() {
    const v = this.v, g = new THREE.Group(); g.position.set(0.47, 0, 0.1); g.rotation.y = -0.5; v.g.add(g);
    const negro = new THREE.MeshStandardMaterial({ color: '#202127', roughness: 0.4, metalness: 0.7 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.07), negro); base.position.y = 0.006; g.add(base);
    const vara = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 8), negro); vara.position.set(0, 0.075, -0.02); g.add(vara);
    this.rejilla = new THREE.MeshStandardMaterial({ color: '#9aa0aa', roughness: 0.35, metalness: 0.9, emissive: '#000000' });
    const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 14), this.rejilla); cabeza.scale.y = 1.25; cabeza.position.set(0, 0.155, -0.02); g.add(cabeza);
    const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.0245, 0.003, 6, 24), negro); anillo.rotation.x = Math.PI / 2; anillo.position.copy(cabeza.position); g.add(anillo);
    this.rec = v.toques.añadir(new Superficie({ ancho: 0.07, alto: 0.03, px: 280, nombre: 'micro' }));
    this.rec.malla.rotation.x = -Math.PI / 2; this.rec.malla.position.set(0, 0.0125, 0.017); g.add(this.rec.malla);
    this.microG = g; this.microCasa = { pos: g.position.clone(), rot: g.rotation.clone() };
    this.estadoVoz = null;
    this.pintarRec();
  }
  pintarRec() {
    this.rec.pintar((c, s) => {
      const on = !!this.estadoVoz;
      c.fillStyle = on ? '#ff3b5c' : '#1b1c22'; rect(c, 4, 4, s.W - 8, s.H - 8, 16); c.fill();
      c.fillStyle = on ? '#ffffff' : '#ff3b5c'; c.beginPath(); c.arc(42, s.H / 2, 18, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.font = `800 44px ${SANS}`;
      c.fillText(this.estadoVoz === 'cuenta' ? String(this.cuentaVoz) : this.estadoVoz === 'grabando' ? 'REC…' : 'REC', 76, s.H / 2 + 16);
      s.boton(0, 0, s.W, s.H, () => this.grabarVoz());
    });
  }

  async grabarVoz() {
    const m = this.v.motor;
    if (this.estadoVoz || !m.ctx) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { this.v.decir('Este navegador no me deja usar el micro.'); return; }
    this.parar();
    this.estadoVoz = 'permiso'; this.pintarRec();
    let buf = null, fallo = false;
    try {
      buf = await grabarMicro(m.ctx, 2, async () => {
        // cuenta 3-2-1 al tempo, y a grabar
        this.estadoVoz = 'cuenta';
        for (let k = 3; k >= 1; k--) { this.cuentaVoz = k; this.pintarRec(); m.click(m.ahora + 0.01, k === 3); await new Promise(r => setTimeout(r, 500)); }
        this.estadoVoz = 'grabando'; this.pintarRec(); this.v.repintar();
      });
    } catch (e) {
      fallo = true;
      this.v.decir(e?.name === 'NotAllowedError' ? 'Sin permiso para el micro: actívalo en el navegador y vuelve a probar.' : 'No he podido usar el micro.');
    }
    this.estadoVoz = null; this.pintarRec();
    if (buf === null) { if (!fallo) this.v.decir('No se oyó nada. Acércate al micro y prueba otra vez.'); this.v.repintar(); return; }
    this.usarMuestra(buf);
  }
  // también para las pruebas: cualquier AudioBuffer mono sirve
  // la grabación va a la pista Voz: así suena a la vez que la melodía y el estribillo, no en su lugar
  usarMuestra(buf) {
    const m = this.v.motor, t = this.v.partida.tema, capa = t.voz || this.capa;
    guardarMuestra(buf); m.fijarMuestra(buf);
    capa.instrumento = 'micro';
    if (!notasCapa(capa)) capa.riff = Array.from({ length: 16 }, (_, i) => (i % 8 === 0 ? 0 : i === 14 ? 3 : -1));
    m.instrumento('micro', m.ahora + 0.05, 220, 1.6, capa);
    this.v.sesion?.irAPista('voz'); this.v.pestana = 'tema';
    this.v.decir('Voz grabada en tu pista «Voz». Suena junto a la melodía y el estribillo: afínala en la rejilla.');
  }
  set visible(v) { this.teclado.malla.visible = this.cajaTeclado.visible = v; if (!v) this.parar(); }
  pasoMicro(t) {
    const on = this.estadoVoz === 'grabando' ? 0.5 + 0.5 * Math.sin(t * 14) : this.estadoVoz ? 0.25 : 0;
    this.rejilla.emissive.setRGB(on, on * 0.1, on * 0.15);
  }

  // tempo, acordes y batería del drop de tu tema
  #ritmo() {
    const t = this.v.partida.tema, bpm = t.bpm, paso = 60 / bpm / 4;
    const prog = PROGRESIONES[t.tono].map(([r, m]) => ({ raiz: r + 12, menor: m === 'm', bajo: 440 * Math.pow(2, (r - 12 - 69) / 12) }));
    return { bpm, paso, prog, bateria: t.bateria.drop };
  }

  // ---------- reproducción ----------
  escuchar() { this.grabando = false; this.#arrancar(); }
  grabar() { this.grabando = true; this.#arrancar(); }
  #arrancar() {
    const m = this.v.motor; if (!m.ctx) return;
    this.v.sesion?.parar();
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
        for (const [pz, vel] of [['bombo', 0.6], ['caja', 0.4], ['charles', 0.3], ['ride', 0.25]]) if (r.bateria[pz]?.[i]) m.golpe(pz, vel, t);
        if (this.grabando && i % 4 === 0) m.click(t, i === 0);
        if (capa.riff[i] >= 0) m.instrumento(capa.instrumento, t, frecuenciaRiff(capa, capa.riff[i], ch), r.paso * duracionPasos(capa.riff, i) * 0.95, capa);
        if (capa.bajo[i]) m.bajo(t, ch.bajo * (capa.bajo[i] === 2 ? 2 : 1), r.paso * 1.4, 900);
      }
      this.sig++;
      // la rejilla se repinta en cada tiempo (no en cada paso: en la Quest subir la textura cuesta)
      if (i % 4 === 0) { this.columna = enCuenta ? -1 : i; this.v.repintar(); }
      const total = this.cuenta + 16 * (this.grabando ? VUELTAS : 4);
      if (this.sig >= total) {
        if (this.grabando) this.v.decir?.(`Grabado: ${notasCapa(capa)} notas en tu ${this.cual === 'estribillo' ? 'estribillo' : 'melodía'}.`);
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
  // dy: desplaza todo hacia abajo (el asistente pone su barra de pasos encima)
  pintar(c, s0, dy = 0) {
    const s = { W: s0.W, H: s0.H, boton: (x, y, w, h, f, o) => s0.boton(x, y + dy, w, h, f, o) };
    c.save(); c.translate(0, dy);
    this.#pintar(c, s);
    c.restore();
  }
  #pintar(c, s) {
    const capa = this.capa, W = s.W, ses = this.v.sesion;
    const chip = (x, y, w, h, txt, on, accion, color = '#eef0f5', tam = 26) => {
      c.fillStyle = on ? color : '#232633'; rect(c, x, y, w, h, 10); c.fill();
      c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `700 ${tam}px ${SANS}`; c.textAlign = 'center';
      c.fillText(txt, x + w / 2, y + h / 2 + 2); c.textAlign = 'left';
      s.boton(x, y, w, h, () => { accion(); this.v.tic(); this.v.repintar(); });
    };
    // instrumento y transporte
    INSTRUMENTOS.forEach((ins, k) => chip(30 + k * 112, 118, 106, 56, ins.nombre, capa.instrumento === ins.id, () => { capa.instrumento = ins.id; this.tocar(0); }, '#eef0f5', 22));
    // escuchar: dentro del tema (con todo) o la pista sola
    const enTema = !!ses?.prev?.forzar;
    const todo = () => (enTema ? ses.parar() : ses.escuchar('drop2', { compases: 4, forzar: this.cual || 'melodia' }));
    chip(484, 118, 196, 56, enTema ? '■ Parar' : '▶ En el tema', enTema, todo, '#7dffb0', 24);
    chip(688, 118, 120, 56, this.sonando && !this.grabando ? '■ Parar' : '▶ Sola', this.sonando && !this.grabando, () => (this.sonando ? this.parar() : this.escuchar()), '#3bd1ff', 24);
    chip(816, 118, 140, 56, this.grabando ? '■ Parar' : '● Grabar', this.grabando, () => (this.grabando ? this.parar() : this.grabar()), '#ff3b5c', 24);
    chip(964, 118, 156, 56, 'Inspírame', false, () => { inspirar(capa, capa.instrumento); if (enTema) ses.escuchar('drop2', { compases: 4, forzar: this.cual }); else this.escuchar(); }, '#eef0f5', 24);
    chip(1128, 118, 122, 56, 'Borrar', false, () => { capa.riff.fill(-1); capa.bajo.fill(0); }, '#eef0f5', 24);
    // cabeza de reproducción: la del estudio o la del tema sonando
    let col = this.sonando ? this.columna : -1;
    if (enTema && ses.donde) col = Math.floor(ses.donde.paso / 4) * 4 % 16;

    // rejilla del riff
    const x0 = 100, cw = 68, y0 = 192, rh = 50;
    for (let f = 5; f >= 0; f--) {
      const y = y0 + (5 - f) * rh;
      c.fillStyle = COLOR_FILA[f]; c.font = `700 26px ${SANS}`; c.fillText(GRADOS[f].nombre, 34, y + 34);
      for (let i = 0; i < 16; i++) {
        const x = x0 + i * cw, on = capa.riff[i] === f, cabeza = col >= 0 && i >= col && i < col + 4;
        c.fillStyle = on ? COLOR_FILA[f] : cabeza ? '#2c3042' : i % 4 === 0 ? '#1f222e' : '#171922';
        rect(c, x + 3, y + 3, cw - 6, rh - 6, 6); c.fill();
        s.boton(x, y, cw, rh, () => { capa.riff[i] = capa.riff[i] === f ? -1 : f; if (capa.riff[i] >= 0) this.tocar(f); this.v.repintar(); });
      }
    }
    // bajo propio (solo en la melodía): apagado · nota · octava arriba
    const yb = y0 + 6 * rh + 14, conBajo = (this.cual || 'melodia') === 'melodia';
    if (conBajo) c.fillStyle = '#9aa1b2', c.font = `700 26px ${SANS}`, c.fillText('Bajo', 30, yb + 34);
    for (let i = 0; conBajo && i < 16; i++) {
      const x = x0 + i * cw, v = capa.bajo[i];
      c.fillStyle = v === 2 ? '#ffffff' : v === 1 ? '#9aa1b2' : i % 4 === 0 ? '#1f222e' : '#171922';
      rect(c, x + 3, yb + 3, cw - 6, rh - 6, 6); c.fill();
      if (v === 2) { c.fillStyle = '#0d0e14'; c.font = `700 22px ${SANS}`; c.textAlign = 'center'; c.fillText('8ª', x + cw / 2, yb + 33); c.textAlign = 'left'; }
      s.boton(x, yb, cw, rh, () => { capa.bajo[i] = (capa.bajo[i] + 1) % 3; this.v.tic(); this.v.repintar(); });
    }
    // ajustes de sonido
    // «dónde suena» ya lo decide la Base de tu tema
    const ajustes = AJUSTES.filter(a => a.id !== 'donde');
    const ya = yb + rh + 20, aw = (W - 60 - (ajustes.length - 1) * 12) / ajustes.length;
    ajustes.forEach((a, k) => {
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
      : enTema ? 'Sonando dentro del drop final, con la base, tu batería y tus otras pistas.'
      : n ? `${n} notas. Suena junto a tus otras pistas donde la enciendas en Mezcla.`
        : 'Vacía. Pinta notas en la rejilla, toca el teclado de la mesa con «Grabar» o dale a «Inspírame».';
    const voz = capa.instrumento === 'micro';
    const hayMuestra = !!this.v.motor.muestraDe?.(false);
    const estVoz = this.estadoVoz ? (this.estadoVoz === 'permiso' ? 'Pidiendo el micro…' : this.estadoVoz === 'cuenta' ? `Prepárate… ${this.cuentaVoz}` : 'Grabando 2 s: canta, da una palmada, golpea algo…')
      : !hayMuestra ? 'Graba tu voz con el micro de la mesa (botón REC) o aquí: 2 s, canta o di algo.' : 'Cada nota de la rejilla es tu voz afinada sobre el acorde.';
    c.fillText(voz ? estVoz : est, 30, ya + 112);
    if (voz) {
      chip(870, ya + 84, 200, 48, this.estadoVoz ? '● …' : '● Grabar voz', !!this.estadoVoz, () => this.grabarVoz(), '#ff3b5c');
      chip(1080, ya + 84, 170, 48, 'Al revés', capa.reves, () => { capa.reves = !capa.reves; if (!this.sonando) this.tocar(0); }, '#3bd1ff');
    }
  }
}
