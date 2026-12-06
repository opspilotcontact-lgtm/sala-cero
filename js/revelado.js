// La pantalla grande del fondo durante tu tema: cómo lo hiciste, capa a capa.
// Línea de tiempo con tus partes, tu batería y cada capa en su color; la cabeza avanza con la música
// y, cuando una capa entra (o se va) al cambiar de parte, lo anuncia en grande.
import * as THREE from 'three';
import { CAPAS, PARTES } from './sesion.js';

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const W = 1024, H = 420;
const FILAS = [{ id: 'bateria', nombre: 'Tu batería', color: '#eef0f5' }, ...CAPAS];
const INSTR = { guitarra: 'guitarra', piano: 'piano', synth: 'synth', micro: 'tu voz' };

export class Revelado {
  constructor(padre) {
    this.lienzo = document.createElement('canvas'); this.lienzo.width = W; this.lienzo.height = H;
    this.c = this.lienzo.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.lienzo); this.tex.colorSpace = THREE.SRGBColorSpace;
    // a la izquierda, sobre las primeras filas y girada hacia la batería (el centro lo ocupa el panel)
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(5, 5 * H / W), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, fog: false, depthTest: false, transparent: true, opacity: 0.94 }));
    this.malla.position.set(-4.6, 1.1, -7); this.malla.rotation.y = 0.55; this.malla.renderOrder = 12;   // siempre legible, sobre el público
    this.malla.visible = false; padre.add(this.malla);
    this.tema = null; this.ultimo = 0; this.cartel = null; this.seccion = null;
  }

  // T: el tema propio (temaPropio) o null para esconder la pantalla
  mostrar(T) { this.tema = T; this.malla.visible = !!T; this.seccion = null; this.cartel = null; this.ultimo = 0; if (T) this.#pintar(0); }

  // qué suena en una parte (la batería cuenta si tiene algún golpe)
  #suena(id, parte) {
    const a = this.tema.autor;
    if (id === 'bateria') return Object.values(a.bateria[parte]).some(f => f.some(x => x));
    if (id === 'melodia' && !a.melodia.riff.some(g => g >= 0) && !a.melodia.bajo.some(b => b)) return false;
    if ((id === 'estribillo' || id === 'voz') && !a[id]?.riff.some(g => g >= 0)) return false;
    return !!a.mezcla[id]?.[parte];
  }
  #nombre(id) {
    const a = this.tema.autor;
    if (id === 'melodia') return `Melodía (${INSTR[a.melodia.instrumento]})`;
    if (id === 'estribillo') return `Estribillo (${INSTR[a.estribillo.instrumento]})`;
    if (id === 'voz') return `Voz (${INSTR[a.voz.instrumento]})`;
    return FILAS.find(f => f.id === id).nombre;
  }

  // p: paso del tema que se oye ahora (puede ser negativo antes de empezar)
  paso(p) {
    if (!this.tema) return;
    const T = this.tema, s = p >= 0 ? T.seccionEn(Math.min(T.total - 1, Math.floor(p))) : null;
    if (s && s.id !== this.seccion) {
      // cambio de parte: qué entra y qué se va
      const antes = this.seccion, entra = [], sale = [];
      for (const f of FILAS) {
        const ahora = this.#suena(f.id, s.id), prev = antes ? this.#suena(f.id, antes) : false;
        if (ahora && !prev) entra.push(f); else if (!ahora && prev) sale.push(f);
      }
      this.seccion = s.id;
      if (entra.length || sale.length) this.cartel = { entra, sale, t: performance.now(), parte: PARTES.find(x => x.id === s.id).nombre };
    }
    // a ~8 fotogramas por segundo basta (subir la textura en la Quest cuesta)
    const ahora = performance.now();
    if (ahora - this.ultimo > 120) { this.ultimo = ahora; this.#pintar(p); }
  }

  #pintar(p) {
    const c = this.c, T = this.tema, a = T.autor;
    c.fillStyle = '#05060a'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#eef0f5'; c.font = `800 38px ${SANS}`; c.fillText(`«${T.titulo}»`, 32, 50);
    c.fillStyle = '#9aa1b2'; c.font = `600 22px ${SANS}`;
    c.fillText(`hecho por ti · ${T.estiloNombre} · ${T.bpm} BPM`, 32, 80);
    // línea de tiempo
    const x0 = 210, x1 = W - 24, y0 = 100, rh = 27, ancho = x1 - x0;
    for (const s of T.secciones) {
      const xa = x0 + ancho * s.inicio / T.total, xb = x0 + ancho * s.fin / T.total;
      c.fillStyle = '#9aa1b2'; c.font = `600 15px ${SANS}`; c.fillText(PARTES.find(x => x.id === s.id).nombre, xa + 4, y0 - 6);
      FILAS.forEach((f, k) => {
        const on = this.#suena(f.id, s.id);
        c.globalAlpha = on ? 0.9 : 1; c.fillStyle = on ? f.color : '#12141c';
        c.fillRect(xa + 1, y0 + k * rh + 2, xb - xa - 2, rh - 4); c.globalAlpha = 1;
      });
    }
    FILAS.forEach((f, k) => { c.fillStyle = f.color; c.font = `700 19px ${SANS}`; c.fillText(this.#nombre(f.id), 24, y0 + k * rh + 21); });
    if (p >= 0) { const px = x0 + ancho * Math.min(1, p / T.total); c.fillStyle = '#ffffff'; c.fillRect(px - 2, y0 - 4, 4, FILAS.length * rh + 8); }
    // cartel de lo que entra
    const yb = y0 + FILAS.length * rh + 14, k = this.cartel;
    if (k && performance.now() - k.t < 3200) {
      c.font = `800 34px ${SANS}`;
      let x = 24;
      c.fillStyle = '#ffd23b'; c.fillText(`${k.parte}:`, x, yb + 36); x += c.measureText(`${k.parte}: `).width;
      for (const f of k.entra) { const t = `+ ${this.#nombre(f.id)}  `; c.fillStyle = f.color; c.fillText(t, x, yb + 36); x += c.measureText(t).width; }
      c.font = `600 24px ${SANS}`;
      for (const f of k.sale) { const t = `− ${this.#nombre(f.id)}  `; c.fillStyle = '#6b7183'; c.fillText(t, x, yb + 34); x += c.measureText(t).width; }
    } else if (p < 0) {
      c.fillStyle = '#ffd23b'; c.font = `800 30px ${SANS}`; c.fillText('Ahora suena tu tema. Así lo hiciste:', 24, yb + 36);
    }
    this.tex.needsUpdate = true;
  }
}
