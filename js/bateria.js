// La batería: el kit, las baquetas en los mandos y la detección de golpes.
// Un golpe es la punta de la baqueta cruzando de arriba abajo el plano del parche,
// dentro de su radio y con velocidad suficiente. La fuerza da el volumen y la vibración.
// El bombo va con el gatillo de cualquiera de los dos mandos.
import * as THREE from 'three';

// posiciones respecto al origen del kit (los pies del jugador), x derecha, z hacia delante = negativo.
// y es relativo a la altura de la caja (h), que se ajusta a la altura del jugador.
export const PIEZAS = {
  caja:    { x: -0.10, y: 0.00, z: -0.40, r: 0.17, incl: 0.14, color: '#ff3b5c', tipo: 'tambor', etiqueta: 'Caja' },
  charles: { x: -0.44, y: 0.13, z: -0.36, r: 0.17, incl: 0.05, color: '#ffd23b', tipo: 'platillo', etiqueta: 'Charles' },
  tom1:    { x: -0.07, y: 0.17, z: -0.66, r: 0.13, incl: 0.30, color: '#3bd1ff', tipo: 'tambor', etiqueta: 'Tom 1' },
  tom2:    { x: 0.22, y: 0.15, z: -0.64, r: 0.14, incl: 0.30, color: '#5b7bff', tipo: 'tambor', etiqueta: 'Tom 2' },
  crash:   { x: -0.42, y: 0.42, z: -0.66, r: 0.23, incl: 0.32, color: '#ff8a3b', tipo: 'platillo', etiqueta: 'Crash' },
  ride:    { x: 0.50, y: 0.27, z: -0.46, r: 0.25, incl: 0.22, color: '#b65bff', tipo: 'platillo', etiqueta: 'Ride' },
};
export const COLOR_BOMBO = '#ff2bd6';

const LARGO_BAQUETA = 0.41;
const VEL_MIN = 0.45;            // m/s hacia abajo para contar como golpe
const VEL_MAX = 4.2;

export class Bateria {
  constructor(padre, motor, alGolpe) {
    this.motor = motor; this.alGolpe = alGolpe;
    this.grupo = new THREE.Group(); padre.add(this.grupo);
    this.h = 0.9;
    this.piezas = {};
    this.palillos = [];
    this.#construir();
  }

  #construir() {
    const g = this.grupo;
    const madera = new THREE.MeshStandardMaterial({ color: '#2a0d16', roughness: 0.35, metalness: 0.6 });
    const cromo = new THREE.MeshStandardMaterial({ color: '#c9ccd6', roughness: 0.25, metalness: 1 });
    const parche = new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: 0.8 });
    const bronce = new THREE.MeshStandardMaterial({ color: '#c99a3e', roughness: 0.3, metalness: 1 });

    for (const [nombre, d] of Object.entries(PIEZAS)) {
      const base = new THREE.Group();                 // se coloca en ajustarAltura
      const plato = new THREE.Group(); plato.rotation.x = d.incl; base.add(plato);
      let superficie;
      if (d.tipo === 'tambor') {
        const alto = nombre === 'caja' ? 0.14 : 0.2;
        const casco = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r, alto, 40, 1, true), madera);
        casco.position.y = -alto / 2; plato.add(casco);
        superficie = new THREE.Mesh(new THREE.CircleGeometry(d.r, 40), parche.clone());
        superficie.rotation.x = -Math.PI / 2; plato.add(superficie);
        const aro = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.008, 6, 40), cromo);
        aro.rotation.x = Math.PI / 2; plato.add(aro);
      } else {
        superficie = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r * 0.98, 0.006, 40), bronce.clone());
        superficie.position.y = -0.003; plato.add(superficie);
        const copa = new THREE.Mesh(new THREE.SphereGeometry(d.r * 0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), bronce);
        copa.scale.y = 0.35; plato.add(copa);
        if (nombre === 'charles') {
          const abajo = superficie.clone(); abajo.position.y = -0.03; plato.add(abajo);
        }
      }
      // pie
      const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 1, 8), cromo);
      base.add(pie);
      // anclaje: el plano del parche (y = 0 local), donde van los anillos de la guía
      const ancla = new THREE.Group(); plato.add(ancla);
      g.add(base);
      this.piezas[nombre] = { nombre, ...d, base, plato, ancla, superficie, pie, brillo: 0 };
    }

    // bombo: de frente, a los pies; los anillos van en su parche delantero mirando al jugador
    const bombo = new THREE.Group(); bombo.position.set(0.05, 0.27, -0.62);
    const casco = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.4, 48, 1, true), madera);
    casco.rotation.x = Math.PI / 2; bombo.add(casco);
    const frente = new THREE.Mesh(new THREE.CircleGeometry(0.27, 48), new THREE.MeshStandardMaterial({ color: '#111018', roughness: 0.6, emissive: new THREE.Color(COLOR_BOMBO), emissiveIntensity: 0.05 }));
    frente.position.z = 0.2; bombo.add(frente);
    const logo = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.135, 48), new THREE.MeshBasicMaterial({ color: COLOR_BOMBO, toneMapped: false }));
    logo.position.z = 0.201; bombo.add(logo);
    const anclaB = new THREE.Group(); anclaB.position.z = 0.205; anclaB.rotation.x = Math.PI / 2; bombo.add(anclaB);
    g.add(bombo);
    this.piezas.bombo = { nombre: 'bombo', r: 0.2, color: COLOR_BOMBO, tipo: 'bombo', etiqueta: 'Bombo', base: bombo, ancla: anclaB, superficie: frente, brillo: 0 };

    // taburete
    const asiento = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 24), new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.9 }));
    asiento.position.set(0.02, 0.5, 0.12); g.add(asiento);
    this.asiento = asiento;

    this.ajustarAltura(this.h);
  }

  // h = altura de la caja; el resto del kit se escala con ella
  // etiquetas flotantes sobre cada pieza (tutorial de la noche 1 y calibración)
  mostrarEtiquetas(v, resaltar = null) {
    if (!this.etiquetas) {
      if (!v) return;
      this.etiquetas = {};
      for (const [n, pz] of Object.entries(this.piezas)) {
        const l = document.createElement('canvas'); l.width = 512; l.height = 128; const c = l.getContext('2d');
        c.fillStyle = 'rgba(6,6,12,0.78)'; c.beginPath(); c.roundRect?.(8, 14, 496, 100, 50); c.fill();
        c.fillStyle = pz.color; c.font = '800 56px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(n === 'bombo' ? 'BOMBO · gatillo' : pz.etiqueta.toUpperCase(), 256, 66);
        const tex = new THREE.CanvasTexture(l); tex.colorSpace = THREE.SRGBColorSpace;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
        sp.scale.set(n === 'bombo' ? 0.2 : 0.13, n === 'bombo' ? 0.05 : 0.0325, 1); sp.renderOrder = 30;
        this.grupo.add(sp); this.etiquetas[n] = sp;
      }
    }
    const w = new THREE.Vector3();
    for (const [n, sp] of Object.entries(this.etiquetas)) {
      sp.visible = v;
      if (!v) continue;
      this.piezas[n].ancla.getWorldPosition(w); this.grupo.worldToLocal(w);
      sp.position.copy(w).add(n === 'bombo' ? new THREE.Vector3(0, 0.33, 0.02) : new THREE.Vector3(0, 0.085, 0));
      const k = resaltar === n ? 1.35 + 0.15 * Math.sin(performance.now() / 120) : 1;
      sp.material.opacity = resaltar && resaltar !== n ? 0.45 : 1;
      sp.scale.set((n === 'bombo' ? 0.2 : 0.13) * k, (n === 'bombo' ? 0.05 : 0.0325) * k, 1);
    }
  }

  ajustarAltura(h) {
    this.h = h;
    for (const p of Object.values(this.piezas)) {
      if (p.tipo === 'bombo') continue;
      const y = h + p.y;
      p.base.position.set(p.x, y, p.z);
      p.pie.scale.y = y; p.pie.position.y = -y / 2;
    }
    this.asiento.position.y = Math.max(0.42, h - 0.27);
    this.grupo.updateMatrixWorld(true);
  }

  // ---------- baquetas ----------
  conectarMando(mando) {
    const baqueta = new THREE.Group();
    const madera = new THREE.MeshStandardMaterial({ color: '#d8b483', roughness: 0.55 });
    const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0075, LARGO_BAQUETA, 10), madera);
    cuerpo.rotation.x = -Math.PI / 2; cuerpo.position.z = -LARGO_BAQUETA / 2 + 0.06;
    const punta = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), madera);
    punta.position.z = -LARGO_BAQUETA + 0.06;
    baqueta.add(cuerpo, punta);
    mando.add(baqueta);
    const palillo = { mando, punta, previo: new Map(), mundo: new THREE.Vector3(), fuente: null };
    mando.addEventListener('connected', e => { palillo.fuente = e.data; });
    mando.addEventListener('disconnected', () => { palillo.fuente = null; });
    // solo en la sala: en la víspera el gatillo es el clic del ratón y el «pulsar» del teléfono
    mando.addEventListener('selectstart', () => { if (this.activa !== false) this.golpear('bombo', 0.9, palillo); });
    this.palillos.push(palillo);
    return palillo;
  }

  vibrar(palillo, fuerza, ms) {
    try { palillo?.fuente?.gamepad?.hapticActuators?.[0]?.pulse?.(fuerza, ms); } catch { /* sin vibración */ }
  }

  golpear(nombre, vel, palillo = null) {
    const p = this.piezas[nombre]; if (!p) return;
    const sonido = this.variante ? this.variante(nombre, this.motor.ahora) : nombre;
    this.motor.golpe(sonido, vel);
    p.brillo = 1;
    this.vibrar(palillo, 0.25 + 0.75 * vel, nombre === 'bombo' ? 35 : 22);
    this.alGolpe?.(nombre, vel, this.motor.ahora);
  }

  // ---------- detección ----------
  paso(dt) {
    const local = new THREE.Vector3();
    for (const pal of this.palillos) {
      if (!pal.fuente) { pal.previo.clear(); continue; }
      pal.punta.getWorldPosition(pal.mundo);
      for (const p of Object.values(this.piezas)) {
        if (p.tipo === 'bombo') continue;
        local.copy(pal.mundo); p.ancla.worldToLocal(local);
        const prev = pal.previo.get(p.nombre);
        if (prev && dt > 0 && prev.y > 0 && local.y <= 0 && local.y > -0.18) {
          // punto donde cruzó el plano
          const k = prev.y / (prev.y - local.y);
          const cx = prev.x + (local.x - prev.x) * k, cz = prev.z + (local.z - prev.z) * k;
          const vel = (prev.y - local.y) / dt;
          if (Math.hypot(cx, cz) < p.r * 1.2 && vel > VEL_MIN) {
            const f = Math.min(1, 0.25 + 0.75 * (vel - VEL_MIN) / (VEL_MAX - VEL_MIN));
            this.golpear(p.nombre, f, pal);
          }
        }
        if (prev) prev.copy(local); else pal.previo.set(p.nombre, local.clone());
      }
    }
    // destellos
    for (const p of Object.values(this.piezas)) {
      if (p.brillo <= 0) continue;
      p.brillo = Math.max(0, p.brillo - dt * 6);
      const m = p.superficie.material;
      if (m.emissive) { m.emissive.set(p.color); m.emissiveIntensity = p.brillo * 1.6 + (p.tipo === 'bombo' ? 0.05 : 0); }
    }
  }

  // objetos a los que se puede apuntar con el ratón en el escritorio
  objetivosRaton() {
    return Object.values(this.piezas).map(p => { p.superficie.userData.pieza = p.nombre; return p.superficie; });
  }
}

// teclado para probar en el PC
export const TECLAS = { Space: 'bombo', KeyF: 'caja', KeyD: 'charles', KeyJ: 'tom1', KeyK: 'tom2', KeyE: 'crash', KeyI: 'ride' };
