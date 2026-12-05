// Manos en la víspera (realidad mixta / VR):
// · RATÓN sobre una alfombrilla junto al portátil: agarre = cogerlo y deslizarlo por la mesa, el cursor se mueve
//   en la pantalla; gatillo = clic.
// · TELÉFONO y HOJA: agarre = te los llevas a la mano, de cara a ti; joystick = mover el foco amarillo entre
//   los botones; gatillo o A/X = pulsar. Al soltar vuelven a su sitio.
import * as THREE from 'three';

const PAD = { x: 0.335, z: -0.03, ancho: 0.2, fondo: 0.125 };   // alfombrilla, en coordenadas de la mesa
const UMBRAL = 0.6, REARME = 0.3, REPETIR = 0.32;

export class Manos {
  constructor(v) {
    this.v = v;
    this.sujetos = new Map();        // mando → { obj, sup, casa }
    this.raton = null;                // { mando, u, v }
    this.joy = new Map();             // mando → { dir, espera }
    this.#construirRaton();
    this.u = 0.5; this.vv = 0.5;
  }

  #construirRaton() {
    const g = this.v.g;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(PAD.ancho + 0.03, 0.003, PAD.fondo + 0.03),
      new THREE.MeshStandardMaterial({ color: '#1d1f27', roughness: 0.95 }));
    pad.position.set(PAD.x, 0.0015, PAD.z); g.add(pad);
    const borde = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(PAD.ancho + 0.03, PAD.fondo + 0.03)),
      new THREE.LineBasicMaterial({ color: '#ff2bd6' }));
    borde.rotation.x = -Math.PI / 2; borde.position.set(PAD.x, 0.0035, PAD.z); g.add(borde);
    const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 12), new THREE.MeshStandardMaterial({ color: '#d9dbe2', roughness: 0.35 }));
    cuerpo.scale.set(0.95, 0.55, 1.6);
    this.ratonM = new THREE.Group(); this.ratonM.add(cuerpo); cuerpo.position.y = 0.012;
    const rueda = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 12), new THREE.MeshStandardMaterial({ color: '#ff2bd6' }));
    rueda.rotation.z = Math.PI / 2; rueda.position.set(0, 0.029, -0.022); this.ratonM.add(rueda);
    this.ratonM.position.set(PAD.x, 0.003, PAD.z); g.add(this.ratonM);
    // cursor: flecha blanca con borde negro, pegada a la pantalla del portátil
    const forma = new THREE.Shape(); forma.moveTo(0, 0); forma.lineTo(0, -0.018); forma.lineTo(0.005, -0.013); forma.lineTo(0.009, -0.021);
    forma.lineTo(0.012, -0.02); forma.lineTo(0.008, -0.012); forma.lineTo(0.014, -0.012); forma.lineTo(0, 0);
    const geo = new THREE.ShapeGeometry(forma);
    this.cursor = new THREE.Group();
    const negro = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false })); negro.scale.setScalar(1.25); negro.position.set(-0.0015, 0.002, 0);
    const blanco = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false })); blanco.position.z = 0.0004;
    this.cursor.add(negro, blanco); this.cursor.visible = false;
    this.v.pantalla.malla.add(this.cursor);
  }

  // los objetos que se sujetan: grupo + su superficie táctil
  get sujetables() {
    const v = this.v;
    return [{ obj: v.movilG, sup: v.movil }, { obj: v.hojaG, sup: v.papel }];
  }

  // agarre: ratón, teléfono u hoja (devuelve true si cogió algo)
  agarrar(mando) {
    const p = mando.getWorldPosition(new THREE.Vector3());
    const raton = this.ratonM.getWorldPosition(new THREE.Vector3());
    let mejor = null, dmin = 0.16;
    if (!this.raton && raton.distanceTo(p) < 0.13) { mejor = 'raton'; dmin = raton.distanceTo(p); }
    for (const s of this.sujetables) {
      if ([...this.sujetos.values()].some(x => x.obj === s.obj)) continue;
      const d = s.obj.getWorldPosition(new THREE.Vector3()).distanceTo(p);
      if (d < dmin) { dmin = d; mejor = s; }
    }
    if (!mejor) return false;
    if (mejor === 'raton') { this.raton = { mando }; this.cursor.visible = true; }
    else {
      this.sujetos.set(mando, { ...mejor, casa: { pos: mejor.obj.position.clone(), rot: mejor.obj.rotation.clone(), esc: mejor.obj.scale.x } });
      if (mejor.obj === this.v.movilG) mejor.obj.scale.setScalar(1.6);   // el teléfono, más grande en la mano para leerlo bien
      mejor.sup.conFoco = true; mejor.sup.foco = null; mejor.sup.pintar();
    }
    this.vibrar(mando, 0.3, 30);
    return true;
  }
  soltar(mando) {
    if (this.raton?.mando === mando) { this.raton = null; return true; }
    const s = this.sujetos.get(mando); if (!s) return false;
    this.sujetos.delete(mando);
    s.obj.position.copy(s.casa.pos); s.obj.rotation.copy(s.casa.rot); s.obj.scale.setScalar(s.casa.esc);
    s.sup.conFoco = false; s.sup.pintar();
    return true;
  }
  sujeta(mando) { return this.raton?.mando === mando || this.sujetos.has(mando); }
  soltarTodo() { for (const m of [...this.sujetos.keys()]) this.soltar(m); this.raton = null; }

  // por fotograma: mover lo sujeto y leer joystick y botones (devuelve true si el mando está ocupado aquí)
  paso(dt, camara) {
    const cam = camara.getWorldPosition(new THREE.Vector3());
    for (const [mando, s] of this.sujetos) {
      // en la mano, un poco por encima del mando y de cara a los ojos
      const w = mando.getWorldPosition(new THREE.Vector3()); w.y += 0.07;
      const haciaCam = cam.clone().sub(w).setY(0).normalize().multiplyScalar(0.03); w.add(haciaCam);
      s.obj.parent.worldToLocal(w); s.obj.position.copy(w);
      s.obj.lookAt(cam);
    }
    if (this.raton) {
      const l = this.v.g.worldToLocal(this.raton.mando.getWorldPosition(new THREE.Vector3()));
      const x = THREE.MathUtils.clamp(l.x, PAD.x - PAD.ancho / 2, PAD.x + PAD.ancho / 2);
      const z = THREE.MathUtils.clamp(l.z, PAD.z - PAD.fondo / 2, PAD.z + PAD.fondo / 2);
      this.ratonM.position.set(x, 0.003, z);
      this.u = (x - (PAD.x - PAD.ancho / 2)) / PAD.ancho;
      this.vv = 1 - (z - (PAD.z - PAD.fondo / 2)) / PAD.fondo;
      const P = this.v.pantalla;
      this.cursor.position.set((this.u - 0.5) * P.ancho, (this.vv - 0.5) * P.alto, 0.0015);
    }
  }

  // botones y joystick de un mando (llamado desde app con su gamepad y los botones del fotograma anterior)
  mando(mando, gp, prev, dt) {
    const pulsado = i => gp.buttons[i]?.pressed && !prev[i];
    if (this.raton?.mando === mando) {
      if (pulsado(0)) { this.v.pantalla.tocar(this.u, this.vv); this.vibrar(mando, 0.4, 20); }
      return true;
    }
    const s = this.sujetos.get(mando); if (!s) return false;
    // joystick: un salto por empujón, y repite si lo mantienes
    const ax = gp.axes[2] ?? 0, ay = gp.axes[3] ?? 0;
    const j = this.joy.get(mando) || { dir: null, espera: 0 }; this.joy.set(mando, j);
    const fuerte = Math.max(Math.abs(ax), Math.abs(ay));
    if (fuerte < REARME) j.dir = null;
    else if (fuerte > UMBRAL) {
      const dir = Math.abs(ax) > Math.abs(ay) ? [Math.sign(ax), 0] : [0, Math.sign(ay)];
      const k = dir.join();
      j.espera -= dt;
      if (j.dir !== k || j.espera <= 0) {
        j.espera = j.dir === k ? REPETIR * 0.6 : REPETIR; j.dir = k;
        if (s.sup.moverFoco(dir[0], dir[1])) { this.v.motor.tic?.(2600); this.vibrar(mando, 0.15, 12); }
      }
    }
    if (pulsado(0) || pulsado(4)) { if (s.sup.pulsarFoco()) this.vibrar(mando, 0.5, 25); }
    return true;
  }

  vibrar(mando, fuerza, ms) {
    try { mando.userData.fuente?.gamepad?.hapticActuators?.[0]?.pulse?.(fuerza, ms); } catch { /* sin vibración */ }
  }
}
