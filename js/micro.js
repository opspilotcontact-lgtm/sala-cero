// El micro de la mesa: graba unos segundos, recorta el silencio, normaliza y guarda la muestra
// (mono, 22 050 Hz, 16 bits en base64) en localStorage para que sobreviva entre partidas.
const CLAVE = 'salacero.muestra';
const TASA = 22050;
const MAX_SEG = 1.6;

// antes(): se llama con el permiso ya concedido (para la cuenta atrás), y la grabación empieza al acabar
export async function grabarMicro(ctx, segundos = 2, antes = async () => {}) {
  const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  try {
    await antes();
    const rec = new MediaRecorder(flujo); const trozos = [];
    rec.ondataavailable = e => e.data.size && trozos.push(e.data);
    const fin = new Promise(r => (rec.onstop = r));
    rec.start(); await new Promise(r => setTimeout(r, segundos * 1000)); rec.stop(); await fin;
    const bruto = await ctx.decodeAudioData(await new Blob(trozos).arrayBuffer());
    return preparar(ctx, bruto);
  } finally { flujo.getTracks().forEach(t => t.stop()); }
}

// mono, sin silencio inicial, normalizado, con fundidos y a la tasa de guardado
export function preparar(ctx, buf) {
  const n = buf.length, mono = new Float32Array(n);
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels; }
  let pico = 0; for (const x of mono) pico = Math.max(pico, Math.abs(x));
  if (pico < 0.01) return null;                                   // no se oyó nada
  let ini = 0; while (ini < n && Math.abs(mono[ini]) < pico * 0.12) ini++;
  ini = Math.max(0, ini - Math.floor(buf.sampleRate * 0.01));
  const paso = buf.sampleRate / TASA, largo = Math.min(Math.floor((n - ini) / paso), Math.floor(MAX_SEG * TASA));
  const out = ctx.createBuffer(1, largo, TASA), d = out.getChannelData(0);
  for (let i = 0; i < largo; i++) d[i] = (mono[ini + Math.floor(i * paso)] / pico) * 0.9;
  const fi = Math.min(64, largo), fo = Math.min(Math.floor(TASA * 0.08), largo);
  for (let i = 0; i < fi; i++) d[i] *= i / fi;
  for (let i = 0; i < fo; i++) d[largo - 1 - i] *= i / fo;
  return out;
}

export function guardarMuestra(buf) {
  const d = buf.getChannelData(0), i16 = new Int16Array(d.length);
  for (let i = 0; i < d.length; i++) i16[i] = Math.max(-1, Math.min(1, d[i])) * 32767;
  const bytes = new Uint8Array(i16.buffer); let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  try { localStorage.setItem(CLAVE, btoa(s)); } catch { /* sin sitio: la muestra vale solo esta sesión */ }
}

export function cargarMuestra(ctx) {
  const b64 = localStorage.getItem(CLAVE); if (!b64) return null;
  const s = atob(b64), bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  const i16 = new Int16Array(bytes.buffer), buf = ctx.createBuffer(1, i16.length, TASA), d = buf.getChannelData(0);
  for (let i = 0; i < i16.length; i++) d[i] = i16[i] / 32767;
  return buf;
}

export function alReves(ctx, buf) {
  const r = ctx.createBuffer(1, buf.length, buf.sampleRate), a = buf.getChannelData(0), b = r.getChannelData(0);
  for (let i = 0; i < a.length; i++) b[i] = a[a.length - 1 - i];
  return r;
}
