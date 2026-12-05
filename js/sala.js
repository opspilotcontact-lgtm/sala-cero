// Sala Cero: la caja negra con escenario, pantalla LED, cabezas móviles, humo y público.
// Todo es luz fingida (conos aditivos, shader de pantalla, siluetas): nada de luces reales por foco,
// para aguantar 72 fps en la Quest 3S.
import * as THREE from 'three';

export const PISO_SALA = -0.6;       // la pista está más baja que el escenario (el escenario es tu suelo real)

const PALETAS = {
  intro:  ['#2b4cff', '#7a2bff'],
  subida: ['#7a2bff', '#ff2b9a'],
  drop:   ['#ff2b5c', '#ffb02b'],
  break:  ['#2bd9ff', '#2b4cff'],
  drop2:  ['#ff2bd6', '#2bfff0'],
  final:  ['#ffb02b', '#ff2b5c'],
  calma:  ['#1d2a6b', '#3a1d6b'],
};

export class Sala {
  constructor(padre) {
    this.g = new THREE.Group(); padre.add(this.g);
    this.colA = new THREE.Color(PALETAS.calma[0]); this.colB = new THREE.Color(PALETAS.calma[1]);
    this.#caja(); this.#pantalla(); this.#focos(); this.#publico(); this.#cabina(); this.#estrobo();
  }

  #caja() {
    const g = this.g;
    const oscuro = new THREE.MeshStandardMaterial({ color: '#0b0b10', roughness: 0.95 });
    const paredes = new THREE.Mesh(new THREE.BoxGeometry(18, 8, 26), new THREE.MeshStandardMaterial({ color: '#0a0a0f', roughness: 1, side: THREE.BackSide }));
    paredes.position.set(0, PISO_SALA + 4, -9); g.add(paredes);
    const pista = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), new THREE.MeshStandardMaterial({ color: '#101016', roughness: 0.35, metalness: 0.3 }));
    pista.rotation.x = -Math.PI / 2; pista.position.set(0, PISO_SALA + 0.001, -9); g.add(pista);
    const escenario = new THREE.Mesh(new THREE.BoxGeometry(7, -PISO_SALA, 4.2), oscuro);
    escenario.position.set(0, PISO_SALA / 2, 0.6); g.add(escenario);
    // borde de luz del escenario
    this.borde = new THREE.Mesh(new THREE.BoxGeometry(7, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    this.borde.position.set(0, -0.015, -1.5); g.add(this.borde);
    // truss sobre el borde del escenario
    const metal = new THREE.MeshStandardMaterial({ color: '#2a2a30', roughness: 0.5, metalness: 0.8 });
    const truss = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 0.3), metal);
    truss.position.set(0, 3.4, -1.8); g.add(truss);

    g.add(new THREE.HemisphereLight('#4a4a70', '#0a0a10', 0.55));
    this.luzA = new THREE.PointLight('#ff2b5c', 6, 8, 1.6); this.luzA.position.set(-1.5, 2.6, -0.5); g.add(this.luzA);
    this.luzB = new THREE.PointLight('#2b4cff', 6, 8, 1.6); this.luzB.position.set(1.5, 2.6, -0.5); g.add(this.luzB);
  }

  #pantalla() {
    this.uLed = {
      uT: { value: 0 }, uPulso: { value: 0 }, uEnergia: { value: 0.3 }, uStrobe: { value: 0 },
      uColA: { value: this.colA }, uColB: { value: this.colB },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uLed, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform float uT, uPulso, uEnergia, uStrobe; uniform vec3 uColA, uColB; varying vec2 vUv;
        void main(){
          vec2 uv = vUv;
          float id = floor(uv.x * 36.0);
          float h = 0.08 + uEnergia * 0.8 * (0.5 + 0.5 * sin(id * 1.7 + uT * 4.0)) * (0.55 + 0.45 * uPulso);
          float barra = step(uv.y, h) * step(0.18, fract(uv.x * 36.0)) * step(0.25, fract(uv.y * 40.0));
          vec2 c = uv - 0.5; c.x *= 2.4;
          float onda = pow(0.5 + 0.5 * sin(length(c) * 28.0 - uT * 7.0), 6.0) * uPulso;
          vec3 col = mix(uColA, uColB, uv.x) * (barra * 1.1 + onda * 0.5 + 0.03);
          col = mix(col, vec3(1.0), uStrobe);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const led = new THREE.Mesh(new THREE.PlaneGeometry(13, 5.2), mat);
    led.position.set(0, PISO_SALA + 3.4, -21.8); this.g.add(led);
    // pantalla pequeña con estrobo detrás del jugador (la ve el público, y tú al girarte)
    const atras = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.6), mat);
    atras.position.set(0, 2.2, 2.6); atras.rotation.y = Math.PI; this.g.add(atras);
  }

  #focos() {
    const geo = new THREE.ConeGeometry(0.75, 10, 24, 1, true); geo.translate(0, -5, 0);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const a = 0.5 * Math.pow(1 + pos.getY(i) / 10, 1.6);
      col.set([1, 1, 1, a], i * 4);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    this.focos = [];
    const crear = (x, y, z, haciaEscenario, fase) => {
      const pivote = new THREE.Group(); pivote.position.set(x, y, z);
      const haz = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false }));
      pivote.add(haz);
      const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
      pivote.add(cabeza);
      this.g.add(pivote);
      this.focos.push({ pivote, haz, cabeza, haciaEscenario, fase });
    };
    for (let i = 0; i < 6; i++) crear(-3.2 + i * 1.28, 3.25, -1.8, false, i * 0.9);
    for (let i = 0; i < 4; i++) crear(-5 + i * 3.33, PISO_SALA + 6.6, -16, true, i * 1.3);
  }

  #publico() {
    const n = 150;
    const geo = new THREE.CapsuleGeometry(0.2, 0.85, 4, 8);
    const mat = new THREE.MeshLambertMaterial({ color: '#15151c' });
    this.publico = new THREE.InstancedMesh(geo, mat, n);
    this.gente = [];
    for (let i = 0; i < n; i++) {
      const x = (Math.random() * 2 - 1) * 7, z = -2.6 - Math.random() * 15;
      this.gente.push({ x, z, fase: Math.random() * Math.PI * 2, alto: 0.9 + Math.random() * 0.2, brazos: Math.random() });
    }
    this.g.add(this.publico);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
  }

  #cabina() {
    const mesa = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.6), new THREE.MeshStandardMaterial({ color: '#16161c', roughness: 0.6 }));
    mesa.position.set(-1.75, 0.475, -0.75); this.g.add(mesa);
    this.platos = [];
    for (const dx of [-0.38, 0.38]) {
      const plato = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32), new THREE.MeshBasicMaterial({ color: '#3bd1ff', toneMapped: false }));
      plato.position.set(-1.75 + dx, 0.96, -0.75); this.g.add(plato); this.platos.push(plato);
    }
    this.dj = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.95, 4, 8), new THREE.MeshLambertMaterial({ color: '#0e0e13' }));
    this.dj.position.set(-1.75, 0.7, -0.25); this.g.add(this.dj);
  }

  #estrobo() {
    // destello que envuelve todo: estrobo y golpe de luz
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(40, 16, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    this.flash.renderOrder = 20; this.flash.visible = false; this.g.add(this.flash);
  }

  // info: { t, fase (0..1 dentro del tiempo), seccion, energia 0..1, estrobo 0..1, golpe 0..1, activo }
  paso(info, dt) {
    const { t, fase, energia } = info;
    const pal = PALETAS[info.activo ? info.seccion : 'calma'] || PALETAS.calma;
    this.colA.lerp(new THREE.Color(pal[0]), Math.min(1, dt * 2)); this.colB.lerp(new THREE.Color(pal[1]), Math.min(1, dt * 2));
    const pulso = info.activo ? Math.pow(1 - fase, 3) : 0.15 + 0.1 * Math.sin(t);
    const fuerte = info.seccion === 'drop' || info.seccion === 'drop2';

    const u = this.uLed;
    u.uT.value = t; u.uPulso.value = pulso; u.uEnergia.value = info.activo ? 0.25 + 0.75 * energia : 0.15;
    u.uStrobe.value = Math.max(info.estrobo * 0.85, info.golpe);

    // focos
    const vivo = info.activo ? (fuerte ? 1 : info.seccion === 'break' ? 0.35 : 0.6) : 0.25;
    this.focos.forEach((f, i) => {
      const vel = fuerte ? 1.6 : 0.6;
      if (f.haciaEscenario) {
        f.pivote.rotation.x = -0.9 + 0.25 * Math.sin(t * vel * 0.7 + f.fase);
        f.pivote.rotation.z = 0.35 * Math.sin(t * vel * 0.5 + f.fase);
      } else {
        f.pivote.rotation.x = 0.55 + 0.35 * Math.sin(t * vel * 0.8 + f.fase);
        f.pivote.rotation.z = 0.5 * Math.sin(t * vel * 0.6 + f.fase * 1.7);
      }
      const c = (i % 2 ? this.colB : this.colA);
      const k = (vivo * (0.55 + 0.45 * pulso) * (0.6 + 0.4 * energia) + info.golpe) * (f.haciaEscenario ? 0.35 : 1);
      f.haz.material.color.copy(c).multiplyScalar(k);
      f.cabeza.material.color.copy(c).multiplyScalar(0.6 + k);
    });

    this.luzA.color.copy(this.colA); this.luzB.color.copy(this.colB);
    this.luzA.intensity = this.luzB.intensity = 2 + 8 * pulso * vivo + 20 * info.golpe;
    this.borde.material.color.copy(this.colA).multiplyScalar(0.4 + pulso);
    for (const p of this.platos) p.material.color.copy(this.colB);

    // público: botan al tiempo, más cuanta más energía
    const amp = info.activo ? 0.04 + 0.16 * energia : 0.015;
    this.gente.forEach((p, i) => {
      const bote = Math.abs(Math.sin((fase + p.fase * 0.05) * Math.PI)) * amp;
      const lado = Math.sin(t * 1.3 + p.fase) * 0.03;
      this.v.set(p.x + lado, PISO_SALA + 0.2 + 0.425 * p.alto + 0.2 + bote, p.z);
      this.s.set(1, p.alto, 1);
      this.m4.compose(this.v, this.q, this.s);
      this.publico.setMatrixAt(i, this.m4);
    });
    this.publico.instanceMatrix.needsUpdate = true;
    this.dj.position.y = 0.7 + Math.abs(Math.sin(fase * Math.PI)) * (info.activo ? 0.05 : 0.01);

    // destello
    const op = Math.max(info.estrobo * 0.35, info.golpe * 0.6);
    this.flash.visible = op > 0.01; this.flash.material.opacity = op;
  }
}
