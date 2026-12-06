// La mesa de luces: el programa asigna una escena a cada parte del tema y aquí se convierte,
// fotograma a fotograma, en niveles para la sala. Vocabulario del técnico:
//   foco: wash (baño de color), beam (haces) o laser · colores · estrobo
//   entrada: fade (fundido de un compás), corte (de golpe) o blackout (negro el último tiempo antes)
//   mov: cómo se mueven las cabezas · pantalla: qué sale en la pantalla LED (y en las 360° si las hay)
//   efecto: lo que se dispara al entrar la parte (blinders, confeti, CO2 o todo a la vez)
// Lo edita la pestaña «Mesa de luces» del portátil en la víspera.
import * as THREE from 'three';

export const FOCOS = { wash: 'Wash', beam: 'Beam', laser: 'Láser' };
export const ENTRADAS = { fade: 'Fade in', corte: 'Corte', blackout: 'Blackout antes' };
export const MOVIMIENTOS = { quieto: 'Quieto', lento: 'Lento', rapido: 'Rápido', barrido: 'Barrido' };
export const ESTROBOS = ['No', 'Suave', 'A tope'];
export const PANTALLAS = { barras: 'Barras', tunel: 'Túnel', ondas: 'Ondas', titulo: 'Tu título', fuego: 'Fuego' };
export const EFECTOS_LUZ = { nada: 'Nada', blinders: 'Blinders', confeti: 'Confeti', co2: 'CO2', todo: 'Todo' };
const MODO = Object.keys(PANTALLAS);
export const nivelEstrobo = e => (e === true ? 2 : e | 0);

// las 3 escenas que deja hechas el técnico para la noche 1
export const PROGRAMA_BASE = {
  intro:  { colores: ['#2b4cff', '#7a2bff'], foco: 'wash', estrobo: 0, entrada: 'fade', mov: 'lento', pantalla: 'ondas', efecto: 'nada' },
  subida: { colores: ['#7a2bff', '#ff2b9a'], foco: 'wash', estrobo: 0, entrada: 'fade', mov: 'lento', pantalla: 'barras', efecto: 'nada' },
  drop:   { colores: ['#ff2b5c', '#ffb02b'], foco: 'beam', estrobo: 2, entrada: 'blackout', mov: 'rapido', pantalla: 'tunel', efecto: 'blinders' },
  break:  { colores: ['#2bd9ff', '#2b4cff'], foco: 'wash', estrobo: 0, entrada: 'fade', mov: 'quieto', pantalla: 'titulo', efecto: 'nada' },
  drop2:  { colores: ['#ff2bd6', '#2bfff0'], foco: 'beam', estrobo: 2, entrada: 'blackout', mov: 'barrido', pantalla: 'fuego', efecto: 'todo' },
  final:  { colores: ['#ffb02b', '#ff2b5c'], foco: 'wash', estrobo: 0, entrada: 'fade', mov: 'lento', pantalla: 'ondas', efecto: 'nada' },
};
const CALMA = { colores: ['#1d2a6b', '#3a1d6b'], foco: 'wash', estrobo: 0, entrada: 'fade', mov: 'lento', pantalla: 'barras' };

function niveles(esc, inv) {
  const foco = esc.foco === 'laser' && !inv.laser ? 'beam' : esc.foco;
  return {
    a: new THREE.Color(esc.colores[0]), b: new THREE.Color(esc.colores[1]),
    wash: foco === 'wash' ? 1 : 0.35,
    beam: foco === 'beam' ? 1 : foco === 'laser' ? 0.35 : 0.2,
    laser: foco === 'laser' ? 1 : 0,
  };
}

export class Luces {
  constructor(programa = PROGRAMA_BASE, inventario = { laser: false, humo: true }) {
    this.programa = programa; this.inv = inventario;
    // salida que lee la sala
    this.colA = new THREE.Color(CALMA.colores[0]); this.colB = new THREE.Color(CALMA.colores[1]);
    this.wash = 0.4; this.beam = 0.2; this.laser = 0; this.estrobo = 0; this.negro = 0; this.maestro = 1;
    this.mov = 'lento'; this.modo = 0;
  }

  // p: paso del tema que se está oyendo (con decimales); null = no hay tema sonando
  paso(tema, p, fase, dt) {
    let obj, k = 1;
    this.estrobo = 0; this.negro = 0; this.maestro = 1;
    if (!tema || p === null || p < 0) {
      obj = niveles(CALMA, this.inv); k = Math.min(1, dt * 1.5);
      this.mov = 'lento'; this.modo = 0;
    } else {
      const s = tema.seccionEn(Math.min(Math.floor(p), tema.total - 1));
      const i = tema.secciones.indexOf(s);
      const esc = this.programa[s.id] || CALMA;
      const sig = tema.secciones[i + 1];
      const escSig = sig && this.programa[sig.id];
      obj = niveles(esc, this.inv);
      const dentro = p - s.inicio;
      if (esc.entrada === 'fade' && i > 0) {
        // fundido desde la escena anterior durante el primer compás
        const prev = niveles(this.programa[tema.secciones[i - 1].id] || CALMA, this.inv);
        const m = THREE.MathUtils.smoothstep(dentro / 16, 0, 1);
        obj.a.lerpColors(prev.a, obj.a, m); obj.b.lerpColors(prev.b, obj.b, m);
        for (const c of ['wash', 'beam', 'laser']) obj[c] = prev[c] + (obj[c] - prev[c]) * m;
      }
      // blackout: el último tiempo antes de una escena que lo pide
      if (escSig?.entrada === 'blackout' && s.fin - p <= 4) this.negro = 1;
      // estrobo: suave = un golpe en cada tiempo · a tope = dos por tiempo, más fuerte
      const est = nivelEstrobo(esc.estrobo);
      if (est === 1) this.estrobo = fase < 0.08 ? 0.45 : 0;
      else if (est === 2) this.estrobo = (fase * 2) % 1 < 0.14 ? 0.85 : 0;
      this.mov = esc.mov || (esc.foco === 'wash' ? 'lento' : 'rapido');
      this.modo = Math.max(0, MODO.indexOf(esc.pantalla || 'barras'));
      // el final se apaga poco a poco
      if (s.id === 'final') this.maestro = 1 - 0.85 * (dentro / (s.fin - s.inicio));
    }
    this.colA.lerp(obj.a, k); this.colB.lerp(obj.b, k);
    this.wash += (obj.wash - this.wash) * k; this.beam += (obj.beam - this.beam) * k; this.laser += (obj.laser - this.laser) * k;
    return this;
  }
}
