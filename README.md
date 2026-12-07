# Crónicas del Trono Fracturado

Ajedrez táctico con estética de fantasía medieval oscura. Motor de reglas FIDE determinista, IA con
minimax y poda alfa-beta, y una capa de presentación desacoplada pensada para animar cada movimiento como
una escaramuza.

**Estado: Fase 1 completada.** El Tablero Diorama 3D, las piezas articuladas, el sistema de combate, la
campaña y el audio procedural pertenecen a las fases 2-5 del documento técnico y todavía no están
implementados.

## Stack

| Pieza | Versión |
| --- | --- |
| Vite | 8 |
| React | 19 |
| TypeScript | 7 (strict, `erasableSyntaxOnly`) |
| Three.js / R3F / drei / postprocessing | instalados para la Fase 2 |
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
npm test           # suite completa (56 pruebas)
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
├── animation/
│   └── events.ts         # Contrato lógico → cinemática (eventos puros y ordenados)
├── campaign/
│   └── factions.ts       # Identidad y paletas de la Orden del Alba y la Legión de Ceniza
├── store/
│   └── useGameStore.ts   # Zustand: espejo del tablero + cola cinemática + bloqueo de turno
└── ui/                   # React: menú, HUD, tablero táctico, panel de batalla
```

Regla de dependencia: `ui → store → animation/core`. Ningún archivo de `core/` importa React, Three.js ni
el store.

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

## Intensidad dramática

`computeDrama()` combina captura, jaque, mate, coronación, enroque, captura al paso y variación material.
El resultado se etiqueta `calm · tension · clash · epic · apocalypse` y alimenta la duración del duelo, la
sacudida de cámara, el número de escombros y el hit-stop.

## Motor de la IA

`chess.js` calcula notación SAN, por lo que cada `moves({verbose:true})` regenera el árbol completo
(~4 000 nodos/s). Para la búsqueda se usa un tablero 0x88 propio (`core/search/position.ts`) que genera
movimientos sin notación: **80 000 - 190 000 nodos/s**, con `make`/`unmake` incremental.

La corrección del generador está anclada a los valores perft de referencia:

| Posición | perft 1-4 |
| --- | --- |
| Inicial | 20 · 400 · 8 902 · 197 281 |
| Kiwipete | 48 · 2 039 · 97 862 |
| Final de peones | 14 · 191 · 2 812 · 43 238 |
| Coronaciones | 6 · 264 · 9 467 |
| Clavadas | 44 · 1 486 · 62 379 |

Perfiles: **Escudero** (profundidad 2, ventana de error 200 cp), **Caballero** (3 / 80), **Comandante**
(4 / 30), **Gran Maestre** (6 / determinista, con búsqueda de capturas). Todos ejecutan *iterative
deepening* con presupuesto de tiempo y de nodos, y devuelven la mejor jugada de la última profundidad
completa, por lo que nunca congelan la interfaz.

## Verificación

```
npm run build   # tsc -b estricto + build de Vite
npm test        # 56 pruebas
```

- 20 pruebas de reglas FIDE (enroque, al paso, coronación, ahogado, repetición triple, material
  insuficiente, deshacer, PGN, numeración).
- 11 pruebas de IA (mate en 1 en los 4 niveles, captura libre, seguridad material, determinismo,
  presupuesto de tiempo, PV, FEN inválido).
- 6 pruebas de perft y de integridad del tablero (make/unmake ida y vuelta).
- 16 pruebas de store + contrato cinemático (bloqueo de turno, coronación en dos pasos, jaque mate,
  reanudación tras la animación, respuesta de la IA, deshacer).
- 3 pruebas de render (SSR) del menú, tablero, HUD y panel.

## Hoja de ruta

- **Fase 1 (hecha):** motor FIDE, IA alfa-beta con cuatro dificultades, store con cola cinemática,
  contrato de eventos, interfaz jugable completa con HUD, moral del ejército, historial algebraico y
  selector de cámara.
- **Fase 2:** diorama medieval (`Board3D`), piezas articuladas procedurales, luces, partículas y post-proceso.
- **Fase 3:** `CombatDirector` y `CameraRig` que consumen los eventos ya definidos en `animation/events.ts`.
- **Fase 4:** modo clásico completo y campaña de cinco capítulos con progreso en `localStorage`.
- **Fase 5:** audio procedural con Web Audio API y pulido final de UI.
