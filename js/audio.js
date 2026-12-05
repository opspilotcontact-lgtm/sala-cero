import { cargarMuestra, alReves } from './micro.js';
// Motor de audio: un solo reloj (AudioContext) para la base, la batería y las luces.
// La batería suena con muestras reales si existen en assets/bateria/<pieza>.(ogg|wav|mp3);
// si no, con voces sintetizadas (respaldo). La base (sin batería) se genera aquí mismo.

const PIEZAS = ['bombo', 'caja', 'charles', 'charlesAbierto', 'tom1', 'tom2', 'crash', 'ride'];

export class Motor {
  constructor() { this.ctx = null; this.muestras = {}; }

  // tiene que llamarse dentro de un gesto del usuario (clic o entrar en VR)
  // dado: un OfflineAudioContext para exportar (sin murmullo ni carga de muestras: se copian del motor en vivo)
  iniciar(dado = null) {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = this.ctx = dado || new AudioContext({ latencyHint: 'interactive' });

    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -12; this.comp.ratio.value = 3.5;
    this.comp.attack.value = 0.004; this.comp.release.value = 0.16;
    this.salida = ctx.createGain(); this.salida.gain.value = 0.9;
    // limitador + recorte suave al final: los golpes fuertes nunca saturan los altavoces de las gafas
    this.limitador = ctx.createDynamicsCompressor();
    this.limitador.threshold.value = -4; this.limitador.knee.value = 0;
    this.limitador.ratio.value = 20; this.limitador.attack.value = 0.001; this.limitador.release.value = 0.08;
    const pre = ctx.createGain(); pre.gain.value = 1 / 1.5;
    this.recorte = ctx.createWaveShaper();
    const cv = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) {
      const x = (i / 1023.5 - 1) * 1.5, ax = Math.abs(x);
      cv[i] = Math.sign(x) * (ax < 0.85 ? ax : 0.85 + 0.14 * Math.tanh((ax - 0.85) / 0.14));
    }
    this.recorte.curve = cv;
    this.comp.connect(this.limitador).connect(this.salida).connect(pre).connect(this.recorte).connect(ctx.destination);

    // batería
    this.bateria = ctx.createGain(); this.bateria.gain.value = 1;
    this.bateria.connect(this.comp);

    // base con «sidechain»: baja de volumen en cada tiempo, como en el techno
    this.base = ctx.createGain(); this.base.gain.value = 1;
    this.baseVol = ctx.createGain(); this.baseVol.gain.value = 0.62;
    this.baseVol.connect(this.base).connect(this.comp);

    // reverb de sala (respuesta generada) y eco para el arpegio
    this.rev = ctx.createConvolver(); this.rev.buffer = this.#respuesta(2.4, 2.6);
    const vuelta = ctx.createGain(); vuelta.gain.value = 0.3;
    this.rev.connect(vuelta).connect(this.comp);
    this.envioBat = ctx.createGain(); this.envioBat.gain.value = 0.1;
    this.bateria.connect(this.envioBat).connect(this.rev);
    this.envioBase = ctx.createGain(); this.envioBase.gain.value = 1;
    this.envioBase.connect(this.rev);

    this.eco = ctx.createDelay(1); this.eco.delayTime.value = 60 / 128 * 0.75;
    const realim = ctx.createGain(); realim.gain.value = 0.38;
    const filtroEco = ctx.createBiquadFilter(); filtroEco.type = 'lowpass'; filtroEco.frequency.value = 2600;
    this.eco.connect(filtroEco).connect(realim).connect(this.eco);
    const ecoVol = ctx.createGain(); ecoVol.gain.value = 0.35;
    filtroEco.connect(ecoVol).connect(this.base);

    // ruido blanco reutilizable
    const n = ctx.sampleRate * 2;
    this.ruido = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.ruido.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

    // saturación suave para el bombo
    this.curva = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; this.curva[i] = Math.tanh(2.2 * x); }
    // saturación dura para los estilos duros (industrial, acid, schranz)
    this.curvaDura = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; this.curvaDura[i] = Math.tanh(7 * x) * 0.8 + 0.2 * Math.sign(x) * Math.min(1, Math.abs(x) * 3); }

    if (dado) return;
    this.#murmullo();
    this.#cargarMuestras();
  }

  // volúmenes del menú (0..1): música = la base; batería = tus golpes
  volumen(cual, v) {
    if (!this.ctx) return;
    if (cual === 'musica') this.baseVol.gain.setTargetAtTime(0.62 * v, this.ahora, 0.05);
    else this.bateria.gain.setTargetAtTime(v, this.ahora, 0.05);
  }

  // murmullo del público: tres bandas de ruido con «voces» que suben y bajan, tras una puerta (filtro)
  #murmullo() {
    const ctx = this.ctx;
    this.murmulloVol = ctx.createGain(); this.murmulloVol.gain.value = 0;
    this.puerta = this.#filtro('lowpass', 250, 0.5);
    this.puerta.connect(this.murmulloVol).connect(this.comp);
    this.murmulloVol.connect(this.envioBase);
    for (const [f, ritmo, nivel] of [[320, 0.9, 0.5], [750, 1.7, 0.35], [1600, 2.6, 0.18]]) {
      const src = ctx.createBufferSource(); src.buffer = this.ruido; src.loop = true; src.start(0, Math.random() * 1.5);
      const voz = ctx.createGain(); voz.gain.value = nivel;
      const lfo = ctx.createOscillator(); lfo.frequency.value = ritmo; const prof = ctx.createGain(); prof.gain.value = nivel * 0.5;
      lfo.connect(prof).connect(voz.gain); lfo.start();
      src.connect(this.#filtro('bandpass', f, 0.8)).connect(voz).connect(this.puerta);
    }
    this.estadoPublico = { nivel: 0, apertura: 0 };
  }
  // nivel 0..1 (cuánta gente y cuánto hablan) · apertura 0 (detrás de la puerta) .. 1 (dentro)
  publico(nivel, apertura) {
    if (!this.ctx) return;
    const e = this.estadoPublico, t = this.ahora;
    if (Math.abs(e.nivel - nivel) > 0.01) { this.murmulloVol.gain.setTargetAtTime(0.09 * nivel, t, 0.4); e.nivel = nivel; }
    if (Math.abs(e.apertura - apertura) > 0.01) { this.puerta.frequency.setTargetAtTime(250 + 5500 * apertura * apertura, t, 0.25); e.apertura = apertura; }
  }
  // bombo ahogado «al otro lado de la puerta» (la llamada de la noche)
  latido(t, fuerza = 1) {
    if (!this.ctx) return;
    const g = this.ctx.createGain(); this.#env(g, t, 0.35 * fuerza, 0.003, 0.25);
    const o = this.#osc('sine', 120, t, 0.3); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    o.connect(this.#filtro('lowpass', 160, 0.7)).connect(g).connect(this.comp);
  }
  // grito del público cuando entra un drop
  ovacion(t, fuerza = 1) {
    if (!this.ctx) return;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1 * fuerza, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    const bp = this.#filtro('bandpass', 700, 1.2);
    bp.frequency.setValueAtTime(600, t); bp.frequency.linearRampToValueAtTime(1300, t + 0.4); bp.frequency.linearRampToValueAtTime(900, t + 2);
    this.#ruido(t, 2.3).connect(bp).connect(g).connect(this.comp); g.connect(this.envioBase);
    this.aplauso(t + 0.3, 2.5, 0.5 * fuerza);
  }

  get ahora() { return this.ctx ? this.ctx.currentTime : 0; }
  // lo que tarda el sonido programado «ahora» en salir por los altavoces
  latencia() { return this.ctx ? (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0) : 0; }
  get conMuestras() { return Object.keys(this.muestras).length > 0; }

  // assets/bateria/<pieza>_v<capa>_r<toma>.ogg (3 capas de fuerza x 2 tomas); si no, <pieza>.ogg|wav|mp3
  async #cargarMuestras() {
    const bajar = async url => {
      try { const r = await fetch(url); if (!r.ok) return null; return await this.ctx.decodeAudioData(await r.arrayBuffer()); }
      catch { return null; }
    };
    await Promise.all(PIEZAS.map(async p => {
      const capas = await Promise.all([1, 2, 3].map(async v =>
        (await Promise.all([1, 2].map(t => bajar(`assets/bateria/${p}_v${v}_r${t}.ogg`)))).filter(Boolean)));
      if (capas.every(c => c.length)) { this.muestras[p] = capas; return; }
      for (const ext of ['ogg', 'wav', 'mp3']) {
        const b = await bajar(`assets/bateria/${p}.${ext}`);
        if (b) { this.muestras[p] = [[b]]; return; }
      }
    }));
  }

  #respuesta(seg, caida) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * seg);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, caida);
    }
    return b;
  }

  // ---------- utilidades ----------
  #env(g, t, pico, ataque, caida) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + caida);
  }
  #ruido(t, dur) {
    const s = this.ctx.createBufferSource(); s.buffer = this.ruido;
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return s;
  }
  #filtro(tipo, f, q = 0.7) {
    const b = this.ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; return b;
  }
  #osc(tipo, f, t, dur) {
    const o = this.ctx.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t);
    o.start(t); o.stop(t + dur + 0.05); return o;
  }
  // platillo metálico: seis cuadradas desafinadas entre sí
  #metal(t, dur, pico, centro, destino) {
    const g = this.ctx.createGain(); this.#env(g, t, pico, 0.002, dur);
    const bp = this.#filtro('bandpass', centro, 0.9), hp = this.#filtro('highpass', centro * 0.7);
    for (const f of [205.3, 304.4, 369.6, 522.7, 540, 800]) this.#osc('square', f * 1.7, t, dur).connect(bp);
    bp.connect(hp).connect(g).connect(destino);
  }

  // ---------- batería ----------
  golpe(pieza, vel = 0.8, t = this.ahora) {
    if (!this.ctx) return;
    const v = Math.max(0.15, Math.min(1, vel));
    const m = this.muestras[pieza];
    if (m) {
      // la capa grabada da el timbre de la fuerza; dentro de la capa, el volumen afina
      const ci = m.length === 1 ? 0 : v < 0.45 ? 0 : v < 0.78 ? 1 : 2;
      const capa = m[ci];
      this.toma = (this.toma || 0) + 1;
      const s = this.ctx.createBufferSource(); s.buffer = capa[this.toma % capa.length];
      s.playbackRate.value = 1 + (Math.random() - 0.5) * 0.012;   // que dos golpes no suenen clonados
      const base = [0.45, 0.78, 1][ci];
      const g = this.ctx.createGain(); g.gain.value = 1.25 * Math.min(1, 0.7 + 0.3 * v / base);
      const lp = this.#filtro('lowpass', 6000 + 14000 * v);
      s.connect(lp).connect(g).connect(this.bateria); s.start(t);
      return;
    }
    const B = this.bateria, ctx = this.ctx;
    switch (pieza) {
      case 'bombo': {
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(175, t);
        o.frequency.exponentialRampToValueAtTime(54, t + 0.06);
        o.frequency.exponentialRampToValueAtTime(42, t + 0.4);
        const ws = ctx.createWaveShaper(); ws.curve = this.curva;
        const g = ctx.createGain(); this.#env(g, t, 1.15 * v, 0.002, 0.46);
        o.connect(ws).connect(g).connect(B); o.start(t); o.stop(t + 0.55);
        const gc = ctx.createGain(); this.#env(gc, t, 0.35 * v, 0.001, 0.012);
        this.#ruido(t, 0.02).connect(this.#filtro('highpass', 1800)).connect(gc).connect(B);
        break;
      }
      case 'caja': {
        const gt = ctx.createGain(); this.#env(gt, t, 0.5 * v, 0.001, 0.11);
        const o = this.#osc('triangle', 205, t, 0.15); o.frequency.exponentialRampToValueAtTime(165, t + 0.08);
        o.connect(gt).connect(B);
        const gn = ctx.createGain(); this.#env(gn, t, 0.85 * v, 0.001, 0.2);
        this.#ruido(t, 0.25).connect(this.#filtro('highpass', 1100)).connect(this.#filtro('lowpass', 9500)).connect(gn).connect(B);
        break;
      }
      case 'charles': case 'charlesAbierto': {
        const dur = pieza === 'charles' ? 0.05 : 0.34;
        const g = ctx.createGain(); this.#env(g, t, 0.32 * v, 0.001, dur);
        this.#ruido(t, dur + 0.05).connect(this.#filtro('highpass', 7600)).connect(this.#filtro('peaking', 10500, 1.2)).connect(g).connect(B);
        this.#metal(t, dur * 0.8, 0.05 * v, 9000, B);
        break;
      }
      case 'tom1': case 'tom2': {
        const f = pieza === 'tom1' ? 210 : 150;
        const g = ctx.createGain(); this.#env(g, t, 0.95 * v, 0.002, 0.4);
        const o = this.#osc('sine', f, t, 0.45); o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.3);
        o.connect(g).connect(B);
        const gn = ctx.createGain(); this.#env(gn, t, 0.18 * v, 0.001, 0.05);
        this.#ruido(t, 0.08).connect(this.#filtro('lowpass', 3200)).connect(gn).connect(B);
        break;
      }
      case 'crash': {
        const g = ctx.createGain(); this.#env(g, t, 0.42 * v, 0.003, 1.9);
        this.#ruido(t, 2).connect(this.#filtro('highpass', 4200)).connect(g).connect(B);
        this.#metal(t, 1.3, 0.16 * v, 7000, B);
        break;
      }
      case 'ride': {
        this.#metal(t, 0.95, 0.2 * v, 5200, B);
        const gp = ctx.createGain(); this.#env(gp, t, 0.06 * v, 0.001, 0.6);
        this.#osc('sine', 2950, t, 0.65).connect(gp).connect(B);
        const gn = ctx.createGain(); this.#env(gn, t, 0.08 * v, 0.001, 0.22);
        this.#ruido(t, 0.3).connect(this.#filtro('highpass', 8500)).connect(gn).connect(B);
        break;
      }
    }
  }

  // ---------- base (sin batería) ----------
  ajustarEco(beat) { if (this.eco) this.eco.delayTime.value = beat * 0.75; }
  duck(t, beat = 0.47) {
    const g = this.base.gain;
    g.setValueAtTime(0.28, t); g.linearRampToValueAtTime(1, t + beat * 0.43);
  }
  // retumbe: bajo saturado y sucio del hard techno
  bajo(t, f, dur, corte, retumbe = false) {
    const ctx = this.ctx, g = ctx.createGain(); this.#env(g, t, retumbe ? 0.42 : 0.55, 0.004, dur);
    const lp = this.#filtro('lowpass', corte * 2.4, retumbe ? 2 : 6);
    if (retumbe) {
      const ws = ctx.createWaveShaper(); ws.curve = this.curva;
      this.#osc('sine', f, t, dur).connect(ws).connect(lp);
    }
    lp.frequency.setValueAtTime(corte * 2.4, t); lp.frequency.exponentialRampToValueAtTime(Math.max(60, corte * 0.6), t + dur);
    this.#osc('sawtooth', f, t, dur).connect(lp);
    const sub = ctx.createGain(); sub.gain.value = 0.6;
    this.#osc('sine', f, t, dur).connect(sub).connect(g);
    lp.connect(g).connect(this.baseVol);
  }
  stab(t, acorde, corte = 2600) {
    const g = this.ctx.createGain(); this.#env(g, t, 0.13, 0.003, 0.26);
    const lp = this.#filtro('lowpass', corte, 3);
    lp.frequency.setValueAtTime(corte, t); lp.frequency.exponentialRampToValueAtTime(380, t + 0.25);
    for (const f of acorde) for (const d of [-7, 7]) { const o = this.#osc('sawtooth', f, t, 0.3); o.detune.value = d; o.connect(lp); }
    lp.connect(g); g.connect(this.baseVol); g.connect(this.eco);
  }
  pad(t, acorde, dur) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.9);
    g.gain.setValueAtTime(0.05, t + dur - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.2);
    const lp = this.#filtro('lowpass', 1100, 1);
    for (const f of acorde) for (const d of [-11, 0, 11]) { const o = this.#osc('sawtooth', f, t, dur + 1.3); o.detune.value = d; o.connect(lp); }
    lp.connect(g); g.connect(this.baseVol); g.connect(this.envioBase);
  }
  // órgano tipo house: senos con armónicos, ataque rápido y algo de eco
  organo(t, acorde, dur) {
    const g = this.ctx.createGain(); this.#env(g, t, 0.07, 0.005, dur);
    for (const f of acorde) for (const [k, a] of [[1, 1], [2, 0.5], [4, 0.25]]) {
      const ga = this.ctx.createGain(); ga.gain.value = a;
      this.#osc('sine', f * k, t, dur).connect(ga).connect(g);
    }
    g.connect(this.baseVol); g.connect(this.eco);
  }
  // público: ovación con palmas sueltas, decae en unos segundos
  aplauso(t, dur = 4, fuerza = 1) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12 * fuerza, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    this.#ruido(t, dur).connect(this.#filtro('bandpass', 1400, 0.5)).connect(g).connect(this.comp);
    g.connect(this.envioBase);
    for (let i = 0; i < 60 * fuerza; i++) {
      const tc = t + Math.random() * dur * 0.7, gc = ctx.createGain();
      this.#env(gc, tc, (0.05 + Math.random() * 0.05) * fuerza * (1 - (tc - t) / dur), 0.001, 0.03);
      this.#ruido(tc, 0.05).connect(this.#filtro('bandpass', 900 + Math.random() * 1500, 1.5)).connect(gc).connect(this.comp);
    }
  }
  arp(t, f) {
    const g = this.ctx.createGain(); this.#env(g, t, 0.06, 0.002, 0.13);
    this.#osc('square', f, t, 0.16).connect(this.#filtro('lowpass', 2400, 2)).connect(g);
    g.connect(this.baseVol); g.connect(this.eco);
  }
  riser(t, dur) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + dur);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
    const bp = this.#filtro('bandpass', 300, 5);
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(7000, t + dur);
    this.#ruido(t, dur).connect(bp).connect(g);
    g.connect(this.baseVol); g.connect(this.envioBase);
  }
  // ---------- estilos duros ----------
  // desconecta la salida de una voz cuando acaba su fuente (ver «soltar» en instrumento)
  #soltar(fuente, g) { fuente.onended = () => g.disconnect(); }
  #saturar(dura = true) { const ws = this.ctx.createWaveShaper(); ws.curve = dura ? this.curvaDura : this.curva; ws.oversample = '2x'; return ws; }

  // línea acid tipo 303: sierra con filtro resonante que «chilla», acentos y ligados
  acid(t, f, dur, corte, reso = 14, acento = 0, desde = null) {
    const ctx = this.ctx, g = ctx.createGain();
    const pico = 0.11 + 0.07 * acento;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pico, t + 0.003);
    g.gain.setValueAtTime(pico, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
    const o = this.#osc('sawtooth', desde || f, t, dur + 0.03);
    if (desde) o.frequency.exponentialRampToValueAtTime(f, t + Math.min(0.07, dur * 0.6));
    const lp = this.#filtro('lowpass', corte, reso + 6 * acento);
    const alto = Math.min(9000, corte * (2.2 + 2.5 * acento));
    lp.frequency.setValueAtTime(alto, t); lp.frequency.exponentialRampToValueAtTime(Math.max(120, corte * 0.35), t + dur * (0.6 + 0.6 * acento));
    const pre = ctx.createGain(); pre.gain.value = 1.6;
    o.connect(lp).connect(pre).connect(this.#saturar(false)).connect(g);
    g.connect(this.baseVol); g.connect(this.eco); this.#soltar(o, g);
  }

  // retumbe industrial: bajo saturado a fondo con cola de sala oscura
  rumble(t, f, dur, corte) {
    const ctx = this.ctx, g = ctx.createGain(); this.#env(g, t, 0.34, 0.004, dur);
    const pre = ctx.createGain(); pre.gain.value = 2.2;
    const lp = this.#filtro('lowpass', corte * 2, 1.5);
    lp.frequency.setValueAtTime(corte * 2, t); lp.frequency.exponentialRampToValueAtTime(Math.max(60, corte * 0.4), t + dur);
    this.#osc('sine', f, t, dur).connect(pre);
    const s2 = this.#osc('sawtooth', f * 1.005, t, dur); const gs = ctx.createGain(); gs.gain.value = 0.5; s2.connect(gs).connect(pre); this.#soltar(s2, g);
    pre.connect(this.#saturar()).connect(lp).connect(g);
    g.connect(this.baseVol);
    const cola = ctx.createGain(); cola.gain.value = 0.35; g.connect(this.#filtro('lowpass', 260, 0.7)).connect(cola).connect(this.envioBase);
  }

  // golpe metálico industrial: platillo de cuadradas + chapa de ruido, con sala
  metalazo(t, fuerza = 1, centro = 2800) {
    this.#metal(t, 0.16 * fuerza + 0.05, 0.07 * fuerza, centro, this.baseVol);
    const g = this.ctx.createGain(); this.#env(g, t, 0.09 * fuerza, 0.001, 0.12);
    this.#ruido(t, 0.15).connect(this.#filtro('bandpass', centro * 1.3, 6)).connect(g);
    g.connect(this.baseVol); g.connect(this.envioBase);
  }

  // estallido de ruido distorsionado (fin de frase)
  estallido(t, dur = 0.3) {
    const g = this.ctx.createGain(); this.#env(g, t, 0.09, 0.002, dur);
    const pre = this.ctx.createGain(); pre.gain.value = 3;
    const r = this.#ruido(t, dur); r.connect(pre).connect(this.#saturar()).connect(this.#filtro('lowpass', 5000, 0.7)).connect(g); this.#soltar(r, g);
    g.connect(this.baseVol); g.connect(this.envioBase);
  }

  // sirena: tres sierras desafinadas que caen de tono y suenan saturadas (lead del drop final)
  sirena(t, f, dur) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.055, t + 0.02);
    g.gain.setValueAtTime(0.055, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lp = this.#filtro('lowpass', 3200, 1.2);
    for (const d of [-22, 0, 19]) {
      const o = this.#osc('sawtooth', f * 1.5, t, dur); o.detune.value = d;
      o.frequency.exponentialRampToValueAtTime(f, t + 0.14);
      o.frequency.setValueAtTime(f, t + dur * 0.6); o.frequency.exponentialRampToValueAtTime(f * 0.94, t + dur);
      o.connect(lp); if (!d) this.#soltar(o, g);
    }
    const pre = ctx.createGain(); pre.gain.value = 1.4;
    lp.connect(pre).connect(this.#saturar()).connect(g);
    g.connect(this.baseVol); g.connect(this.eco);
  }

  // stab duro: acorde saturado y corto
  stabDuro(t, acorde, corte = 3000) {
    const ctx = this.ctx, g = ctx.createGain(); this.#env(g, t, 0.07, 0.002, 0.2);
    const lp = this.#filtro('lowpass', corte, 4);
    lp.frequency.setValueAtTime(corte, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.2);
    for (const f of acorde) { const o = this.#osc('square', f / 2, t, 0.25); o.detune.value = 8; o.connect(lp); this.#soltar(o, g); }
    const pre = ctx.createGain(); pre.gain.value = 2;
    lp.connect(pre).connect(this.#saturar()).connect(g);
    g.connect(this.baseVol); g.connect(this.envioBase);
  }

  // ---------- instrumentos del estudio ----------
  // p: { brillo, dist, eco, sala } (0..2) · tipo: guitarra | piano | synth
  instrumento(tipo, t, f, dur, p = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, brillo = p.brillo ?? 1, dist = p.dist ?? 1;
    const g = ctx.createGain();
    const salida = ctx.createGain(); salida.gain.value = 1;
    g.connect(salida);
    salida.connect(this.baseVol);
    const eco = ctx.createGain(); eco.gain.value = [0, 0.35, 0.8][p.eco ?? 1]; salida.connect(eco).connect(this.eco);
    const sala = ctx.createGain(); sala.gain.value = [0.05, 0.35, 1][p.sala ?? 1]; salida.connect(sala).connect(this.envioBase);
    if (tipo === 'micro' && !this.muestraDe(p.reves)) tipo = 'synth';      // sin muestra grabada: synth
    // al acabar la nota se desconecta su cadena: la saturación (WaveShaper con sobremuestreo) tiene «cola»
    // y, si no, Chrome la sigue procesando para siempre; en un drop se acumulan cientos y la CPU sube sin parar
    const soltar = fuente => { fuente.onended = () => { salida.disconnect(); g.disconnect(); }; };
    if (tipo === 'micro') {
      // tu muestra: afinada por velocidad (la raíz del acorde en octava media = como la grabaste)
      const buf = this.muestraDe(p.reves), src = ctx.createBufferSource(); src.buffer = buf;
      src.playbackRate.value = f / 220;
      const largo = Math.min(buf.duration / src.playbackRate.value, dur + 0.04);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32, t + 0.004);
      g.gain.setValueAtTime(0.32, t + Math.max(0.005, largo - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + largo);
      const lp = this.#filtro('lowpass', [1600, 5000, 14000][brillo], 0.8);
      let nodo = src.connect(lp);
      if (dist) { const pre = ctx.createGain(); pre.gain.value = 1 + dist * 2.5; nodo = nodo.connect(pre).connect(this.#saturar(dist === 2)); }
      nodo.connect(g); src.start(t); src.stop(t + largo + 0.02); soltar(src);
    } else if (tipo === 'guitarra') {
      // power chord: raíz, quinta y octava; púa + saturación + pantalla de amplificador
      const pico = [0.09, 0.07, 0.055][dist];
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pico, t + 0.004);
      g.gain.exponentialRampToValueAtTime(pico * 0.5, t + 0.12); g.gain.setValueAtTime(pico * 0.5, t + dur * 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
      const pre = ctx.createGain(); pre.gain.value = [0.8, 2.5, 6][dist];
      for (const [k, d] of [[1, -6], [1.5, 5], [2, 0]]) { const o = this.#osc('sawtooth', f * k, t, dur + 0.1); o.detune.value = d; o.connect(pre); if (k === 2) soltar(o); }
      const caja = this.#filtro('lowpass', [1800, 3200, 5500][brillo], 1.1);
      const medio = this.#filtro('peaking', 900, 1); medio.gain.value = 4;
      pre.connect(dist ? this.#saturar(dist === 2) : this.#filtro('highpass', 80)).connect(medio).connect(caja).connect(g);
    } else if (tipo === 'piano') {
      // piano eléctrico: senos con armónicos que se apagan antes que la fundamental
      const pico = 0.14;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pico, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.6, dur * 1.6));
      const mezcla = ctx.createGain(); mezcla.gain.value = 1;
      for (const [k, a, caida] of [[1, 1, 2], [2, 0.35 + 0.2 * brillo, 0.6], [3, 0.08 + 0.12 * brillo, 0.3], [7, 0.04 * brillo, 0.08]]) {
        const ga = ctx.createGain(); this.#env(ga, t, a, 0.002, caida);
        const o = this.#osc('sine', f * k, t, Math.max(0.6, dur * 1.6)); o.connect(ga).connect(mezcla);
        if (k === 1) soltar(o);
      }
      if (dist) { const pre = ctx.createGain(); pre.gain.value = 1 + dist * 1.5; mezcla.connect(pre).connect(this.#saturar(dist === 2)).connect(g); }
      else mezcla.connect(g);
    } else {
      // synth: dos sierras desafinadas + sub cuadrada, filtro con envolvente resonante
      const pico = 0.08;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pico, t + 0.006);
      g.gain.setValueAtTime(pico, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
      const lp = this.#filtro('lowpass', 400, 7);
      const alto = [1400, 3200, 7000][brillo];
      lp.frequency.setValueAtTime(alto, t); lp.frequency.exponentialRampToValueAtTime(Math.max(200, alto * 0.18), t + dur + 0.1);
      for (const d of [-9, 9]) { const o = this.#osc('sawtooth', f, t, dur + 0.15); o.detune.value = d; o.connect(lp); }
      const sub = ctx.createGain(); sub.gain.value = 0.4; const os = this.#osc('square', f / 2, t, dur + 0.15); os.connect(sub).connect(lp); soltar(os);
      if (dist) { const pre = ctx.createGain(); pre.gain.value = 1 + dist * 2; lp.connect(pre).connect(this.#saturar(dist === 2)).connect(g); }
      else lp.connect(g);
    }
  }

  // muestra del micro (se carga sola de localStorage la primera vez)
  fijarMuestra(buf) { this.muestra = buf; this.muestraRev = buf ? alReves(this.ctx, buf) : null; this.muestraLeida = true; }
  muestraDe(reves) {
    if (!this.muestraLeida && this.ctx) this.fijarMuestra(cargarMuestra(this.ctx));
    return reves ? this.muestraRev : this.muestra;
  }

  // sonidos de la víspera
  tic(f = 2200) {
    if (!this.ctx) return; const t = this.ahora;
    const g = this.ctx.createGain(); this.#env(g, t, 0.08, 0.001, 0.03);
    this.#osc('sine', f, t, 0.05).connect(g).connect(this.comp);
  }
  boli() {
    if (!this.ctx) return; const t = this.ahora;
    for (let i = 0; i < 3; i++) {
      const g = this.ctx.createGain(); this.#env(g, t + i * 0.05, 0.05, 0.005, 0.04);
      this.#ruido(t + i * 0.05, 0.06).connect(this.#filtro('bandpass', 3500 + i * 600, 2)).connect(g).connect(this.comp);
    }
  }
  impresora(dur) {
    if (!this.ctx) return; const t = this.ahora;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.1);
    g.gain.setValueAtTime(0.06, t + dur - 0.1); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const bp = this.#filtro('bandpass', 900, 3);
    const lfo = this.#osc('square', 14, t, dur); const lg = this.ctx.createGain(); lg.gain.value = 400;
    lfo.connect(lg).connect(bp.frequency);
    this.#ruido(t, dur).connect(bp).connect(g).connect(this.comp);
  }
  // chorro de CO2: siseo fuerte de 1,4 s
  co2(t = this.ahora) {
    if (!this.ctx) return;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    this.#ruido(t, 1.5).connect(this.#filtro('highpass', 2500, 0.7)).connect(g).connect(this.comp);
  }
  // el techo cede: retumbe grave largo y crujido
  derrumbe(t = this.ahora, fuerza = 1) {
    if (!this.ctx) return;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9 * fuerza, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    this.#ruido(t, 3.6).connect(this.#filtro('lowpass', 220, 1)).connect(g).connect(this.comp);
    const g2 = this.ctx.createGain(); this.#env(g2, t, 0.35 * fuerza, 0.005, 0.9);
    this.#ruido(t, 1).connect(this.#filtro('bandpass', 1800, 1.5)).connect(g2).connect(this.comp);
    this.bajo?.(t, 41, 2.5, 300, true);
  }
  // crujido corto del techo con cada bombo en el break final
  crujido(t = this.ahora, k = 0.5) {
    if (!this.ctx) return;
    const g = this.ctx.createGain(); this.#env(g, t, 0.12 * k, 0.002, 0.25);
    this.#ruido(t, 0.3).connect(this.#filtro('bandpass', 700 + Math.random() * 900, 4)).connect(g).connect(this.comp);
  }
  click(t, acento = false) {
    const g = this.ctx.createGain(); this.#env(g, t, 0.35, 0.001, 0.05);
    this.#osc('sine', acento ? 1760 : 1180, t, 0.08).connect(g).connect(this.comp);
  }
}
