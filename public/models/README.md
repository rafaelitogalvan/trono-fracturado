# Modelos 3D externos

Suelta aquí los archivos `.glb` con estos nombres exactos y el juego los usará automáticamente en lugar
de las siluetas esculpidas por código:

| Archivo | Pieza | Estado |
| --- | --- | --- |
| `pawn.glb` | Peón | publicado |
| `king.glb` | Rey | publicado |
| `bishop.glb` | Alfil | publicado |
| `rook.glb` | Torre | respaldo esculpido |
| `knight.glb` | Caballo | respaldo esculpido |
| `queen.glb` | Dama | respaldo esculpido |

El cargador (`src/engine3d/ModelPiece.tsx`) comprueba la cabecera glTF de cada archivo con una petición por
rango antes de pedirlo, así que un nombre ausente (404) ni siquiera llega a pedirse y no rompe la escena. Si
el sondeo no es concluyente (error de red, tiempo agotado a 2,5 s) la pieza intenta cargar igualmente, y
cualquier fallo real cae al respaldo esculpido.

## Escala: mide la geometría, no el esqueleto

Los tres archivos publicados traen la cadena `escena (≈0.85)` → `Armature (0.01)` → malla, con la geometría
autorada a ~1.8 unidades. Eso significa que **sin normalizar se dibujan a ~0,015 unidades** del tablero
(invisibles) y que Three calcula un `boundingBox`/`boundingSphere` de `SkinnedMesh` colapsado si el mezclador
todavía no posó el esqueleto (las `boneMatrices` están a cero en el primer render).

El cargador resuelve ambas cosas: mide la caja con `measureModelBounds` (geometría × `matrixWorld`, sin
depender del esqueleto), aplica la escala necesaria (≈ 87× en estos archivos) y desactiva `frustumCulled` en
todas las mallas del clon. Si la caja de geometría es degenerada usa `MIXAMO_FALLBACK_SCALE` (0.0135) y, si
la instancia final no llega al 40 % de la altura objetivo, la pieza cae a su versión esculpida en lugar de
quedar invisible.

## Requisitos del rig

- **Frente en `+Z`.** El `CombatDirector` calcula el giro del duelo con
  `atan2(-dirección.x, -dirección.z)`, que asume que el frente local de la pieza mira a `+Z`. Los tres
  Mixamo publicados lo cumplen (los huesos `LeftToeBase`/`LeftToe_End` quedan en `z > 0`). Si un modelo
  nuevo mira a `-Z`, ajústalo antes de exportar: `MODEL_FORWARD_YAW` en `src/engine3d/models/modelTint.ts`
  es el único sitio donde se corrige.
- **Origen en el centro del pedestal.** La normalización eleva la malla hasta dejar su punto más bajo en
  `y = 0`, que es la superficie de la losa.
- **Sin escala manual.** La altura se normaliza a `1.35` unidades de tablero medidas sobre la geometría y la
  escala por clase (peón 0.82 → rey 1.08) la aplica el nodo raíz de la pieza.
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
