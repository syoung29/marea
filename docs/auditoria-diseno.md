# Auditoría de movimiento y usabilidad: Marea nueva

Hecha sobre `/nueva` con tres guías:

- **design-motion-principles** (kylezantos): su lista de señales de animación genérica y los criterios de Emil Kowalski, para decidir qué se anima, y de Jakub Krehel, para cómo se anima.
- **motion-design-skill** (LottieFiles): tiempos por tipo de elemento, curvas y estados de guardado, error y festejo.
- **ui-ux-pro-max-skill** (nextlevelbuilder): pautas de UX para el teléfono y la regla para apps de gimnasio: modo oscuro, naranja enérgico, progreso, planes y logros.

## El criterio

Marea se usa en el gimnasio, varias veces por semana, con el teléfono en una mano. Por eso:

- **Lo que se repite mucho** (cambiar de pestaña, navegar semanas, guardar series) va rápido y casi sin movimiento.
- **Lo que pasa pocas veces** (abrir la app, ver tu ciclo, subir un récord) puede lucirse.
- **Movimiento reducido:** si el teléfono pide movimiento reducido, todo queda quieto.

## Lo que se encontró y cómo quedó

| # | Hallazgo | Guía | Cambio |
|---|---|---|---|
| 1 | La entrada del encabezado (el texto que sube) se repetía en **cada** cambio de pestaña, en cuatro elementos iguales y además en los bloques | DMP: entrada igual en todo y animación sobre texto que no la necesita | Entrada solo al abrir la app; la línea de arriba no se anima. Al cambiar de pestaña, un fundido de 180 ms |
| 2 | Los números rodaban (1,4 s) cada vez que se dibujaba la pantalla, también al navegar semanas o guardar | Emil: lo frecuente no se anima | Ruedan solo la primera vez que ves cada pantalla |
| 3 | Las barras del ciclo tardaban 720 ms en arrancar todas (más del límite de 500 ms para un escalonado) | LottieFiles: escalonado total < 500 ms | Retraso tope de 450 ms en total; al tocar una semana, las barras ya no se vuelven a animar |
| 4 | El tipo de semana del ciclo se decía solo con color | UUPM n.º 37: no usar solo color | Leyenda con Carga, Descarga, Test o Competencia, y Esta semana |
| 5 | La barra de proyección animaba su ancho (provoca saltos) | DMP: no animar propiedades de diseño | Ahora anima `transform: scaleX` |
| 6 | Las tarjetas de Progreso subían al pasar el mouse sin ser tocables | Taste: solo sube lo que es un link | Sacado; solo las de entrenamiento, que sí se tocan |
| 7 | La hoja de carga desaparecía de golpe al cerrar | DMP y LottieFiles: salida ≈ 65% de la entrada, más sutil | Entra en 500 ms con la curva de las hojas de iOS y sale en 200 ms bajando 24 px |
| 8 | Si cerrabas la hoja o se bloqueaba el teléfono, perdías las series escritas | UUPM n.º 135: cambios sin guardar | **Borrador automático** por entrenamiento: se recupera al volver y la tarjeta dice «a medias · Seguir cargando». Se borra al guardar |
| 9 | Había que tocar cada casillero; las repeticiones abrían el teclado con decimales | UUPM n.º 63 y n.º 18 (teclado según el dato, siguiente campo) | Reps y segundos con teclado numérico; **Enter pasa al siguiente casillero** |
| 10 | El error de «cargá al menos una serie» aparecía sin más | LottieFiles: validación en línea; UUPM n.º 131 | Un sacudón corto sin rebote, el foco en el primer casillero y el mensaje se va cuando empezás a escribir |
| 11 | El error de «no hay lugar para guardar» se iba solo a los 4 s | UUPM n.º 138: los errores no se van con tiempo | Queda hasta que lo cerrás, con un botón × |
| 12 | Quitar una pausa no tenía vuelta atrás | UUPM n.º 140: deshacer en vez de confirmar | Aviso con **Deshacer** durante 7 s |
| 13 | Guardar no tenía una confirmación visual propia | LottieFiles: estado de éxito; UUPM n.º 27 | Tilde que se dibuja (350 ms), vibración corta y el tilde de la tarjeta se dibuja una vez |
| 14 | Subir un récord se veía igual que un guardado común | Regla de apps de gimnasio de UUPM (logros) y Emil (lo raro puede lucirse) | **Festejo de récord**: aviso naranja, Kilo salta (el único rebote de la app) y vibración doble |
| 15 | Mientras cargaba la barra 3D, el lugar quedaba vacío | UUPM n.º 19: contenido que salta | Silueta de la barra que se desvanece cuando arranca el 3D |
| 16 | Había demora de 300 ms al tocar y transiciones con la curva genérica | UUPM n.º 25; Emil: curvas propias | `touch-action: manipulation` y una sola curva propia en todo |

## Lo que se dejó como está, a propósito

- **Fondos vivos (WebGL) en el encabezado:** son el ambiente de cada pantalla y el kit los frena fuera de la vista y con la pestaña oculta.
- **La barra 3D girando:** es el objeto de la marca, y el kit muestra un cuadro quieto con movimiento reducido.
- **El título líquido:** solo reacciona al mouse; en pantallas táctiles queda quieto.
- **Los botones que se hunden al tocarlos (`scale(.97)`):** es la confirmación táctil que recomiendan las tres guías.
