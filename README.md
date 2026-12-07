# Crónicas del Trono Fracturado

Ajedrez táctico con estética de fantasía medieval oscura. Motor de reglas FIDE determinista, IA con
minimax y poda alfa-beta, y un diorama 3D procedural con piezas articuladas.

**Estado: Fases 1 a 5 completadas.**

- **Fase 1** — reglas FIDE, IA, store con cola cinemática, interfaz jugable.
- **Fase 2** — escena 3D con iluminación física, post-procesado, tablero diorama con texturas
  procedurales, marco de fortaleza, antorchas, partículas y fábrica de piezas articuladas.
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
npm test           # suite completa (178 pruebas)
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
│   ├── PieceFactory.tsx  # Seis piezas articuladas por facción
│   ├── rig.ts            # Nombres de nodos del rig (contrato para la Fase 3)
│   ├── geometry.ts       # Catálogo de geometrías compartidas y layout del tablero
│   ├── materials.ts      # Paletas por facción y materiales de arena (cacheados)
│   ├── textures.ts       # CanvasTexture procedurales: mármol, obsidiana, piedra, fuego
│   ├── RunicIndicators.tsx
│   ├── Torch.tsx         # Antorcha con PointLight parpadeante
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
├── store/
│   ├── useGameStore.ts   # Zustand: espejo del tablero + cola cinemática + reloj + misión
│   └── useCampaignStore.ts # Zustand: progreso, capítulo activo, fase y recompensas
└── ui/                   # React: menú, HUD, tablero 2D, panel, campaña y cinemáticas
```

Regla de dependencia: `ui | engine3d | audio → store → animation/campaign/core`. Ningún archivo de
`core/` importa React ni Three.js; `campaign/` son datos planos y funciones puras sin React, sin Three y
sin tocar el store.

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

**Escena** (`ArenaScene.tsx`): `<Canvas shadows="soft" dpr={[1, 2]}>` con `ACESFilmicToneMapping` y
exposición 1.1, `fogExp2` a ras de suelo, luz direccional principal con `shadow-mapSize` 2048², relleno
`hemisphereLight` frío, contraluz azul y cuatro `PointLight` cálidas en las esquinas. Post-procesado con
`EffectComposer`: `Bloom` con umbral 0.82 (solo emisivos y fuego) y `Vignette` cinematográfico.

**Tablero** (`Board3D.tsx`): 64 losas `RoundedBoxGeometry` con bisel, mármol envejecido con vetas doradas
y obsidiana con runas grabadas. Las texturas se dibujan en `CanvasTexture` en tiempo de ejecución con un
PRNG sembrado (albedo + bump + rugosidad + emisivo), así que no hay ningún asset externo. El marco es una
fortaleza: losa de cimentación, cuatro muros con almenas, cuatro torreones en las esquinas y antorchas con
llama animada y luz parpadeante por ruido sumado de senos. 220 chispas ascienden desde las antorchas en un
único `InstancedMesh`.

**Indicadores tácticos**: anillos rúnicos en el suelo sincronizados con el store — oro para la casilla
seleccionada, azul arcano para movimientos legales y carmesí pulsante para capturas.

**Piezas** (`PieceFactory.tsx`): cada pieza es una jerarquía de `THREE.Group` nombrados
(`root → base → torso → head`, `rightArm → weapon`, `leftArm → shield`, `cape`) lista para que el
`CombatDirector` de la Fase 3 anime arma, escudo y capa sin tocar la malla. Peón con escudo de lágrima y
espada, torre gólem con balistas articuladas, caballo con corcel acorazado y jinete con lanza, alfil con
báculo de cristal emisivo, dama valquiria con mandoble y capa, rey con corona radiante y espada larga.

**Facciones**: Orden del Alba (acero pulido, oro, marfil, capa azul) frente a Legión de Ceniza (acero
negro, bronce envejecido, carmesí emisivo).

**Rendimiento**: un catálogo único de geometrías (`GEO`) y materiales cacheados por facción se comparten
entre las 32 piezas; las partículas van instanciadas; el chunk de la escena se carga con `React.lazy`, de
modo que el bundle inicial es de 161 kB gzip y el motor 3D (304 kB gzip) solo se descarga al entrar en
batalla.

## Sistema de combate (Fase 3)

`CombatDirector` consume la cola de `animation/events.ts` sin que el store sepa cómo se dibuja nada:
lee `activeEvent`, lo reproduce y llama a `completeActiveEvent()` al terminar. Mientras dura, el
tablero sigue bloqueado por `isResolving`; si el usuario reinicia, deshace o cambia de vista, el
director detecta que el evento desapareció, restaura todas las poses y **no** avanza la cola. Si el
componente 3D se desmonta a mitad de secuencia, completa el evento para no dejar el tablero muerto.

| Tramo | Tiempo | Qué ocurre |
| --- | --- | --- |
| Enfoque | 0 – 460 ms | `CameraRig` interpola a un contrapicado a 34° de FOV sobre el punto de encuentro |
| Ejecución | 460 – 1440 ms | Se articulan `torso`, `head`, `rightArm`, `leftArm` y `weapon` según la clase |
| Impacto | 1440 – 1500 ms | Hit-stop de 60 ms, destello de 150 ms, sacudida amortiguada y escombros |
| Desenlace | 1500 – 2200 ms | La pieza derrotada vuelca, se desintegra y la cámara vuelve al preset |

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

**Cinemáticas.** `ui/CinematicScreen.tsx` compone retratos SVG generados por código
(`ui/Portrait.tsx`, sin imágenes externas), diálogos con efecto de máquina de escribir y un informe de
batalla que muestra jugadas registradas, reliquia obtenida y el cierre de la crónica.

**Reliquias.** Cada capítulo desbloquea un acabado (`campaign/cosmetics.ts`). El elegido se aplica en
caliente a los materiales emisivos de la facción del jugador (`applyCosmeticAccent`), de modo que las
runas del ejército cambian de color sin reconstruir mallas.

## Ambientación dinámica

`campaign/ambience.ts` describe cada escenario como datos: fondo, niebla (`fogExp2`), luz principal,
relleno hemisférico, contraluz, antorchas, exposición del tone mapping y clima. `engine3d/Atmosphere.tsx`
interpola esos valores con amortiguación exponencial en cada fotograma (luces, color y densidad de
niebla, fondo y `toneMappingExposure`), y `engine3d/Weather.tsx` monta el sistema de partículas que
corresponda en un único `InstancedMesh`:

| Clima | Instancias | Comportamiento |
| --- | --- | --- |
| `rain` | 620 | Gotas alargadas con caída inclinada y reciclado al tocar el suelo |
| `embers` | 240 | Brasas ascendentes con parpadeo y oscilación |
| `dust` | 180 | Motas lentas que derivan y rebotan en los bordes |

Las antorchas reciben color e intensidad del ambiente y siguen parpadeando con el mismo ruido de senos.
Todo el sistema vive dentro del chunk diferido: el bundle inicial no paga el coste del diorama.

## Modo clásico y reloj

`ui/ClassicSetup.tsx` permite elegir estandarte, comandante rival, escenario
(Patio del Castillo, Puente de Obsidiana, Catedral en Ruinas, Salón del Trono) y control de tiempo.
`campaign/tempo.ts` implementa el reloj como estado puro: `createClock`, `tickClock`, `expiredSide` y
`formatClock` (con décimas por debajo de 10 s). El store consume el tiempo solo en el turno del
comandante humano y nunca durante cinemáticas ni durante el cálculo de la IA; al agotarse, la partida
termina con `endReason: 'timeout'`.

## Audio procedural (Fase 5)

`audio/SoundEngine.ts` sintetiza todo con Web Audio API, sin `.mp3`:

| Efecto | Síntesis |
| --- | --- |
| Piedra al mover | Ruido filtrado en paso bajo + seno grave con caída rápida |
| Choque de acero | Ruido en paso alto + FM cuadrada y triangular + golpe de seno |
| Descarga arcana | Barrido de sierra y seno con ruido en banda resonante |
| Asedio | Seno de 74 → 34 Hz, ruido filtrado y cuerpo triangular |
| Cuerno de guerra | Tres sierras/diapa en acorde abierto con ataque lento |
| Fanfarria | Arpegio de cuatro notas con armónicos escalonados 130 ms |
| Derrota | Progresión descendente de sierras |
| Coronación | Barrido ascendente de seno y triángulo |

El `AudioContext` se crea y reanuda en la primera interacción (`pointerdown` o `keydown`), el volumen y el
silencio persisten en `localStorage`, y `audio/cues.ts` traduce cada `MoveRecord` y cada desenlace a una
lista de efectos según clase de atacante, jaque, mate o enroque. Si el navegador no expone
`AudioContext`, el motor simplemente no suena.

## Verificación

```
npm run build   # tsc -b estricto + build de Vite
npm test        # 178 pruebas
npx oxlint      # 0 errores, 0 avisos
```

- 20 pruebas de reglas FIDE (enroque, al paso, coronación, ahogado, repetición triple, material
  insuficiente, deshacer, PGN, numeración).
- 11 pruebas de IA (mate en 1 en los 4 niveles, captura libre, seguridad material, determinismo,
  presupuesto de tiempo, PV, FEN inválido).
- 6 pruebas de perft y de integridad del tablero (make/unmake ida y vuelta).
- 18 pruebas de store y contrato cinemático (bloqueo de turno, coronación en dos pasos, jaque mate,
  reanudación tras la animación, respuesta de la IA, deshacer).
- 8 pruebas de render (SSR) del menú, tablero, HUD, panel, selector de capítulos, configuración
  clásica, pantalla cinemática y los cinco retratos vectoriales.
- 7 pruebas de layout 3D (mapeo de casillas, simetría, presets de cámara, rig).
- 8 pruebas de assets 3D (geometrías finitas, caché de materiales, contraste de facciones, texturas
  procedurales y ausencia de DOM).
- 8 pruebas de escena con `@react-three/test-renderer`, que monta el árbol real sin GPU: 64 losas con dos
  materiales alternos, 32 piezas, jerarquía de rig completa en cada una, cuatro capas, cuatro antorchas con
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
- 12 pruebas de audio: motor sin `AudioContext`, construcción de nodos por efecto, reanudación en la
  primera interacción, acotado y notificación de volumen, silencio y liberación; más el mapa de
  eventos (piedra, captura por clase, jaque, mate, coronación, enroque y desenlace).
- 5 pruebas de escena de ambientación: paleta de luces por capítulo, interpolación de niebla y fondo,
  conmutación de clima con su número de instancias, ausencia de partículas y animación de la lluvia.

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
