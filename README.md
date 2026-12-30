# Apex GP

Juego arcade cenital de monoplazas para navegador. Usa Node 24, instala con `npm ci` y arranca con `npm run dev`. Para probar la PWA ejecuta `npm run build` y `npm run preview -- --host 127.0.0.1 --port 4189`.

## Menús y mandos

Todos los menús, reglajes, ajustes, escuderías, clasificaciones, resultados y pausa se manejan con teclado o mando estándar de Gamepad API (incluido Steam Deck en modo mando). Usa flechas arriba/abajo o cruceta/stick izquierdo para mover el foco, izquierda/derecha para regular deslizadores y cambiar circuito desde la portada, Enter/espacio o A para seleccionar y Escape o B para volver. Tab y Mayús+Tab recorren los controles; el stick derecho desplaza los listados. El foco amarillo indica el control activo. Los selectores se confirman antes de aplicar cambios, especialmente los fichajes. Las opciones de nombre, color y reasignación de teclas tienen controles en pantalla accesibles sin teclado físico. En carrera Start abre/cierra la pausa; en el menú de pausa no se accionan los controles de conducción.

## Conducción

La cámara gira con el circuito. El coche se orienta automáticamente en la dirección del trazado y tú eliges la línea lateral. Frena al ver la guía roja y gira hacia el interior. El rebufo aumenta la aceleración y la punta. Salir de los límites invalida la vuelta para el récord. El depósito vacío reduce la velocidad a unos 50 km/h hasta repostar.

| Acción | Teclado | Mando |
| --- | --- | --- |
| Gas y freno | ↑ y ↓ | RT y LT |
| Dirección | ← y → | Stick izquierdo |
| Solicitar parada | B | X |
| Limitador | L | B |
| Pausa | Esc | Start |
| Zoom | + y − | RB y LB |

En pausa puedes cambiar el próximo compuesto y elegir reparaciones. Pide la parada antes de la última recta, mantente a la derecha junto al cartel BOX y activa el limitador. El carril guía el coche al garaje. Una infracción añade cinco segundos al servicio. La parada recupera como mínimo el combustible inicial. La pérdida se estima comparando el tiempo en el carril con el recorrido de la recta a 270 km/h.

En entrenamiento y contrarreloj usa **Pausa → Finalizar** para conservar el récord. El fantasma guarda muestras cada 80 ms. La clasificación tiene tres vueltas con tiempos rivales de referencia. Se aplica a la siguiente carrera rápida del mismo circuito. En los dos modos de temporada puedes clasificar desde los reglajes antes de cada GP. Cuando terminas, quienes siguen en pista se ordenan por distancia. Se conservan clasificaciones, presupuesto, mejoras y configuraciones en IndexedDB. No hay sincronización entre dispositivos ni reanudación a mitad de una vuelta.

## Proyecto

- `src/tracks.ts` contiene los 20 trazados. Para añadir uno, agrega nombre, dificultad y pares de coordenadas en decámetros siguiendo la recta común. El interpolador de Catmull-Rom remuestrea por distancia. El calendario de temporada está dimensionado para 20 rondas.
- `engine.ts`, `ai.ts` y `rules.ts` resuelven pasos de simulación, rivales y reglamento. `render.ts` conecta Phaser, atlas y sonido. `Game.tsx` recibe controles y dibuja el HUD.
- `cars.ts`, `drivers.ts`, `economy.ts` y `championship.ts` definen reglajes, fichajes, mejoras y resultados. `save.ts` gestiona Dexie.
- `npm test` ejecuta Vitest. `npm run lint` ejecuta Oxlint. Con el servidor de producción local activo y Chromium instalado para Playwright, `node smoke.mjs` prueba arranque offline, persistencia y acceso a los seis modos. `node check.mjs` captura portada y salida de escritorio en /tmp.
- Portada generada para el proyecto. Coches, vegetación, circuitos y sonidos son originales. Las fuentes Barlow se sirven localmente.

## Publicación

El flujo de GitHub Actions compila y publica desde master. En el repositorio de destino configura Pages con GitHub Actions y el dominio personalizado apexgp.alon.one. El DNS del subdominio debe apuntar al host de Pages de la cuenta. El archivo public/CNAME se incluye en dist. La primera visita necesita conexión. El service worker almacena el juego completo y espera al cierre de las pestañas de la versión anterior para activar una actualización.
