# Sala Cero

Juego VR para Quest 3S (three.js + WebXR, sin compilación). Eres el batería y el organizador de una sala de fiestas.
Diseño completo: doc «Sala de fiestas VR — definición del juego» (https://claude.ai/artifact/CadepPZfKd51ptxkHjz6DJ).

## F0 · la batería
- Mandos = baquetas; gatillo = bombo. A/X recoloca el kit a tu altura; B/Y recalibra el retraso.
- Anillos de luz que se cierran sobre cada pad en el momento del golpe. Juicio: perfecto ±45 ms, bien ±130 ms.
- Un tema de techno generado por código (128 BPM, 2 min): intro, subida, drop, break libre, drop final y final.
- Golpe de luz: crash justo al entrar un drop. Subidón: si el medidor está lleno al entrar el drop final, estrobo.
- Batería con muestras reales CC0 («Unruly Drums», Karoryfer): 3 capas de fuerza x 2 tomas por pieza en `assets/bateria/`.

## Probar
- PC: `python servir_lan.py --local` → http://127.0.0.1:18755 (teclas: Espacio bombo, F caja, D charles, J/K toms, E crash, I ride).
- Emulador de gafas: añadir `?emular` a la URL.
- Quest: `python servir_lan.py` → https://<IP-del-PC>:18754 y aceptar el aviso del certificado.

## F1 · la noche 1
- Noche de 2 temas («Apertura» y «Bombo Cero», el segundo con más rellenos), aplauso entre temas y resumen de la noche.
- 3 estilos con su tempo y su batería: techno 128, house 122 (charles abierto en el pad del charles), hard techno 145.
  Para probar: `?estilo=house` o `?estilo=hard`; `?laser` activa los láseres comprados.
- Mesa de luces (`js/luces.js`): una escena por parte del tema con colores, foco (wash, beam, láser), estrobo y entrada
  (fade, corte o blackout antes). Es el formato que editará el portátil de la víspera (F2).
