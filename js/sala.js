// Sala Cero: la caja negra con escenario, pantalla LED, cabezas móviles, humo y público.
// Todo es luz fingida (conos aditivos, shader de pantalla, siluetas): nada de luces reales por foco,
// para aguantar 72 fps en la Quest 3S.
import * as THREE from 'three';

export const PISO_SALA = -0.6;       // la pista está más baja que el escenario (el escenario es tu suelo real)


export class Sala {
  constructor(padre) {
    this.g = new THREE.Group(); padre.add(this.g);
    this.colA = new THREE.Color('#1d2a6b'); this.colB = new THREE.Color('#3a1d6b');
    this.humo = 1;
    this.brazos = 0; this.co2t = -1;
    this.#caja(); this.#pantalla(); this.#focos(); this.#laseres(); this.#publico(); this.#cabina(); this.#estrobo(); this.#carteles(); this.#co2();
  }

  #caja() {
    const g = this.g;
    const oscuro = new THREE.MeshStandardMaterial({ color: '#0b0b10', roughness: 0.95 });
    // la caja sin tapa: el techo son placas sueltas (climax.js) que pueden abrirse
    const matPared = new THREE.MeshStandardMaterial({ color: '#0a0a0f', roughness: 1, side: THREE.BackSide });
    const sinTapa = new THREE.MeshBasicMaterial({ visible: false });
    const paredes = new THREE.Mesh(new THREE.BoxGeometry(18, 8, 26), [matPared, matPared, sinTapa, matPared, matPared, matPared]);
    paredes.position.set(0, PISO_SALA + 4, -9); g.add(paredes);
    this.matPista = new THREE.MeshStandardMaterial({ color: '#101016', roughness: 0.35, metalness: 0.3, emissive: new THREE.Color('#000000') });
    const pista = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), this.matPista);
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
    // el título de tu tema, para el modo «Tu título»
    this.lienzoTitulo = document.createElement('canvas'); this.lienzoTitulo.width = 1024; this.lienzoTitulo.height = 256;
    this.texTitulo = new THREE.CanvasTexture(this.lienzoTitulo); this.texTitulo.wrapS = THREE.RepeatWrapping;
    this.fijarTitulo('SALA CERO');
    this.uLed = {
      uT: { value: 0 }, uPulso: { value: 0 }, uEnergia: { value: 0.3 }, uStrobe: { value: 0 }, uBrillo: { value: 1 },
      uColA: { value: this.colA }, uColB: { value: this.colB }, uModo: { value: 0 }, uTitulo: { value: this.texTitulo },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uLed, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform float uT, uPulso, uEnergia, uStrobe, uBrillo, uModo; uniform vec3 uColA, uColB; uniform sampler2D uTitulo; varying vec2 vUv;
        void main(){
          vec2 uv = vUv;
          vec2 c = uv - 0.5; c.x *= 2.4;
          vec3 col;
          if (uModo < 0.5) {
            // barras de ecualizador
            float id = floor(uv.x * 36.0);
            float h = 0.08 + uEnergia * 0.8 * (0.5 + 0.5 * sin(id * 1.7 + uT * 4.0)) * (0.55 + 0.45 * uPulso);
            float barra = step(uv.y, h) * step(0.18, fract(uv.x * 36.0)) * step(0.25, fract(uv.y * 40.0));
            float onda = pow(0.5 + 0.5 * sin(length(c) * 28.0 - uT * 7.0), 6.0) * uPulso;
            col = mix(uColA, uColB, uv.x) * (barra * 1.1 + onda * 0.5 + 0.03);
          } else if (uModo < 1.5) {
            // túnel: marcos que vienen hacia ti al ritmo
            float r = max(abs(c.x) / 2.4, abs(c.y)) + 0.001;
            float z = 0.25 / r + uT * (1.0 + 2.0 * uEnergia);
            float marco = smoothstep(0.75, 0.95, fract(z));
            col = mix(uColA, uColB, fract(z * 0.25)) * marco * (0.35 + 0.9 * uPulso) * smoothstep(0.02, 0.2, r) + uColB * 0.03;
          } else if (uModo < 2.5) {
            // ondas: líneas de luz que se cruzan
            float l = 0.0;
            for (int k = 0; k < 5; k++) {
              float fk = float(k);
              float y = 0.5 + (0.12 + 0.25 * uEnergia) * sin(uv.x * (5.0 + fk * 1.7) + uT * (1.2 + fk * 0.4) + fk * 1.3);
              l += 0.006 / (abs(uv.y - y) + 0.004);
            }
            col = mix(uColA, uColB, uv.x) * min(1.4, l * (0.35 + 0.5 * uPulso)) + uColA * 0.02;
          } else if (uModo < 3.5) {
            // tu título, pasando de lado
            vec2 t = vec2(uv.x * 0.625 + uT * 0.06, uv.y * 1.3 - 0.15);
            float a = (t.y > 0.0 && t.y < 1.0) ? texture2D(uTitulo, t).r : 0.0;
            col = mix(uColA, uColB, 0.5 + 0.5 * sin(uv.x * 6.0 + uT * 2.0)) * a * (0.7 + 0.6 * uPulso) + uColB * 0.04 * uPulso;
          } else {
            // fuego: llamas que suben con la energía
            float n = sin(uv.x * 23.0 + uT * 3.1) * 0.5 + sin(uv.x * 41.0 - uT * 4.7) * 0.3 + sin(uv.x * 67.0 + uT * 7.3) * 0.2;
            float h = 0.25 + 0.5 * uEnergia * (0.6 + 0.4 * uPulso) + 0.12 * n;
            float llama = smoothstep(h, h - 0.35, uv.y);
            col = mix(uColA, uColB, uv.y / max(0.05, h)) * llama * 1.2 + vec3(1.0) * pow(llama, 6.0) * 0.4 * uPulso;
          }
          col = mix(col * uBrillo, vec3(1.0), uStrobe);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const led = new THREE.Mesh(new THREE.PlaneGeometry(13, 5.2), mat);
    led.position.set(0, PISO_SALA + 3.4, -21.8); this.g.add(led);
    // pantalla pequeña con estrobo detrás del jugador (la ve el público, y tú al girarte)
    const atras = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.6), mat);
    atras.position.set(0, 2.2, 2.6); atras.rotation.y = Math.PI; this.g.add(atras);
    // pantallas 360°: las paredes laterales enteras pasan a ser pantalla (si se compraron)
    this.paredesLed = [];
    for (const lado of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(25, 7.6), mat);
      p.position.set(lado * 8.95, PISO_SALA + 4, -9); p.rotation.y = -lado * Math.PI / 2; p.visible = false;
      this.g.add(p); this.paredesLed.push(p);
    }
  }

  fijarTitulo(texto) {
    const l = this.lienzoTitulo, c = l.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, l.width, l.height);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    let tam = 190; c.font = `900 ${tam}px Impact, "Arial Black", system-ui, sans-serif`;
    const t = String(texto || '').toUpperCase();
    while (c.measureText(t).width > l.width * 0.9 && tam > 60) { tam -= 10; c.font = `900 ${tam}px Impact, "Arial Black", system-ui, sans-serif`; }
    c.fillText(t, l.width / 2, l.height / 2 + 8);
    this.texTitulo.needsUpdate = true;
  }

  #co2() {
    // seis cañones en el borde del escenario: chorros blancos hacia arriba
    const geo = new THREE.ConeGeometry(0.55, 4.5, 16, 1, true); geo.translate(0, -2.25, 0); geo.rotateX(Math.PI);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) col.set([1, 1, 1, 0.55 * Math.pow(1 - pos.getY(i) / 4.5, 1.3)], i * 4);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    this.chorros = [];
    for (let i = 0; i < 6; i++) {
      // bordes suaves: el chorro es denso en el centro y se deshace hacia los lados
      const mat = new THREE.ShaderMaterial({
        uniforms: { uK: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide, toneMapped: false,
        vertexShader: `attribute vec4 color; varying float vA; varying float vBorde; varying float vY;
          void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 n = normalize(normalMatrix * normal); vBorde = abs(dot(n, normalize(-mv.xyz)));
            vA = color.a; vY = position.y; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform float uK, uT; varying float vA; varying float vBorde; varying float vY;
          void main(){ float ruido = 0.75 + 0.25 * sin(vY * 9.0 - uT * 30.0);
            gl_FragColor = vec4(vec3(0.9, 0.95, 1.0) * vA * pow(vBorde, 2.0) * uK * ruido, 1.0); }`,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(-3.1 + i * 1.24, 0, -1.55); m.rotation.z = (i - 2.5) * 0.06; m.visible = false;
      this.g.add(m); this.chorros.push(m);
    }
  }
  disparoCO2() { this.co2t = 0; }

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

  #laseres() {
    // abanico de láseres desde lo alto de la pantalla hacia el público y el escenario
    const geo = new THREE.CylinderGeometry(0.018, 0.018, 26, 4, 1, true); geo.translate(0, 13, 0); geo.rotateX(Math.PI / 2);
    this.laser = new THREE.Group(); this.laser.position.set(0, PISO_SALA + 6.2, -21); this.g.add(this.laser);
    this.rayos = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#00ff88', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
      this.laser.add(m); this.rayos.push(m);
    }
    this.laser.visible = false;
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
    // brazos arriba (dos por persona), solo cuando la sala explota
    this.manos = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.045, 0.5, 2, 6), mat, n * 2);
    this.manos.count = 0; this.manos.frustumCulled = false; this.g.add(this.manos);
    this.eBrazo = new THREE.Euler();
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

  #carteles() {
    // el cartel impreso en la víspera, pegado a ambos lados del escenario
    this.carteles = [];
    for (const lado of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.99), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
      m.position.set(lado * 3.45, 1.25, -1.2); m.rotation.y = -lado * Math.PI / 2; m.visible = false;
      this.g.add(m); this.carteles.push(m);
    }
  }

  // lo decidido en la víspera: cuánta gente vino, si hay humo y el cartel
  configurar({ asistencia = 150, humo = true, cartel = null, pantallas = false } = {}) {
    this.publico.count = Math.max(0, Math.min(this.gente.length, asistencia));
    for (const p of this.paredesLed) p.visible = pantallas;
    this.humo = humo ? 1 : 0.3;
    for (const m of this.carteles) {
      m.visible = !!cartel;
      if (cartel) { m.material.map = cartel; m.material.needsUpdate = true; }
    }
  }

  #estrobo() {
    // destello que envuelve todo: estrobo y golpe de luz
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(40, 16, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    this.flash.renderOrder = 20; this.flash.visible = false; this.g.add(this.flash);
  }

  // info: { t, fase (0..1 dentro del tiempo), energia 0..1, activo, luz (mesa de luces), golpe 0..1, flash 0..1 }
  paso(info, dt) {
    const { t, fase, energia, luz } = info;
    const pulso = info.activo ? Math.pow(1 - fase, 3) : 0.15 + 0.1 * Math.sin(t);
    const on = (1 - luz.negro) * luz.maestro;
    this.colA.copy(luz.colA); this.colB.copy(luz.colB);

    const u = this.uLed;
    u.uT.value = t; u.uPulso.value = pulso; u.uEnergia.value = info.activo ? 0.25 + 0.75 * energia : 0.15;
    u.uStrobe.value = Math.max(luz.estrobo * 0.6 * on, info.golpe, info.flash * 0.85);
    u.uBrillo.value = on; u.uModo.value = luz.modo || 0;

    // haces: velocidad y recorrido según el movimiento de la escena
    const mov = luz.mov || (luz.beam > 0.6 ? 'rapido' : 'lento');
    const vel = { quieto: 0.06, lento: 0.6, rapido: 1.7, barrido: 0.9 }[mov] ?? 0.6, recorrido = mov === 'barrido' ? 1.7 : mov === 'quieto' ? 0.4 : 1;
    this.focos.forEach((f, i) => {
      if (f.haciaEscenario) {
        f.pivote.rotation.x = -0.9 + 0.25 * Math.sin(t * vel * 0.7 + f.fase);
        f.pivote.rotation.z = 0.35 * Math.sin(t * vel * 0.5 + f.fase);
      } else {
        f.pivote.rotation.x = 0.55 + 0.35 * recorrido * Math.sin(t * vel * 0.8 + (mov === 'barrido' ? 0 : f.fase));
        f.pivote.rotation.z = 0.5 * recorrido * Math.sin(t * vel * 0.6 + (mov === 'barrido' ? i * 0.15 : f.fase * 1.7));
      }
      const c = (i % 2 ? this.colB : this.colA);
      const k = (luz.beam * (0.55 + 0.45 * pulso) * (0.6 + 0.4 * energia) * on * this.humo + info.golpe) * (f.haciaEscenario ? 0.35 : 1);
      f.haz.material.color.copy(c).multiplyScalar(k);
      f.cabeza.material.color.copy(c).multiplyScalar(0.3 + k);
    });

    // wash: luces del escenario y baño de color sobre la pista
    this.luzA.color.copy(this.colA); this.luzB.color.copy(this.colB);
    this.luzA.intensity = this.luzB.intensity = (1.5 + 10 * luz.wash * (0.5 + 0.5 * pulso)) * on + 20 * info.golpe;
    this.matPista.emissive.copy(this.colA).multiplyScalar(0.06 * luz.wash * on * (0.6 + 0.4 * pulso));
    this.borde.material.color.copy(this.colA).multiplyScalar((0.4 + pulso) * on);
    for (const p of this.platos) p.material.color.copy(this.colB);

    // láser
    this.laser.visible = luz.laser * on > 0.02;
    if (this.laser.visible) {
      const n = this.rayos.length;
      this.rayos.forEach((r, i) => {
        const a = (i / (n - 1) - 0.5) * 1.3 + 0.35 * Math.sin(t * 1.1);
        r.rotation.set(0.12 + 0.1 * Math.sin(t * 0.7 + i * 0.4), a, 0);
        r.material.color.copy(i % 2 ? this.colB : this.colA).multiplyScalar(luz.laser * on * (0.6 + 0.4 * pulso) * 3);
      });
    }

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
    // brazos: cada persona los sube según su ganas (p.brazos) y la intensidad del momento
    const nb = this.publico.count;
    this.manos.count = this.brazos > 0.02 ? nb * 2 : 0;
    if (this.manos.count) {
      for (let i = 0; i < nb; i++) {
        const p = this.gente[i], arriba = THREE.MathUtils.clamp((this.brazos - p.brazos * 0.6) * 2.5, 0, 1);
        const bote = Math.abs(Math.sin((fase + p.fase * 0.05) * Math.PI)) * amp;
        for (const lado of [-1, 1]) {
          const ang = lado * (0.25 + 0.15 * Math.sin(t * 2 + p.fase)) * arriba + lado * (1 - arriba) * 2.9;
          this.eBrazo.set(0, 0, ang); this.q.setFromEuler(this.eBrazo);
          const hombro = PISO_SALA + 0.2 + 0.425 * p.alto * 2 + 0.25 + bote;
          this.v.set(p.x + lado * 0.16 - Math.sin(ang) * 0.3, hombro + Math.cos(ang) * 0.3, p.z);
          this.s.set(1, arriba > 0.05 ? 1 : 0, 1);
          this.m4.compose(this.v, this.q, this.s);
          this.manos.setMatrixAt(i * 2 + (lado > 0 ? 1 : 0), this.m4);
        }
      }
      this.manos.instanceMatrix.needsUpdate = true;
    }
    this.q.identity();

    // CO2: chorro de 1,6 s que crece rápido y se deshace
    if (this.co2t >= 0) {
      this.co2t += dt;
      const k = this.co2t, sube = Math.min(1, k / 0.25), cae = Math.max(0, 1 - (k - 0.6) / 1.0);
      for (const c of this.chorros) {
        c.visible = cae > 0.01;
        c.scale.set(0.6 + 0.6 * sube, sube * (1 + 0.1 * Math.sin(k * 40)), 0.6 + 0.6 * sube);
        c.material.uniforms.uK.value = 1.6 * cae; c.material.uniforms.uT.value = k;
      }
      if (k > 1.6) { this.co2t = -1; for (const c of this.chorros) c.visible = false; }
    }
    this.dj.position.y = 0.7 + Math.abs(Math.sin(fase * Math.PI)) * (info.activo ? 0.05 : 0.01);

    // destello que envuelve todo
    const op = Math.max(luz.estrobo * 0.18 * on, info.golpe * 0.6, info.flash * 0.35);
    this.flash.visible = op > 0.01; this.flash.material.opacity = op;
  }
}
