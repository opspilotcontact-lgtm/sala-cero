# Descarga una selección del kit CC0 «Unruly Drums» (Karoryfer) y la convierte en
# assets/bateria/<pieza>_v<capa>_r<toma>.ogg: 3 capas de fuerza x 2 tomas, micros cercanos + ambiente mezclados.
# Uso: python -I muestras.py <lista_arbol.txt> <dir_descargas> <dir_salida>
import sys, re, pathlib, subprocess
import numpy as np, soundfile as sf

lista, descargas, salida = map(pathlib.Path, sys.argv[1:4])
descargas.mkdir(parents=True, exist_ok=True); salida.mkdir(parents=True, exist_ok=True)
RAW = 'https://raw.githubusercontent.com/sfzinstruments/karoryfer.unruly-drums/main/'
rutas = [l.split(' ')[0] for l in lista.read_text(encoding='utf-8').splitlines()]

# pieza: (carpeta, articulación, {micro: ganancia})
PIEZAS = {
    'bombo':          ('k20', 'kick_clean',     {'in': 0.8, 'out': 0.7, 'oh': 0.5}),
    'caja':           ('s14', 's14_center',     {'top': 0.8, 'btm': 0.35, 'ohl': 0.5, 'ohr': 0.5}),
    'tom1':           ('s13', 's13_tom_clean',  {'top': 0.8, 'ohl': 0.5, 'ohr': 0.5}),
    'tom2':           ('s22', 's22_tom_clean',  {'top': 0.8, 'ohl': 0.5, 'ohr': 0.5}),
    'charles':        ('h14', 'hh_closed_tip',  {'cl': 0.8, 'ohl': 0.5, 'ohr': 0.5}),
    'charlesAbierto': ('h14', 'hh_open_tip',    {'cl': 0.8, 'ohl': 0.5, 'ohr': 0.5}),
    'crash':          ('c16', 'cr_edge',        {'cl': 0.7, 'oh': 0.7}),
    'ride':           ('r20', 'ride_bow',       {'cl': 0.7, 'oh': 0.6}),
}
PAN = {'ohl': (1.0, 0.25), 'ohr': (0.25, 1.0)}   # el resto, al centro

def bajar(ruta):
    dst = descargas / ruta.replace('/', '__')
    if not dst.exists():
        subprocess.run(['curl', '-sfL', '-o', str(dst), RAW + ruta], check=True)
    return dst

for pieza, (carp, art, micros) in PIEZAS.items():
    pat = re.compile(rf'^Samples/{carp}/([a-z]+)/rr(\d)/{art}_vl(\d+)_rr\d\.flac$')
    disp = {}
    for r in rutas:
        m = pat.match(r)
        if m and m.group(1) in micros: disp.setdefault((int(m.group(3)), int(m.group(2))), {})[m.group(1)] = r
    vls = sorted({v for v, _ in disp})
    capas = [vls[len(vls) // 3], vls[(2 * len(vls)) // 3], vls[-1]]
    print(pieza, 'capas', vls, '->', capas, flush=True)
    mezclas = {}
    for ci, vl in enumerate(capas, 1):
        for ti, rr in enumerate([1, 2], 1):
            mics = disp.get((vl, rr)) or {}
            sal, sr = None, None
            for mic, ruta in mics.items():
                x, sr = sf.read(bajar(ruta), dtype='float32', always_2d=True)
                x = x.mean(axis=1)
                l, rgt = PAN.get(mic, (0.7, 0.7))
                est = np.stack([x * l, x * rgt], axis=1) * micros[mic]
                if sal is None: sal = est
                else:
                    n = max(len(sal), len(est))
                    sal = np.pad(sal, ((0, n - len(sal)), (0, 0))) + np.pad(est, ((0, n - len(est)), (0, 0)))
            if sal is None: print('  falta', vl, rr); continue
            mezclas[(ci, ti)] = (sal, sr)
    # una sola normalización por pieza: se conserva la dinámica entre capas
    pico = max(np.abs(s).max() for s, _ in mezclas.values())
    for (ci, ti), (s, sr) in mezclas.items():
        s = s / pico * 0.9
        env = np.abs(s).max(axis=1)
        vivo = np.nonzero(env > 10 ** (-60 / 20))[0]
        fin = min(len(s), (vivo[-1] if len(vivo) else len(s)) + int(0.05 * sr))
        s = s[:fin]
        f = min(int(0.03 * sr), len(s)); s[-f:] *= np.linspace(1, 0, f)[:, None]
        with sf.SoundFile(salida / f'{pieza}_v{ci}_r{ti}.ogg', 'w', sr, 2, format='OGG', subtype='VORBIS') as fo:
            for i in range(0, len(s), 4096): fo.write(np.ascontiguousarray(s[i:i + 4096]))
print('listo')
