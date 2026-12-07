# Crónicas del Trono Fracturado

Ajedrez táctico con estética de fantasía medieval oscura. Motor de reglas FIDE determinista, IA con
minimax y poda alfa-beta, y un diorama 3D procedural con piezas articuladas.

**Estado: Fases 1 a 5 completadas, pantalla de batalla rediseñada y modo historia convertido en mapa de campaña con retratos reales y cinemáticas de diálogo.**

- **Fase 1** — reglas FIDE, IA, store con cola cinemática, interfaz jugable.
- **Fase 2** — escena 3D con iluminación física, post-procesado, tablero diorama con texturas
  procedurales, marco de fortaleza, braseros, partículas y fábrica de piezas articuladas.
- **Fase 3** — director de combate con coreografías de tres actos, cámara cinemática, hit-stop,
  escombros instanciados y eventos especiales (enroque, jaque, jaque mate).
- **Fase 4** — modo historia de cinco capítulos con prólogo, epílogo, retratos vectoriales,
  ambientación dinámica, desafíos FIDE y progreso en `localStorage`; modo clásico con bando,
  dificultad, escenario y reloj opcional.
- **Fase 5** — motor de audio procedural con Web Audio API, HUD con volumen, historial
  desplegable, moral del ejército y repetición de la última batalla.

## Stack

| Pieza | Versión |
| --- | --- |
| Vite | 8 |
| React | 19 |
| TypeScript | 7 (strict, `erasableSyntaxOnly`) |
| three | 0.187 |
| @react-three/fiber | 9 |
| @react-three/drei | 10 |
| @react-three/postprocessing + postprocessing | 3 / 6 |
| chess.js | 1.4 |
| zustand | 5 |
| framer-motion | 15 |
| vitest | 5 |

## Comandos

```bash
npm install
npm run dev        # servidor de desarrollo
npm run build      # typecheck (tsc -b) + build de producción
npm run preview    # sirve el build
npm test           # suite completa (360 pruebas)
npm run lint       # oxlint
```

## Arquitectura

```
src/
├── core/                 # Lógica pura: sin React, sin Three.js, sin DOM
│   ├── ChessEngine.ts    # Envoltorio de chess.js: reglas FIDE + metadatos enriquecidos
│   ├── BotAI.ts          # Minimax + alfa-beta, 4 dificultades, iterative deepening
│   ├── drama.ts          # Puntuación de intensidad dramática (función pura)
│   ├── constants.ts      # Valores, nombres y utilidades de casillas
│   ├── pieceSquareTables.ts
│   └── search/           # Motor de búsqueda propio de la IA
│       ├── position.ts   # Tablero 0x88, generación y make/unmake (validado con perft)
│       └── evaluation.ts # Evaluación material + posicional
├── engine3d/             # Motor visual: escena, materiales, piezas, partículas
│   ├── ArenaScene.tsx    # Canvas, fog, EffectComposer (Bloom + Vignette) y clima
│   ├── Atmosphere.tsx    # Luces, niebla y exposición interpoladas al capítulo
│   ├── Weather.tsx       # Lluvia, brasas y polvo instanciados
│   ├── Board3D.tsx       # 64 losas, marco de fortaleza, almenas, torres, piezas
│   ├── CombatStage.tsx   # Monta el director y el pool de efectos, corre su useFrame
│   ├── CombatGhosts.tsx  # Pieza derrotada que cae y se desintegra
│   ├── boardLayout.ts    # Casilla → coordenada del mundo (módulo hoja, sin three)
│   ├── boardLabels.ts    # Coordenadas diegéticas a–h / 1–8 orientadas por bando
│   ├── Coordinates.tsx   # Etiquetas planas sobre el marco del tablero
│   ├── ModelPiece.tsx    # Carga híbrida de `.glb` con clon, escala y clips
│   ├── models/modelPreload.ts # Precarga de los seis `.glb` con progreso observable
│   ├── PieceFactory.tsx  # Piezas articuladas por facción, pedestal y emblema
│   ├── rig.ts            # Nombres de nodos del rig (contrato para la Fase 3)
│   ├── geometry.ts       # Catálogo de geometrías compartidas y layout del tablero
│   ├── materials.ts      # Paletas por facción y materiales de arena (cacheados)
│   ├── textures.ts       # CanvasTexture procedurales: mármol, obsidiana, piedra, fuego
│   ├── RunicIndicators.tsx
│   ├── Brazier.tsx       # Brasero forjado: cesta, leños, llamas y ascuas por preset
│   ├── Sparks.tsx        # 220 chispas en un único InstancedMesh
│   ├── CameraRig.tsx     # Interpolación damping entre presets de cámara
│   └── cameraPresets.ts
├── animation/            # Coreografías: sin React, consume el store y manipula THREE
│   ├── events.ts         # Contrato lógico → cinemática (eventos puros y ordenados)
│   ├── CombatDirector.ts # Línea de tiempo, poses por rig, limpieza y liberación del tablero
│   ├── cameraDirective.ts# Encuadre temporal compartido con CameraRig + trauma de sacudida
│   ├── easing.ts         # Curvas de interpolación puras
│   ├── mountResolver.ts  # Corrige el punto de montaje de la pieza al iniciar la animación
│   ├── directorStatus.ts # Flag ligero para que la UI 2D ceda el reloj al director
│   ├── duelCamera.ts     # Punto medio, distancia y perpendicular del duelo
│   ├── cinematicPlan.ts  # Reescala la cola según la intensidad elegida
│   └── effects/EffectsPool.ts # Escombros, proyectiles, ondas, estelas y destellos
├── campaign/           # Datos puros: personajes, capítulos, ambientes, recompensas
│   ├── factions.ts      # Identidad y paletas de la Orden del Alba y la Legión de Ceniza
│   ├── characters.ts    # Reparto medieval y estilos de retrato vectorial
│   ├── chapters.ts      # Cinco capítulos: FEN, objetivo, dificultad, diálogos y recompensa
│   ├── objectives.ts    # Evaluación pura de objetivos (mate o caza) sobre MoveRecord
│   ├── ambience.ts      # Paletas de luz, niebla, antorchas y clima por capítulo
│   ├── scenarios.ts     # Escenarios del modo clásico
│   ├── tempo.ts         # Relojes de ajedrez (Blitz, Rápida, sin límite)
│   ├── cosmetics.ts     # Reliquias que reescriben las runas de las piezas
│   └── progress.ts      # Persistencia de la campaña y del acabado elegido
├── audio/              # Síntesis en tiempo real, sin archivos externos
│   ├── SoundEngine.ts   # Web Audio API: piedra, acero FM, arcano, asedio, cuerno, fanfarria
│   ├── cues.ts          # Mapa puro de MoveRecord/GameStatus → efectos
│   └── useSoundBridge.ts# Puente entre el store y el motor de audio
├── settings/
│   └── preferences.ts    # Preferencias tipadas, saneado, presets gráficos y cinemáticos
├── game/
│   ├── autosave.ts       # Autoguardado en localStorage y replay de la crónica
│   ├── useAutosave.ts    # Suscripción al store que guarda/limpia la partida
│   └── review.ts         # Fotogramas de revisión y etiquetas algebraicas
├── store/
│   ├── useGameStore.ts   # Zustand: espejo del tablero + cola cinemática + reloj + misión
│   ├── useSettingsStore.ts # Zustand: volúmenes, escala, presets; persiste y sincroniza audio
│   └── useCampaignStore.ts # Zustand: progreso, capítulo activo, fase y recompensas
└── ui/                   # React: menú, HUD compacto, barra inferior, paneles, campaña
    ├── GameHUD.tsx       # Barra superior con bandos, relojes e indicador de estado
    ├── BattleDock.tsx    # Cámaras, vista 2D, emblemas, pausa y salto de cinemática
    ├── BattlePanel.tsx   # Panel plegable: capturas, moral, objetivo y crónica SAN
    ├── LastMovePill.tsx  # Última jugada siempre visible
    ├── hudStatus.ts      # Funciones puras de estado del HUD y resumen de batalla
    ├── CampaignMap.tsx   # Pergamino interactivo con nodos, sellos y tarjeta de misión
    ├── StoryCutscene.tsx # Diálogo cinemático con retratos, máquina de escribir y sonido
    ├── PortraitAvatar.tsx # Retrato real (`jpg`) con respaldo pictórico
    ├── BattleLoadingOverlay.tsx # Despliegue de ejércitos con barra de progreso
    ├── SettingsPanel.tsx / PauseMenu.tsx / ResultsModal.tsx / ReviewPanel.tsx
    └── ThemeSetter.tsx   # Escala de interfaz y preset gráfico en el documento
```

Regla de dependencia: `ui | engine3d | audio | settings | game → store → animation/campaign/core`.
Ningún archivo de `core/` importa React ni Three.js; `campaign/`, `settings/` y `game/` son funciones puras
y datos planos, sin React, sin Three y sin tocar el store.

## Separación de responsabilidades

1. **`ChessEngine`** es la única autoridad de reglas. Envuelve `chess.js` y devuelve `MoveRecord` con
   metadatos por jugada: `isCapture`, `capturedPiece`, `capturedSquare`, `isCastling`, `castlingSide`,
   `isPromotion`, `promotionPiece`, `isEnPassant`, `isCheck`, `isCheckmate`, `isStalemate`, `isDraw`,
   balance material antes/después y `drama` (0-1).
2. **`BotAI`** no toca el estado del juego: recibe un FEN y devuelve una jugada con su evaluación, línea
   principal y nodos visitados.
3. **`animation/events.ts`** traduce un `MoveRecord` a una secuencia determinista de eventos con duración,
   prioridad y parámetros de cámara. La UI decide *cuándo* reproducirlos; el motor decide *qué* ocurre.
4. **`useGameStore`** mantiene la cola de eventos y bloquea la interacción mientras `isResolving` es
   verdadero, de modo que nadie puede mover durante una coreografía de combate.
5. **`engine3d/`** solo lee del store (posiciones, selección, destinos legales, modo de cámara, capítulo) y
   escribe una cosa: `selectSquare` al pulsar una losa. No conoce reglas de ajedrez.
6. **`campaign/objectives.ts`** decide si una jugada cumple el objetivo del capítulo (matar o cazar una
   pieza) a partir del `MoveRecord` y del `GameStatus`; el tablero no gana por sí solo, gana porque el
   store aplica ese veredicto.
7. **`audio/`** nunca habla con Three ni con React Three Fiber: escucha el store y sintetiza. El juego
   funciona igual con el audio silenciado o sin `AudioContext`.
8. **`ui/hudStatus.ts`** deriva el texto del HUD, la etiqueta SAN de la última jugada, la acción
   contextual de la barra inferior y el resumen de resultados como funciones puras: los componentes solo
   pintan lo que devuelven, así que el estado del turno y del combate se puede probar sin DOM.
9. **`settings/preferences.ts`** y **`game/`** no conocen componentes: sanean lo que llega de
   `localStorage`, deciden presets y reconstruyen posiciones. `useSettingsStore` y `useAutosave` son los
   únicos que hablan con el navegador.

## Motor de la IA

`chess.js` calcula notación SAN, por lo que cada `moves({verbose:true})` regenera el árbol completo
(~4 000 nodos/s). Para la búsqueda se usa un tablero 0x88 propio (`core/search/position.ts`) que genera
movimientos sin notación: **80 000 - 190 000 nodos/s**, con `make`/`unmake` incremental.

La corrección del generador está anclada a los valores perft de referencia:

| Posición | perft |
| --- | --- |
| Inicial | 20 · 400 · 8 902 · 197 281 · 4 865 609 |
| Kiwipete | 48 · 2 039 · 97 862 |
| Final de peones | 14 · 191 · 2 812 · 43 238 |
| Coronaciones | 6 · 264 · 9 467 |
| Clavadas | 44 · 1 486 · 62 379 |

Perfiles: **Escudero** (profundidad 2, ventana de error 200 cp), **Caballero** (3 / 80), **Comandante**
(4 / 30), **Gran Maestre** (6 / determinista). Todos ejecutan *iterative deepening* con presupuesto de
tiempo y de nodos, y devuelven la mejor jugada de la última profundidad completa, por lo que nunca
congelan la interfaz.

## Diorama 3D

**Escena** (`ArenaScene.tsx`): `<Canvas shadows="soft" dpr={[1, 2]}>` con `ACESFilmicToneMapping`,
exposición por capítulo, `fogExp2` a ras de suelo y la paleta cinematográfica de tres puntos:
`hemisphereLight` cálido (`#ffe8c8` cielo / `#2a221d` suelo, 0.65), `directionalLight` principal cálida
(`#fff0d6`, 1.65) con sombras suaves, `rim light` azul acero (`#8ab4f8`, 0.55) que recorta las siluetas de
la Legión de Ceniza y cuatro `PointLight` ámbar (`#ff8c3b`, `decay 2`) en los braseros. El `shadow-mapSize`
lo dicta el preset gráfico (2048² en `Alto`, 1024² en `Medio`, sin sombras en `Bajo`). Los capítulos
conservan su identidad cromática (obsidiana, tormenta, ruinas, infierno) pero con los mismos ratios de
exposición y relleno, de modo que las armaduras y los rostros de los `.glb` se leen sin perder la penumbra.
Post-procesado
con `EffectComposer`: `Bloom` contenido (`intensity={0.3}`, `luminanceThreshold={1.15}`,
`luminanceSmoothing={0.18}`) para que ningún emisivo genere halos cegadores, y `Vignette` cinematográfico
(0.24 / 0.72).

**Layout sin recortes**: la pantalla de batalla está fijada al viewport con `width: 100%` +
`max-width: 100vw`, alto `100dvh`, `box-sizing: border-box` y `overflow: hidden`, con relleno
`env(safe-area-inset-*)` (listo para empaquetar en Android) y grid de tres filas
(`auto minmax(0, 1fr) auto`): barra superior, diorama, barra inferior. Se usa `100%` y no `100dvw` porque
las unidades de viewport incluyen la barra de desplazamiento y empujaban el panel derecho fuera de pantalla
en pantallas de 1280 y 1366 px. `html`, `body` y `#root` llevan `overflow-x: hidden` y `max-width: 100%`.
El cuerpo usa una sola columna (`minmax(0, 1fr)`) y solo abre la segunda columna con
`clamp(248px, 22vw, 320px)` cuando el panel lateral está desplegado (`.battle-body.has-panel`).
`.battle-body`, `.board-stage` y `.arena-canvas` declaran `flex: 1 1 auto` con `min-width: 0` /
`min-height: 0` y sin `aspect-ratio`, así que el lienzo 3D ocupa todo el hueco disponible en lugar de
encogerse en una caja cuadrada de 230 px; en pantallas de 886 px el diorama gana el ancho completo porque
la crónica arranca colapsada. El encabezado acota el nombre del comandante con `overflow: hidden` y
elipsis, así que **LEGIÓN DE CENIZA** nunca desborda. Hay puntos de ruptura a 1024 px, 720 px y 700 px de
alto: bajo 1024 px el panel lateral nace colapsado y se abre como cajón sobre el tablero.

**Tablero** (`Board3D.tsx`): 64 losas `RoundedBoxGeometry` con bisel real. Cada casilla clara es
**travertino cálido** y cada oscura **pizarra/basalto**, dibujados en `CanvasTexture` de 512 px con un PRNG
sembrado: estratos horizontales, moteado radial, vetas largas, poros de piedra, bisel tallado en el borde y,
en la pizarra, grietas finas e incrustaciones discretas de bronce envejecido. Cada losa lleva **albedo,
`bumpMap` y `roughnessMap`** (más un `emissiveMap` que solo contiene el bronce de las incrustaciones a baja
intensidad), así que la luz rasante dibuja el relieve y **no hay ningún emisivo azul o violeta**: el
`emissiveIntensity` de la pizarra es 0.12 y su color es ámbar, de modo que el `Bloom` no la quema en blanco.

**Micro-variación tonal por casilla**: `materials.ts` deriva cinco variantes por familia (10 materiales
compartidos, no 64) con tono ±7 % y rugosidad ±0.056, y `tileMaterialFor(light, square)` reparte las
casillas con un hash FNV determinista. El tablero deja de ser un damero plano sin coste de memoria extra.

**Bastidor** (`Frame`): zócalo labrado de dos alturas, cimentación de piedra, **carril de madera oscura**
con textura de veta y relieve, muro trasero con almenas y muros laterales bajos, cuatro torreones de piedra
con abrazadera de bronce y **esquinas con placas de hierro y remaches de bronce** (`frame-bracket`,
`frame-rivet`; 24 remaches en `Alto`/`Medio` y 8 en `Bajo`). Las coordenadas grabadas (`a–h`, `1–8`) siguen
sobre el bisel. El muro frontal queda **por debajo de la superficie de las losas** y sin almenas, así que la
fila 1 nunca se tapa en la vista táctica a 45°.

**Braseros** (`Brazier.tsx`): cuatro forjas en las esquinas con pedestal de piedra labrada, columna y cazo
de hierro, **cesta enrejada** de barras radiales con dos aros de bronce, tres leños carbonizados con brasas
encendidas, tres lenguas de llama superpuestas (blanco cálido, ámbar, naranja) más halo, y **ascuas
instanciadas** que suben girando. La llama parpadea con ruido sumado de senos en `useFrame` y la amplitud,
el número de barras y la densidad de ascuas se escalan por preset: en `Bajo` la cesta usa 5 barras, no hay
ascuas y el parpadeo se reduce al 35 %. El `PointLight` de cada brasero es ámbar (`#ff8c3b`) con
`decay={2}` y `distance={11}`. A esto se suman las 220 chispas globales de `Sparks` en un único
`InstancedMesh`.

**Indicadores tácticos**: anillos rúnicos en el suelo sincronizados con el store — oro para la casilla
seleccionada, azul arcano para movimientos legales y carmesí pulsante para capturas.

**Piezas** (`PieceFactory.tsx`): cada pieza es una jerarquía de `THREE.Group` nombrados
(`root → base → torso → head`, `rightArm → weapon`, `leftArm → shield`, `cape`) lista para que el
`CombatDirector` anime arma, escudo y capa sin tocar la malla. Sin conos con aros: cada clase se esculpe con
perfiles de torno de alta resolución (64 segmentos) y elementos distintivos legibles en cenital.

| Pieza | Silueta | Altura |
| --- | --- | --- |
| Peón | Yelmo con visera, cresta y escudo redondo con umbo | 0.74 |
| Torre | Torreón octogonal con hiladas de ladrillo, puerta arqueada, antorchas y seis almenas | 0.82 |
| Caballo | Cabeza de corcel extruida con crin, orejas, testuz armada y lanza en ristre | 0.97 |
| Alfil | Mitra ranurada de cuatro faldones con cruz y báculo tallado sin aros | 1.20 |
| Dama | Corona de ocho puntas afiladas, cetro con orbe y capa articulada | 1.33 |
| Rey | Corona imperial con cuatro arcos y cruz rematada, espada larga al frente | 1.53 |

Los anillos emisivos (`Torus`/`Ring`) desaparecieron de las bases y de los báculos: el material rúnico solo
aparece en incrustaciones rectangulares y en los ojos, y los emisivos bajaron a 1,25-1,6 para no
reventar el tone mapping.

**Modelos externos** (`engine3d/ModelPiece.tsx`): las seis clases están publicadas en `public/models/`
(`pawn`, `rook`, `knight`, `bishop`, `queen`, `king`), así que el tablero ya se dibuja con modelos Mixamo
reales; las siluetas esculpidas quedan como respaldo si un archivo falta, falla o se retira. Cada instancia se clona con `SkeletonUtils.clone`, así que las
32 piezas tienen esqueleto y mezclador independientes; `useAnimations` arranca `idle` en bucle **con un
desfase inicial aleatorio** para que el ejército no respire al unísono, cambia a `walk` durante la marcha y
dispara `attack`/`death` con `LoopOnce` + `clampWhenFinished = true` sincronizados con los actos del
`CombatDirector`.

El tamaño se mide con `measureModelBounds`, que une la caja del `SkinnedMesh` (Three la calcula con
`getVertexPosition`, es decir, con la misma piel que el shader) con la caja de las posiciones de los huesos.
Hacen falta las dos porque cada archivo tiene una particularidad: en `pawn`/`king`/`bishop` la malla incluye
armadura por encima del hueso de la cabeza, mientras que la dama trae el bind pose horizontal (su malla mide
0,21 de alto pero su esqueleto 1,68). Con la unión, los seis modelos caen en una banda de escala de 0,69× a
0,80× y quedan a 1,35 unidades locales (0,91–1,20 en el mundo, con la escala de clase):

| Modelo | Medida de origen | Escala | Local | Mundo |
| --- | --- | --- | --- | --- |
| `pawn.glb` | 1.806 | ×0.747 | 1.350 | 0.908 |
| `king.glb` | 1.820 | ×0.742 | 1.350 | 1.196 |
| `bishop.glb` | 1.777 | ×0.760 | 1.350 | 1.018 |
| `knight.glb` | 1.844 | ×0.732 | 1.350 | 0.996 |
| `queen.glb` | 1.681 | ×0.803 | 1.350 | 1.129 |
| `rook.glb` | 1.951 | ×0.692 | 1.350 | 1.041 |

Los rigs Mixamo vienen con `Armature` a escala `0.01` y una rotación de 90° en el nodo de malla, de modo que
la geometría local no está en el espacio del render. El `SkinnedMesh` hereda además una `boundingSphere`
dimensionada en ese espacio local, y con ella el frustum la descartaba en cuanto la cámara se movía: por eso
`hardenMeshes` pone `frustumCulled = false` en todas las mallas del clon. Si la medida sale degenerada se usa
`MIXAMO_FALLBACK_SCALE` (0.0135) y, si la instancia final no alcanza el 40 % de la altura objetivo, se lanza
un error que devuelve la pieza a su escultura en lugar de dejarla invisible. Estas cifras están cubiertas por
`modelScale.test.ts`, que carga los `.glb` reales y verifica la escala (sin Three/WebGL).

| Ajuste | Valor |
| --- | --- |
| Altura normalizada | 1.35 unidades de tablero (malla ∪ esqueleto), escala por clase en el nodo raíz |
| Frustum culling | desactivado en todas las mallas del clon |
| Escala de respaldo | 0.0135 si la caja de geometría es degenerada |
| Frente del rig | `+Z` verificado con los huesos `LeftToeBase`/`Toe_End` de los tres Mixamo |
| Orientación | `pieceYaw()` gira cada facción 180° para mirar al centro del tablero |
| Tinte Orden del Alba | `#fff3dd` con emisivo propio a 0.07 (sin tocar metalness ni rugosidad) |
| Tinte Legión de Ceniza | `#ded4dc` con emisivo propio a 0.12 (sin tocar metalness ni rugosidad) |

El tinte multiplica el color del material clonado y conserva sus texturas PBR: al no sobrescribir
`metalness`/`roughness`, los modelos `.glb` mantienen su aspecto nativo en lugar de quedar oscurecidos.
`ModelBoundary` captura cualquier error de carga y devuelve la pieza a su versión esculpida, y el
`Suspense` interno muestra la escultura mientras llegan los bytes, de modo que la escena nunca se queda en
blanco.

**Pedestales de facción**: cada modelo se apoya en un pedestal circular biselado en `y = 0`
(`pedestal-base`, `pedestal-ring`, `pedestal-lip`). La Orden del Alba usa marfil pulido con aro exterior de
bronce envejecido (`#efe4c8` / `#8a6a35`) y la Legión de Ceniza obsidiana con aro de cobre rojizo
(`#221c26` / `#9c4d2c`), de modo que el bando se lee desde cualquier ángulo incluso en cenital. El pedestal
solo se dibuja cuando la pieza muestra un modelo (`.glb` o escultura).

**Emblemas tácticos**: visibles **por defecto** (`showEmblems: true`) durante el turno activo y ocultos
automáticamente mientras hay una cinemática (`isResolving`). Cada pieza lleva un sprite `emblem-<color>-<tipo>`
con su glifo (♟♞♝♜♛♚) generado por `CanvasTexture`; la tecla `E` o el botón `Emblemas` de la barra
inferior los conmutan.

**Facciones**: Orden del Alba (acero pulido, oro, marfil, capa azul) frente a Legión de Ceniza (acero
negro, bronce envejecido, carmesí emisivo).

**Rendimiento**: un catálogo único de geometrías (`GEO`) y materiales cacheados por facción se comparten
entre las 32 piezas; las partículas van instanciadas; el chunk de la escena se carga con `React.lazy`, de
modo que el bundle inicial es de 167 kB gzip y el motor 3D (331 kB gzip, con el cargador de `.glb`) solo
se descarga al entrar en batalla. Los tres presets gráficos (`Bajo` / `Medio` / `Alto`) apagan sombras,
Bloom, viñeta y parte de las brasas en equipos modestos.

## Pantalla de batalla campal

Tres franjas sobre `100dvw × 100dvh` con `overflow: hidden`: barra superior compacta, diorama a todo el
hueco y barra inferior de controles. Nada compite con el tablero.

**Barra superior** (`ui/GameHUD.tsx`): estandarte, emblema y reloj de cada bando en los extremos, centro
con el indicador de estado. El texto lo decide una función pura (`ui/hudStatus.ts`): `Turno de la Orden
del Alba` / `Turno de la Legión de Ceniza`, `¡Jaque al rey!`, `El rival medita su jugada…`, y mientras
`isResolving` es verdadero se queda en `Captura en curso` / `Combate en curso` con el color del bando
atacante; el encabezado solo cambia cuando la cinemática termina y el tablero vuelve a aceptar jugadas.
La píldora `ui/LastMovePill.tsx` muestra siempre la última jugada en SAN (`7... gxh5`), con la pieza
derribada cuando la hubo, y se atenúa durante el combate.

**Panel lateral derecho** (`ui/BattlePanel.tsx`): piezas capturadas y ventaja material, moral del
ejército, objetivo del capítulo y crónica SAN en acordeón. Es plegable con el botón `☰` del HUD y nace
colapsado bajo 1024 px, donde se abre como cajón sobre el tablero en lugar de robarle ancho. Un test lee
`src/index.css` para verificar el ancho completo del diorama, el `aspect-ratio: auto` y la variante
`.has-panel`.

**Barra inferior** (`ui/BattleDock.tsx`): cámaras `Táctica 45°`, `Cenital` y `Libre`, alternancia
`Vista 2D` / `Diorama 3D`, `Emblemas`, `Pausa` (`Esc`) y, únicamente durante una captura, `Saltar
cinemática`. La acción contextual la resuelve `dockAction(isResolving)` en `ui/hudStatus.ts`, así que la
barra nunca enseña dos acciones contradictorias ni deja el tablero bloqueado sin salida.

**Coordenadas diegéticas** (`engine3d/boardLabels.ts` + `Coordinates.tsx`): 32 etiquetas planas sobre el
marco, `a–h` en los bordes cercano y lejano, `1–8` en los laterales, giradas 180° cuando el jugador lleva
la Legión de Ceniza.

**Ajustes persistentes** (`settings/preferences.ts` + `store/useSettingsStore.ts`): volumen separado de
música y efectos, silencio, escala de interfaz (0.85–1.25 vía `--ui-scale`) e intensidad cinemática
`Completa` / `Breve` / `Desactivada`. Todo se sanea al cargar y se guarda en `localStorage`.

| Preset | Sombras | Bloom | Brasas | DPR |
| --- | --- | --- | --- | --- |
| `Bajo` | no | no | 35 % | [1, 1] |
| `Medio` | 1024² | 0.22 | 70 % | [1, 1.6] |
| `Alto` | 2048² | 0.30 | 100 % | [1, 2] |

### Identidad de facción y atmósfera de arena

`engine3d/models/modelTint.ts` clona los materiales de cada `.glb` y los separa en dos lenguajes visuales sin
duplicar ningún archivo: la **Orden del Alba** multiplica el albedo por `#f6f0e4`, sube `metalness` +0.18 y baja
`roughness` −0.12 hasta parecer acero templado; la **Legión de Ceniza** oscurece hacia `#38282e` conservando
`normalMap` y `roughnessMap`. Ambos añaden un borde fresnel real inyectado con `onBeforeCompile` sobre
`MeshStandardMaterial` (ámbar `#ffd98e` a 0.14 frente a brasa `#ff3b1f` a 0.32), compartiendo un único programa de
shader gracias a `customProgramCacheKey`. Los emblemas flotantes siguen la misma lógica: medallón de marfil con
glifo oscuro y borde dorado contra medallón de obsidiana con glifo brillante y borde carmesí.

`engine3d/ArenaTerrain.tsx` construye el exterior de cada arena con `<Sky>` y `<Environment>` procedurales
(`Lightformer`, sin descargas de red), un terreno de 34×34 unidades con relieve esculpido por vértices que
permanece plano en el área de juego (`engine3d/terrainProfile.ts`), suelos PBR procedurales de 512² con `map`,
`bumpMap` y `roughnessMap` para hierba, trigo, arena, basalto y losas (`createGroundTextures`), agua con olas
animadas, aspas de molino girando, espigas y briznas instanciadas que ondulan, palmeras meciéndose, barcos
balanceándose, estandartes de tela ondeando y motas atmosféricas (polen dorado o brasas) cuya densidad la fija
el preset gráfico. La vista previa de `ui/ScenarioPreview.tsx` usa una cámara baja y cercana para lucir el
relieve y el horizonte.

La detección de móvil (`pointer: coarse` o ancho ≤ 820 px) arranca en `Bajo`; el escritorio arranca en
`Alto` con cinemática `Completa`. Los presets los consumen `ArenaScene` (sombras, DPR, `EffectComposer`),
`Sparks` y `Weather` (densidad de partículas).

**Persistencia y resultados**: `game/autosave.ts` guarda la partida en cada jugada (posición, crónica,
bando, dificultad, ambiente, misión y reloj) y `Continuar` la restaura rejugando los SAN sobre
`chess.js`; se borra al terminar. `ui/ResultsModal.tsx` anuncia la causa exacta (`endReasonLabel`),
turnos, capturas y jaques; `Revisar jugadas` abre `ui/ReviewPanel.tsx`, que reconstruye un fotograma por
posición con `game/review.ts` y permite recorrerlos en un tablero 2D.

## Sistema de combate (Fase 3)

`CombatDirector` consume la cola de `animation/events.ts` sin que el store sepa cómo se dibuja nada:
lee `activeEvent`, lo reproduce y llama a `completeActiveEvent()` al terminar. Mientras dura, el
tablero sigue bloqueado por `isResolving`; si el usuario reinicia, deshace o cambia de vista, el
director detecta que el evento desapareció, restaura todas las poses y **no** avanza la cola. Si el
componente 3D se desmonta a mitad de secuencia, completa el evento para no dejar el tablero muerto.

| Tramo | Tiempo | Qué ocurre |
| --- | --- | --- |
| Enfoque | 0 – 460 ms | `CameraRig` baja a un contrapicado de 33° mientras el atacante se planta a distancia de cuerpo a cuerpo y gira hacia el defensor |
| Ejecución | 460 – 1440 ms | Anticipación hacia atrás y golpe rápido; el defensor queda en guardia, girado hacia el atacante |
| Impacto | 1440 – 1500 ms | Hit-stop de 60 ms, chispas en el punto de contacto, destello, onda y sacudida |
| Desenlace | 1500 – 2200 ms | Retroceso, caída real sobre las losas y desintegración; la cámara vuelve al preset |

El defensor no se limita a girar sobre sí mismo: el atacante se detiene a entre 0,46 y 0,72 unidades del
rival (nunca lo atraviesa), el defensor lo encara, el choque de armas emite escombros brillantes y una
estela en el punto exacto de contacto, y tras el impacto retrocede, cae de espaldas y se disuelve. Si los
modelos son `.glb`, se disparan los clips `attack` al ejecutar y `hit`/`death` al impactar y caer.

**Encuadre del duelo** (`animation/duelCamera.ts`): la cámara no persigue el destino de la captura, sino el
punto medio entre atacante y defensor, a `max(3.6, separación × 1.45)` unidades y desplazada en
perpendicular al eje del duelo, con `fov` 40 y altura 0.98. Así una captura diagonal o de torre a torre
mantiene a los dos combatientes completos en cuadro. `bothInFrame` mide cada pieza contra el eje óptico y
está cubierto para separaciones de 0,6 a 7 unidades y lienzos de 0.75 a 1.6 de aspecto.

**Intensidad cinemática** (`animation/cinematicPlan.ts`): el ajuste `Completa` / `Breve` / `Desactivada`
reescala la secuencia antes de encolarla (factor 1 / 0.45 / 0.12) manteniendo los actos coherentes
(`focus < execution < impact < duration`) y con suelos de 140 ms por evento y 24 ms de hit-stop, de modo
que un intercambio rápido se lee aunque la cinemática esté casi apagada.

Coreografías por clase: `cleave` (peón y rey: carga, tajo y estela), `lanceCharge` (caballo:
embestida con lanza baja), `arcaneBolt` (alfil: canaliza y dispara un proyectil emisivo), `siegeShot`
(torre: retroceso físico, proyectil pesado y onda expansiva) y `royalTeleport` (dama: dos destellos y
tajo circular de 360°).

Desplazamiento táctico: rebote sinusoidal sobre `root`, *pitch tilt* en `torso`, polvo en las losas y,
para el caballo, salto parabólico de 0,62 unidades con giro completo en el aire y micro-sacudida al
aterrizar. Eventos especiales: enroque con cruce sincronizado de rey y torre, pulso de advertencia
sobre el rey en jaque y jaque mate con cámara orbital lenta y caída del monarca.

El pool de efectos es un `EffectsPool` de three puro: 480 escombros en un `InstancedMesh` con
gravedad, proyectiles, ondas expansivas, estelas y dos luces de destello reutilizables.

## Modo historia (Fase 4)

Cinco capítulos lineales, cada uno con prólogo, batalla y epílogo. Los datos viven en
`campaign/chapters.ts`: FEN inicial, color del jugador, dificultad del rival, ambiente, diálogos y
recompensa. Nada de eso toca las reglas: cualquier posición se valida con `chess.js` y el motor FIDE
juzga cada jugada.

| Cap. | Título | Objetivo | Rival | Ambiente |
| --- | --- | --- | --- | --- |
| I | Amanecer en la Frontera | Mate desde la posición inicial | Caballero · Vespera | Amanecer |
| II | El Puente de Obsidiana | Resiste el Asedio: material −330 y aun así mate | Comandante · Vespera | Obsidiana |
| III | Tormenta en el Paso de Hierro | Caza al Comandante: captura la dama enemiga | Comandante · Malakor | Tormenta |
| IV | La Catedral en Ruinas | Final de torres, material igualado | Gran Maestre · Vespera | Ruinas |
| V | El Salón del Trono en Llamas | Mate al Rey Usurpador | Gran Maestre · Malakor | Infierno |

**Objetivos fuera del reglamento, dentro de las reglas.** `campaign/objectives.ts` es una función pura
`(misión, MoveRecord, GameStatus) → resultado`. El objetivo `hunt` se cumple en el instante en que el
`MoveRecord` confirma la captura de la pieza objetivo por el bando correcto; el store convierte ese
veredicto en `status.isGameOver` con `endReason: 'mission'`, sin que `ChessEngine` deje de ser la única
autoridad de legalidad.

**Progresión.** `campaign/progress.ts` guarda `{ completed, cosmetics, bestPlies }` en
`localStorage` (clave `trono-fracturado.campaign.v1`), sanea cualquier archivo corrupto y desbloquea los
capítulos en cadena. `useCampaignStore` añade la máquina de fases `menu → prologue → battle → epilogue`
y entrega la recompensa del capítulo una sola vez.

**Mapa de campaña.** `ui/CampaignMap.tsx` sustituye la cuadrícula de tarjetas por un pergamino oscuro
dibujado en SVG (`campaign/atlas.ts`): relieve de montañas, ríos, un río de lava, contornos, grano con
`feTurbulence`, fortalezas, catedral y ciudadela, y un **sendero punteado** (`routePath`) que une los cinco
capítulos en orden. Cada capítulo es un nodo interactivo con su sello heráldico y tres estados —
`Completado` con estandarte dorado, `Disponible` con pulso luminoso y marcador de ejército, `Sellado` con
candado y niebla— resueltos por la función pura `nodeState(completed, unlocked)`. Al seleccionar un nodo se
abre la **tarjeta de misión**: retrato del comandante rival, objetivo táctico (`Mate`, `Caza al
Comandante`), dificultad y ELO del perfil, ambiente, recompensa, mejor marca y `Iniciar Capítulo`.

**Retratos reales.** `ui/PortraitAvatar.tsx` carga directamente `/portraits/<id>.jpg` con `onError`
automático; si no hay archivo, dibuja el retrato
pictórico de `ui/Portrait.tsx` dentro de un marco circular de bronce/obsidiana con viñeta y sombreado. El
mismo componente se usa en el HUD de batalla, en la tarjeta de misión y en las cinemáticas, así que el
juego nunca enseña una imagen rota. Los siete retratos están normalizados a 704² (64–125 KB cada uno, 652 KB
en total) y una prueba verifica que cada ruta declarada exista en `public/portraits/`, de modo que nunca se
dispara una petición 404.

**Cinemáticas de diálogo.** `ui/StoryCutscene.tsx` presenta 3–4 líneas de apertura y 2 de cierre por
capítulo sobre un fondo atmosférico propio de la región (paso, puente de lava, fortaleza, catedral,
ciudadela). Los dos interlocutores aparecen en grande a izquierda y derecha con retratos reales: el que
habla se ilumina y avanza, el otro se atenúa. La caja inferior muestra nombre y título, el texto se escribe
con `useTypewriter` (acelerable con un clic o `Continuar`), suena un `page` por línea y toques suaves de
`tap` durante el tecleo, y siempre queda visible `Saltar escena`. Al terminar el prólogo entra directamente
a la batalla; el epílogo añade el informe con reliquia y cierre de la crónica.

**Reliquias.** Cada capítulo desbloquea un acabado (`campaign/cosmetics.ts`). El elegido se aplica en
caliente a los materiales emisivos de la facción del jugador (`applyCosmeticAccent`), de modo que las
runas del ejército cambian de color sin reconstruir mallas.

## Ambientación dinámica

`campaign/ambience.ts` describe cada escenario como datos: fondo, niebla (`fogExp2`), luz principal,
relleno hemisférico, contraluz, braseros, exposición del tone mapping y clima. `engine3d/Atmosphere.tsx`
interpola esos valores con amortiguación exponencial en cada fotograma (luces, color y densidad de
niebla, fondo y `toneMappingExposure`), y `engine3d/Weather.tsx` monta el sistema de partículas que
corresponda en un único `InstancedMesh`:

| Clima | Instancias | Comportamiento |
| --- | --- | --- |
| `rain` | 620 | Gotas alargadas con caída inclinada y reciclado al tocar el suelo |
| `embers` | 240 | Brasas ascendentes con parpadeo y oscilación |
| `dust` | 180 | Motas lentas que derivan y rebotan en los bordes |

Los braseros reciben color e intensidad del ambiente y siguen parpadeando con el mismo ruido de senos.
Todo el sistema vive dentro del chunk diferido: el bundle inicial no paga el coste del diorama.

## Modo clásico y reloj

`ui/ClassicSetup.tsx` permite elegir estandarte, comandante rival, escenario
(Patio del Castillo, Puente de Obsidiana, Catedral en Ruinas, Salón del Trono) y control de tiempo.
`campaign/tempo.ts` implementa el reloj como estado puro: `createClock`, `tickClock`, `expiredSide` y
`formatClock` (con décimas por debajo de 10 s). El store consume el tiempo solo en el turno del
comandante humano y nunca durante cinemáticas ni durante el cálculo de la IA; al agotarse, la partida
termina con `endReason: 'timeout'`.

## Audio procedural (Fase 5)

`audio/SoundEngine.ts` sintetiza todo con Web Audio API, sin `.mp3` y **sin ningún oscilador continuo en
reposo**: no hay dron de ambiente. El canal de música existe como bus aparte y permanece en silencio hasta
un evento épico (jaque, jaque mate, victoria o derrota), que es cuando suena el cuerno o la fanfarria; el
resto del tiempo el silencio es total.

| Efecto | Capas de síntesis |
| --- | --- |
| Piedra al mover | Ruido paso bajo con barrido 620→180 Hz, cuerpo de madera en banda 268 Hz (Q 7), transitorio agudo de 28 ms y sub-seno 92→54 Hz |
| Selección (`tap`) | Ráfaga en banda 1480 Hz (Q 5), triángulo 348→236 Hz y sub 132→96 Hz, todo por debajo de 80 ms |
| Choque de acero | Cuatro parciales inarmónicos de 528 Hz (×1, ×2.41, ×3.86, ×5.32) desafinados y escalonados, ruido paso alto, cuerpo en banda y golpe sub 144→46 Hz |
| Descarga arcana | Barrido de sierra y seno, triángulo descendente y ruido en banda resonante con barrido |
| Asedio | Seno 78→32 Hz, ruido paso bajo con barrido, cuerpo triangular y rattle metálico |
| Cuerno de guerra | Dos sierras a quinta (174.6 / 261.6 Hz), triángulo de quinta y aire en banda 700 Hz |
| Fanfarria | Arpegio de cuatro notas con triángulo y octava senoidal escalonada 120 ms |
| Pergamino (`page`) | Ruido en banda 2200→900 Hz y seno suave 720→640 Hz para la máquina de escribir |

El `AudioContext` se crea y reanuda en la primera interacción (`pointerdown` o `keydown`), el volumen y el
silencio persisten en `localStorage`, y `audio/cues.ts` traduce cada `MoveRecord` y cada desenlace a una
lista de efectos según clase de atacante, jaque, mate o enroque. `useSoundBridge` añade el toque de
selección al pulsar una pieza. Si el navegador no expone `AudioContext`, el motor simplemente no suena.

## Verificación

```
npm run build   # tsc -b estricto + build de Vite
npm test        # 360 pruebas
npx oxlint      # 0 errores, 0 avisos
```

- 20 pruebas de reglas FIDE (enroque, al paso, coronación, ahogado, repetición triple, material
  insuficiente, deshacer, PGN, numeración).
- 11 pruebas de IA (mate en 1 en los 4 niveles, captura libre, seguridad material, determinismo,
  presupuesto de tiempo, PV, FEN inválido).
- 6 pruebas de perft y de integridad del tablero (make/unmake ida y vuelta).
- 18 pruebas de store y contrato cinemático (bloqueo de turno, coronación en dos pasos, jaque mate,
  reanudación tras la animación, respuesta de la IA, deshacer y liberación de la selección al terminar o
  saltar la cinemática).
- 8 pruebas de render (SSR) del menú, tablero, HUD, panel, selector de capítulos, configuración
  clásica, pantalla cinemática y los cinco retratos vectoriales.
- 7 pruebas de layout 3D (mapeo de casillas, simetría, presets de cámara, rig).
- 14 pruebas de assets 3D (geometrías finitas, caché de materiales, contraste de facciones, losas con
  relieve y sin neón, variantes tonales deterministas, madera del carril, texturas procedurales y ausencia
  de DOM).
- 8 pruebas de escena con `@react-three/test-renderer`, que monta el árbol real sin GPU: 64 losas con dos
  mármol y pizarra con micro-variación, 32 piezas, jerarquía de rig completa en cada una, cuatro capas, cuatro braseros con
  luz, sombras emisoras y receptoras, clic sobre losa → selección en el store e indicadores rúnicos.
- 11 pruebas del ciclo de vida de `CombatDirector`: bloqueo y liberación del tablero, salto del caballo,
  fantasma del defensor, encuadre de la cámara, hit-stop congelando la pose justo 60 ms, las cinco
  coreografías, enroque sincronizado, jaque, jaque mate orbital, y limpieza al reiniciar, al deshacer y al
  desmontar el componente.
- 10 pruebas del pool de efectos y de la directiva de cámara (reciclado de escombros, capacidad del
  `InstancedMesh`, proyectil, onda, estela, destello de 150 ms y sacudida amortiguada a cero).
- 2 pruebas de escena de combate de extremo a extremo: la captura monta el fantasma y libera el tablero al
  terminar, y el desmontaje restaura los rigs.
- 6 pruebas de capítulos: FEN válidos con el turno correcto, escenarios de desventaja material, dama
  cazable en el Paso de Hierro, referencias cruzadas (personajes, ambientes, recompensas, perfiles) y
  resolución por id con respaldo.
- 7 pruebas de objetivos: misión derivada del capítulo, caza activa, captura confirmada, bando
  equivocado, mate a favor y en contra, tablas y batalla sin misión.
- 10 pruebas de persistencia: guardado, saneado de archivos corruptos, desbloqueo en cadena, mejores
  marcas, cosméticos sin duplicados, campaña completa y reinicio.
- 7 pruebas de relojes: creación por control, consumo por bando, parada al agotarse, formateo e
  inmutabilidad.
- 12 pruebas de `useCampaignStore`: desbloqueo, fases, cierre con recompensa, derrota, repetición,
  encadenado, cosméticos y reinicio.
- 10 pruebas de batalla de campaña y reloj en el store: misión propagada, victoria por captura, partida
  viva, repetición con la misma configuración, capítulos reales, tiempo del comandante y derrota por
  tiempo.
- 14 pruebas de audio: motor sin `AudioContext`, construcción de nodos por efecto, reanudación en la
  primera interacción, acotado y notificación de volumen, silencio y liberación, canal de música mudo hasta
  un evento épico, capas cortas de selección y pergamino; más el mapa de eventos (piedra, captura por
  clase, jaque, mate, coronación, enroque y desenlace).
- 6 pruebas del layout: anclaje al viewport con `position: fixed`, insets seguros y grid
  `minmax(0, 1fr)` de tres filas; ausencia de desbordamiento horizontal (`max-width: 100vw`, `box-sizing`,
  `min-width: 0` en escenario y lienzo); diorama con `flex: 1 1 auto` y `aspect-ratio: auto`, variante
  `.has-panel`, píldora de la última jugada, barra inferior y puntos de ruptura.
- 20 pruebas de escena del diorama: además de las anteriores, muro frontal rebajado por debajo de las
  losas, ausencia de almenas frontales, cero aros `Torus`/`Ring` en las 32 piezas, seis alturas distintas,
  pedestal de facción, emblemas visibles por defecto y ocultos durante la cinemática, braseros completos con
  ascuas apagadas en `Bajo`, bastidor con carril de madera y remaches, marcadores planos de selección,
  destino y captura y última jugada oculta durante el combate.
- 8 pruebas del atlas de campaña: un nodo por capítulo en orden, reparto sin solapamientos, avance de la
  ruta, terreno de cada región, sendero continuo, resolución por id, estado de los sellos y diálogo
  suficiente (3–4 líneas de apertura y ≥2 de cierre) en los cinco capítulos.
- 11 pruebas de la historia en SSR: fuentes `jpg` de los retratos verificadas contra el disco, imagen con marco circular,
  respaldo pictórico sin archivo, atenuación del interlocutor, pergamino con cinco nodos y sendero, tarjeta
  de misión, crónica vacía con un solo capítulo disponible, prólogo con hablante activo y epílogo con
  informe y reliquia.
- 6 pruebas de la precarga de modelos: arranque silencioso, los seis archivos en memoria, progreso
  monótono hasta el 100 %, reutilización de la carga en vuelo, 404 que deja el modelo como escultura y
  reinicio limpio.
- 5 pruebas del duelo cuerpo a cuerpo: distancia de guardia, giro del defensor, caída sobre el tablero,
  clips `attack`/`hit`/`death` y chispas en el contacto.
- 9 pruebas del registro de modelos: rutas por clase, resolución de clips por alias, animaciones ausentes,
  sondeo con respuesta y con fallo, idempotencia, notificación y ausencia de sondeo en SSR.
- 16 pruebas del cargador `.glb`: tinte que conserva la textura y no muta el original, materiales en
  arreglo y sombras, medición sobre la geometría con el esqueleto sin posar (rig de escala 0.01 que
  colapsaba a un punto), normalización a 1.35 con la pieza asentada en `y = 0`, escala de respaldo cuando la
  caja es degenerada, `frustumCulled` desactivado en mallas y `SkinnedMesh`, orientación de cada facción
  hacia el centro, desfase aleatorio de `idle`, `attack`/`death` en `LoopOnce` con congelación final,
  `walk`/`idle` en bucle, parada del mezclador, estados `unknown`/`present`/`absent` del registro y
  `ModelBoundary` con respaldo.
- 8 pruebas de los `.glb` publicados: contenedor glTF 2.0 válido, esqueleto con más de 20 huesos, mallas
  con material, los cuatro clips de los seis modelos y las seis clases con archivo propio.
- 7 pruebas de escala con los archivos reales: cargan los seis `.glb` con `GLTFLoader` (sin texturas),
  verifican que la medida de origen está entre 1,2 y 2,6, que la escala aplicada queda entre 0,4 y 2,5 (ni
  diminuta ni gigante), que la altura final es 1.35 con la pieza asentada en `y ≈ 0`, que el esqueleto mide
  1,05–1,6 y que la altura en el mundo cae en 0,55–1,45; además comprueban los cuatro clips de cada archivo.
- 6 pruebas de escena de ambientación: paleta de luces por capítulo, paleta cinematográfica cálida con
  sombras escaladas al preset, interpolación de niebla y fondo, conmutación de clima con su número de
  instancias, ausencia de partículas y animación de la lluvia.
- 6 pruebas de preferencias: valores por defecto y arranque en `Bajo` para móvil, saneado de rangos
  (volúmenes 0–1, escala 0.85–1.25, presets inválidos), ida y vuelta con `localStorage`, archivo ilegible,
  traducción de cada preset a su calidad real y orden de las intensidades cinemáticas.
- 10 pruebas del autoguardado: rechazo de registros sin FEN, relleno de campos ausentes, descarte de
  jugadas y ajustes corruptos, misión solo en campaña, guardar/cargar/borrar, archivo ilegible,
  reconstrucción de la crónica, coronación al reproducir y resumen del menú.
- 8 pruebas de la revisión: lectura del FEN en 32 piezas, jugadas ausentes, número de jugada, un fotograma
  por posición, capturas, corte en la jugada ilegal y etiqueta algebraica (`1. e4` / `1... e5`).
- 6 pruebas del plan cinemático: secuencia intacta en `Completa`, orden y acortado en `Breve`/`Desactivada`,
  coherencia de los actos del duelo, suelos de 140 ms y 24 ms de hit-stop y suma de duraciones.
- 10 pruebas del encuadre de duelo: objetivo en el punto medio, distancia mínima y proporcional
  (`max(3.6, sep × 1.45)`), perpendicularidad al eje, cobertura de ambos combatientes de 0,6 a 7 unidades
  y en lienzos de 0.75 a 1.6 de aspecto, detección de fuera de cuadro y duelo degenerado.
- 11 pruebas del indicador de turno: turno del jugador, bando atacante retenido durante la captura,
  cambio al terminar la cinemática, `Combate en curso` en un desplazamiento, jaque, rival pensando,
  desenlace por encima de la animación, actor de cada evento, píldora SAN y resumen de resultados.
- 6 pruebas de coordenadas diegéticas: 32 etiquetas sin duplicados, bordes cercano/lejano, orientación
  por bando, filas laterales y altura sobre el plano del tablero.
- 10 pruebas de render (SSR) de los paneles nuevos: píldora, barra inferior y su acción contextual,
  ajustes con volúmenes/escala/presets, pausa, resultados (victoria, derrota, tablas) y revisión con las
  64 casillas.

## Hoja de ruta

- **Fase 1 (hecha):** motor FIDE, IA alfa-beta, store con cola cinemática, contrato de eventos, interfaz
  jugable con HUD, moral del ejército, historial algebraico y selector de cámara.
- **Fase 2 (hecha):** diorama medieval, piezas articuladas, iluminación, partículas y post-proceso.
- **Fase 3 (hecha):** `CombatDirector` con coreografías de tres actos sobre los nodos de `rig.ts`,
  cámara cinemática con retorno al preset, hit-stop, sacudida, escombros instanciados y eventos
  especiales.
- **Fase 4 (hecha):** campaña de cinco capítulos con prólogos, epílogos, retratos vectoriales,
  ambientación dinámica, objetivos de mate y caza con FEN válidos, recompensas persistentes y modo
  clásico con escenario y reloj.
- **Fase 5 (hecha):** audio procedural con Web Audio API, control de volumen en el HUD, historial
  desplegable, moral del ejército y repetición de la última batalla.
- **Reestructuración visual (hecha):** layout `dvw`/`dvh` sin recortes, muro frontal rebajado, Bloom a
  0.3/1.15, piezas esculpidas con siluetas legibles en cenital y duelo cuerpo a cuerpo con choque de armas
  y caída.
- **Modelos reales (hecha):** `ModelPiece.tsx` carga los seis `.glb` de `public/models/` con
  `SkeletonUtils`, normaliza la altura, tiñe por facción sin tocar las texturas PBR, respeta la orientación
  hacia el centro y sincroniza `idle`/`walk`/`attack`/`death` con el director de combate.
- **Rediseño de batalla campal (hecha):** HUD compacto con indicador sincronizado, diorama a todo el
  hueco, panel lateral plegable, barra inferior con cámaras/vista 2D/pausa/salto de cinemática, pedestales
  de facción, emblemas por defecto, coordenadas diegéticas, cámara de duelo al punto medio, intensidad
  cinemática, ajustes persistentes con presets gráficos, autoguardado, pantalla de resultados y revisión
  de jugadas.
- **Pendiente sugerido:** empaquetado con Capacitor para Android (y Electron para escritorio) y compresión
  de los `.glb` para reducir los 8,3 MB actuales del ejército animado.
