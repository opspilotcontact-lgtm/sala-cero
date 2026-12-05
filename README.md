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

## F2 · la víspera y la caja

- **Realidad mixta**: «Entrar (realidad mixta)» abre una sesión `immersive-ar`. El escritorio busca tu mesa real con detección de planos (horizontal, 0,45–1,15 m, delante de ti) y se apoya en ella; si no la encuentra, pone una mesa virtual. «Solo VR» y «Probar en el PC» usan un cuarto virtual.
- **Escritorio**: portátil con tres pestañas (Oyentes: contratar DJ · Cartel: tres diseños e imprimir · Mesa de luces: colores, foco, estrobo y entrada por parte, con un foco de prueba en la mesa), hoja con precios, promoción, extra y compras, teléfono de Tito con «ABRIR PUERTAS», impresora y fajo de billetes que adelgaza con los gastos.
- Se toca con la **punta de la baqueta** (o con clic en el PC). El cartel y el ticket se cogen con el **botón de agarre** y se quedan donde los sueltes.
- **La noche** sale de tus decisiones: estilo y temas según el DJ, público según caché, cartel, promo y precio; sin humo los haces lucen menos; tu cartel aparece a los lados del escenario.
- **Amanecer**: la impresora saca el ticket de caja (entradas, barra, gastos, beneficio, reputación, batería y luces). Desde el teléfono sigues a la víspera de la noche 2 (DJs más caros, láser y CO2 a la venta).
- La partida se guarda en el navegador (`salacero.partida`).

## F3 · la noche 2 y la criatura

- **Tres temas**: «Lleno», «Hielo» y «Techo». En la víspera de la noche 2 se pueden comprar láser, CO2 y pantallas 360° (todo no llega: hay que elegir).
- **CO2** (js/sala.js): seis chorros en el borde del escenario al empezar cada drop, con siseo.
- **Pantallas 360°**: las paredes laterales pasan a ser pantalla LED.
- **Brazos arriba**: el público los levanta en los drops con la energía alta, y todos con la criatura.
- **La criatura** (js/climax.js): en el break de «Techo» cada bombo que tocas hace temblar el techo y abre grietas de luz; caen trozos de yeso que se quedan flotando. En el drop final el techo se abre: **entero** si el subidón está lleno, **un agujero** si no. Por el hueco baja un ser de luz y cables con tres ojos que respira al tempo y lanza láseres. Siempre sale; tocar bien decide cuánto.
- **Cierre**: fundido a blanco y vuelves a tu habitación con un trozo de techo que brilla sobre tu mesa, el ticket y el cartel de la noche 3 («La nave») cerrado con candado.
