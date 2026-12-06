// Menú de pausa (con la música parada), ayuda de controles y bienvenida de la primera vez.
// Es un panel flotante delante de ti: se toca con la punta de la baqueta o con el ratón.
// Abrir: botón Y (mando izquierdo) en las gafas · Esc o M en el PC.
import * as THREE from 'three';
import { Superficie, Toques, rect, textoAjustado } from './ui.js';
import { DIFICULTADES } from './puntos.js';

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const CLAVE_AJ = 'salacero.ajustes', CLAVE_VISTO = 'salacero.bienvenida';

const BIENVENIDA = [
  { titulo: 'Bienvenido a Sala Cero', texto: [
    'Eres batería y montas la fiesta de una sala pequeña.',
    'La víspera, sobre tu mesa real, creas TU TEMA: estilo, partes, la batería que vas a tocar, tus tres pistas (melodía, estribillo y tu voz, que suenan a la vez) y la mezcla. También pones precios, imprimes el cartel y preparas las luces.',
    'Esa noche tocas en la sala: primero calienta la sala y tu tema cierra la noche. Al amanecer, la impresora te saca la caja.'] },
  { titulo: 'La víspera', texto: [
    'PORTÁTIL: agarra el RATÓN (gatillo de agarre) y deslízalo por la alfombrilla; el gatillo hace clic.',
    'TELÉFONO y HOJA: agárralos y te los llevas a la mano. El JOYSTICK mueve el recuadro amarillo y el gatillo (o A/X) pulsa. Al soltar vuelven a su sitio.',
    'También puedes tocar con la punta de la baqueta. La flecha amarilla te señala lo siguiente. A o X (con las manos libres): recolocar la mesa.'] },
  { titulo: 'La noche', texto: [
    'Los mandos son las baquetas. El GATILLO es el bombo.',
    'Cuando un anillo de luz se cierra sobre una pieza, golpéala. Golpea el CRASH para empezar cada tema.',
    'A o X recoloca la batería · B recalibra el retraso · Y abre este menú.'] },
];
const AYUDA_PC = 'En el PC: clic en el portátil, la hoja y el teléfono · Espacio bombo · F caja · D charles · J tom 1 · K tom 2 · E crash · I ride · Esc menú.';

export class Menu {
  constructor(scene, camera, motor, acciones) {
    this.camera = camera; this.motor = motor; this.acc = acciones;
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
    this.s = new Superficie({ ancho: 0.62, alto: 0.44, px: 1100, nombre: 'menu', transparente: true });
    // siempre encima de todo (también de la pantalla del revelado, que es transparente)
    this.s.malla.material.depthTest = false; this.s.malla.material.depthWrite = false; this.s.malla.renderOrder = 999;
    this.g.add(this.s.malla);
    this.toques = new Toques(); this.toques.añadir(this.s);
    this.ajustes = { musica: 1, bateria: 1 };
    try { Object.assign(this.ajustes, JSON.parse(localStorage.getItem(CLAVE_AJ)) || {}); } catch { /* por defecto */ }
    this.modo = 'menu'; this.pagina = 0; this.pausado = false;
  }
  get abierto() { return this.g.visible; }
  get primeraVez() { return !localStorage.getItem(CLAVE_VISTO); }

  aplicarVolumen() { this.motor.volumen('musica', this.ajustes.musica); this.motor.volumen('bateria', this.ajustes.bateria); }

  // modo: 'menu' | 'ayuda' | 'bienvenida'
  abrir(modo = 'menu') {
    this.modo = modo; this.pagina = 0;
    // delante de donde miras, de cara a ti
    const cab = new THREE.Vector3(), dir = new THREE.Vector3();
    this.camera.getWorldPosition(cab); this.camera.getWorldDirection(dir);
    this.g.position.copy(cab).addScaledVector(dir, 0.55);
    this.camera.getWorldQuaternion(this.g.quaternion);
    this.g.visible = true;
    // pausa: el reloj de audio se para y con él la base, la guía y las luces
    if (this.acc.pausable() && this.motor.ctx?.state === 'running') { this.motor.ctx.suspend(); this.pausado = true; }
    this.pintar();
  }
  cerrar() {
    this.g.visible = false;
    if (this.modo === 'bienvenida') localStorage.setItem(CLAVE_VISTO, '1');
    if (this.pausado) { this.motor.ctx.resume(); this.pausado = false; }
  }
  alternar() { if (this.abierto) this.cerrar(); else this.abrir(); }

  paso(dt, puntas) { if (this.abierto) this.toques.paso(puntas, dt); }
  clic(ray) { return this.abierto && this.toques.clic(ray); }

  pintar() {
    this.s.pintar((c, s) => {
      const W = s.W, H = s.H;
      c.clearRect(0, 0, W, H);
      c.fillStyle = '#0a0b12'; rect(c, 0, 0, W, H, 28); c.fill();
      c.strokeStyle = '#ff2bd6'; c.lineWidth = 4; rect(c, 2, 2, W - 4, H - 4, 26); c.stroke();
      const boton = (x, y, w, h, txt, accion, on = false, color = '#eef0f5', tam = 32) => {
        c.fillStyle = on ? color : '#232633'; rect(c, x, y, w, h, 14); c.fill();
        c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `700 ${tam}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(txt, x + w / 2, y + h / 2 + 1); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        s.boton(x, y, w, h, () => { this.motor.tic?.(1800); accion(); this.pintar(); });
      };
      if (this.modo === 'bienvenida' || this.modo === 'ayuda') {
        const p = BIENVENIDA[this.pagina];
        c.fillStyle = '#eef0f5'; c.font = `800 48px ${SANS}`; c.fillText(p.titulo, 50, 90);
        c.fillStyle = '#cfd3dc'; c.font = `500 30px ${SANS}`;
        let y = 160; for (const t of p.texto) y = textoAjustado(c, t, 50, y, W - 100, 40) + 14;
        if (this.modo === 'ayuda' && this.pagina === 2) { c.fillStyle = '#9aa1b2'; c.font = `500 24px ${SANS}`; textoAjustado(c, AYUDA_PC, 50, y + 10, W - 100, 32); }
        for (let i = 0; i < BIENVENIDA.length; i++) { c.fillStyle = i === this.pagina ? '#ff2bd6' : '#3a3d4c'; c.beginPath(); c.arc(W / 2 - 30 + i * 30, H - 110, 8, 0, Math.PI * 2); c.fill(); }
        if (this.pagina > 0) boton(50, H - 90, 220, 64, '◀ Atrás', () => { this.pagina--; });
        const ultima = this.pagina === BIENVENIDA.length - 1;
        boton(W - 330, H - 90, 280, 64, ultima ? (this.modo === 'ayuda' ? 'Volver' : '¡Vamos!') : 'Siguiente ▶',
          () => { if (!ultima) this.pagina++; else if (this.modo === 'ayuda') { this.modo = 'menu'; } else this.cerrar(); }, true, '#7dffb0');
        return;
      }
      // menú
      c.fillStyle = '#eef0f5'; c.font = `800 46px ${SANS}`; c.fillText(this.pausado ? 'Pausa' : 'Menú', 50, 82);
      boton(W - 330, 30, 280, 64, 'Continuar', () => this.cerrar(), true, '#7dffb0');
      // volúmenes
      const fila = (y, nombre, clave) => {
        c.fillStyle = '#cfd3dc'; c.font = `600 30px ${SANS}`; c.fillText(nombre, 50, y + 42);
        boton(330, y, 80, 60, '−', () => { this.ajustes[clave] = Math.max(0, +(this.ajustes[clave] - 0.1).toFixed(1)); this.#guardar(); });
        c.fillStyle = '#eef0f5'; c.font = `700 32px ${SANS}`; c.textAlign = 'center'; c.fillText(`${Math.round(this.ajustes[clave] * 100)} %`, 500, y + 42); c.textAlign = 'left';
        boton(590, y, 80, 60, '+', () => { this.ajustes[clave] = Math.min(1.5, +(this.ajustes[clave] + 0.1).toFixed(1)); this.#guardar(); });
      };
      fila(130, 'Música', 'musica'); fila(205, 'Batería', 'bateria');
      // dificultad
      c.fillStyle = '#cfd3dc'; c.font = `600 30px ${SANS}`; c.fillText('Dificultad', 50, 322);
      Object.entries(DIFICULTADES).forEach(([id, d], k) => boton(330 + k * 180, 280, 170, 60, d.nombre, () => this.acc.dificultad(id), this.acc.dificultadActual() === id, '#ff2bd6', 28));
      // acciones según el momento
      const acc = this.acc.disponibles();
      const lista = [['ayuda', 'Cómo se juega', () => { this.modo = 'ayuda'; this.pagina = 0; }], ...acc];
      lista.forEach(([, txt, f], k) => boton(50 + (k % 3) * 340, 370 + Math.floor(k / 3) * 80, 320, 64, txt, f, false, '#eef0f5', 27));
      c.fillStyle = '#6b7183'; c.font = `500 22px ${SANS}`; c.fillText('Y (mando izquierdo) o Esc: abrir y cerrar este menú.', 50, H - 26);
    });
  }
  #guardar() { localStorage.setItem(CLAVE_AJ, JSON.stringify(this.ajustes)); this.aplicarVolumen(); }
}
