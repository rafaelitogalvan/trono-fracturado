# Crónicas del Trono Fracturado

Ajedrez táctico con estética de fantasía medieval oscura. Motor de reglas FIDE determinista, IA con
minimax y poda alfa-beta, y un diorama 3D procedural con piezas articuladas.

**Estado: Fases 1 y 2 completadas.**

- **Fase 1** — reglas FIDE, IA, store con cola cinemática, interfaz jugable.
- **Fase 2** — escena 3D con iluminación física, post-procesado, tablero diorama con texturas
  procedurales, marco de fortaleza, antorchas, partículas y fábrica de piezas articuladas.
- **Fases 3-5** — coreografías de combate, campaña de cinco capítulos y audio procedural: pendientes.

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
npm test           # suite completa (81 pruebas)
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
│   ├── ArenaScene.tsx    # Canvas, luces, fog, EffectComposer (Bloom + Vignette)
│   ├── Board3D.tsx       # 64 losas, marco de fortaleza, almenas, torres, piezas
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
├── animation/
│   └── events.ts         # Contrato lógico → cinemática (eventos puros y ordenados)
├── campaign/
│   └── factions.ts       # Identidad y paletas de la Orden del Alba y la Legión de Ceniza
├── store/
│   └── useGameStore.ts   # Zustand: espejo del tablero + cola cinemática + bloqueo de turno
└── ui/                   # React: menú, HUD, tablero 2D de validación, panel de batalla
```

Regla de dependencia: `ui | engine3d → store → animation/core`. Ningún archivo de `core/` importa React
ni Three.js.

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
5. **`engine3d/`** solo lee del store (posiciones, selección, destinos legales, modo de cámara) y escribe
   una cosa: `selectSquare` al pulsar una losa. No conoce reglas de ajedrez.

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
modo que el bundle inicial es de 146 kB gzip y el motor 3D (296 kB gzip) solo se descarga al entrar en
batalla.

## Verificación

```
npm run build   # tsc -b estricto + build de Vite
npm test        # 81 pruebas
npx oxlint      # 0 errores, 0 avisos
```

- 20 pruebas de reglas FIDE (enroque, al paso, coronación, ahogado, repetición triple, material
  insuficiente, deshacer, PGN, numeración).
- 11 pruebas de IA (mate en 1 en los 4 niveles, captura libre, seguridad material, determinismo,
  presupuesto de tiempo, PV, FEN inválido).
- 6 pruebas de perft y de integridad del tablero (make/unmake ida y vuelta).
- 18 pruebas de store y contrato cinemático (bloqueo de turno, coronación en dos pasos, jaque mate,
  reanudación tras la animación, respuesta de la IA, deshacer).
- 3 pruebas de render (SSR) del menú, tablero, HUD y panel.
- 7 pruebas de layout 3D (mapeo de casillas, simetría, presets de cámara, rig).
- 8 pruebas de assets 3D (geometrías finitas, caché de materiales, contraste de facciones, texturas
  procedurales y ausencia de DOM).
- 8 pruebas de escena con `@react-three/test-renderer`, que monta el árbol real sin GPU: 64 losas con dos
  materiales alternos, 32 piezas, jerarquía de rig completa en cada una, cuatro capas, cuatro antorchas con
  luz, sombras emisoras y receptoras, clic sobre losa → selección en el store e indicadores rúnicos.

## Hoja de ruta

- **Fase 1 (hecha):** motor FIDE, IA alfa-beta, store con cola cinemática, contrato de eventos, interfaz
  jugable con HUD, moral del ejército, historial algebraico y selector de cámara.
- **Fase 2 (hecha):** diorama medieval, piezas articuladas, iluminación, partículas y post-proceso.
- **Fase 3:** `CombatDirector` y coreografías de captura consumiendo los eventos de `animation/events.ts`
  sobre los nodos de `rig.ts`; hit-stop, camera shake y desintegración de la pieza derrotada.
- **Fase 4:** modo clásico completo y campaña de cinco capítulos con progreso en `localStorage`.
- **Fase 5:** audio procedural con Web Audio API y pulido final de UI.
