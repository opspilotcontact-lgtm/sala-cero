// Efectos de la sala: bola de espejos con sus puntos de luz por paredes y pista, blinders en el truss,
// confeti, linternas de móvil del público en los breaks y humo bajo sobre la pista.
// Todo con mallas instanciadas y materiales sin luces (la Quest lo agradece).
import * as THREE from 'three';
import { PISO_SALA } from './sala.js';

const CAJA = { x0: -9, x1: 9, y0: PISO_SALA, y1: PISO_SALA + 8, z0: -22, z1: 4 };
const N_PUNTOS = 70, N_CONFETI = 500, N_MOVILES = 40;
const aditivo = (opc = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, ...opc });

export class FxSala {
  constructor(padre) {
    this.g = new THREE.Group(); padre.add(this.g);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.e = new THREE.Euler();
    this.#bola(); this.#blinders(); this.#confeti(); this.#moviles(); this.#humo();
    this.reiniciar();
  }

  reiniciar() {
    this.kBlinder = 0; this.tConfeti = -1; this.kBola = 0; this.kMoviles = 0;
    this.confeti.visible = false;
  }

  // ---------- bola de espejos ----------
  #bola() {
    this.posBola = new THREE.Vector3(0, PISO_SALA + 6.4, -8.5);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uK: { value: 0 }, uCol: { value: new THREE.Color() } },
      vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(mat3(modelMatrix) * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uT, uK; uniform vec3 uCol; varying vec3 vN; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
        void main(){
          vec3 celda = floor(normalize(vP) * 14.0);
          float brillo = step(0.93, h(celda + floor(uT * 6.0)));
          float base = 0.12 + 0.25 * h(celda);
          vec2 g = fract(normalize(vP).xy * 14.0); float junta = smoothstep(0.0, 0.08, min(min(g.x, g.y), min(1.0 - g.x, 1.0 - g.y)));
          vec3 col = vec3(base) * junta + (uCol + vec3(0.6)) * brillo * (0.3 + 1.5 * uK);
          gl_FragColor = vec4(col, 1.0);
        }`,
      toneMapped: false, fog: false,
    });
    this.bola = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 20), mat);
    this.bola.position.copy(this.posBola); this.g.add(this.bola);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.6, 4), new THREE.MeshBasicMaterial({ color: '#222' }));
    cable.position.copy(this.posBola).add(new THREE.Vector3(0, 1.25, 0)); this.g.add(cable);
    // puntos: direcciones fijas que giran con la bola; cada punto cae donde el rayo toca la caja
    this.dirs = Array.from({ length: N_PUNTOS }, () => {
      const y = -0.15 - Math.random() * 0.75, r = Math.sqrt(1 - y * y), a = Math.random() * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    });
    const disco = new THREE.CircleGeometry(0.09, 10);
    this.puntos = new THREE.InstancedMesh(disco, aditivo({ color: '#ffffff', side: THREE.DoubleSide }), N_PUNTOS);
    this.puntos.frustumCulled = false; this.g.add(this.puntos);
    this.rayo = new THREE.Ray(); this.cajaB = new THREE.Box3(new THREE.Vector3(CAJA.x0, CAJA.y0, CAJA.z0), new THREE.Vector3(CAJA.x1, CAJA.y1, CAJA.z1));
    this.tmp = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.ejeY = new THREE.Vector3(0, 1, 0);
  }

  // ---------- blinders: 4 focos cálidos de 2×2 lámparas al fondo de la sala, apuntando al escenario (a ti) ----------
  #blinders() {
    this.blinders = [];
    const caja = new THREE.BoxGeometry(0.42, 0.42, 0.18), lampara = new THREE.CircleGeometry(0.085, 16);
    const negro = new THREE.MeshStandardMaterial({ color: '#16161a', roughness: 0.5, metalness: 0.6 });
    this.matLampara = new THREE.MeshBasicMaterial({ color: '#000000', toneMapped: false });
    this.matHalo = aditivo({ color: '#000000', side: THREE.DoubleSide });
    const halo = new THREE.PlaneGeometry(5, 5);
    // truss colgado a mitad de sala, por encima del público
    const truss = new THREE.Mesh(new THREE.BoxGeometry(11, 0.25, 0.25), negro); truss.position.set(0, PISO_SALA + 3.1, -9.6); this.g.add(truss);
    for (const x of [-4.5, -1.5, 1.5, 4.5]) {
      const b = new THREE.Group(); b.position.set(x, PISO_SALA + 2.8, -9.4); b.rotation.x = 0.12; this.g.add(b);   // +Z hacia el escenario, un poco hacia abajo
      b.add(new THREE.Mesh(caja, negro));
      for (const [dx, dy] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) {
        const l = new THREE.Mesh(lampara, this.matLampara); l.position.set(dx, dy, 0.091); b.add(l);
      }
      const h = new THREE.Mesh(halo, this.matHalo); h.position.z = 0.3; b.add(h);
      this.blinders.push(b);
    }
    // el halo es un degradado radial
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    this.matHalo.map = new THREE.CanvasTexture(c);
    this.colBlinder = new THREE.Color('#ffb46b');
  }
  blinder(k = 1) { this.kBlinder = Math.max(this.kBlinder, k); }

  // ---------- confeti ----------
  #confeti() {
    const geo = new THREE.PlaneGeometry(0.05, 0.035);
    this.confeti = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), N_CONFETI);
    this.confeti.frustumCulled = false; this.g.add(this.confeti);
    const colores = ['#ff2bd6', '#2bfff0', '#ffe14d', '#ffffff', '#ff6b2b', '#7a5cff'].map(c => new THREE.Color(c));
    this.trozos = Array.from({ length: N_CONFETI }, (_, i) => {
      this.confeti.setColorAt(i, colores[i % colores.length]);
      return { p: new THREE.Vector3(), v: new THREE.Vector3(), giro: new THREE.Vector3(), fase: Math.random() * 6.3 };
    });
    this.confeti.instanceColor.needsUpdate = true;
  }
  confetiYa() {
    this.tConfeti = 0; this.confeti.visible = true;
    for (const c of this.trozos) {
      // dos cañones en los extremos del truss, disparando hacia la pista
      const lado = Math.random() < 0.5 ? -1 : 1;
      c.p.set(lado * 3.6, 3.3, -1.9);
      c.v.set(-lado * (1 + Math.random() * 3.5), 3 + Math.random() * 4, -(2 + Math.random() * 6));
      c.giro.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
    }
  }

  // ---------- linternas de móvil ----------
  #moviles() {
    this.moviles = new THREE.InstancedMesh(new THREE.CircleGeometry(0.04, 8), aditivo({ color: '#fff6e0', side: THREE.DoubleSide }), N_MOVILES);
    this.moviles.frustumCulled = false; this.g.add(this.moviles);
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.5), this.matHaloMovil = aditivo({ color: '#fff0d0', side: THREE.DoubleSide, opacity: 0.35 }), N_MOVILES);
    this.halos.frustumCulled = false; this.g.add(this.halos);
    this.matHaloMovil.map = this.matHalo.map;                       // el mismo degradado radial de los blinders
  }

  // ---------- humo bajo ----------
  #humo() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uK: { value: 0 }, uCol: { value: new THREE.Color() } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uT, uK; uniform vec3 uCol; varying vec2 vUv;
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          float a = fract(sin(dot(i, vec2(127.1,311.7)))*43758.5), b = fract(sin(dot(i+vec2(1,0), vec2(127.1,311.7)))*43758.5),
                c = fract(sin(dot(i+vec2(0,1), vec2(127.1,311.7)))*43758.5), d = fract(sin(dot(i+vec2(1,1), vec2(127.1,311.7)))*43758.5);
          return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
        void main(){
          vec2 p = vUv * vec2(9.0, 13.0) + vec2(uT * 0.05, uT * 0.02);
          float d = n(p) * 0.6 + n(p * 2.3 - uT * 0.04) * 0.4;
          float borde = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
          gl_FragColor = vec4((uCol + 0.05) * smoothstep(0.35, 0.9, d) * borde * uK, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    });
    this.matHumo = mat;
    this.capasHumo = [0.12, 0.35, 0.6].map((h, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(18, 22), mat); m.rotation.x = -Math.PI / 2;
      m.position.set(0, PISO_SALA + h, -11); m.renderOrder = 2; this.g.add(m); return m;
    });
  }

  // info: { t, dt, fase, seccion, energia, activo, colA, colB, humo, gente, n }
  paso(info) {
    const { t, dt, seccion, colA, colB } = info;
    const calma = !info.activo || seccion === 'intro' || seccion === 'break' || seccion === 'final';
    // bola: protagonista en los momentos tranquilos, un brillo más en los drops
    const objBola = info.activo ? (calma ? 1 : 0.35) : 0.5;
    this.kBola += (objBola - this.kBola) * Math.min(1, dt * 1.5);
    this.bola.rotation.y = t * 0.35;
    this.bola.material.uniforms.uT.value = t; this.bola.material.uniforms.uK.value = this.kBola;
    this.bola.material.uniforms.uCol.value.copy(colA);
    const giro = t * 0.35;
    for (let i = 0; i < N_PUNTOS; i++) {
      this.dir.copy(this.dirs[i]).applyAxisAngle(this.ejeY, giro);
      this.rayo.set(this.posBola, this.dir);
      // salir de la caja: la intersección desde dentro es el punto de salida
      const tx = this.dir.x > 0 ? (CAJA.x1 - this.posBola.x) / this.dir.x : (CAJA.x0 - this.posBola.x) / this.dir.x;
      const ty = this.dir.y > 0 ? (CAJA.y1 - this.posBola.y) / this.dir.y : (CAJA.y0 - this.posBola.y) / this.dir.y;
      const tz = this.dir.z > 0 ? (CAJA.z1 - this.posBola.z) / this.dir.z : (CAJA.z0 - this.posBola.z) / this.dir.z;
      const d = Math.min(tx, ty, tz) - 0.02;
      this.v.copy(this.posBola).addScaledVector(this.dir, d);
      this.m4.lookAt(this.v, this.posBola, this.ejeY); this.q.setFromRotationMatrix(this.m4);
      const k = this.kBola * (0.6 + 0.4 * Math.sin(i * 3.7));
      this.s.setScalar(0.6 + 0.08 * d * k);
      this.m4.compose(this.v, this.q, this.s.multiplyScalar(k > 0.02 ? 1 : 0));
      this.puntos.setMatrixAt(i, this.m4);
    }
    this.puntos.instanceMatrix.needsUpdate = true;
    this.puntos.material.color.copy(colB).lerp(new THREE.Color(1, 1, 1), 0.6).multiplyScalar(this.kBola * 0.9);

    // blinders: destello cálido que se apaga en ~0,6 s
    this.kBlinder = Math.max(0, this.kBlinder - dt * 1.8);
    const kb = this.kBlinder * this.kBlinder;
    this.matLampara.color.copy(this.colBlinder).multiplyScalar(0.05 + 6 * kb);
    this.matHalo.color.copy(this.colBlinder).multiplyScalar(2.4 * kb);

    // confeti: cae con aire y revoloteo durante ~7 s
    if (this.tConfeti >= 0) {
      this.tConfeti += dt;
      for (let i = 0; i < N_CONFETI; i++) {
        const c = this.trozos[i];
        c.v.y -= 9.8 * dt; c.v.multiplyScalar(1 - Math.min(1, dt * 2.2));                   // rozamiento
        c.v.y = Math.max(c.v.y, -0.9);                                                      // velocidad de caída del papel
        c.p.addScaledVector(c.v, dt);
        c.p.x += Math.sin(t * 3 + c.fase) * 0.15 * dt;
        if (c.p.y < PISO_SALA + 0.01) { c.p.y = PISO_SALA + 0.01; c.v.set(0, 0, 0); }
        this.e.set(c.giro.x * t, c.giro.y * t, c.giro.z * t * 0.5); this.q.setFromEuler(this.e);
        this.m4.compose(c.p, this.q, this.s.set(1, 1, 1));
        this.confeti.setMatrixAt(i, this.m4);
      }
      this.confeti.instanceMatrix.needsUpdate = true;
      if (this.tConfeti > 14) { this.tConfeti = -1; this.confeti.visible = false; }
    }

    // móviles en alto en los breaks
    const objMov = info.activo && seccion === 'break' ? 1 : 0;
    this.kMoviles += (objMov - this.kMoviles) * Math.min(1, dt * 1.2);
    const nm = Math.min(N_MOVILES, Math.floor(info.n / 3));
    this.moviles.count = this.halos.count = this.kMoviles > 0.02 ? nm : 0;
    for (let i = 0; i < this.moviles.count; i++) {
      const p = info.gente[i * 3];
      const vaiven = Math.sin(t * 0.9 + p.fase) * 0.25;
      this.v.set(p.x + vaiven, PISO_SALA + 2.25 + 0.15 * Math.sin(p.fase), p.z);
      this.q.identity(); this.e.set(0, Math.PI, vaiven * 0.6); this.q.setFromEuler(this.e);
      this.m4.compose(this.v, this.q, this.s.setScalar(this.kMoviles));
      this.moviles.setMatrixAt(i, this.m4); this.halos.setMatrixAt(i, this.m4);
    }
    if (this.moviles.count) { this.moviles.instanceMatrix.needsUpdate = true; this.halos.instanceMatrix.needsUpdate = true; }
    this.matHaloMovil.opacity = 0.35 * this.kMoviles;

    // humo bajo: solo si la sala tiene máquina de humo
    const u = this.matHumo.uniforms;
    u.uT.value = t; u.uK.value = info.humo ? 0.18 + 0.12 * (info.energia || 0) : 0;
    u.uCol.value.copy(colA).lerp(colB, 0.5 + 0.5 * Math.sin(t * 0.3));
    for (const m of this.capasHumo) m.visible = info.humo;
  }
}
