// Superficies táctiles (portátil, hoja, teléfono): un lienzo 2D como textura y botones por zonas.
// Se tocan con la punta de la baqueta (cruzando el plano de delante a atrás) o con el ratón en el PC.
import * as THREE from 'three';

export class Superficie {
  // ancho, alto en metros; px = ancho del lienzo en píxeles
  constructor({ ancho, alto, px = 1024, transparente = false, nombre = '' }) {
    this.ancho = ancho; this.alto = alto; this.nombre = nombre;
    this.W = px; this.H = Math.round(px * alto / ancho);
    this.lienzo = document.createElement('canvas'); this.lienzo.width = this.W; this.lienzo.height = this.H;
    this.c = this.lienzo.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.lienzo); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: transparente, toneMapped: false }));
    this.malla.userData.superficie = this;
    this.botones = [];
    this.pintor = null;
  }

  // pintor(c, s): dibuja y registra botones con s.boton(...)
  pintar(pintor = this.pintor) {
    this.pintor = pintor;
    this.botones = [];
    this.c.save(); pintor(this.c, this); this.c.restore();
    this.tex.needsUpdate = true;
  }

  boton(x, y, w, h, accion, { activo = true } = {}) {
    if (activo) this.botones.push({ x, y, w, h, accion });
  }

  // u, v en 0..1 (v hacia arriba, como en la textura)
  tocar(u, v) {
    const x = u * this.W, y = (1 - v) * this.H;
    for (let i = this.botones.length - 1; i >= 0; i--) {
      const b = this.botones[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.accion(); return true; }
    }
    return false;
  }
}

// detección de toques con la punta de las baquetas sobre varias superficies
export class Toques {
  constructor() { this.superficies = []; this.previo = new Map(); this.espera = 0; }
  añadir(s) { this.superficies.push(s); return s; }

  // puntas: [{ id, pos: Vector3 mundo }] ; devuelve true si hubo toque
  paso(puntas, dt) {
    this.espera = Math.max(0, this.espera - dt);
    const l = new THREE.Vector3();
    let toco = null;
    for (const p of puntas) {
      for (const s of this.superficies) {
        if (!s.malla.visible || !visibleEnArbol(s.malla)) continue;
        l.copy(p.pos); s.malla.worldToLocal(l);
        const k = p.id + '|' + s.nombre;
        const prev = this.previo.get(k);
        if (prev && this.espera === 0 && prev.z > 0 && l.z <= 0 && l.z > -0.06) {
          const u = l.x / s.ancho + 0.5, v = l.y / s.alto + 0.5;
          if (u >= 0 && u <= 1 && v >= 0 && v <= 1 && s.tocar(u, v)) { toco = p; this.espera = s.rapido ? 0.06 : 0.22; }
        }
        if (prev) prev.copy(l); else this.previo.set(k, l.clone());
      }
    }
    return toco;
  }

  // clic de ratón: raycaster ya preparado
  clic(ray) {
    const mallas = this.superficies.filter(s => s.malla.visible && visibleEnArbol(s.malla)).map(s => s.malla);
    const h = ray.intersectObjects(mallas, false)[0];
    if (!h?.uv) return false;
    return h.object.userData.superficie.tocar(h.uv.x, h.uv.y);
  }
}

function visibleEnArbol(o) { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }

// utilidades de dibujo
export function textoAjustado(c, texto, x, y, ancho, alto) {
  const palabras = texto.split(' '); let linea = '', yy = y;
  for (const p of palabras) {
    const prueba = linea ? linea + ' ' + p : p;
    if (c.measureText(prueba).width > ancho && linea) { c.fillText(linea, x, yy); linea = p; yy += alto; }
    else linea = prueba;
  }
  if (linea) c.fillText(linea, x, yy);
  return yy + alto;
}
export function rect(c, x, y, w, h, r = 0) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
}
