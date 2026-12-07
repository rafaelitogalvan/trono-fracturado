# Modelos 3D externos

Suelta aquí los archivos `.glb` con estos nombres exactos y el juego los usará automáticamente en lugar
de las siluetas esculpidas por código:

| Archivo | Pieza | Estado |
| --- | --- | --- |
| `pawn.glb` | Peón | publicado |
| `rook.glb` | Torre | publicado |
| `king.glb` | Rey | publicado |
| `bishop.glb` | Alfil | publicado |
| `knight.glb` | Caballo | publicado |
| `queen.glb` | Dama | publicado |

El cargador (`src/engine3d/ModelPiece.tsx`) comprueba la cabecera glTF de cada archivo con una petición por
rango antes de pedirlo, así que un nombre ausente (404) ni siquiera llega a pedirse y no rompe la escena. Si
el sondeo no es concluyente (error de red, tiempo agotado a 2,5 s) la pieza intenta cargar igualmente, y
cualquier fallo real cae al respaldo esculpido.

## Escala y frustum culling

Los archivos publicados traen la cadena `escena (≈0.85–1.05)` → `Armature (0.01)` → malla con **rotación de
90° en X**. La geometría local no está en el espacio del render: el `SkinnedMesh` mide ~1,8 unidades una vez
aplicada la piel, pero su `boundingBox` local está en centímetros y su `boundingSphere` vive en ese mismo
espacio local, así que el frustum lo descarta en cuanto la cámara se mueve (esa era la causa de que las
piezas desaparecieran).

El cargador mide con `measureModelBounds`, que une la caja de la malla con la de los huesos: la malla sola
no basta (la dama trae el bind pose horizontal: 0,21 de alto frente a 1,68 de esqueleto) y el esqueleto solo
tampoco (la armadura del rey supera el hueso de la cabeza). Con esa unión los seis modelos quedan en una
banda de escala de 0,69× a 0,80× y se asientan a 1,35 unidades locales. Además `hardenMeshes` pone
`frustumCulled = false` en todas las mallas, así que la cámara nunca los oculta.

Si la medida sale degenerada se usa `MIXAMO_FALLBACK_SCALE` (0.0135) y, si la instancia final no llega al
40 % de la altura objetivo, la pieza cae a su versión esculpida en lugar de quedar invisible. La tabla de
escalas exacta y su verificación viven en `src/engine3d/__tests__/modelScale.test.ts`.

## Requisitos del rig

- **Frente en `+Z`.** El `CombatDirector` calcula el giro del duelo con
  `atan2(-dirección.x, -dirección.z)`, que asume que el frente local de la pieza mira a `+Z`. Los tres
  Mixamo publicados lo cumplen (los huesos `LeftToeBase`/`LeftToe_End` quedan en `z > 0`). Si un modelo
  nuevo mira a `-Z`, ajústalo antes de exportar: `MODEL_FORWARD_YAW` en `src/engine3d/models/modelTint.ts`
  es el único sitio donde se corrige.
- **Origen en el centro del pedestal.** La normalización eleva la malla hasta dejar su punto más bajo en
  `y = 0`, que es la superficie de la losa.
- **Sin escala manual.** La altura se normaliza a `1.35` unidades de tablero (malla ∪ esqueleto) y la escala
  por clase (peón 0.82 → rey 1.08) la aplica el nodo raíz de la pieza.
- **Orientación por facción.** `pieceYaw()` gira cada bando 180° para que las dos facciones miren hacia el
  centro del tablero; el modelo hereda ese giro, no lo dupliques en el archivo.

## Animaciones

Se detectan por nombre, con alias y coincidencia parcial (`Idle_A`, `Walk`, `SwordSlash`, `Dying`…):

| Clip | Uso | Bucle |
| --- | --- | --- |
| `idle` | Reposo, con desfase inicial aleatorio por pieza | `LoopRepeat` |
| `walk` | Marcha táctica y carga del caballo | `LoopRepeat` |
| `attack` | Acto 2 del duelo, en el impacto | `LoopOnce` + `clampWhenFinished` |
| `death` | Acto 3, cuando el defensor cae | `LoopOnce` + `clampWhenFinished` |
| `hit` | Opcional; si falta, la reacción la aporta el propio director | `LoopOnce` |

Los `.glb` actuales traen `idle`, `walk`, `attack` y `death`; `hit` es opcional y su ausencia no genera
errores.

## Materiales

El tinte de facción multiplica el color del material clonado y conserva sus texturas PBR: marfil dorado
para la Orden del Alba (`#fff6e2`, emisivo 0.16) y acero ceniciento con brillo carmesí para la Legión de
Ceniza (`#b3a2ae`, emisivo 0.22). Se aplican `castShadow` y `receiveShadow` a todas las mallas.

## Rendimiento

Los tres archivos publicados suman ~18,5 MB. Para reducir peso antes de empaquetar en Android conviene
pasar `gltf-transform` con Draco o Meshopt y bajar las texturas a 1k; el cargador no cambia.

## Compresión KTX2 (Basis Universal)

Los 6 personajes se publican con texturas **KTX2 / ETC1S a 512×512** (`KHR_texture_basisu`), de modo
que la GPU del teléfono las mantiene comprimidas en VRAM (≈175 KB por mapa en lugar de 1 MB).

Cadena aplicada por personaje, sin tocar esqueleto ni clips (`idle`, `walk`, `attack`, `death`):

```bash
# 1. extensión EXT_texture_webp fuera + texturas a PNG 512
node tools/shrink.mjs pawn.glb pawn-512.glb
# 2. ETC1S con el CLI de KTX-Software (binario `ktx`)
gltf-transform etc1s pawn-512.glb pawn.glb --quality 255
```

El runtime necesita `public/basis/basis_transcoder.js` y `.wasm`, que se cargan con `KTX2Loader`
desde `src/engine3d/models/ktx2Support.ts`.
