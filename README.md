# Sala Cero

Juego VR para Quest 3S (three.js + WebXR, sin compilación). Eres el batería y el organizador de una sala de fiestas.
Diseño completo: doc «Sala de fiestas VR — definición del juego» (https://claude.ai/artifact/CadepPZfKd51ptxkHjz6DJ).

## F0 · la batería (este estado)
- Mandos = baquetas; gatillo = bombo. A/X recoloca el kit a tu altura; B/Y recalibra el retraso.
- Anillos de luz que se cierran sobre cada pad en el momento del golpe. Juicio: perfecto ±45 ms, bien ±130 ms.
- Un tema de techno generado por código (128 BPM, 2 min): intro, subida, drop, break libre, drop final y final.
- Golpe de luz: crash justo al entrar un drop. Subidón: si el medidor está lleno al entrar el drop final, estrobo.
- Batería con muestras reales CC0 («Unruly Drums», Karoryfer): 3 capas de fuerza x 2 tomas por pieza en `assets/bateria/`.

## Probar
- PC: `python servir_lan.py --local` → http://127.0.0.1:18755 (teclas: Espacio bombo, F caja, D charles, J/K toms, E crash, I ride).
- Emulador de gafas: añadir `?emular` a la URL.
- Quest: `python servir_lan.py` → https://<IP-del-PC>:18754 y aceptar el aviso del certificado.
