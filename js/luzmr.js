// Luz en realidad mixta: «receptores» invisibles sobre las superficies reales que detectan las gafas
// (paredes, suelo, mesa) y sobre el cuarto virtual. Su shader calcula solo la luz que les cae
// (foco con gobo, puntos de láser, brillos, tinte del amanecer, estrobo) y la SUMA encima del passthrough
// sin tocar el alfa, así la habitación real se ilumina sin taparse.
import * as THREE from 'three';

const MAX_PUNTOS = 3;

const vertex = `
  varying vec3 vP; varying vec3 vN;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const fragment = `
  uniform vec3 uSpotPos, uSpotDir, uSpotCol; uniform float uSpotCos, uGobo, uGiro;
  uniform vec3 uPtPos[${MAX_PUNTOS}], uPtCol[${MAX_PUNTOS}]; uniform float uPtRad[${MAX_PUNTOS}];
  uniform vec3 uTinte, uTinteDir, uFlash; uniform float uT;
  varying vec3 vP; varying vec3 vN;
  void main(){
    vec3 N = normalize(gl_FrontFacing ? vN : -vN);
    vec3 col = vec3(0.0);
    // foco
    vec3 L = vP - uSpotPos; float d = length(L); vec3 Ld = L / max(d, 1e-4);
    float c = dot(Ld, uSpotDir);
    if (c > uSpotCos && dot(uSpotCol, vec3(1.0)) > 0.001) {
      float borde = smoothstep(uSpotCos, mix(uSpotCos, 1.0, 0.25), c);
      vec3 a = normalize(abs(uSpotDir.y) < 0.95 ? cross(uSpotDir, vec3(0.0, 1.0, 0.0)) : cross(uSpotDir, vec3(1.0, 0.0, 0.0)));
      vec3 b = cross(uSpotDir, a);
      vec2 q = vec2(dot(L, a), dot(L, b)) / max(dot(L, uSpotDir), 1e-3);
      float tanAb = sqrt(1.0 - uSpotCos * uSpotCos) / uSpotCos;
      vec2 u = q / tanAb; float r = length(u); float ang = atan(u.y, u.x) + uGiro;
      float patron = 1.0;
      if (uGobo > 0.5 && uGobo < 1.5) {                 // gobo de puntos en anillo
        float k = floor((ang / 6.2832) * 7.0 + 0.5); float aa = k * 6.2832 / 7.0;
        vec2 cen = 0.55 * vec2(cos(aa - uGiro), sin(aa - uGiro));
        patron = smoothstep(0.17, 0.12, length(u - cen)) + smoothstep(0.16, 0.1, r);
      } else if (uGobo > 1.5 && uGobo < 2.5) {          // gobo de rayas giratorias
        patron = smoothstep(0.2, 0.6, sin(ang * 6.0)) * smoothstep(0.08, 0.2, r) + 0.15;
      } else if (uGobo > 2.5) {                         // láser: rejilla de puntos que se desliza
        vec2 g = fract(u * 9.0 + vec2(uGiro * 0.7, uGiro * 0.4)) - 0.5;
        patron = smoothstep(0.09, 0.03, length(g)) * 3.0;
      }
      float lambert = uGobo > 2.5 ? 1.0 : max(0.0, dot(N, -Ld));
      col += uSpotCol * borde * patron * lambert / (1.0 + 0.25 * d * d);
    }
    // brillos puntuales (trozo de techo, pantalla del portátil…)
    for (int i = 0; i < ${MAX_PUNTOS}; i++) {
      vec3 Lp = vP - uPtPos[i]; float dp = length(Lp);
      float k = 1.0 / (1.0 + pow(dp / max(uPtRad[i], 1e-3), 2.0));
      col += uPtCol[i] * k * max(0.0, dot(N, -Lp / max(dp, 1e-4)) * 0.8 + 0.2);
    }
    // tinte (amanecer por la ventana) y estrobo
    col += uTinte * (0.3 + 0.7 * max(0.0, dot(N, -uTinteDir)));
    col += uFlash;
    gl_FragColor = vec4(col, 1.0);
  }`;

export class LuzMR {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g);
    this.u = {
      uSpotPos: { value: new THREE.Vector3() }, uSpotDir: { value: new THREE.Vector3(0, -1, 0) }, uSpotCol: { value: new THREE.Color(0, 0, 0) },
      uSpotCos: { value: Math.cos(0.3) }, uGobo: { value: 0 }, uGiro: { value: 0 },
      uPtPos: { value: Array.from({ length: MAX_PUNTOS }, () => new THREE.Vector3()) },
      uPtCol: { value: Array.from({ length: MAX_PUNTOS }, () => new THREE.Color(0, 0, 0)) },
      uPtRad: { value: Array(MAX_PUNTOS).fill(0.3) },
      uTinte: { value: new THREE.Color(0, 0, 0) }, uTinteDir: { value: new THREE.Vector3(1, -0.3, 0).normalize() },
      uFlash: { value: new THREE.Color(0, 0, 0) }, uT: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: vertex, fragmentShader: fragment,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
      // suma de color sin tocar el alfa: el passthrough sigue viéndose detrás
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    this.planos = new Map();      // XRPlane → { malla, cambio }
    this.suelo = this.#malla(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2));
    this.suelo.position.y = 0.002; this.g.add(this.suelo);
  }

  #malla(geo) { const m = new THREE.Mesh(geo, this.mat); m.renderOrder = 5; m.frustumCulled = false; return m; }

  // el cuarto virtual también recibe (en VR y en el PC)
  // escala < 1 para un cuarto visto desde dentro, > 1 para un objeto visto desde fuera
  receptorDe(malla, escala = 0.996) {
    const r = this.#malla(malla.geometry); r.scale.setScalar(escala); malla.add(r); return r;
  }

  // planos detectados por las gafas: crea, mueve o rehace sus receptores
  actualizarPlanos(frame, ref) {
    const det = frame?.detectedPlanes; if (!det || !ref) return;
    for (const p of det) {
      let pose = null; try { pose = frame.getPose(p.planeSpace, ref); } catch { pose = null; }
      if (!pose || !p.polygon?.length) continue;
      let e = this.planos.get(p);
      if (!e || e.cambio !== p.lastChangedTime) {
        const pts = p.polygon.map(q => new THREE.Vector2(q.x, q.z));
        const tris = THREE.ShapeUtils.triangulateShape(pts, []);
        const pos = new Float32Array(pts.length * 3), nor = new Float32Array(pts.length * 3);
        pts.forEach((q, i) => { pos.set([q.x, 0, q.y], i * 3); nor.set([0, 1, 0], i * 3); });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        geo.setIndex(tris.flat());
        if (e) { e.malla.geometry.dispose(); e.malla.geometry = geo; }
        else { e = { malla: this.#malla(geo) }; e.malla.matrixAutoUpdate = false; this.g.add(e.malla); this.planos.set(p, e); }
        e.cambio = p.lastChangedTime;
      }
      e.malla.matrix.fromArray(pose.transform.matrix); e.malla.matrixWorldNeedsUpdate = true;
    }
    for (const [p, e] of this.planos) if (!det.has(p)) { e.malla.removeFromParent(); e.malla.geometry.dispose(); this.planos.delete(p); }
    // con planos reales, el suelo de respaldo sobra
    this.suelo.visible = !this.planos.size;
  }

  // estado de la luz en este fotograma (se rellena desde la víspera / la app)
  limpiar() {
    this.u.uSpotCol.value.setRGB(0, 0, 0); this.u.uFlash.value.setRGB(0, 0, 0); this.u.uTinte.value.setRGB(0, 0, 0);
    for (const c of this.u.uPtCol.value) c.setRGB(0, 0, 0);
  }
  foco(pos, dir, color, angulo, gobo = 0, giro = 0) {
    this.u.uSpotPos.value.copy(pos); this.u.uSpotDir.value.copy(dir).normalize(); this.u.uSpotCol.value.copy(color);
    this.u.uSpotCos.value = Math.cos(angulo); this.u.uGobo.value = gobo; this.u.uGiro.value = giro;
  }
  punto(i, pos, color, radio) { this.u.uPtPos.value[i].copy(pos); this.u.uPtCol.value[i].copy(color); this.u.uPtRad.value[i] = radio; }
  tinte(color, dir = null) { this.u.uTinte.value.copy(color); if (dir) this.u.uTinteDir.value.copy(dir).normalize(); }
  flash(color) { this.u.uFlash.value.copy(color); }
}

// aditivo que respeta el passthrough (para haces y brillos de la víspera)
export function aditivoMR(mat) {
  Object.assign(mat, {
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  return mat;
}
