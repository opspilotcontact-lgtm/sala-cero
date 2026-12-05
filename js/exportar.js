// Exportar tu tema a WAV: un motor gemelo sobre un OfflineAudioContext toca la base y tu batería
// (perfecta, como la escribiste) y el resultado se descarga como archivo.
import { Motor } from './audio.js';
import { Base } from './tema.js';

const TASA = 44100;

export async function renderizarTema(T, vivo, alAvanzar = null) {
  const seg = T.duracion + 3;                                         // cola para la reverb
  const ctx = new OfflineAudioContext(2, Math.ceil(seg * TASA), TASA);
  const m = new Motor();
  m.iniciar(ctx);
  m.muestras = vivo.muestras;                                          // las muestras de batería ya cargadas
  const voz = vivo.muestraDe?.(false); if (voz) m.fijarMuestra(voz);  // tu voz del micro
  const t0 = 0.3, TRAMO = 1;
  const base = new Base(m); base.empezar(T, t0);
  // se programa por tramos de 1 s, como en vivo: con todo el tema conectado de golpe,
  // el render recorre decenas de miles de nodos dormidos en cada bloque y tarda minutos
  let iNota = 0;
  const programar = hasta => {
    base.programar(hasta - ctx.currentTime);
    while (iNota < T.notas.length && t0 + T.notas[iNota].paso * T.paso < hasta) {
      const n = T.notas[iNota++];
      m.golpe(n.pieza, n.pieza === 'bombo' ? 0.9 : n.pieza === 'crash' ? 0.95 : 0.72, t0 + n.paso * T.paso);
    }
  };
  programar(TRAMO * 2);
  for (let t = TRAMO; t < seg; t += TRAMO) ctx.suspend(t).then(() => { programar(t + TRAMO * 2); alAvanzar?.(t / seg); ctx.resume(); });
  return ctx.startRendering();
}

// AudioBuffer → WAV de 16 bits
export function aWav(buf) {
  const nc = buf.numberOfChannels, n = buf.length, bytes = 44 + n * nc * 2;
  const dv = new DataView(new ArrayBuffer(bytes));
  const txt = (o, t) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
  txt(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); txt(8, 'WAVE'); txt(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nc, true);
  dv.setUint32(24, buf.sampleRate, true); dv.setUint32(28, buf.sampleRate * nc * 2, true);
  dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true); txt(36, 'data'); dv.setUint32(40, n * nc * 2, true);
  const canales = Array.from({ length: nc }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const x = Math.max(-1, Math.min(1, canales[c][i])); dv.setInt16(o, x * 32767, true); o += 2; }
  return new Blob([dv.buffer], { type: 'audio/wav' });
}

export async function descargarTema(T, vivo, alAvanzar = null) {
  const blob = aWav(await renderizarTema(T, vivo, alAvanzar));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${T.titulo.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'tu-tema'} - Sala Cero.wav`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return blob.size;
}
