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

## Estilos duros

El DJ de hard techno trae un estilo distinto en cada tema: noche 1 «Apertura» (hard, 145) y «Hierro» (industrial, 150); noche 2 «Lleno» (hard acid, 148), «Hielo» (schranz, 156) y «Techo» (industrial).

- **Industrial**: retumbe saturado con cola de sala, golpes metálicos, estallidos de ruido y sirena en el drop final. Toms al final de cada frase.
- **Hard acid**: línea tipo 303 con filtro resonante, acentos y ligados, generada con semilla por tema; el filtro se abre hacia el drop final. Charles a semicorcheas antes de cada tiempo par.
- **Schranz**: bajo al galope, bucle de chapa a contratiempo, stabs saturados y doble bombo (gatillo) al final de cada compás.
- **Escuchar**: `?demo` en la portada → «Escuchar los estilos duros» los toca seguidos con un batería automático.
- La salida lleva limitador y recorte suave: los picos ya no pasan de 1.

## F4 · pulido

- **Víspera guiada**: flecha flotante sobre lo siguiente que hay que tocar, punto amarillo en la pestaña del portátil que falta y lista de pasos en el teléfono.
- **Tutorial en el primer tema de la noche 1**: ventanas más anchas (±180 ms, perfecto ±65 ms), etiquetas sobre cada pieza con la que toca resaltada, y pistas en el panel (bombo con el gatillo, charles, caja, crash del drop) que no se tapan al fallar. La calibración también muestra las etiquetas y resalta la caja.
- **Sonido**: murmullo del público que se oye tras la puerta durante el fundido y se abre al entrar; más bajo mientras suena un tema. El público grita al entrar cada drop.

## v0 · cierre (en curso)

- **Imprevistos**: cada víspera Tito plantea uno (rider, lluvia, influencer, vecinos, bebidas, portero) con dos opciones en el teléfono; cambian gasto, público, aforo o energía y salen en el ticket. No se repiten en la partida.
- **Estudio** (pestaña del portátil): tu capa para la base. Guitarra (power chords saturados), piano eléctrico, synth o **Tu voz**.
  - Rejilla de 16 pasos × 6 grados (1ª, 2ª, 3ª, 5ª, 7ª, 8ª) relativos al acorde que suene: el riff sigue la armonía de cada tema. Fila de bajo propio (nota / octava) que sustituye al del estilo en los drops.
  - Grabar: un compás de cuenta con metrónomo y 4 vueltas; lo que tocas en el teclado de la mesa (baqueta, ratón o teclas 1-6) se cuantiza a la rejilla, compensando el retraso calibrado.
  - Ajustes: brillo, distorsión, eco, sala (reverb), octava y **dónde suena** (drops · + break · todo el tema). «Inspírame» propone un riff.
  - La capa se guarda en la partida, suena en todos los temas de esa noche y suma un poco de energía inicial.
- **Micro de la mesa**: botón REC en su base (o «Grabar voz» en el Estudio). Pide permiso, cuenta 3-2-1 y graba 2 s; recorta el silencio, normaliza y guarda la muestra (localStorage, sobrevive entre partidas). Se convierte en el instrumento «Tu voz», afinado por la rejilla, con opción **Al revés**. Se puede agarrar con el botón de agarre y vuelve a su sitio al soltarlo.
- **Luz en realidad mixta** (`js/luzmr.js`): receptores invisibles sobre los planos que detectan las gafas (paredes, suelo, mesa) y sobre el cuarto virtual que suman la luz al passthrough sin taparlo: foco de prueba con gobo (puntos, rayas, láser), estrobo, brillo de la pantalla del portátil, el trozo de techo que late y luz cálida del amanecer al volver. Al abrir puertas, 2,4 s de láseres y bombo tras la puerta antes del fundido.
- Pendiente de probar en la Quest: el permiso del micro dentro de la sesión inmersiva y los planos reales.

## Tu tema (rediseño de la víspera)

La víspera ya no contrata DJ: **el artista eres tú**. En el portátil, la pestaña «Tu tema» es un asistente de 6 pasos que arranca de una plantilla sacada de los patrones reales del estilo:

1. **Estilo**: 8 estilos (techno, melódico, house, breaks, hard, industrial, acid, schranz), acordes (4 progresiones), tempo (±12 BPM) y título.
2. **Partes**: largo de intro, subida, drop, break, drop final y final, y si cada una acaba en redoble.
3. **Batería**: rejilla de 16 pasos × 7 piezas por parte. **Es la partitura que tocas esa noche.** Plantilla, vaciar, escuchar la parte en bucle y dificultad estimada (golpes/s del drop final). El crash de entrada de los drops lo pone el tema.
4. **Base**: qué capas suenan en cada parte (bajo, acordes, colchón, arpegio, melodía, estribillo).
5. **Melodía** y 6. **Estribillo**: el editor del Estudio (guitarra, piano, synth o tu voz del micro), afinado sobre tus acordes, con tu batería del drop sonando debajo. La melodía lleva además el bajo propio.

«▶ Escuchar todo» toca el tema entero con tu batería. «Tema listo» lo da por bueno; tocar algo después pide confirmarlo otra vez.

En la noche, la sala calienta con temas de tu familia de estilo y **tu tema cierra** (en la noche 2 es el del techo). Una pantalla a la izquierda enseña **cómo lo hiciste**: la línea de tiempo con tu batería y cada capa en su color, la cabeza de reproducción y un cartel con lo que entra y lo que sale en cada parte. El tema se guarda en la partida y la víspera siguiente se puede mejorar o empezar otro.

Economía: sin caché de DJ; el directo cuesta «Sonido en directo» (220 € / 320 €) y el tirón crece de la noche 1 a la 2. El cartel anuncia tu tema.

## Menús, primera vez y final del corte

- **Bienvenida** (solo la primera vez, `salacero.bienvenida`): 3 páginas, qué es el juego, la víspera y la noche.
- **Menú** (botón Y del mando izquierdo · Esc o M en el PC): volumen de música y batería (`salacero.ajustes`), dificultad, «Cómo se juega» y acciones según el momento (repetir o terminar el tema, recalibrar, recolocar mesa o batería, salir a la portada). En plena noche **pausa**: suspende el AudioContext y con él la base, la guía y las luces. Con el menú abierto las baquetas solo tocan el menú.
- **Fin del corte** (al amanecer de la noche 2, y al volver a entrar con el corte jugado): resumen de las dos noches con estrellas, caja final, tu tema sonando de fondo, «Escuchar» y **«Descargar WAV»**.
- **Exportar WAV** (`js/exportar.js`): un motor gemelo sobre un `OfflineAudioContext` toca la base y tu batería tal como la escribiste, programado por tramos de 1 s (todo de golpe tarda minutos). Unos 35 s en el PC para un tema de 2 min; en la Quest más.

Arreglo de rendimiento: cada nota de instrumento y de las voces duras con saturación se desconecta al acabar. Sin eso, Chrome seguía procesando su WaveShaper para siempre y el coste del drop crecía sin parar (también en vivo).

## Manos en la víspera (realidad mixta / VR)

- **Ratón** (`js/manos.js`): alfombrilla a la derecha del portátil. Gatillo de agarre cerca del ratón = cogerlo; lo deslizas y el cursor recorre la pantalla del portátil (la alfombrilla entera = la pantalla entera); gatillo = clic.
- **Teléfono y hoja**: gatillo de agarre cerca = te los llevas a la mano, de cara a los ojos (el teléfono, 1,6× más grande). Joystick = mover el foco amarillo al botón más cercano en esa dirección (repite si lo mantienes); gatillo o A/X = pulsar. Al soltar vuelven a la mesa.
- En la víspera el gatillo ya no suena a bombo. Tocar con la punta de la baqueta sigue funcionando.
