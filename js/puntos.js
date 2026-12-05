// Dificultad, estrellas y récords por tema.
// La dificultad cambia la partitura (Fácil quita adornos, Difícil añade) y lo estricto del juicio.
// Los récords se guardan por tema, estilo y dificultad en localStorage.

export const DIFICULTADES = {
  facil: { nombre: 'Fácil', ventana: 0.17, perfecto: 0.06 },
  normal: { nombre: 'Normal', ventana: 0.13, perfecto: 0.045 },
  dificil: { nombre: 'Difícil', ventana: 0.1, perfecto: 0.035 },
};
const CLAVE_DIF = 'salacero.dificultad', CLAVE_REC = 'salacero.records';

export function dificultadGuardada() {
  const d = localStorage.getItem(CLAVE_DIF);
  return DIFICULTADES[d] ? d : 'normal';
}
export function guardarDificultad(d) { if (DIFICULTADES[d]) localStorage.setItem(CLAVE_DIF, d); }

const PLATILLOS = new Set(['charles', 'charlesAbierto', 'ride']);
// la partitura según la dificultad (el tema original no se toca)
export function notasDificultad(tema, dif) {
  if (dif === 'facil') {
    // solo el esqueleto: bombo y caja en los tiempos, platillo a contratiempo y crash
    return tema.notas.filter(n => {
      const sub = n.paso % 4;
      if (n.pieza === 'crash') return true;
      if (n.pieza === 'bombo' || n.pieza === 'caja') return sub === 0;
      if (PLATILLOS.has(n.pieza)) return sub === 2;
      return false;                                              // sin toms
    });
  }
  if (dif === 'dificil') {
    // charles también en los tiempos de los drops (corcheas seguidas) y caja fantasma en el drop final
    const hay = new Set(tema.notas.map(n => `${n.paso}|${n.pieza}`)), extra = [];
    for (const s of tema.secciones) {
      if (s.id !== 'drop' && s.id !== 'drop2') continue;
      for (let p = s.inicio; p < s.fin; p += 4) {
        const ocupado = tema.notas.some(n => n.paso === p && PLATILLOS.has(n.pieza)) || hay.has(`${p}|crash`);
        if (!ocupado) extra.push({ paso: p, pieza: s.id === 'drop2' ? 'ride' : 'charles' });
      }
      if (s.id === 'drop2') for (let p = s.inicio + 7; p < s.fin; p += 16) if (!hay.has(`${p}|caja`)) extra.push({ paso: p, pieza: 'caja' });
    }
    return [...tema.notas, ...extra].sort((a, b) => a.paso - b.paso);
  }
  return tema.notas;
}

export const estrellas = precision => (precision >= 0.92 ? 3 : precision >= 0.8 ? 2 : precision >= 0.6 ? 1 : 0);
export const textoEstrellas = n => '★'.repeat(n) + '☆'.repeat(3 - n);

function records() { try { return JSON.parse(localStorage.getItem(CLAVE_REC)) || {}; } catch { return {}; } }
// apunta el resultado; devuelve { record (el mejor hasta ahora, antes de este), nuevo }
export function apuntarRecord(tema, dif, r) {
  const todos = records(), k = `${tema.titulo}|${tema.estilo}|${dif}`, antes = todos[k] || null;
  const nuevo = !antes || r.precision > antes.precision;
  if (nuevo) { todos[k] = { precision: r.precision, estrellas: r.estrellas, rachaMax: r.rachaMax }; localStorage.setItem(CLAVE_REC, JSON.stringify(todos)); }
  return { record: antes, nuevo };
}
