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

El cargador (`src/engine3d/ModelPiece.tsx`) comprueba la cabecera glTF de cada archivo con una petición
por rango antes de pedirlo, así que un nombre ausente no genera errores de red ni rompe la escena.

## Requisitos del rig

- **Frente en `+Z`.** El `CombatDirector` calcula el giro del duelo con
  `atan2(-dirección.x, -dirección.z)`, que asume que el frente local de la pieza mira a `+Z`. Los tres
  Mixamo publicados lo cumplen (los huesos `LeftToeBase`/`LeftToe_End` quedan en `z > 0`). Si un modelo
  nuevo mira a `-Z`, ajústalo antes de exportar: `MODEL_FORWARD_YAW` en `src/engine3d/models/modelTint.ts`
  es el único sitio donde se corrige.
- **Origen en el centro del pedestal.** La normalización eleva la malla hasta dejar su punto más bajo en
  `y = 0`, que es la superficie de la losa.
- **Sin escala manual.** La altura se normaliza a `1.35` unidades de tablero y la escala por clase
  (peón 0.82 → rey 1.08) la aplica el nodo raíz de la pieza.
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
