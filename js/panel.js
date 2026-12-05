// Panel flotante (canvas → textura) sobre el kit: mensajes, juicio del golpe, energía y subidón.
// Solo se redibuja cuando cambia lo que muestra.
import * as THREE from 'three';

export class Panel {
  constructor(padre) {
    this.lienzo = document.createElement('canvas');
    this.lienzo.width = 1024; this.lienzo.height = 440;
    this.c = this.lienzo.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.lienzo); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1 * 440 / 1024),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }));
    this.malla.renderOrder = 10;
    padre.add(this.malla);
    this.clave = '';
  }

  colocar(h) { this.malla.position.set(0.05, h + 0.85, -1.25); this.malla.rotation.x = -0.12; }

  // e: { titulo, texto, juicio, juicioColor, energia, subidon, precision, racha, seccion }
  dibujar(e) {
    const clave = JSON.stringify(e);
    if (clave === this.clave) return;
    this.clave = clave;
    const c = this.c, W = 1024, H = 440;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(8,8,14,0.72)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,0.14)'; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, H - 2);
    c.textBaseline = 'top';

    c.fillStyle = '#9aa1b2'; c.font = '600 26px system-ui, sans-serif';
    c.fillText((e.titulo || '').toUpperCase(), 40, 30);
    if (e.seccion) { c.textAlign = 'right'; c.fillText(e.seccion.toUpperCase(), W - 40, 30); c.textAlign = 'left'; }

    if (e.juicio) {
      c.fillStyle = e.juicioColor || '#fff'; c.font = '800 110px system-ui, sans-serif'; c.textAlign = 'center';
      c.fillText(e.juicio, W / 2, 90); c.textAlign = 'left';
    }
    if (e.texto) {
      c.fillStyle = '#eef0f5'; c.font = '500 36px system-ui, sans-serif';
      e.texto.split('\n').forEach((l, i) => c.fillText(l, 40, (e.juicio ? 220 : 90) + i * 48));
    }
    const barra = (y, etiqueta, v, col) => {
      c.fillStyle = '#9aa1b2'; c.font = '600 22px system-ui, sans-serif'; c.fillText(etiqueta, 40, y);
      c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(220, y + 4, 560, 16);
      c.fillStyle = col; c.fillRect(220, y + 4, 560 * Math.max(0, Math.min(1, v)), 16);
    };
    if (e.energia !== undefined) barra(330, 'ENERGÍA', e.energia, '#ffb02b');
    if (e.subidon !== undefined) barra(370, 'SUBIDÓN', e.subidon, e.subidon >= 0.8 ? '#ffffff' : '#ff2bd6');
    if (e.precision !== undefined) {
      c.fillStyle = '#eef0f5'; c.font = '700 30px system-ui, sans-serif'; c.textAlign = 'right';
      c.fillText(`${Math.round(e.precision * 100)} %`, W - 40, 326);
      c.fillStyle = '#9aa1b2'; c.font = '600 22px system-ui, sans-serif';
      c.fillText(`racha ${e.racha || 0}`, W - 40, 368); c.textAlign = 'left';
    }
    this.tex.needsUpdate = true;
  }
}
