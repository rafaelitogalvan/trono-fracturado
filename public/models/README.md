# Modelos 3D externos (opcional)

Suelta aquí los archivos `.glb` con estos nombres exactos y el juego los usará automáticamente en lugar
de las siluetas esculpidas por código:

| Archivo | Pieza |
| --- | --- |
| `pawn.glb` | Peón |
| `rook.glb` | Torre |
| `knight.glb` | Caballo |
| `bishop.glb` | Alfil |
| `queen.glb` | Dama |
| `king.glb` | Rey |

Recomendaciones:

- Un archivo por pieza, sin escala manual: el cargador ajusta la altura al tamaño de la casilla.
- Origen en el centro del pedestal y eje `+Z` como frente de la pieza.
- Escala real entre 0,8 y 1,6 unidades.
- Animaciones opcionales por nombre (`idle`, `walk`, `attack`, `hit`, `death`). El director de combate
  dispara `attack` al ejecutar y `death` al caer el defensor. Se aceptan variantes como `Idle_A`,
  `Walk`, `SwordSlash` o `Dying` (coincidencia exacta, alias y subcadena).
- Materiales PBR (`MeshStandardMaterial`/`MeshPhysicalMaterial`) para integrarse con la iluminación.

Si la carpeta está vacía (o un archivo falta), esa pieza usa su versión procedural articulada sin
romper el rig ni el combate.
