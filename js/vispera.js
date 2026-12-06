// La víspera: el escritorio que aparece sobre tu mesa real (realidad mixta) o en un cuarto virtual.
// Portátil (Oyentes, Cartel, Luces), hoja de decisiones, teléfono de Tito, impresora, fajo de billetes
// y un foco de prueba para ver las escenas de luz en tu habitación. Todo se toca con la punta de la baqueta.
import * as THREE from 'three';
import { Superficie, Toques, textoAjustado, rect } from './ui.js';
import { dibujarCartel, lienzoCartel, PROPORCION, PALETAS_CARTEL, LETRAS_CARTEL, DIBUJOS_CARTEL, FRASES_CARTEL, opcionesCartel } from './carteles.js';
import { eventoDe, opcionDe } from './economia.js';
import { EstudioUI } from './estudio_ui.js';
import { Manos } from './manos.js';
import { SesionUI } from './sesion_ui.js';
import { nuevoTema, temaPropio } from './sesion.js';
import { descargarTema } from './exportar.js';
import { aditivoMR } from './luzmr.js';
import { CARTELES, ENTRADAS, COPAS, PROMOS, EXTRAS, EFECTOS, nuevasDecisiones, djDe, cartelDe,
  gastosPrevistos, euros, aciertoLuces } from './economia.js';
import { FOCOS, ENTRADAS as ENTRADAS_LUZ, PROGRAMA_BASE, MOVIMIENTOS, ESTROBOS, PANTALLAS, EFECTOS_LUZ, nivelEstrobo } from './luces.js';

const PARTES = [['intro', 'Intro'], ['subida', 'Subida'], ['drop', 'Drop'], ['break', 'Break'], ['drop2', 'Drop final'], ['final', 'Final']];
const PALETAS_LUZ = [['#2b4cff', '#7a2bff'], ['#7a2bff', '#ff2b9a'], ['#ff2b5c', '#ffb02b'], ['#2bd9ff', '#2b4cff'],
  ['#ff2bd6', '#2bfff0'], ['#ffb02b', '#ff2b5c'], ['#00ff88', '#2bfff0'], ['#ffffff', '#ffd23b'],
  ['#ff0000', '#ff6a00'], ['#00ffcc', '#ff00aa'], ['#5b00ff', '#00b3ff'], ['#ffffff', '#2b4cff']];
const ESTILO_TXT = { techno: 'Techno', house: 'House', hard: 'Hard techno' };
const LETRA_MANO = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const copiaPrograma = p => JSON.parse(JSON.stringify(p));

export class Vispera {
  constructor(padre, motor, { alAbrir, alSiguiente }) {
    this.motor = motor; this.alAbrir = alAbrir; this.alSiguiente = alSiguiente;
    this.g = new THREE.Group(); padre.add(this.g);
    this.toques = new Toques();
    this.pestana = 'tema';
    this.programa = copiaPrograma(PROGRAMA_BASE);
    this.mensajes = [];
    this.prueba = null;
    this.agarres = new Map();
    this.#construir();
  }

  // ---------- montaje ----------
  #construir() {
    const g = this.g;
    // cuarto virtual (cuando no hay passthrough) y mesa virtual
    this.cuarto = new THREE.Group(); g.add(this.cuarto);
    const pared = new THREE.MeshStandardMaterial({ color: '#2a2520', roughness: 0.95, side: THREE.BackSide });
    const caja = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.7, 4.2), pared); caja.position.set(0, 2.7 / 2 - 0.74, 0.9); this.cuarto.add(caja);
    this.paredes = caja;
    const lampara = new THREE.PointLight('#ffd9a8', 3, 6, 1.5); lampara.position.set(-0.6, 0.9, 0.2); this.cuarto.add(lampara);
    this.cuarto.add(new THREE.HemisphereLight('#bfb3a3', '#201a14', 0.7));
    this.mesa = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.75), new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 0.7 }));
    this.mesa.position.set(0, -0.02, -0.05); g.add(this.mesa);
    // en realidad mixta la luz del escritorio es neutra para que los objetos no se vean negros
    this.luzRM = new THREE.HemisphereLight('#ffffff', '#555555', 1.4); g.add(this.luzRM);

    this.#portatil(); this.#hoja(); this.#telefono(); this.#impresora(); this.#billetes(); this.#focoPrueba();
    this.estudio = new EstudioUI(this); this.estudio.visible = false;
    this.sesion = new SesionUI(this, this.estudio);
    this.manos = new Manos(this);
    // flecha que flota sobre lo siguiente que hay que tocar
    this.flecha = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 16), new THREE.MeshBasicMaterial({ color: '#ffd23b', toneMapped: false }));
    this.flecha.rotation.x = Math.PI; this.g.add(this.flecha);
  }

  #portatil() {
    const p = new THREE.Group(); p.position.set(0, 0, -0.08); this.g.add(p);
    const alu = new THREE.MeshStandardMaterial({ color: '#9ea3ab', roughness: 0.35, metalness: 0.8 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.28), alu); base.position.y = 0.007; p.add(base);
    const teclado = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.13), new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: 0.8 }));
    teclado.rotation.x = -Math.PI / 2; teclado.position.set(0, 0.0145, -0.03); p.add(teclado);
    const bisagra = new THREE.Group(); bisagra.position.set(0, 0.014, -0.14); bisagra.rotation.x = -0.28; p.add(bisagra);
    const tapa = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.27, 0.008), alu); tapa.position.set(0, 0.135, -0.004); bisagra.add(tapa);
    this.pantalla = this.toques.añadir(new Superficie({ ancho: 0.396, alto: 0.248, px: 1280, nombre: 'portatil' }));
    this.pantalla.malla.position.set(0, 0.135, 0.0005); bisagra.add(this.pantalla.malla);
    this.portatil = p;
  }

  #hoja() {
    const h = new THREE.Group(); h.position.set(-0.36, 0.012, 0.06); h.rotation.set(-Math.PI / 2 + 0.32, 0, 0.14); this.g.add(h); this.hojaG = h;
    const tabla = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.33, 0.008), new THREE.MeshStandardMaterial({ color: '#6e5136', roughness: 0.8 }));
    tabla.position.z = -0.005; h.add(tabla);
    const pinza = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.012), new THREE.MeshStandardMaterial({ color: '#c9ccd6', metalness: 1, roughness: 0.3 }));
    pinza.position.set(0, 0.155, 0.004); h.add(pinza);
    this.papel = this.toques.añadir(new Superficie({ ancho: 0.21, alto: 0.297, px: 840, nombre: 'hoja' }));
    this.papel.malla.position.z = 0.0005; h.add(this.papel.malla);
  }

  #telefono() {
    const t = new THREE.Group(); t.position.set(0.26, 0.008, 0.17); t.rotation.set(-Math.PI / 2 + 0.25, 0, -0.2); this.g.add(t); this.movilG = t;
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.162, 0.008), new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.4, metalness: 0.5 }));
    cuerpo.position.z = -0.004; t.add(cuerpo);
    this.movil = this.toques.añadir(new Superficie({ ancho: 0.072, alto: 0.152, px: 480, nombre: 'telefono' }));
    this.movil.malla.position.z = 0.0005; t.add(this.movil.malla);
  }

  #impresora() {
    const i = new THREE.Group(); i.position.set(0.56, 0, -0.34); i.rotation.y = -0.45; this.g.add(i);
    const plast = new THREE.MeshStandardMaterial({ color: '#e7e7ea', roughness: 0.5 });
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.26), plast); cuerpo.position.y = 0.065; i.add(cuerpo);
    const ranura = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.006, 0.02), new THREE.MeshBasicMaterial({ color: '#111' }));
    ranura.position.set(0, 0.1, 0.131); i.add(ranura);
    this.ledImpresora = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: '#3bff7a' }));
    this.ledImpresora.position.set(0.13, 0.131, 0.08); i.add(this.ledImpresora);
    this.impresora = i;
    this.salidaImpresora = new THREE.Vector3(0, 0.1, 0.13);
    this.hojasImpresas = [];
    this.impresion = null;
  }

  #billetes() {
    this.fajo = new THREE.Group(); this.fajo.position.set(-0.2, 0, 0.3); this.fajo.rotation.y = 0.3; this.g.add(this.fajo);
    const geo = new THREE.BoxGeometry(0.15, 0.0022, 0.072);
    const mat = new THREE.MeshStandardMaterial({ color: '#7fa86a', roughness: 0.8 });
    this.billetes = [];
    for (let k = 0; k < 60; k++) {
      const b = new THREE.Mesh(geo, mat);
      b.position.set((Math.random() - 0.5) * 0.006, 0.0011 + k * 0.0022, (Math.random() - 0.5) * 0.004);
      b.rotation.y = (Math.random() - 0.5) * 0.06;
      this.fajo.add(b); this.billetes.push(b);
    }
    const goma = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.002, 6, 24), new THREE.MeshStandardMaterial({ color: '#c0392b' }));
    goma.rotation.x = Math.PI / 2; goma.scale.set(1, 0.45, 1); this.fajo.add(goma); this.goma = goma;
  }

  #focoPrueba() {
    const f = new THREE.Group(); f.position.set(-0.5, 0, -0.32); this.g.add(f);
    const negro = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: 0.5, metalness: 0.6 });
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 20), negro); pie.position.y = 0.015; f.add(pie);
    const yugo = new THREE.Group(); yugo.position.y = 0.09; f.add(yugo);
    const cabeza = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.09, 16), negro); cabeza.rotation.x = Math.PI / 2; yugo.add(cabeza);
    this.lente = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshBasicMaterial({ color: '#222', toneMapped: false }));
    this.lente.position.z = 0.046; yugo.add(this.lente);              // el haz sale por +Z
    const geo = new THREE.ConeGeometry(0.5, 3, 24, 1, true); geo.translate(0, -1.5, 0); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) col.set([1, 1, 1, 0.45 * Math.pow(1 - pos.getZ(i) / 3, 1.8)], i * 4);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    this.haz = new THREE.Mesh(geo, aditivoMR(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })));
    this.haz.visible = false; yugo.add(this.haz);
    this.luzPrueba = new THREE.PointLight('#ffffff', 0, 4, 1.4); this.luzPrueba.position.set(0, 0.3, 0); f.add(this.luzPrueba);
    yugo.rotation.order = 'YXZ';                  // primero gira, luego cabecea
    this.yugo = yugo;
  }

  // ---------- estado ----------
  empezar(partida) {
    this.partida = partida; this.sesion?.parar(); this.manos?.soltarTodo();
    if (this.recuerdo) { this.recuerdo.removeFromParent(); this.recuerdo = null; this.hojasImpresas = this.hojasImpresas.filter(h => h.parent); }
    this.d = nuevasDecisiones(partida);
    this.pestana = 'tema';
    // tu tema: el de la noche anterior se queda para editarlo (las partidas viejas traen su capa del estudio)
    if (!partida.tema) { partida.tema = nuevoTema('techno', partida.estudio); delete partida.estudio; }
    partida.tema.listo = false; partida.tema.paso = 0;
    this.cierre = null;
    for (const h of this.hojasImpresas) if (!h.userData.colgado) h.removeFromParent();
    this.hojasImpresas = this.hojasImpresas.filter(h => h.userData.colgado);
    const n = partida.noche;
    this.mensajes = n === 1
      ? ['Te dejo la sala esta noche. Y el último tema lo pones tú: tu tema cierra la noche.', 'En el portátil, «Tu tema»: te dejo una plantilla y vas paso a paso. Batería, tus pistas (melodía, estribillo y tu voz) y la mezcla.', 'Luego imprime el cartel, pon precios en la hoja y prepara las luces.']
      : [comentarioTito(partida), `Esta semana tienes ${euros(partida.caja)} en caja. En la mesa de luces puedes pedir láser, CO2 y pantallas 360°.`, 'Tu tema de ayer sigue en el portátil. Mejóralo o haz otro: hoy cierra la noche grande.'];
    const ev = eventoDe(this.d);
    if (ev) this.mensajes.push('Una cosa más: ' + ev.texto.charAt(0).toLowerCase() + ev.texto.slice(1));
    this.repintar();
  }

  // para el estudio
  tic() { this.motor.tic?.(); }
  decir(m) { this.#decir(m); this.repintar(); }
  get dj() { return this.partida && this.d ? djDe(this.partida, this.d) : null; }
  tecla(code) {
    const m = /^Digit([1-6])$/.exec(code);
    if (m && this.pestana === 'tema' && this.sesion.conEstudio && !this.cierre) { this.estudio.tocar(+m[1] - 1); return true; }
    return false;
  }
  // avisos del asistente de tu tema
  temaListo() {
    this.d.dj = 'tu';
    this.#decir(this.d.impreso ? `«${this.partida.tema.titulo}» listo. Cuando quieras, abre puertas.` : `«${this.partida.tema.titulo}» listo. Ahora imprime el cartel.`);
    this.repintar();
  }
  temaCambiado() {
    if (this.d.dj === 'tu') { this.d.dj = null; this.#decir('Has tocado el tema: dale a «Tema listo» cuando acabes.'); }
    this.repintar();
  }
  tituloCambiado() {
    this.temaCambiado();
    if (this.d.impreso) { this.d.impreso = false; this.#decir('Le has cambiado el nombre: hay que imprimir otro cartel.'); }
  }

  repintar() {
    this.estudio.visible = this.pestana === 'tema' && this.sesion.conEstudio && !this.cierre;
    this.pantalla.pintar(c => this.#pintarPortatil(c));
    this.papel.pintar(c => this.#pintarHoja(c));
    this.movil.pintar(c => this.#pintarMovil(c));
    // el fajo adelgaza con lo que vas comprometiendo
    const queda = this.partida ? this.partida.caja - (this.cierre ? 0 : gastosPrevistos(this.partida, this.d)) : 0;
    const n = Math.max(0, Math.min(60, Math.round(queda / 100)));
    this.billetes.forEach((b, i) => { b.visible = i < n; });
    this.goma.position.y = Math.max(0.002, n * 0.0022 * 0.5); this.goma.visible = n > 0;
  }

  get puedeAbrir() {
    const d = this.d;
    return !!(d && d.dj && d.impreso && (!d.evento || d.evento.opcion) && gastosPrevistos(this.partida, d) <= this.partida.caja);
  }

  // ---------- portátil ----------
  #pintarPortatil(c) {
    const s = this.pantalla, W = s.W, H = s.H;
    c.fillStyle = '#0d0e14'; c.fillRect(0, 0, W, H);
    // pestañas
    const tabs = [['tema', 'Tu tema'], ['cartel', 'Cartel'], ['luces', 'Mesa de luces']];
    c.font = `600 36px ${SANS}`; c.textBaseline = 'middle';
    let x = 30;
    for (const [id, txt] of tabs) {
      const w = c.measureText(txt).width + 56;
      c.fillStyle = this.pestana === id ? '#eef0f5' : '#1c1e28'; rect(c, x, 18, w, 64, 10); c.fill();
      c.fillStyle = this.pestana === id ? '#0d0e14' : '#9aa1b2'; c.fillText(txt, x + 28, 51);
      if (this.#pasoPendiente() === id) { c.fillStyle = '#ffd23b'; c.beginPath(); c.arc(x + w - 8, 26, 11, 0, Math.PI * 2); c.fill(); }
      s.boton(x, 18, w, 64, () => { this.pestana = id; this.#tic(); this.repintar(); });
      x += w + 14;
    }
    c.fillStyle = '#9aa1b2'; c.font = `500 28px ${SANS}`; c.textAlign = 'right';
    c.fillText(this.partida.noche > 2 ? 'Fin del corte · Sala Cero' : `Noche ${this.partida.noche} · Sala Cero`, W - 30, 51); c.textAlign = 'left';
    c.fillStyle = '#1c1e28'; c.fillRect(0, 96, W, 2);
    if (this.cierre) { this.#pantallaAmanecer(c, s); return; }
    if (this.pestana === 'tema') this.sesion.pintar(c, s);
    else if (this.pestana === 'cartel') this.#pantallaCartel(c, s);
    else this.#pantallaLuces(c, s);
  }

  #pantallaCartel(c, s) {
    const dj = djDe(this.partida, this.d);
    if (!dj) {
      c.fillStyle = '#9aa1b2'; c.font = `500 40px ${SANS}`; c.textAlign = 'center';
      c.fillText('Primero termina tu tema (pestaña «Tu tema», botón «Tema listo»).', s.W / 2, s.H / 2); c.textAlign = 'left'; return;
    }
    const d = this.d, o = (d.estiloCartel ||= opcionesCartel()), libre = !d.impreso, tema = this.partida.tema?.titulo || '';
    if (!d.cartel) d.cartel = CARTELES[0].id;
    // vista previa grande a la izquierda
    const th = 560, tw = th / PROPORCION, px = 40, py = 104;
    dibujarCartel(c, d.cartel, dj, this.partida.noche, px, py, tw, th, o, tema);
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.strokeRect(px, py, tw, th);
    const k = cartelDe(d), enc = k.encaje[dj.estilo];
    c.textAlign = 'center'; c.fillStyle = enc > 1 ? '#7dffb0' : enc < 1 ? '#ff6b6b' : '#9aa1b2'; c.font = `600 26px ${SANS}`;
    c.fillText(enc > 1 ? `El diseño encaja con ${ESTILO_TXT[dj.estilo]}` : enc < 1 ? 'El diseño choca con el estilo' : 'Diseño neutro', px + tw / 2, py + th + 40);
    c.textAlign = 'left';
    // editor a la derecha
    const x0 = 480, ancho = s.W - 30 - x0;
    const fila = (titulo, y, lista, actual, elegir, nombre = e => e.nombre, color = '#ffd23b', muestra = null) => {
      c.fillStyle = '#9aa1b2'; c.font = `600 24px ${SANS}`; c.fillText(titulo, x0, y);
      const n = lista.length, w = (ancho - (n - 1) * 8) / n;
      lista.forEach((e, k) => {
        const x = x0 + k * (w + 8), on = actual === k;
        if (muestra?.(e)) {
          const g = c.createLinearGradient(x, 0, x + w, 0); muestra(e).forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
          c.fillStyle = g; rect(c, x, y + 12, w, 52, 10); c.fill();
          if (on) { c.strokeStyle = '#ffffff'; c.lineWidth = 5; rect(c, x, y + 12, w, 52, 10); c.stroke(); }
          c.fillStyle = '#0d0e14';
        } else {
          c.fillStyle = on ? color : '#232633'; rect(c, x, y + 12, w, 52, 10); c.fill();
          c.fillStyle = on ? '#0d0e14' : '#eef0f5';
        }
        c.font = `700 ${w < 120 ? 20 : 23}px ${SANS}`; c.textAlign = 'center'; c.fillText(nombre(e), x + w / 2, y + 46); c.textAlign = 'left';
        s.boton(x, y + 12, w, 52, () => { elegir(k); this.#tic(); this.repintar(); }, { activo: libre });
      });
    };
    fila('Diseño', 122, CARTELES, CARTELES.findIndex(x => x.id === d.cartel), k => { d.cartel = CARTELES[k].id; }, e => `${e.nombre} · ${euros(e.coste)}`, '#7dffb0');
    fila('Colores', 222, PALETAS_CARTEL, o.paleta, k => { o.paleta = k; }, e => e.nombre, '#ffd23b', e => e.cols);
    fila('Letra del nombre', 322, LETRAS_CARTEL, o.letra, k => { o.letra = k; });
    fila('Dibujo de fondo', 422, DIBUJOS_CARTEL, o.dibujo, k => { o.dibujo = k; });
    // frase: se pasa con flechas
    c.fillStyle = '#9aa1b2'; c.font = `600 24px ${SANS}`; c.fillText('Frase', x0, 522);
    const fr = FRASES_CARTEL[o.frase].replace('{tema}', tema.toUpperCase()) || '(sin frase)';
    this.#chip(c, s, x0, 534, 70, '◀', () => { if (libre) o.frase = (o.frase + FRASES_CARTEL.length - 1) % FRASES_CARTEL.length; });
    c.fillStyle = '#161821'; rect(c, x0 + 80, 534, ancho - 160, 52, 10); c.fill();
    c.fillStyle = '#eef0f5'; c.font = `700 22px ${SANS}`; c.textAlign = 'center'; c.fillText(fr, x0 + ancho / 2, 568); c.textAlign = 'left';
    this.#chip(c, s, x0 + ancho - 70, 534, 70, '▶', () => { if (libre) o.frase = (o.frase + 1) % FRASES_CARTEL.length; });
    // imprimir
    const bx = x0, by = s.H - 150, bw = ancho;
    c.fillStyle = d.impreso ? '#1f2a1f' : '#eef0f5'; rect(c, bx, by, bw, 64, 12); c.fill();
    c.fillStyle = d.impreso ? '#7dffb0' : '#0d0e14'; c.font = `700 30px ${SANS}`; c.textAlign = 'center';
    c.fillText(d.impreso ? 'Impreso ✓ · está en la impresora' : `Imprimir cartel (${euros(k.coste)})`, bx + bw / 2, by + 42);
    c.textAlign = 'left';
    s.boton(bx, by, bw, 64, () => this.#imprimirCartel(), { activo: libre });
    if (d.impreso) {
      this.#chip(c, s, bx, by + 76, bw, 'Hacer otro (el impreso se queda en la mesa)', () => { d.impreso = false; this.#decir('Cambia lo que quieras y vuelve a imprimir.'); });
    }
  }

  // mesa de luces: escenas a la izquierda (una por parte del tema) y el equipo; a la derecha, la escena elegida
  #pantallaLuces(c, s) {
    const parte = this.parteLuz ||= 'drop', e = this.programa[parte];
    // escenas
    c.fillStyle = '#9aa1b2'; c.font = `600 24px ${SANS}`; c.fillText('Escenas', 30, 122);
    PARTES.forEach(([id, nombre], r) => {
      const y = 134 + r * 62, on = id === parte, es = this.programa[id];
      c.fillStyle = on ? '#eef0f5' : '#1c1e28'; rect(c, 30, y, 230, 54, 10); c.fill();
      const g = c.createLinearGradient(34, 0, 84, 0); g.addColorStop(0, es.colores[0]); g.addColorStop(1, es.colores[1]);
      c.fillStyle = g; rect(c, 38, y + 9, 46, 36, 8); c.fill();
      c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `700 25px ${SANS}`; c.fillText(nombre, 96, y + 36);
      s.boton(30, y, 230, 54, () => { this.parteLuz = id; this.#tic(); this.repintar(); this.probar(id); });
    });
    // equipo: lo que tienes y lo que puedes añadir a la compra de esta noche
    c.fillStyle = '#9aa1b2'; c.font = `600 24px ${SANS}`; c.fillText('Equipo', 30, 540);
    EFECTOS.forEach((ef, k) => {
      const y = 552 + k * 58, tuyo = !!this.partida.inventario[ef.id], pedido = !!this.d.compras[ef.id];
      c.fillStyle = tuyo ? '#1f2a1f' : pedido ? '#ffd23b' : '#232633'; rect(c, 30, y, 230, 50, 10); c.fill();
      c.fillStyle = tuyo ? '#7dffb0' : pedido ? '#0d0e14' : '#eef0f5'; c.font = `700 20px ${SANS}`;
      const corto = { humo: 'Humo', laser: 'Láser', co2: 'CO2', pantallas: 'Pantallas 360°' }[ef.id] || ef.nombre;
      c.fillText(tuyo ? `✓ ${corto}` : pedido ? `✓ ${corto} · ${euros(ef.precio)}` : `${corto} · ${euros(ef.precio)}`, 42, y + 32);
      if (!tuyo) s.boton(30, y, 230, 50, () => { this.#pedir(ef.id, !pedido); this.repintar(); });
    });

    // escena elegida
    const x0 = 290, ancho = s.W - 30 - x0, nombre = PARTES.find(p => p[0] === parte)[1];
    c.fillStyle = '#eef0f5'; c.font = `800 34px ${SANS}`; c.fillText(nombre, x0, 124); const anchoNombre = c.measureText(nombre).width;
    const tip = { drop: 'Haces, estrobo y blackout antes: el golpe de luz', drop2: 'Todo dentro: es el momento grande', break: 'Calma: baño de color y sin estrobo', intro: 'Que la gente entre poco a poco', subida: 'Que suba la tensión', final: 'Se va apagando' }[parte];
    c.fillStyle = '#9aa1b2'; c.font = `italic 500 21px ${SANS}`; c.fillText(`El técnico: «${tip}»`, x0 + anchoNombre + 24, 122);
    this.#chip(c, s, s.W - 200, 92, 170, '▶ Probar', () => this.probar(parte));
    const fila = (titulo, y, opciones, actual, elegir, falta = () => null) => {
      c.fillStyle = '#9aa1b2'; c.font = `600 22px ${SANS}`; c.fillText(titulo, x0, y);
      const n = opciones.length, w = (ancho - (n - 1) * 8) / n;
      opciones.forEach(([id, txt], k) => {
        const x = x0 + k * (w + 8), on = actual === id, sin = falta(id);
        c.fillStyle = on ? '#eef0f5' : '#232633'; rect(c, x, y + 10, w, 50, 10); c.fill();
        c.fillStyle = on ? '#0d0e14' : sin ? '#7a8090' : '#eef0f5'; c.font = `700 22px ${SANS}`; c.textAlign = 'center';
        c.fillText(sin ? `${txt} +${euros(sin.precio)}` : txt, x + w / 2, y + 42); c.textAlign = 'left';
        s.boton(x, y + 10, w, 50, () => {
          // si eliges algo que no tienes, se añade a la compra de esta noche
          if (sin) this.#pedir(sin.id, true);
          elegir(id); this.#tic(); this.repintar(); this.probar(parte);
        });
      });
    };
    const sinEquipo = id => (this.#tiene(id) ? null : EFECTOS.find(x => x.id === id));
    // colores
    c.fillStyle = '#9aa1b2'; c.font = `600 22px ${SANS}`; c.fillText('Colores', x0, 168);
    const nw = (ancho - (PALETAS_LUZ.length - 1) * 8) / PALETAS_LUZ.length;
    PALETAS_LUZ.forEach((pl, k) => {
      const x = x0 + k * (nw + 8), on = e.colores[0] === pl[0] && e.colores[1] === pl[1];
      const g = c.createLinearGradient(x, 0, x + nw, 0); g.addColorStop(0, pl[0]); g.addColorStop(1, pl[1]);
      c.fillStyle = g; rect(c, x, 178, nw, 50, 10); c.fill();
      if (on) { c.strokeStyle = '#ffffff'; c.lineWidth = 5; rect(c, x, 178, nw, 50, 10); c.stroke(); }
      s.boton(x, 178, nw, 50, () => { e.colores = [...pl]; this.#tic(); this.repintar(); this.probar(parte); });
    });
    fila('Foco', 258, Object.entries(FOCOS), e.foco, v => { e.foco = v; }, id => (id === 'laser' ? sinEquipo('laser') : null));
    fila('Movimiento de las cabezas', 348, Object.entries(MOVIMIENTOS), e.mov || 'lento', v => { e.mov = v; });
    fila('Estrobo', 438, ESTROBOS.map((t, k) => [k, t]), nivelEstrobo(e.estrobo), v => { e.estrobo = v; });
    fila('Entrada', 528, Object.entries(ENTRADAS_LUZ), e.entrada, v => { e.entrada = v; });
    fila(this.#tiene('pantallas') ? 'Pantalla LED y paredes 360°' : 'Pantalla LED', 618, Object.entries(PANTALLAS), e.pantalla || 'barras', v => { e.pantalla = v; });
    fila('Efecto al entrar la parte', 708, Object.entries(EFECTOS_LUZ), e.efecto || 'nada', v => { e.efecto = v; }, id => (id === 'co2' || id === 'todo' ? sinEquipo('co2') : null));
  }

  // añade o quita un equipo de la compra de esta noche (se paga al abrir, igual que en la hoja)
  #pedir(id, si) {
    if (this.partida.inventario[id]) return;
    const ef = EFECTOS.find(x => x.id === id);
    if (si && !this.d.compras[id]) { this.d.compras[id] = true; this.#decir(`Apuntado en la hoja: ${ef.nombre} (${euros(ef.precio)}). ${ef.nota}.`); }
    else if (!si && this.d.compras[id]) { delete this.d.compras[id]; this.#decir(`Quitado de la compra: ${ef.nombre}.`); }
  }

  #chip(c, s, x, y, w, txt, accion, on = false) {
    c.fillStyle = on ? '#eef0f5' : '#232633'; rect(c, x, y, w, 52, 10); c.fill();
    c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `600 28px ${SANS}`; c.textAlign = 'center';
    c.fillText(txt, x + w / 2, y + 27); c.textAlign = 'left';
    s.boton(x, y - 4, w, 60, () => { accion(); this.#tic(); this.repintar(); });
  }

  #tiene(id) { return !!(this.partida.inventario[id] || this.d.compras[id]); }

  // ---------- hoja ----------
  #pintarHoja(c) {
    const s = this.papel, W = s.W, H = s.H, d = this.d, P = this.partida;
    c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(80,120,200,0.25)'; c.lineWidth = 2;
    for (let y = 150; y < H; y += 50) { c.beginPath(); c.moveTo(30, y); c.lineTo(W - 30, y); c.stroke(); }
    c.strokeStyle = 'rgba(220,60,60,0.35)'; c.beginPath(); c.moveTo(90, 0); c.lineTo(90, H); c.stroke();
    c.fillStyle = '#1e2a5a'; c.textBaseline = 'alphabetic';
    c.font = `700 52px ${LETRA_MANO}`; c.fillText(`Víspera · noche ${P.noche}`, 110, 100);
    let y = 185;
    const linea = (titulo, opciones, actual, elegir, fmt = v => v) => {
      c.fillStyle = '#1e2a5a'; c.font = `600 34px ${LETRA_MANO}`; c.fillText(titulo, 110, y);
      let x = 110; y += 50;
      opciones.forEach((o, i) => {
        const txt = fmt(o, i), on = actual(o, i);
        c.font = `500 32px ${LETRA_MANO}`;
        const w = c.measureText(txt).width + 56;
        c.strokeStyle = '#1e2a5a'; c.lineWidth = 3; c.strokeRect(x, y - 28, 30, 30);
        if (on) { c.strokeStyle = '#c0392b'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 4, y - 14); c.lineTo(x + 13, y - 2); c.lineTo(x + 34, y - 36); c.stroke(); }
        c.fillStyle = '#1e2a5a'; c.fillText(txt, x + 42, y);
        s.boton(x - 6, y - 44, w + 6, 58, () => { elegir(o, i); this.#boli(); this.repintar(); });
        x += w + 18;
      });
      y += 60;
    };
    linea('Entrada', ENTRADAS, v => d.entrada === v, v => { d.entrada = v; }, v => `${v} €`);
    linea('Copa', COPAS, v => d.copa === v, v => { d.copa = v; }, v => `${v} €`);
    linea('Promoción en redes', PROMOS, (v, i) => d.promo === i, (v, i) => { d.promo = i; }, v => v.coste ? `${v.coste} €` : 'nada');
    c.fillStyle = '#1e2a5a'; c.font = `600 34px ${LETRA_MANO}`; c.fillText('Extra', 110, y); y += 50;
    EXTRAS.forEach(e => {
      const on = d.extra === e.id;
      c.strokeStyle = '#1e2a5a'; c.lineWidth = 3; c.strokeRect(110, y - 28, 30, 30);
      if (on) { c.strokeStyle = '#c0392b'; c.lineWidth = 5; c.beginPath(); c.moveTo(114, y - 14); c.lineTo(123, y - 2); c.lineTo(144, y - 36); c.stroke(); }
      c.fillStyle = '#1e2a5a'; c.font = `500 30px ${LETRA_MANO}`;
      c.fillText(e.nombre + (e.id === 'agua' ? ' (60 €)' : e.id === 'chupito' ? ' (1 €/persona)' : ''), 152, y);
      s.boton(104, y - 44, W - 160, 56, () => { d.extra = e.id; this.#boli(); this.repintar(); });
      y += 52;
    });
    y += 12;
    const disponibles = EFECTOS.filter(e => e.nivel <= P.nivel && !P.inventario[e.id]);
    c.fillStyle = '#1e2a5a'; c.font = `600 34px ${LETRA_MANO}`; c.fillText('Comprar', 110, y); y += 50;
    if (!disponibles.length) { c.font = `500 30px ${LETRA_MANO}`; c.fillText('(nada nuevo este nivel)', 152, y); y += 52; }
    disponibles.forEach(e => {
      const on = !!d.compras[e.id];
      c.strokeStyle = '#1e2a5a'; c.lineWidth = 3; c.strokeRect(110, y - 28, 30, 30);
      if (on) { c.strokeStyle = '#c0392b'; c.lineWidth = 5; c.beginPath(); c.moveTo(114, y - 14); c.lineTo(123, y - 2); c.lineTo(144, y - 36); c.stroke(); }
      c.fillStyle = '#1e2a5a'; c.font = `500 30px ${LETRA_MANO}`; c.fillText(`${e.nombre} (${euros(e.precio)})`, 152, y);
      s.boton(104, y - 44, W - 160, 56, () => { if (on) delete d.compras[e.id]; else d.compras[e.id] = true; this.#boli(); this.repintar(); });
      y += 52;
    });
    // cuentas al pie
    const gastos = gastosPrevistos(P, d), queda = P.caja - gastos;
    c.strokeStyle = '#1e2a5a'; c.lineWidth = 2; c.beginPath(); c.moveTo(110, H - 150); c.lineTo(W - 60, H - 150); c.stroke();
    c.fillStyle = '#1e2a5a'; c.font = `600 32px ${LETRA_MANO}`;
    c.fillText(`En caja ${euros(P.caja)}   ·   gastos ${euros(gastos)}`, 110, H - 102);
    c.fillStyle = queda < 0 ? '#c0392b' : '#1e7a3a'; c.font = `700 38px ${LETRA_MANO}`;
    c.fillText(queda < 0 ? `¡Faltan ${euros(-queda)}!` : `Quedan ${euros(queda)}`, 110, H - 50);
  }

  // ---------- teléfono ----------
  #pintarMovil(c) {
    const s = this.movil, W = s.W, H = s.H;
    c.fillStyle = '#0b141a'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#1f2c34'; c.fillRect(0, 0, W, 90);
    c.fillStyle = '#e9edef'; c.font = `700 34px ${SANS}`; c.fillText('Tito · Sala Cero', 30, 58);
    let y = 120;
    c.font = `500 26px ${SANS}`;
    const ev = !this.cierre && eventoDe(this.d), pendiente = ev && !this.d.evento.opcion;
    const tope = this.cierre ? H - 170 : pendiente ? H - 545 : H - 340;
    // los mensajes más nuevos abajo; si no caben, se ven los últimos
    const bloques = this.mensajes.map(m => partir(c, m, W - 110));
    let total = 0, desde = bloques.length;
    while (desde > 0 && total + bloques[desde - 1].length * 34 + 40 < tope - 120) { desde--; total += bloques[desde].length * 34 + 40; }
    for (const m of this.mensajes.slice(desde)) {
      const lineas = partir(c, m, W - 110);
      const h = lineas.length * 34 + 26;
      c.fillStyle = '#202c33'; rect(c, 24, y, W - 70, h, 14); c.fill();
      c.fillStyle = '#e9edef'; lineas.forEach((l, i) => c.fillText(l, 42, y + 38 + i * 34));
      y += h + 14;
    }
    // botón principal
    const bx = 24, by = H - 150, bw = W - 48, bh = 120;
    if (this.cierre) {
      c.fillStyle = '#25d366'; rect(c, bx, by, bw, bh, 20); c.fill();
      c.fillStyle = '#062b14'; c.font = `800 34px ${SANS}`; c.textAlign = 'center';
      c.fillText(this.partida.noche > 2 ? 'Volver a empezar' : `Víspera de la noche ${this.partida.noche}`, W / 2, by + 70); c.textAlign = 'left';
      s.boton(bx, by, bw, bh, () => { this.#tic(); this.alSiguiente?.(); });
      return;
    }
    const ok = this.puedeAbrir;
    // lista de pasos
    // imprevisto: dos respuestas
    if (pendiente) {
      ['a', 'b'].forEach((k, i) => {
        const x = 24 + i * ((W - 60) / 2 + 12), w = (W - 60) / 2, y = H - 525, h = 150;
        c.fillStyle = '#005c4b'; rect(c, x, y, w, h, 16); c.fill();
        c.fillStyle = '#e9edef'; c.font = `600 25px ${SANS}`;
        partir(c, ev[k].texto, w - 30).slice(0, 4).forEach((l, j) => c.fillText(l, x + 16, y + 40 + j * 32));
        s.boton(x, y, w, h, () => {
          this.d.evento.opcion = k; this.#tic();
          this.mensajes.push(`Tú: ${ev[k].texto}`); this.#decir(ev[k].nota + '.');
          this.repintar();
        });
      });
    }
    const pasos = [[!!this.d.dj, 'Tu tema listo'], [!!this.d.impreso, 'Cartel impreso'],
      ...(ev ? [[!!this.d.evento.opcion, 'Imprevisto resuelto']] : []),
      [gastosPrevistos(this.partida, this.d) <= this.partida.caja, 'Las cuentas cuadran']];
    c.font = `600 28px ${SANS}`;
    pasos.forEach(([hecho, txt], i) => {
      const y = H - 310 + i * 40;
      c.fillStyle = hecho ? '#25d366' : '#8696a0'; c.fillText(hecho ? '✓' : '○', 34, y); c.fillText(txt, 74, y);
    });
    c.fillStyle = ok ? '#25d366' : '#2a3942'; rect(c, bx, by, bw, bh, 20); c.fill();
    c.fillStyle = ok ? '#062b14' : '#8696a0'; c.font = `800 40px ${SANS}`; c.textAlign = 'center';
    c.fillText('ABRIR PUERTAS', W / 2, by + 58);
    if (!ok) {
      const falta = !this.d.dj ? 'Falta terminar tu tema' : !this.d.impreso ? 'Falta imprimir el cartel' : pendiente ? 'Contesta a Tito' : 'No llega el dinero';
      c.font = `500 24px ${SANS}`; c.fillText(falta, W / 2, by + 96);
    }
    c.textAlign = 'left';
    s.boton(bx, by, bw, bh, () => { this.#tic(); this.estudio.parar(); this.sesion.parar(); this.alAbrir?.(this.d, this.programa); }, { activo: ok });
  }

  #decir(m) { this.mensajes.push(m); this.motor.tic?.(1400); }
  #tic() { this.motor.tic?.(); }
  #boli() { this.motor.boli?.(); }

  // ---------- impresora ----------
  #imprimirCartel() {
    const k = cartelDe(this.d), dj = djDe(this.partida, this.d);
    if (!k || !dj) return;
    this.d.impreso = true;
    const tex = new THREE.CanvasTexture(lienzoCartel(k.id, dj, this.partida.noche, this.d.estiloCartel, this.partida.tema?.titulo)); tex.colorSpace = THREE.SRGBColorSpace;
    const ancho = 0.21, alto = ancho * PROPORCION;
    this.#imprimir(new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide })), alto);
    this.cartelTextura = tex;
    this.#decir('Buen cartel. Cógelo y pégalo donde quieras (botón de agarre).');
    this.repintar();
  }

  imprimirTicket(cierre) {
    const s = new Superficie({ ancho: 0.08, alto: 0.3, px: 400, nombre: 'ticket' });
    s.pintar(c => pintarTicket(c, s, cierre, this.partida));
    s.malla.material = new THREE.MeshStandardMaterial({ map: s.tex, roughness: 0.9, side: THREE.DoubleSide });
    this.#imprimir(s.malla, 0.3);
  }

  #imprimir(malla, largo) {
    // la hoja sale de la ranura hacia el jugador, tumbada sobre la bandeja
    malla.rotation.x = -Math.PI / 2 + 0.25;
    malla.userData.agarrable = true;
    this.impresora.add(malla);
    this.hojasImpresas.push(malla);
    this.impresion = { malla, t: 0, dur: 2.6, largo };
    this.motor.impresora?.(2.6);
  }

  // ---------- foco de prueba ----------
  probar(parte) { this.prueba = { escena: this.programa[parte], t: 0, dur: 3.2 }; }

  // ---------- agarrar papeles (botón de agarre) ----------
  agarrar(mando) {
    if (this.manos.agarrar(mando)) return;            // ratón, teléfono u hoja
    const p = mando.getWorldPosition(new THREE.Vector3());
    let mejor = null, dmin = 0.18;
    for (const h of this.hojasImpresas) {
      if (this.impresion?.malla === h) continue;
      const d = h.getWorldPosition(new THREE.Vector3()).distanceTo(p);
      if (d < dmin) { dmin = d; mejor = h; }
    }
    const micro = this.estudio.microG;
    if (!mejor && micro.getWorldPosition(new THREE.Vector3()).setY(micro.getWorldPosition(new THREE.Vector3()).y + 0.12).distanceTo(p) < 0.15) mejor = micro;
    if (mejor) { mando.attach(mejor); this.agarres.set(mando, mejor); this.#tic(); }
  }
  soltar(mando) {
    if (this.manos.soltar(mando)) return;
    const h = this.agarres.get(mando); if (!h) return;
    this.agarres.delete(mando);
    // el micro vuelve a su sitio en la mesa
    if (h === this.estudio.microG) { this.g.add(h); h.position.copy(this.estudio.microCasa.pos); h.rotation.copy(this.estudio.microCasa.rot); return; }
    this.g.attach(h); h.userData.colgado = true;
  }

  // ---------- por fotograma ----------
  // qué falta: 'tema' (tu tema), 'cartel' (imprimir), 'telefono' (abrir o seguir)
  #pasoPendiente() {
    if (!this.partida || this.cierre) return this.cierre ? 'telefono' : null;
    if (!this.d.dj) return 'tema';
    if (!this.d.impreso) return 'cartel';
    return 'telefono';
  }

  paso(dt, puntas, camara = null) {
    this.toques.paso(puntas, dt);
    if (camara) this.manos.paso(dt, camara);
    this.estudio.paso();
    this.sesion.pasoAudio();
    this.estudio.pasoMicro(this.tLuz || 0);
    this.reloj = (this.reloj || 0) + dt;
    const pend = this.#pasoPendiente();
    this.flecha.visible = !!pend && !this.impresion;
    if (this.flecha.visible) {
      const sobre = pend === 'telefono' ? this.movil.malla : this.pantalla.malla;
      const w = sobre.getWorldPosition(new THREE.Vector3()); this.g.worldToLocal(w);
      this.flecha.position.set(w.x, w.y + (pend === 'telefono' ? 0.075 : 0.19) + 0.015 * Math.sin(this.reloj * 4), w.z);
      this.flecha.rotation.y = this.reloj * 2;
    }
    if (this.recuerdo) {
      this.tiempo = (this.tiempo || 0) + dt;
      const k = 0.5 + 0.5 * Math.sin(this.tiempo * 2.2);
      this.matTrozo.emissiveIntensity = 0.35 + 0.6 * k; this.luzTrozo.intensity = 0.3 + 0.6 * k;
    }
    if (this.impresion) {
      const im = this.impresion; im.t += dt;
      const k = Math.min(1, im.t / im.dur);
      // sale de la ranura y cae sobre la bandeja
      im.malla.position.set(0, 0.1 - 0.085 * k * k, 0.13 + im.largo * 0.5 * k);
      im.malla.rotation.x = -Math.PI / 2 + 0.45 * (1 - k) + 0.02;
      this.ledImpresora.material.color.set(Math.floor(im.t * 6) % 2 ? '#ffb02b' : '#3bff7a');
      if (k >= 1) { this.impresion = null; this.ledImpresora.material.color.set('#3bff7a'); }
    }
    this.#luces(dt);
  }

  // ---------- luz: foco de prueba, llamada de la noche, amanecer y brillos ----------
  // la luz de la víspera sale por dos caminos: luces three.js para los objetos virtuales
  // y LuzMR (receptores) para tus paredes, suelo y mesa reales
  #luces(dt) {
    const L = this.luz; L?.limpiar();
    this.tLuz = (this.tLuz || 0) + dt;
    let escena = null, t = 0, k = 1, estrobo = 0, gobo = 0, angulo = 0.3, giro = 0;
    const pr = this.prueba;
    if (this.fiesta) {
      // la noche llama: el foco se vuelve loco al tempo y la habitación parpadea
      const f = this.fiesta; f.t += dt;
      const beat = 60 / 128, b = Math.floor(f.t / beat), fase = (f.t / beat) % 1;
      escena = { colores: b % 2 ? ['#ff2bd6', '#2b4cff'] : ['#2bfff0', '#7a2bff'], foco: b % 4 < 2 ? 'beam' : 'laser', estrobo: true, entrada: 'corte' };
      t = f.t; estrobo = fase < 0.1 ? 1 : 0; k = Math.min(1, f.t / 0.3);
      giro = f.t * 3; gobo = escena.foco === 'laser' ? 3 : 1 + (b % 2); angulo = escena.foco === 'laser' ? 0.6 : 0.22;
      this.yugo.rotation.set(-0.25 + 0.3 * Math.sin(f.t * 5), Math.PI + 1.1 * Math.sin(f.t * 3.3), 0);
    } else if (pr) {
      pr.t += dt; escena = pr.escena; t = pr.t;
      const fase = (pr.t * 2.1) % 1;
      k = escena.entrada === 'fade' ? Math.min(1, pr.t / 0.8) : 1;
      if (escena.entrada === 'blackout' && pr.t < 0.35) k = 0;
      estrobo = escena.estrobo && fase < 0.12 ? 1 : 0;
      gobo = escena.foco === 'wash' ? 0 : escena.foco === 'laser' ? 3 : 1;
      angulo = escena.foco === 'wash' ? 0.5 : escena.foco === 'laser' ? 0.55 : 0.2;
      giro = pr.t * (escena.foco === 'wash' ? 0.3 : 1.2);
      // apunta a la pared que tienes delante (detrás de la mesa), barriendo
      this.yugo.rotation.set(-0.22 + 0.15 * Math.sin(pr.t * (escena.foco === 'wash' ? 0.8 : 2)), Math.PI + 0.7 * Math.sin(pr.t * 1.3), 0);
      if (pr.t > pr.dur) { this.prueba = null; escena = null; }
    }
    if (escena) {
      const a = new THREE.Color(escena.colores[0]), b = new THREE.Color(escena.colores[1]);
      const col = a.clone().lerp(b, 0.5 + 0.5 * Math.sin(t * 3));
      const fuerza = escena.foco === 'wash' ? 0.35 : 1;
      this.haz.visible = escena.foco !== 'laser';
      this.haz.material.color.copy(col).multiplyScalar(k * fuerza + estrobo);
      this.lente.material.color.copy(col).multiplyScalar(0.4 + k + estrobo);
      // la luz three.js solo para los objetos virtuales (las superficies las pinta LuzMR)
      this.luzPrueba.color.copy(col); this.luzPrueba.intensity = (k * (escena.foco === 'wash' ? 2 : 0.8) + estrobo * 3);
      if (L) {
        const pos = this.lente.getWorldPosition(new THREE.Vector3());
        const dir = new THREE.Vector3(0, 0, 1).transformDirection(this.yugo.matrixWorld);
        const intensidad = escena.foco === 'wash' ? 1.3 : escena.foco === 'laser' ? 1.6 : 3;
        L.foco(pos, dir, col.clone().multiplyScalar(k * intensidad), angulo, gobo, giro);
        if (estrobo) L.flash(new THREE.Color(1, 1, 1).multiplyScalar(this.fiesta ? 0.35 : 0.22));
      }
    } else {
      this.haz.visible = false; this.luzPrueba.intensity = 0; this.lente.material.color.set('#222');
    }
    if (!L) return;
    // pantalla del portátil: un brillo frío sobre la mesa
    L.punto(0, this.pantalla.malla.getWorldPosition(new THREE.Vector3()), new THREE.Color(0.22, 0.27, 0.4), 0.3);
    // el trozo de techo late sobre la mesa
    if (this.recuerdo) {
      const pulso = 0.5 + 0.5 * Math.sin(this.tLuz * 2.2);
      L.punto(1, this.luzTrozo.getWorldPosition(new THREE.Vector3()), this.luzTrozo.color.clone().multiplyScalar(0.25 + 0.5 * pulso), 0.22);
    }
    // amanecer: luz cálida por la «ventana» que se apaga despacio
    if (this.cierre) {
      this.tAmanecer = (this.tAmanecer || 0) + dt;
      const kk = Math.max(0.05, 0.42 * Math.exp(-this.tAmanecer / 7));
      const lado = new THREE.Vector3(1, -0.25, 0.3).applyQuaternion(this.g.getWorldQuaternion(new THREE.Quaternion()));
      L.tinte(new THREE.Color(1, 0.55, 0.3).multiplyScalar(kk), lado);
    }
  }

  // tras la noche: Tito comenta y la impresora saca el ticket de caja
  // ---------- amanecer: «Buenos días» o, tras la noche 2, el final del corte ----------
  #pantallaAmanecer(c, s) {
    const W = s.W, k = this.cierre, p = this.partida, final = p.noche > 2, t = p.tema;
    const centro = (txt, y, font, color) => { c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.fillText(txt, W / 2, y); c.textAlign = 'left'; };
    const boton = (x, y, w, h, txt, on, accion, color) => {
      c.fillStyle = on ? color : '#232633'; rect(c, x, y, w, h, 12); c.fill();
      c.fillStyle = on ? '#0d0e14' : '#eef0f5'; c.font = `700 28px ${SANS}`; c.textAlign = 'center'; c.fillText(txt, x + w / 2, y + h / 2 + 10); c.textAlign = 'left';
      s.boton(x, y, w, h, () => { this.#tic(); accion(); this.repintar(); });
    };
    let y;
    if (!final) {
      centro('Buenos días', 200, `700 52px ${SANS}`, '#eef0f5');
      centro(`Anoche: ${k.asistencia} personas · ${euros(k.beneficio)} de ${k.beneficio >= 0 ? 'beneficio' : 'pérdida'}`, 270, `500 34px ${SANS}`, '#9aa1b2');
      if (k.temas?.length) centro(k.temas.map(x => `«${x.titulo}» ${'★'.repeat(x.estrellas)}${'☆'.repeat(3 - x.estrellas)}`).join('   '), 325, `600 30px ${SANS}`, '#ffd23b');
      centro('El ticket está en la impresora. Cuando quieras, sigue desde el teléfono.', 380, `500 28px ${SANS}`, '#9aa1b2');
      y = 440;
    } else {
      centro('Fin del corte · Sala Cero v0', 165, `800 46px ${SANS}`, '#eef0f5');
      const h = p.historial || [];
      h.slice(-2).forEach((n, i) => {
        const estrellas = (n.temas || []).map(x => '★'.repeat(x.estrellas) + '☆'.repeat(3 - x.estrellas)).join(' ');
        centro(`Noche ${n.noche}: ${n.asistencia} personas · ${euros(n.beneficio)} · ${estrellas}`, 225 + i * 44, `500 30px ${SANS}`, '#cfd3dc');
      });
      centro(`Caja final ${euros(p.caja)} (empezaste con 1.500 €)`, 330, `700 32px ${SANS}`, p.caja >= 1500 ? '#7dffb0' : '#ff8a8a');
      const techo = this.climaxFinal ? (this.climaxFinal.entera ? 'Se llevó el techo entero.' : 'Abrió un agujero en el techo.') : '';
      centro(`Tu tema: «${t.titulo}» · ${t.bpm} BPM. ${techo}`, 378, `500 28px ${SANS}`, '#9aa1b2');
      y = 410;
    }
    // tu tema: escucharlo y llevártelo
    const sonando = this.sesion.sonando;
    boton(W / 2 - 430, y, 410, 70, sonando ? '■ Parar' : `▶ Escuchar «${t.titulo}»`, sonando, () => (sonando ? this.sesion.parar() : this.sesion.escuchar()), '#7dffb0');
    const ex = this.exportando;
    boton(W / 2 + 20, y, 410, 70, ex === 'trabajando' ? `Preparando… ${this.progreso || 0} %` : '⬇ Descargar WAV', ex === 'trabajando', () => this.#exportar(), '#3bd1ff');
    if (typeof ex === 'string' && ex !== 'trabajando') centro(ex, y + 110, `500 24px ${SANS}`, '#9aa1b2');
    if (final) {
      centro('Gracias por jugar el corte. La noche 3 (la nave) llegará en la siguiente versión.', y + 160, `500 26px ${SANS}`, '#9aa1b2');
      centro('Desde el teléfono puedes empezar otra partida: tu tema se queda.', y + 200, `500 26px ${SANS}`, '#9aa1b2');
    }
  }
  // al volver a entrar con el corte ya jugado: directamente la pantalla final
  finDelCorte() {
    this.cierre = this.partida.historial?.at(-1) || { asistencia: 0, beneficio: 0 };
    this.climaxFinal = null; this.exportando = null;
    this.repintar();
  }
  async #exportar() {
    if (this.exportando === 'trabajando') return;
    this.exportando = 'trabajando'; this.progreso = 0; this.repintar();
    try {
      let ultimo = 0;
      const bytes = await descargarTema(temaPropio(this.partida.tema), this.motor, f => {
        const pc = Math.floor(f * 100); if (pc >= ultimo + 5) { ultimo = pc; this.progreso = pc; this.repintar(); }
      });
      this.exportando = `Descargado: ${(bytes / 1048576).toFixed(1)} MB en tu carpeta de descargas.`;
    } catch (e) { console.error(e); this.exportando = 'No se pudo exportar el tema.'; }
    this.repintar();
  }

  // conecta los receptores de luz (paredes y mesa del cuarto virtual)
  conectarLuz(luz) { this.luz = luz; luz.receptorDe(this.paredes, 0.996); luz.receptorDe(this.mesa, 1.006); }

  amanecer(partida, cierre, climax = null) {
    this.partida = partida; this.cierre = cierre; this.tAmanecer = 0; this.fiesta = null; this.exportando = null;
    this.climaxFinal = climax;
    // al final del corte, tu tema suena de fondo cuando el ticket ya ha salido
    if (partida.noche > 2) setTimeout(() => { if (this.cierre === cierre && !this.sesion.sonando) { this.sesion.escuchar(); this.repintar(); } }, 3500);
    if (climax) this.#recuerdo(climax);
    for (const h of this.hojasImpresas) if (!h.userData.colgado) h.removeFromParent();
    this.hojasImpresas = this.hojasImpresas.filter(h => h.userData.colgado);
    this.mensajes = [comentarioCierre(cierre), `Caja: ${euros(partida.caja)}. Te dejo el ticket en la impresora.`];
    if (partida.noche > 2) {
      this.mensajes.push(climax?.entera ? '¿Pero qué fue ESO? Se ha llevado el techo entero.' : '¿Has visto lo que asomaba por el techo?');
      this.mensajes.push('He alquilado una nave. La noche 3 va a ser otra cosa. (Fin del corte de prueba.)');
    }
    this.imprimirTicket(cierre);
    this.repintar();
  }

  clic(ray) { return this.toques.clic(ray); }

  // lo que te llevas de la noche 2: un trozo de techo que aún brilla y el cartel de la noche 3, con candado
  #recuerdo(climax) {
    const r = new THREE.Group(); this.g.add(r); this.recuerdo = r;
    const geo = new THREE.DodecahedronGeometry(0.07, 1);
    const pos = geo.attributes.position;
    // deformar según la posición (no el índice) para que las caras sigan unidas
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = 1 + 0.22 * Math.sin(x * 60 + z * 35) * Math.cos(z * 50 - y * 20);
      pos.setXYZ(i, x * k * 1.3, y * 0.45, z * k);
    }
    geo.computeVertexNormals();
    this.matTrozo = new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.9, emissive: new THREE.Color(climax.entera ? '#2bd9ff' : '#ff2bd6'), emissiveIntensity: 0.6 });
    const trozo = new THREE.Mesh(geo, this.matTrozo); trozo.position.set(0.33, 0.03, -0.02); trozo.rotation.y = 0.7; r.add(trozo);
    trozo.userData.agarrable = true; this.hojasImpresas.push(trozo); trozo.userData.colgado = true;
    this.luzTrozo = new THREE.PointLight(climax.entera ? '#2bd9ff' : '#ff2bd6', 0.6, 1.2, 1.6); this.luzTrozo.position.set(0.33, 0.09, -0.02); r.add(this.luzTrozo);
    // cartel de la noche 3
    const l = document.createElement('canvas'); l.width = 600; l.height = 848; const c = l.getContext('2d');
    c.fillStyle = '#0a0a0e'; c.fillRect(0, 0, 600, 848);
    c.strokeStyle = '#2bd9ff'; c.lineWidth = 4; c.strokeRect(30, 30, 540, 788);
    c.fillStyle = '#eef0f5'; c.textAlign = 'center'; c.font = '800 70px system-ui, sans-serif'; c.fillText('NOCHE 3', 300, 260);
    c.font = '700 46px system-ui, sans-serif'; c.fillStyle = '#2bd9ff'; c.fillText('LA NAVE', 300, 330);
    c.fillStyle = '#9aa1b2'; c.font = '600 30px system-ui, sans-serif'; c.fillText('PRÓXIMAMENTE', 300, 700);
    const tex = new THREE.CanvasTexture(l); tex.colorSpace = THREE.SRGBColorSpace;
    const cartel = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.212), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    cartel.rotation.x = -Math.PI / 2; cartel.rotation.z = 0.2; cartel.position.set(-0.3, 0.002, -0.22); r.add(cartel);
    const metal = new THREE.MeshStandardMaterial({ color: '#c9a640', metalness: 1, roughness: 0.3 });
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.014, 0.038), metal); cuerpo.position.set(-0.3, 0.009, -0.21); r.add(cuerpo);
    const arco = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 8, 16, Math.PI), new THREE.MeshStandardMaterial({ color: '#c9ccd6', metalness: 1, roughness: 0.25 }));
    arco.rotation.x = -Math.PI / 2; arco.position.set(-0.3, 0.012, -0.229); r.add(arco);
  }
}

function partir(c, texto, ancho) {
  const out = []; let l = '';
  for (const p of texto.split(' ')) { const t = l ? l + ' ' + p : p; if (c.measureText(t).width > ancho && l) { out.push(l); l = p; } else l = t; }
  if (l) out.push(l); return out;
}

function comentarioTito(partida) {
  const u = partida.historial[partida.historial.length - 1];
  if (!u) return 'Vamos allá.';
  if (u.asistencia >= 140) return `La semana pasada se llenó (${u.asistencia} personas). La gente aún habla de ello.`;
  if (u.asistencia < 70) return `La semana pasada vinieron ${u.asistencia}. Hay que darle una vuelta al cartel o al precio.`;
  return `La semana pasada vinieron ${u.asistencia}. No está mal, pero se puede llenar.`;
}
function comentarioCierre(c) {
  if (c.beneficio > 1500 && c.precision > 0.8) return 'Qué nochón. Así se hace.';
  if (c.beneficio > 0) return `Cerramos en positivo: ${euros(c.beneficio)}.`;
  return `Hemos perdido ${euros(-c.beneficio)}. Toca ajustar.`;
}

function pintarTicket(c, s, cierre, partida) {
  const W = s.W, H = s.H;
  c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#222'; c.textAlign = 'center';
  c.font = '700 30px "Courier New", monospace'; c.fillText('SALA CERO', W / 2, 50);
  c.font = '500 20px "Courier New", monospace'; c.fillText(`Caja de la noche ${partida.noche - 1}`, W / 2, 80);
  c.fillText('--------------------------', W / 2, 106);
  c.textAlign = 'left'; let y = 140;
  c.font = '500 19px "Courier New", monospace';
  for (const l of cierre.lineas) {
    const t = l.t.length > 22 ? l.t.slice(0, 21) + '.' : l.t;
    c.fillText(t, 18, y); c.textAlign = 'right'; c.fillText(euros(l.v), W - 18, y); c.textAlign = 'left'; y += 30;
  }
  c.textAlign = 'center'; c.fillText('--------------------------', W / 2, y); y += 36;
  c.font = '700 26px "Courier New", monospace';
  c.fillText(`${cierre.beneficio >= 0 ? 'BENEFICIO' : 'PÉRDIDA'} ${euros(cierre.beneficio)}`, W / 2, y); y += 44;
  c.font = '500 19px "Courier New", monospace';
  c.fillText(`Público ${cierre.asistencia} / 150`, W / 2, y); y += 28;
  c.fillText(`Batería ${Math.round(cierre.precision * 100)} %  Luces ${Math.round(cierre.luces * 100)} %`, W / 2, y); y += 28;
  c.fillText(`Energía media ${Math.round(cierre.energiaMedia * 100)} %`, W / 2, y); y += 28;
  const flecha = cierre.repDespues >= cierre.repAntes ? '▲' : '▼';
  c.fillText(`Reputación ${cierre.repAntes.toFixed(2)} ${flecha} ${cierre.repDespues.toFixed(2)}`, W / 2, y); y += 40;
  c.fillText(`EN CAJA ${euros(partida.caja)}`, W / 2, y); y += 44;
  if (cierre.temas?.length) {
    c.fillText('--------------------------', W / 2, y); y += 32;
    c.fillText(`Batería · ${cierre.dificultad}`, W / 2, y); y += 30;
    c.textAlign = 'left';
    for (const t of cierre.temas) {
      const tit = t.titulo.length > 12 ? t.titulo.slice(0, 11) + '.' : t.titulo;
      c.fillText(`${tit}${t.nuevo ? ' *' : ''}`, 18, y); c.textAlign = 'right';
      c.fillText('★'.repeat(t.estrellas) + '☆'.repeat(3 - t.estrellas), W - 18, y); c.textAlign = 'left'; y += 28;
    }
    c.textAlign = 'center';
    if (cierre.temas.some(t => t.nuevo)) { c.font = '500 15px "Courier New", monospace'; c.fillText('* récord personal', W / 2, y + 4); }
  }
  c.font = '500 16px "Courier New", monospace'; c.fillText('Gracias por su visita', W / 2, H - 30);
}
