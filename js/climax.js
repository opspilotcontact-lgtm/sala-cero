// El cierre de la noche 2: el techo se agrieta con tu bombo, se abre en el drop final
// y por el hueco asoma la criatura (un ser de luz y cables que respira al tempo).
// Los trozos de yeso no caen: flotan. Todo es geometría barata y shaders para la Quest.
import * as THREE from 'three';
import { PISO_SALA } from './sala.js';

const TECHO = PISO_SALA + 8;            // altura del techo de la sala
const HUECO = new THREE.Vector3(0, TECHO, -7);   // centro de la abertura
const TAM = 1;                          // placas de 1 m
const N_ESCOMBROS = 90;

export class Climax {
  constructor(padre) {
    this.g = new THREE.Group(); padre.add(this.g);
    this.grieta = 0;          // 0..1: cuánto se ha agrietado
    this.apertura = 0;        // 0..1 animación de apertura
    this.radio = 0;           // radio del hueco (3 m asomando, 8 m entero)
    this.entera = false;
    this.presencia = 0;       // 0..1 la criatura entrando
    this.activo = false;
    this.#techo(); this.#cielo(); this.#escombros(); this.#criatura();
    this.reiniciar();
  }

  // ---------- techo de placas ----------
  #techo() {
    const xs = [], zs = [];
    for (let x = -9 + TAM / 2; x < 9; x += TAM) xs.push(x);
    for (let z = -22 + TAM / 2; z < 4; z += TAM) zs.push(z);
    const n = xs.length * zs.length;
    this.placas = new THREE.InstancedMesh(new THREE.BoxGeometry(TAM * 0.985, 0.22, TAM * 0.985),
      new THREE.MeshStandardMaterial({ color: '#0d0d12', roughness: 0.95 }), n);
    this.placa = [];
    const m = new THREE.Matrix4();
    let i = 0;
    for (const x of xs) for (const z of zs) {
      const d = Math.hypot(x - HUECO.x, z - HUECO.z);
      const p = { x, z, d, i, y: TECHO - 0.11, rx: 0, rz: 0, ry: 0, vy: 0, vx: 0, vz: 0, w: new THREE.Vector3(), suelta: false,
        azar: Math.random() };
      this.placa.push(p);
      m.makeTranslation(x, p.y, z); this.placas.setMatrixAt(i++, m);
    }
    this.cercanas = this.placa.filter(p => p.d < 9);
    this.g.add(this.placas);
    // luz que se cuela por las grietas (un plano detrás de las placas)
    this.luzTras = new THREE.Mesh(new THREE.PlaneGeometry(20, 28), new THREE.MeshBasicMaterial({ color: '#000000', toneMapped: false, fog: false,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.luzTras.rotation.x = Math.PI / 2; this.luzTras.position.set(0, TECHO + 0.35, -9); this.g.add(this.luzTras);
    // grietas de luz: bordes de Voronoi que crecen desde el centro del hueco
    this.uGrieta = { uG: { value: 0 }, uTemblor: { value: 0 }, uT: { value: 0 } };
    const grietas = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShaderMaterial({
      uniforms: this.uGrieta, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uG, uTemblor, uT; varying vec2 vP;
        vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3))); return fract(sin(p) * 43758.5453); }
        float borde(vec2 p){
          vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y)); vec2 o = h2(i + g);
            float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
          }
          return d2 - d1;
        }
        void main(){
          float r = length(vP);
          float ang = atan(vP.y, vP.x);
          float alcance = uG * 8.5 * (0.8 + 0.2 * sin(ang * 7.0));
          if (r > alcance) discard;
          // grietas finas: celdas estiradas hacia fuera (radiales) y más gruesas cerca del centro
          vec2 q = vec2(r * 1.3, ang * 2.2);
          float b = min(borde(q), borde(vP * 0.9 + 3.0) * 1.4);
          float ancho = 0.05 + 0.08 * (1.0 - r / 8.5);
          float linea = 1.0 - smoothstep(0.0, ancho, b);
          float frente = smoothstep(alcance, alcance - 1.0, r);
          float k = linea * frente * (1.4 + 2.0 * uTemblor);
          gl_FragColor = vec4(vec3(0.75, 0.92, 1.0) * k, 1.0);
        }`,
    }));
    grietas.rotation.x = Math.PI / 2; grietas.position.set(HUECO.x, TECHO - 0.235, HUECO.z); this.g.add(grietas); this.grietas = grietas;
    this.luzGrieta = new THREE.PointLight('#bfe8ff', 0, 14, 1.5); this.luzGrieta.position.set(HUECO.x, TECHO - 1, HUECO.z); this.g.add(this.luzGrieta);
  }

  #cielo() {
    // cielo nocturno con estrellas, solo visible por el hueco
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { uT: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uT; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
        void main(){
          vec3 col = mix(vec3(0.02,0.01,0.05), vec3(0.10,0.03,0.16), smoothstep(0.0, 1.0, vP.y));
          vec3 q = floor(vP * 220.0);
          float s = step(0.996, h(q)) * (0.6 + 0.4 * sin(uT * 2.0 + h(q + 1.0) * 30.0));
          gl_FragColor = vec4(col + s, 1.0);
        }`,
    });
    this.uCielo = mat.uniforms;
    this.cielo = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), mat);
    this.cielo.position.set(0, TECHO, -9); this.cielo.visible = false; this.g.add(this.cielo);
  }

  // ---------- yeso flotante ----------
  #escombros() {
    const geo = new THREE.DodecahedronGeometry(0.12, 0);
    this.trozos = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.9, emissive: new THREE.Color('#2a3440') }), N_ESCOMBROS);
    this.trozo = Array.from({ length: N_ESCOMBROS }, () => ({ vivo: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, alto: 0 }));
    this.trozos.count = N_ESCOMBROS; this.trozos.frustumCulled = false;
    this.g.add(this.trozos);
    this.siguienteTrozo = 0;
  }
  soltarTrozos(n, radio = 3) {
    for (let k = 0; k < n; k++) {
      const t = this.trozo[this.siguienteTrozo]; this.siguienteTrozo = (this.siguienteTrozo + 1) % N_ESCOMBROS;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radio;
      // nunca encima del escenario: que no te floten en la cara
      t.vivo = true; t.p.set(HUECO.x + Math.cos(a) * r, TECHO - 0.25, Math.min(-3 - Math.random() * 2, HUECO.z + Math.sin(a) * r));
      t.v.set((Math.random() - 0.5) * 0.4, -1.5 - Math.random() * 1.5, (Math.random() - 0.5) * 0.4);
      t.w.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      t.s = 0.4 + Math.random() * 1.4;
      t.alto = 2.6 + Math.random() * 4;        // altura a la que se quedan flotando (por encima de las cabezas)
    }
  }

  // ---------- la criatura ----------
  #criatura() {
    const c = new THREE.Group(); this.criatura = c; this.g.add(c);
    this.uC = { uT: { value: 0 }, uPulso: { value: 0 }, uColA: { value: new THREE.Color('#2bd9ff') }, uColB: { value: new THREE.Color('#ff2bd6') }, uFuerza: { value: 0 } };
    // núcleo: luz con bandas que corren, más brillante en el borde
    const nucleo = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 5), new THREE.ShaderMaterial({
      uniforms: this.uC, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      vertexShader: `uniform float uT, uPulso; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main(){
          vec3 p = position * (1.0 + 0.06 * uPulso + 0.04 * sin(position.y * 1.3 + uT * 2.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uT, uPulso, uFuerza; uniform vec3 uColA, uColB; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main(){
          float fres = pow(1.0 - abs(dot(vN, vV)), 2.5);
          float bandas = pow(0.5 + 0.5 * sin(vP.y * 3.0 - uT * 3.0 + sin(vP.x * 1.5 + uT) * 2.0), 8.0);
          vec3 col = mix(uColA, uColB, 0.5 + 0.5 * sin(vP.x * 0.6 + uT * 0.7));
          float k = (fres * 1.8 + bandas * 0.9 + 0.22) * (0.6 + 0.6 * uPulso);
          gl_FragColor = vec4(col * k * uFuerza, 1.0);
        }`,
    }));
    c.add(nucleo); this.nucleo = nucleo;
    // costillas de cable alrededor del núcleo
    const jaula = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(4.6, 1)),
      new THREE.LineBasicMaterial({ color: '#7fdcff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    c.add(jaula); this.jaula = jaula;
    // ojos: tres, en triángulo, sin cara
    this.ojos = [];
    for (const [x, y] of [[-1.3, -1.6], [1.3, -1.6], [0, -2.9]]) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, toneMapped: false }));
      o.position.set(x, y, 3.1); c.add(o); this.ojos.push(o);
    }
    // cables que cuelgan por el hueco: tubos con pulsos de energía que bajan
    const matCable = new THREE.ShaderMaterial({
      uniforms: this.uC, fog: false, toneMapped: false,
      vertexShader: `uniform float uT; attribute float aFase; varying vec2 vUv; varying float vF;
        void main(){
          vUv = uv; vF = aFase;
          vec3 p = position;
          float k = uv.x * uv.x;                       // la punta se mueve más que la raíz
          p.x += sin(uT * 1.3 + aFase * 6.28 + uv.x * 5.0) * 1.2 * k;
          p.z += cos(uT * 1.1 + aFase * 4.0 + uv.x * 4.0) * 1.0 * k;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform float uT, uPulso, uFuerza; uniform vec3 uColA, uColB; varying vec2 vUv; varying float vF;
        void main(){
          float pulso = step(fract(vUv.x * 3.0 - uT * 1.2 - vF), 0.07);
          vec3 base = vec3(0.03, 0.03, 0.05);
          vec3 col = base + mix(uColA, uColB, vF) * (pulso * 2.5 + 0.15 + 0.4 * uPulso) * uFuerza;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const cables = new THREE.Group(); c.add(cables);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
      const r0 = 2.2 + Math.random() * 1.4;
      const largo = 7 + Math.random() * 6;
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const f = k / 6;
        const r = r0 + f * (1.5 + Math.random() * 1.5);
        pts.push(new THREE.Vector3(Math.cos(a) * r, -2.5 - f * largo, Math.sin(a) * r * 0.8));
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.07 + Math.random() * 0.08, 5, false);
      const fase = new Float32Array(geo.attributes.position.count).fill(Math.random());
      geo.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
      cables.add(new THREE.Mesh(geo, matCable));
    }
    // láseres desde los ojos
    const geoL = new THREE.CylinderGeometry(0.03, 0.03, 40, 4, 1, true); geoL.translate(0, 20, 0); geoL.rotateX(Math.PI / 2);
    this.rayosOjos = this.ojos.map(o => {
      const r = new THREE.Mesh(geoL, new THREE.MeshBasicMaterial({ color: '#ff2b5c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
      o.add(r); return r;
    });
    this.luzCriatura = new THREE.PointLight('#7fdcff', 0, 30, 1.2); this.luzCriatura.position.set(0, -4, 0); c.add(this.luzCriatura);
    c.visible = false;
  }

  // ---------- control ----------
  reiniciar() {
    this.activo = false; this.grieta = 0; this.apertura = 0; this.radio = 0; this.presencia = 0; this.temblor = 0; this.abierto = false;
    const m = new THREE.Matrix4();
    for (const p of this.placa) {
      Object.assign(p, { y: TECHO - 0.11, rx: 0, rz: 0, ry: 0, vx: 0, vy: 0, vz: 0, suelta: false });
      m.makeTranslation(p.x, p.y, p.z); this.placas.setMatrixAt(p.i, m);
    }
    this.placas.instanceMatrix.needsUpdate = true;
    for (const t of this.trozo) t.vivo = false;
    this.criatura.visible = false; this.cielo.visible = false;
    this.luzTras.material.color.set('#000'); this.luzGrieta.intensity = 0;
    this.grietas.visible = true; this.uGrieta.uG.value = 0;
  }

  // cada bombo que tocas en el break hace temblar el techo y abre grietas
  golpe(vel) {
    if (!this.activo || this.abierto) return;
    this.temblor = Math.min(1, this.temblor + 0.5 * vel);
    this.grieta = Math.min(1, this.grieta + 0.035 * vel);
    if (Math.random() < 0.5 + this.grieta * 0.5) this.soltarTrozos(1 + Math.floor(this.grieta * 3), 1.5 + this.grieta * 3);
  }

  abrir(entera) {
    this.abierto = true; this.entera = entera;
    this.radio = entera ? 8.5 : 3.2;
    this.cielo.visible = true; this.criatura.visible = true;
    for (const p of this.cercanas) {
      if (p.d > this.radio + p.azar * 0.8) continue;
      p.suelta = true;
      // salen hacia arriba y hacia fuera, girando despacio
      const dx = p.x - HUECO.x, dz = p.z - HUECO.z, l = Math.max(0.3, Math.hypot(dx, dz));
      p.vx = dx / l * (0.6 + Math.random()); p.vz = dz / l * (0.6 + Math.random()); p.vy = 2 + Math.random() * 3 - p.d * 0.15;
      p.w.set((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5);
    }
    this.soltarTrozos(entera ? 60 : 25, this.radio);
  }

  // info: { t, fase (0..1 dentro del tiempo), beat, colA, colB, haces (0..1), energia }
  paso(info, dt) {
    if (!this.activo) return;
    const { t, fase } = info;
    const pulso = Math.pow(1 - fase, 3);
    this.temblor = Math.max(0, this.temblor - dt * 3);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);

    // placas: tiemblan con la grieta, las sueltas vuelan y se quedan flotando
    for (const p of this.cercanas) {
      if (p.suelta) {
        p.vx *= 1 - dt * 0.35; p.vz *= 1 - dt * 0.35; p.vy *= 1 - dt * 0.5;
        p.x += p.vx * dt; p.z += p.vz * dt; p.y += (p.vy + 0.15 * Math.sin(t + p.azar * 9)) * dt;
        p.rx += p.w.x * dt; p.ry += p.w.y * dt; p.rz += p.w.z * dt;
        e.set(p.rx, p.ry, p.rz);
        v.set(p.x, p.y, p.z);
      } else {
        const k = this.grieta * Math.max(0, 1 - p.d / 7);
        const sac = this.temblor * k * 0.06 * Math.sin(t * 60 + p.azar * 20);
        const caida = k * 0.18 * p.azar;
        e.set(k * 0.18 * (p.azar - 0.5) + sac, 0, k * 0.18 * (0.5 - (p.azar * 7) % 1) - sac);
        v.set(p.x, p.y - caida + sac, p.z);
      }
      q.setFromEuler(e); m.compose(v, q, s); this.placas.setMatrixAt(p.i, m);
    }
    this.placas.instanceMatrix.needsUpdate = true;

    // luz de las grietas
    const g = this.abierto ? Math.max(0, 1 - this.apertura) : this.grieta;
    this.apertura = this.abierto ? Math.min(1, this.apertura + dt * 0.8) : 0;
    this.luzTras.material.color.setRGB(0.75, 0.9, 1).multiplyScalar(g * (1.2 + 0.8 * pulso + this.temblor));
    this.luzGrieta.intensity = g * 25 * (0.6 + 0.4 * pulso) + this.temblor * 20;
    this.uGrieta.uG.value = this.grieta; this.uGrieta.uTemblor.value = this.temblor + 0.3 * pulso;
    this.grietas.visible = !this.abierto || this.apertura < 0.15;

    // yeso
    for (let i = 0; i < N_ESCOMBROS; i++) {
      const tr = this.trozo[i];
      if (!tr.vivo) { m.makeScale(0, 0, 0); this.trozos.setMatrixAt(i, m); continue; }
      // caen y se frenan hasta quedarse flotando a su altura, meciéndose
      const objetivo = PISO_SALA + tr.alto + 0.2 * Math.sin(t * 0.8 + i);
      tr.v.y += (objetivo - tr.p.y) * dt * 0.8;
      tr.v.multiplyScalar(1 - dt * 1.2);
      if (this.abierto) tr.v.y += dt * 0.25 * this.apertura;       // con la criatura, todo sube
      tr.p.addScaledVector(tr.v, dt);
      tr.r.x += tr.w.x * dt; tr.r.y += tr.w.y * dt; tr.r.z += tr.w.z * dt;
      q.setFromEuler(tr.r); s.setScalar(tr.s); m.compose(tr.p, q, s); this.trozos.setMatrixAt(i, m);
      s.set(1, 1, 1);
    }
    this.trozos.instanceMatrix.needsUpdate = true;

    // criatura: entra despacio y respira al tempo
    this.uCielo.uT.value = t;
    if (this.criatura.visible) {
      this.presencia = Math.min(1, this.presencia + dt * 0.25);
      const p = this.presencia, suave = p * p * (3 - 2 * p);
      const yFin = this.entera ? TECHO + 4.2 : TECHO + 6.5;      // asomando se queda más arriba
      this.criatura.position.set(HUECO.x, yFin + (1 - suave) * 14, HUECO.z - 1.5);
      const resp = 1 + 0.05 * pulso;
      this.criatura.scale.setScalar((this.entera ? 1.15 : 0.9) * resp);
      this.criatura.rotation.set(0.35 + 0.05 * Math.sin(t * 0.4), 0.15 * Math.sin(t * 0.23), 0.04 * Math.sin(t * 0.31));
      this.jaula.rotation.y = t * 0.15; this.jaula.rotation.x = t * 0.07;
      this.uC.uT.value = t; this.uC.uPulso.value = pulso; this.uC.uFuerza.value = suave;
      this.uC.uColA.value.copy(info.colA); this.uC.uColB.value.copy(info.colB);
      this.luzCriatura.color.copy(info.colA); this.luzCriatura.intensity = suave * (12 + 18 * pulso);
      const laser = suave * (this.entera ? 1 : 0.5) * (info.haces ?? 1);
      this.rayosOjos.forEach((r, i) => {
        r.visible = laser > 0.02;
        r.rotation.set(0.95 + 0.25 * Math.sin(t * 1.4 + i * 2), 0.6 * Math.sin(t * 0.9 + i * 2.1), 0);
        r.material.color.copy(i === 2 ? info.colB : info.colA).multiplyScalar(laser * (1.5 + 2 * pulso));
      });
      this.ojos.forEach(o => o.material.color.setScalar(0.5 + suave * (1 + 2 * pulso)));
    }
  }
}
