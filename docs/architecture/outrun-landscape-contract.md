# OutRun — contrato regional de paisaje

**Estado:** contrato aprobado para implementación incremental; este PR solo añade tipos y documentación.  
**Ámbito:** identidad regional de presentación, ruta de paisaje, compatibilidad con los selectores actuales.  
**No incluido:** catálogo ejecutable, perfiles artísticos, cambios de render, nuevos biomas, caché de panoramas o modificación del gameplay.

## 1. Decisión arquitectónica

La identidad regional se representa con un ID estable de familia + variante, por ejemplo `coast.mediterranean` o `sierra.alpine`. La región no contiene la hora, la calidad, el clima ni la identidad del mod.

La ruta regional ordena etapas; cada etapa combina `landscapeId` y `hour`. El progreso de carrera resuelve una única etapa actual y su siguiente etapa. Fondo, horizonte, panorama y roadside consumirán esa misma resolución.

**Fuente de verdad futura:** `OutrunLandscapeRoute` + asignación regional estable en cada `RoadSegment`. No habrá un selector independiente para el fondo y otro para el roadside.

## 2. Ejes del modelo

| Eje | Ejemplo | Responsabilidad |
|---|---|---|
| Familia | `coast`, `forest` | Gramática visual compartida |
| Variante | `mediterranean`, `humid` | Diferencia de composición dentro de una familia |
| Hora | `dawn`, `night` | Luz, cielo y paleta temporal |
| Atmósfera | perfil opcional | Niebla/bruma y tratamiento atmosférico |
| Calidad | `low`, `high` | Presupuesto de presentación |
| Mod | Classic / Motorcycle | Variación estética, nunca selección regional |

No se introduce un eje estacional general en esta fase. `forest.autumn` es una variante de contenido, no un sistema climático/estacional.

## 3. Identificadores iniciales

El union type `OutrunLandscapeId` reserva los siguientes IDs:

| ID | Familia | Variante | Adaptador legacy |
|---|---|---|---|
| `coast.default` | coast | default | coast |
| `coast.mediterranean` | coast | mediterranean | coast |
| `coast.tropical` | coast | tropical | coast |
| `desert.default` | desert | default | desert |
| `desert.canyon` | desert | canyon | desert |
| `sierra.default` | sierra | default | sierra |
| `sierra.alpine` | sierra | alpine | sierra |
| `forest.humid` | forest | humid | sierra (temporal) |
| `forest.autumn` | forest | autumn | sierra (temporal) |
| `urban.default` | urban | default | coast (temporal) |

Los adaptadores temporales solo permiten que el código antiguo siga funcionando durante la migración. No afirman que un paisaje forestal o urbano sea visualmente equivalente a sierra/costa.

Los IDs son deliberadamente explícitos y no se construyen dinámicamente a partir de strings externos. Añadir una familia requiere una decisión de arquitectura; añadir una variante requiere justificar una identidad visual perceptible.

## 4. Contrato de datos

### 4.1 Descriptor

`OutrunLandscapeDescriptor` declara:
- `id`, `family`, `variant`: identidad estable.
- `legacyDecor`: puente temporal hacia `OutrunDecor`.
- `paletteProfileId`, `horizonProfileId`, `roadsideProfileId`: claves de catálogo, nunca funciones de dibujo.
- `panoramaProfileId` y `atmosphereProfileId`: referencias anulables hasta que existan sus catálogos.

El descriptor no contiene geometría, arrays de puntos, colores, objetos Canvas/Skia, callbacks, seeds ni recursos gráficos. Esos datos pertenecen a los perfiles y a los layouts de presentación.

Los IDs de perfil son claves opacas en esta fase. Cada catálogo deberá tiparlas contra sus entradas reales cuando se implemente; no se deben inventar perfiles inexistentes para satisfacer el contrato.

### 4.2 Ruta

`OutrunLandscapeRoute` contiene una lista ordenada de `OutrunLandscapeStage`:
- `landscapeId` selecciona región y variante.
- `hour` selecciona la hora independientemente.
- `transitionFraction` conserva la semántica actual de `visual.transitionFraction`.

Los límites se distribuyen uniformemente por el recorrido, igual que hace hoy `stageAtProgress`. No se añade todavía un sistema de duraciones ponderadas ni segmentos de ruta ramificados.

### 4.3 Recurso resuelto

`OutrunLandscapeResource` es un snapshot inmutable de presentación: etapa actual/siguiente, progreso, blend, identidades y horas. Lo resolverá una función pura a partir de ruta y progreso normalizado.

El recurso no es un segundo catálogo ni una autoridad persistente. No contiene estado mutable por frame ni decisiones aleatorias.

### 4.4 Política de transición

La política se declara como datos:
- Paleta: interpolación.
- Horizonte: morph solo cuando ambos perfiles comparten topología compatible; en otro caso, crossfade.
- Panorama: crossfade o ninguno.
- Roadside: distribución progresiva por segmentos; no sustituir props de forma aleatoria durante el render.

La compatibilidad topológica debe ser explícita en los perfiles. Nunca interpolar arrays arbitrarios de puntos de perfiles incompatibles.

## 5. Relación con el código actual

Inspección de master:
- `OutrunVisualStage` hoy contiene `hour` + `decor`.
- `OutrunVisualConfig.stages` contiene cinco etapas y `OutrunVisualConfigSchema` valida las tres decoraciones legacy.
- `createVisualPaletteResource` resuelve fondo por progreso y etapas.
- `RoadSegment.scenarioId` contiene seis valores legacy: coast/desert/mountain y sus variantes classic_*.
- `OutrunGame.generateRoad` asigna esos escenarios por seis intervalos y llama a `resolveScenarioDecorKind` durante la generación de carretera.
- `resolveOutrunHorizonContext` consulta actualmente el primer segmento de la carretera para elegir el tipo de horizonte. Por tanto, el horizonte no está todavía sincronizado con la etapa visual ni con el segmento visible.

Esta divergencia es real y debe eliminarse en la migración. El contrato nuevo no cambia silenciosamente la semántica de los datos antiguos.

## 6. ¿Dónde vive la identidad regional del tramo?

**Decisión:** en `RoadSegment.landscapeId`, opcional durante la compatibilidad.

Motivos:
1. La identidad debe permanecer estable aunque cambie la posición del jugador.
2. El roadside se genera una sola vez por tramo; su familia regional debe ser la misma que la del fondo/horizonte correspondiente.
3. Resolver la región en cada render a partir de `playerZ` puede hacer que un segmento visible conserve props de una región y reciba un fondo de otra.
4. `scenarioId` ya es parte de datos de segmento y debe conservarse durante la transición.

La ruta será la autoridad para construir las asignaciones de segmento. El resolver de etapa determina el contexto global actual; la asignación del segmento determina la identidad del roadside de ese tramo. La composición del frame debe usar el segmento/región visible, no `segments[0]`.

No se añade ahora `landscapeId` a la generación ni se reescribe `scenarioId`; el campo opcional nuevo es el punto de extensión tipado para el adaptador posterior.

## 7. Compatibilidad y migración

| Elemento actual | Tratamiento |
|---|---|
| `OutrunDecor` | Mantener como vocabulario legacy/adaptador |
| `OutrunVisualStage` | Mantener hasta migrar config y schema |
| `visual.stages` | Mantener como fallback de rutas antiguas |
| `OutrunVisualPaletteResource` | Mantener; migrar consumidores por etapas |
| `RoadSegment.scenarioId` | Mantener durante toda la migración |
| `RoadSegment.landscapeId` | Nuevo campo opcional, inicialmente ausente |
| `resolveScenarioDecorKind` | Adaptador legacy; no debe decidir la identidad canónica |
| `OutrunThemeModule` | Sigue aportando arte/overrides, no selecciona región |

No se renombra ni elimina ningún campo legacy en este PR. Las configuraciones antiguas deben seguir validándose sin cambios.

## 8. Responsabilidades

- **Route config:** orden de etapas y hora.
- **Landscape registry:** descriptores y referencias a perfiles.
- **Landscape resolver:** selección pura de etapa actual/siguiente y blend.
- **Segment assignment:** identidad regional estable por tramo.
- **Scenery/layout builders:** convierten perfiles y snapshot en geometría/datos de presentación.
- **Canvas/Skia:** dibujan el mismo layout; no seleccionan región ni consultan catálogos.
- **Visual mods:** aportan drawers, sprites y variantes estéticas sin reemplazar la ruta regional.

No se crea un motor genérico de escenas ni se introduce un nuevo servicio global de configuración.

## 9. Invariantes

1. Un `landscapeId` identifica exactamente una familia y una variante.
2. La hora no forma parte del ID regional.
3. Una ruta contiene al menos una etapa; el blend está acotado a [0, 1].
4. Los mismos datos de ruta/progreso producen la misma resolución.
5. La identidad regional no depende del backend Canvas/Skia ni del mod.
6. Los segmentos ya generados no cambian de región durante el render.
7. Si falta `landscapeId`, el adaptador usa `scenarioId` legacy; no se inventa una región.
8. Perfiles ausentes usan fallback explícito; nunca una búsqueda dinámica no validada.
9. El sistema regional no cambia geometría de carretera, física, tráfico, checkpoints, rutas ni replay.
10. No se introducen relojes de pared, `Math.random` ni estado oculto.

## 10. Secuencia de implementación posterior

1. **02A — Catálogo mínimo y validación:** descriptores para coast/desert/sierra; IDs únicos y referencias válidas.
2. **02B — Resolver puro:** resolver ruta, etapa actual/siguiente, hora y transición; tests de límites y determinismo.
3. **02C — Asignación por segmento:** poblar `RoadSegment.landscapeId` desde la ruta sin cambiar geometría; mantener `scenarioId`.
4. **02D — Adaptadores visuales:** alinear horizonte, scenery y roadside; eliminar dependencia de `segments[0]`.
5. **02E — Config/schema:** migrar gradualmente `visual.stages` a `landscapeRoute`, con fallback para configuraciones existentes.
6. **03A — Pipeline de panorama:** contrato de recursos, presupuesto de memoria, lifecycle y fallback headless.
7. **03B — Piloto coast:** Canvas/Skia consumen un layout común; medir rendimiento y paridad antes de añadir variantes.

Cada incremento debe ser una PR pequeña, con tests focalizados. No combinar contrato, catálogo completo, arte y renderizadores en una sola PR.

## 11. Fuera de alcance y aceptación de esta PR

Esta PR solo introduce tipos de contrato, exportación pública del módulo de tipos, campo opcional en `RoadSegment` y documentación. No crea registros, resolvers ni cambia comportamiento.

Aceptación:
- Tipos sin dependencias gráficas ni lógica runtime.
- Campo opcional para compatibilidad con road data existente.
- No cambia el schema ni los defaults visuales.
- No cambia generación de carretera ni selección de props.
- Documentación de decisiones y migración.
- Typecheck/tests/CI pendientes de ejecución local; el conector GitHub solo permite editar el repositorio y no ejecuta el pipeline del proyecto.
