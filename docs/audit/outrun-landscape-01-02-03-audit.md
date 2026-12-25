# OutRun Landscape 01–03 — Auditoría técnica y plan de ejecución

**Fecha:** 2026-12-25  
**Repositorio:** `xavirodriguez/ArcadeGames`  
**Rama auditada:** `master` (rama por defecto consultada)  
**Tipo de trabajo:** auditoría de solo lectura y especificación. No se modifican sistemas de juego ni renderizadores en esta auditoría.

## 1. Objetivo

Aumentar de forma perceptible la variedad y profundidad de los paisajes de OutRun reutilizando las técnicas visuales que ya existen en Shogun y en los módulos compartidos de renderizado, sin convertir OutRun en una copia estética de Shogun y sin alterar carretera, física, tráfico, controles, progresión ni determinismo de gameplay.

La meta no es añadir ocho fondos estáticos intercambiables. Es crear la impresión de recorrer regiones diferentes mediante la combinación de:

- perfiles regionales coherentes (paleta, horizonte, relieve, vegetación, arquitectura y atmósfera);
- panorámicas de fondo con desplazamiento/paralaje;
- capas de profundidad que cambian de forma gradual;
- elementos de carretera contextualizados;
- transiciones continuas entre regiones y rutas.

## 2. Resumen ejecutivo

**Conclusión:** OutRun ya tiene una base visual regional más avanzada de lo que sugería una primera inspección superficial. No conviene crear un sistema de paisajes desde cero.

OutRun ya dispone de:
- tres familias de decoración: `sierra`, `coast` y `desert`;
- cinco etapas visuales por defecto con cambios de hora y decoración;
- mezcla gradual de perfiles montañosos entre decoración actual y siguiente;
- siete bandas de cielo en calidad alta, nubes, estrellas, astro y tres capas de montañas;
- paralaje determinista derivado de tiempo de carrera, velocidad y curvatura;
- arte de elementos de carretera para árboles, pinos, rocas, palmeras, faros, cactus, arbustos secos y torres eólicas;
- dos renderizadores (Canvas y Skia) que consumen contratos/helpers de layout compartidos;
- cachés LRU acotadas para paths de montañas y nieve, con pruebas de límite.

Shogun aporta sobre todo una **técnica de panorámica ilustrada prerenderizada**, un lenguaje de siluetas y tinta, biomas con paletas/niebla distintas y props arquitectónicos muy reconocibles. Sin embargo, su drawer completo no es reutilizable como módulo de OutRun: está acoplado a sus propias reglas, proyección pseudo-3D, segmentos, props y estado; el caché de arte genera `HTMLCanvasElement` y el drawer es Canvas 2D, no una implementación dual Canvas/Skia.

La ruta recomendada es:
1. **LANDSCAPE-01 — inventario y viabilidad:** completado en este documento.
2. **LANDSCAPE-02 — contrato de regiones:** definir datos neutrales al backend y su integración con el escenario existente.
3. **LANDSCAPE-03 — primer piloto de panorámica/capas:** implementar una sola región nueva o una variante enriquecida, validar rendimiento y paridad antes de multiplicar contenido.

No recomiendo comenzar creando todos los biomas ni portar `ShogunDrawers.ts`.

---

## 3. Evidencia del estado actual de OutRun

### 3.1 Modelo regional y etapas

**Archivo:** `src/games/outrun/types/OutrunVisualTypes.ts`

- `OutrunDecor` está limitado a `"sierra" | "coast" | "desert"`.
- `OutrunVisualStage` combina `hour` y `decor`.
- `OutrunVisualPaletteResource` expone decoración actual/siguiente y `decorBlend` (0–1), además de hora, transición, paleta, calidad y tuning.

**Archivo:** `src/games/outrun/config/visualDefaults.ts`

Las cinco etapas por defecto son:
1. dawn / sierra
2. noon / coast
3. afternoon / desert
4. twilight / sierra
5. night / coast

La transición por defecto es `transitionFraction: 0.2`.

**Archivo:** `src/games/outrun/utils/palette.ts`

La resolución de paleta parte del progreso de carrera y las etapas visuales; construye el recurso de paleta consumido por el renderer. El contrato actual es regional, pero la dimensión regional está representada principalmente por paletas y perfiles, no por una descripción completa de paisaje.

**Implicación:** ampliar la lista de regiones requiere revisar validación/configuración, defaults, resolución de paleta, perfiles de montaña, decoraciones y tests. Añadir un literal a `OutrunDecor` no es suficiente.

### 3.2 Composición del fondo y paralaje

**Archivo:** `src/games/outrun/rendering/OutrunScenery.ts`

`OutrunSceneryLayout` actualmente contiene:
- bandas de cielo;
- nubes;
- estrellas;
- astro (sol/luna);
- tres capas de montaña (`far`, `mid`, `near`);
- color de suelo y metadatos de decoración/hora/calidad.

`buildOutrunSceneryLayout`:
- reduce el número de bandas, nubes y estrellas en calidad baja;
- deriva posiciones de nubes/estrellas mediante `scenarioHash`;
- selecciona perfiles montañosos por decoración;
- mezcla perfiles de decoración actual y siguiente con `decorBlend`;
- genera `cacheKey` para perfiles y snow caps.

No existe en este layout un campo de panorámica rasterizada, catálogo de siluetas arquitectónicas o capas de paisaje regional más allá de las montañas.

`computeParallaxState` produce tres offsets de paralaje diferenciados. El desplazamiento utiliza `lapTime`, ratio de velocidad y curvatura de carretera; se envuelve por ancho de pantalla.

**Implicación:** la extensión debe conservar este layout como punto de composición y ampliar sus datos de presentación, no crear un segundo sistema de cámara/paralaje.

### 3.3 Elementos de carretera

**Archivos:** `src/games/outrun/rendering/OutrunRoadsideArtwork.ts`, `OutrunCanvasVisuals.ts`, `OutrunSkiaVisuals.ts`.

Ambos renderizadores consumen `resolveOutrunRoadsideArtworkStyle` y comparten la resolución de estilo/estilo regional. Los drawers tienen implementaciones de backend separadas.

El catálogo de arte existente contempla, entre otros, árboles, pinos, rocas, palmeras, faros, cactus, arbustos secos y torres eólicas. También existen señales/elementos como arcos, banners, billboards y chevrons.

La calidad baja reduce el detalle natural de roadside, pero conserva elementos de navegación.

**Implicación:** el catálogo ya permite una variedad regional básica. Antes de crear nuevos tipos, auditar la generación de `RoadSegmentSprite` y `resolveOutrunRoadsideKind`: un drawer implementado no implica que el generador de carretera lo esté colocando en los segmentos adecuados.

### 3.4 Mods y extensión estética

**Archivos:** `src/games/outrun/mods/types.ts`, `mods/registry.ts`, `rendering/OutrunRendererManager.ts`.

El contrato `OutrunThemeModule` ofrece:
- resolución determinista del tipo de decoración por escenario y slot;
- override de dibujo de roadside;
- catálogo de sprites bitmap;
- registro de drawers y efectos de fondo opcionales.

El registro actual contiene `classic` y `arcade-moto`.

**Implicación:** el sistema de mods no es todavía un contrato completo de región/paisaje. No se debe usar el mod para duplicar la selección de región que ya resuelve la paleta. LANDSCAPE-02 debe decidir si el perfil regional vive en el recurso visual del juego o si se expone como descriptor dentro del mod; debe existir una sola fuente de verdad.

### 3.5 Paridad y cachés

**Archivos:** `OutrunCanvasVisuals.ts`, `OutrunSkiaVisuals.ts`, `__tests__/OutrunVisualCacheBounds.test.ts`.

- Canvas y Skia tienen cachés separadas para paths de montaña y nieve.
- Cada caché está limitada a 48 entradas mediante `BoundedLruCache`.
- Existe una suite que verifica capacidad, expulsión LRU y helpers de reset.

Esto **no** equivale a disponer de un caché de panorámicas: los paths actuales son geometría vectorial y no gestionan imágenes offscreen, superficies Skia ni memoria total en bytes.

**Implicación:** LANDSCAPE-03 debe introducir una política de caché específica, acotada y testeable. No se debe copiar el límite 48 sin medir el coste de cada bitmap/surface.

---

## 4. Qué aporta Shogun y qué puede reutilizarse

### 4.1 Paletas regionales

**Archivo:** `src/games/shogun/rendering/ShogunPalette.ts`

Shogun define cuatro paletas (`forest`, `river`, `cliff`, `mountain`) con cielo, montañas lejanas/medias/cercanas, suelo, carretera, niebla, sol, rim light y tinta.

**Reutilizable:** la estructura conceptual de paleta regional y el criterio de diferenciar color de horizonte, relieve y niebla.

**No reutilizar literalmente:** los valores cromáticos ni los nombres como paleta de OutRun. Su lenguaje es sumi-e apagado y atmosférico; OutRun debe conservar su identidad arcade/synthwave y contraste de carretera/HUD. Traducir las relaciones de color, no copiar tokens.

### 4.2 Panorámicas prerenderizadas

**Archivo:** `src/games/shogun/rendering/shogunArtCache.ts`

- Genera fondos offscreen de 1280 × 276.
- Usa un PRNG local seeded (`mulberry32`) para producir elementos de arte repetibles.
- Construye bancos de nubes, cordilleras, siluetas, edificios, barcos, cedros, castillo y textura de papel.
- Mantiene un `Map<ShogunMood, HTMLCanvasElement>` y un caché separado de overlay washi.
- Devuelve `null` cuando `document` no está disponible.

**Reutilizable:** el patrón de generar arte estático una vez, almacenarlo y desplazarlo en horizontal con wrapping; la composición por capas de siluetas; generación seeded fuera del hot path.

**Riesgos al portar:**
- el caché es específico de Canvas y no tiene política LRU/bytes visible;
- el acceso a `document` impide usarlo directamente en headless;
- no aporta un backend Skia;
- una panorámica única puede repetirse demasiado si no se diseñan seams y variaciones;
- el patrón actual usa moods de Shogun, no IDs de región de OutRun.

No importar el módulo completo ni sus tipos de reglas. Extraer un generador neutral o reproducir el patrón en el subsistema de paisaje de OutRun, con pruebas y límites propios.

### 4.3 Drawers y props de Shogun

**Archivo:** `src/games/shogun/rendering/ShogunDrawers.ts`

El archivo contiene aproximadamente 60 KB de dibujo Canvas y mezcla:
- fondo panorámico y niebla;
- carretera/proyección;
- props japoneses (torii, faroles, cedros, pagodas, machiya, barcos, etc.);
- clima y efectos;
- elementos específicos de Shogun.

**Reutilizable:** referencias de diseño, geometrías aisladas de props si se desacoplan y se justifica su uso, composición de siluetas y tratamiento de niebla.

**No reutilizable directamente:** `ShogunDrawers` como renderer de OutRun. Sus dependencias incluyen `shogunRules`, `ShogunBiomeSpec`, `ShogunSegment`, dimensiones fijas de Shogun y proyección/estado de su juego. Portarlo completo introduciría acoplamiento y duplicación.

### 4.4 Atmósfera Sumi-e compartida

**Archivo:** `src/games/shared/rendering/sumi-e/SumiEAtmosphere.ts`

Existe una utilidad compartida con:
- presets de capas ink-wash;
- bandas de niebla deterministas a partir de tiempo/cámara;
- funciones de dibujo de niebla Canvas y Skia;
- perfiles regionales mountain/coast/forest/winter/village;
- tipos de partículas ambientales (pétalos, puntos de tinta, aves).

**Reutilizable con adaptación:** definición de capas y bandas de niebla; perfiles regionales como referencia; geometría visual que pueda adaptarse a los offsets de OutRun.

**No asumir plug-and-play:** su mapping de profundidad y paralaje depende del `ParallaxSystem` compartido, y las partículas se apoyan en `VisualParticlePool`. No conectar el sistema de partículas de Sumi-e a OutRun sin justificar lifecycle, ownership, presupuesto y equivalencia Canvas/Skia. Para el primer piloto, preferir niebla estática/derivada de estado y capas prerenderizadas antes que partículas.

---

## 5. Diagnóstico de brechas

| Área | Estado actual | Brecha para paisajes más variados | Prioridad |
|---|---|---|---|
| Regiones | 3 decoraciones | Faltan perfiles regionales completos y datos de identidad visual | Alta |
| Etapas | 5 etapas con hora/decor | La hora y la región están acopladas en defaults; falta definir reglas para rutas y transiciones | Alta |
| Horizonte | 3 perfiles de montaña | Pocas siluetas regionales y falta arquitectura/relieve característico | Alta |
| Panorámica | No hay panorama regional en `OutrunSceneryLayout` | Falta una capa de fondo prerenderizada con wrapping | Alta |
| Roadside | Varios tipos de sprite existentes | Falta auditar la colocación por escenario y densidad visual | Alta |
| Atmósfera | Cielo, nubes, astro, fog/road fog y hora | Falta niebla/capas regionales con profundidad coherente | Media |
| Canvas/Skia | Drawers paralelos y helpers compartidos | Cualquier recurso nuevo debe tener dos backends o fallback equivalente | Alta |
| Caché | LRU de paths, 48 entradas | Falta cache policy de bitmaps/surfaces y medición de memoria | Alta |
| Calidad baja | Reduce sky/roadside detail | Falta presupuesto específico para panorámicas, overlays y capas | Media |
| Variación entre partidas | Hash determinista y carretera seeded | Falta variación visual regional estable por seed/ruta sin cambios por frame | Media |

---

## 6. LANDSCAPE-01 — Auditoría de inventario y viabilidad

**Estado: completado a nivel de lectura estática.** No se ejecutó el juego ni se realizaron mediciones de FPS/memoria en dispositivos.

### Hallazgos confirmados
1. OutRun ya tiene un modelo de etapa y transición de decoración.
2. El paisaje actual se centra en cielo + astro + nubes + tres perfiles de montaña.
3. Hay variedad de roadside mayor que la variedad del horizonte.
4. Shogun aporta un sistema de panorámicas Canvas prerenderizadas, no una API de paisaje reutilizable.
5. SumiEAtmosphere contiene utilidades regionales y Canvas/Skia para niebla, pero sus contratos de cámara/partículas no son directamente equivalentes a OutRun.
6. Los renderizadores de OutRun deben mantenerse en paridad; no hay una solución de paisaje nueva ya lista para consumir en ambos.

### Preguntas que requieren inspección dinámica antes de implementar
- ¿Qué proporción del tiempo de carrera ocupa cada decor actual y qué transiciones son visibles a velocidad real?
- ¿Qué tipos de roadside se generan realmente por escenario y con qué frecuencia/lados?
- ¿Qué coste de CPU/memoria tienen los drawers actuales en móvil Canvas y RN Skia?
- ¿Cuál es la resolución efectiva del viewport en web y móvil, y qué escala de panorama evita blur/pixelation?
- ¿Cómo se invalidan recursos de Canvas/Skia al cambiar tamaño, contexto o renderer?
- ¿Qué estados del juego y qué semilla deben determinar el contenido regional?

### Entregable de LANDSCAPE-01
Este inventario, la matriz de reutilización y las preguntas anteriores. No modificar código hasta cerrar las preguntas que afectan al contrato.

---

## 7. LANDSCAPE-02 — Contrato de regiones y paisaje

**Estado: especificado; pendiente de implementación.**

### Decisión arquitectónica recomendada

Definir un descriptor de región de presentación independiente del backend. La selección de región debe derivarse del stage/segmento/ruta existente y producir un único recurso visual regional. Canvas y Skia solo dibujan ese recurso.

Contrato conceptual (no copiar como código definitivo sin revisar los tipos actuales):

- `id`: identificador estable de región.
- `palette`: tokens de cielo, horizonte, relieve, suelo, niebla y acentos.
- `horizonProfile`: siluetas/alturas de capas lejanas, medias y cercanas.
- `panorama`: clave de arte/cache y reglas de wrapping.
- `layers`: capas visuales ordenadas por profundidad y factor de paralaje.
- `roadsideProfile`: tipos de props permitidos, pesos/densidad y reglas de lado.
- `atmosphere`: niebla, clima, luz y elementos ambientales permitidos.
- `transition`: estrategia de mezcla y duración normalizada.
- `qualityProfile`: recortes de detalle para low/high.

### Reglas obligatorias
1. No duplicar la fuente de verdad de región en `OutrunVisualStage`, `scenarioId`, mod y recursos paralelos. Documentar cuál manda.
2. No modificar `RoadData`, geometría de carretera, física, tráfico ni selección de rutas para producir variedad visual.
3. Los datos de región deben ser inmutables o tratados como configuración de presentación.
4. Los cambios de región deben resolverse fuera del drawer por frame; el drawer recibe un layout ya resuelto.
5. La mezcla de dos regiones debe interpolar colores, opacidad y parámetros compatibles. No interpolar arbitrariamente arrays con topologías incompatibles.
6. El contenido procedural debe derivarse de `scenarioHash`/seed visual estable o de datos generados una vez. No usar `Math.random`, reloj de pared ni estado oculto.
7. Si se usa `lapTime` para movimiento visual, documentarlo como fase de presentación existente; la selección de contenido y geometría deben permanecer estables para un mismo estado/seed.
8. No introducir nuevas asignaciones no acotadas en el hot path.
9. Mantener el sistema de calidad baja y el fallback headless.
10. No añadir colores hex arbitrarios fuera de los tokens/convenciones del repositorio ni ampliar allowlists sin justificación.

### Regiones piloto recomendadas

No implementar todas las regiones propuestas de golpe. Primera matriz de contenido:

| Región | Base existente | Identidad visual que falta |
|---|---|---|
| Costa | `coast` | panorama marítimo, islas/penínsulas, faro, vegetación costera |
| Sierra alpina | `sierra` | capas de cumbres más reconocibles, nieve/valle, pinos y puentes |
| Desierto | `desert` | cañones/mesetas, horizonte árido, cactus y torres |
| Bosque húmedo | nueva variante a evaluar | bosque denso, bruma estratificada, claros y cascadas lejanas |

La región urbana/nocturna y el Mediterráneo pueden ser futuras expansiones. No introducirlas antes de validar el contrato y el coste del primer piloto.

### Tests que deben añadirse en LANDSCAPE-02
- validación de IDs y fallback ante región desconocida;
- descriptor regional estable e inmutable;
- selección de región coherente en stage/branch boundaries;
- transición 0, intermedia y 1 con valores finitos;
- compatibilidad de perfiles (topología y longitud);
- misma seed + mismo estado ⇒ mismo layout;
- cambios de hora no alteran accidentalmente el ID de región;
- colorblind palette sigue resolviendo todos los tokens requeridos;
- calidad low/high mantiene los invariantes y reduce el coste esperado.

---

## 8. LANDSCAPE-03 — Panorámica y capas visuales piloto

**Estado: recomendado como siguiente incremento; no implementado.**

### Alcance del primer piloto

Implementar una sola panorámica regional y las capas mínimas para demostrar que la técnica funciona en OutRun. Elegir **costa** como piloto porque ya existe como decoración, paleta y perfil de montaña; así se reduce el número de variables nuevas.

La panorámica debe aportar elementos de horizonte que no compitan con la carretera:
- masas de tierra/islas o acantilados en capas lejanas;
- horizonte de agua;
- siluetas de vegetación/arquitectura muy distante;
- niebla ligera para separar planos.

No copiar barcos, castillos, templos ni props japoneses de Shogun. Crear arte original coherente con OutRun.

### Pipeline propuesto
1. Resolver el perfil regional y sus claves de arte una vez al cambiar región/configuración.
2. Generar o cargar la panorámica fuera del render loop.
3. Guardar un recurso backend-neutral (descriptor/clave/dimensiones) y un recurso gráfico por backend.
4. Dibujar con wrapping horizontal y offset de paralaje de la capa lejana.
5. Dibujar las capas vectoriales medias/cercanas con los factores de paralaje existentes.
6. Mezclar opacidad/color entre panorámica actual y siguiente durante la transición; evitar cambiar abruptamente el bitmap.
7. Aplicar haze/fog cerca del horizonte para unir panorama y carretera.
8. Mantener fallback procedural existente si el recurso no está disponible.

### Caché y rendimiento
- No copiar el `Map` ilimitado de Shogun.
- Usar caché LRU o presupuesto explícito en bytes/píxeles; definir claves por región, variante, resolución y escala.
- Evitar crear canvas, Skia surfaces, paths, gradientes o imágenes dentro del draw loop.
- Definir destrucción/liberación de recursos Skia y de superficies al invalidar contexto.
- Generar texturas a resolución objetivo y limitar DPR/oversampling.
- Calidad low: usar una sola panorámica/capa y reducir overlays; high: permitir capas adicionales.
- Headless/SSR: recurso ausente debe degradar al fondo procedural actual, sin lanzar excepción.
- Medir memoria y frame time en al menos un dispositivo móvil real y web antes de subir densidad.

### Pruebas LANDSCAPE-03
- generador seeded produce el mismo arte/layout con la misma seed;
- no accede a `document` en módulo import-time;
- headless devuelve fallback seguro;
- cache hit/miss, eviction, invalidación y liberación;
- wrapping sin seam visible en el borde;
- offsets de paralaje diferenciados y continuos;
- transición de panorámica no produce pop/flicker;
- calidad low reduce recursos/draw calls;
- Canvas y Skia reciben el mismo layout y parámetros;
- golden/screenshot comparables para costa en dawn/noon/night;
- no cambian snapshots de gameplay, carretera, colisiones ni replay determinista.

---

## 9. Secuencia de PR recomendada

| PR | Alcance | Fuera de alcance | Criterio de salida |
|---|---|---|---|
| LANDSCAPE-01 | Auditoría de código, generación de roadside y medición de baseline | Cambios de renderer/contenido | Inventario y preguntas cerradas |
| LANDSCAPE-02 | Tipos/descriptor de región, resolución y tests puros | Nuevos fondos/props | Contrato estable, determinista y validado |
| LANDSCAPE-03A | Caché y abstracción de recurso panorámico con fallback | Ocho regiones y partículas | Cache lifecycle y headless correctos |
| LANDSCAPE-03B | Costa piloto en Canvas y Skia | Nuevas físicas o carretera | Paridad visual y rendimiento aceptables |
| LANDSCAPE-03C | Transición costa ↔ región existente y QA visual | Ampliación del catálogo | Sin pop, seams ni regresiones |

Mantener cada PR pequeño y reversible. No combinar extracción de renderer, refactor de carretera, nueva arquitectura de mods y producción de assets en un único PR.

## 10. Criterios globales de aceptación

- La carretera, sus proyecciones y la conducción permanecen idénticas.
- Los mismos inputs/seed producen la misma selección y composición de paisaje.
- La selección visual no depende de `Math.random`, `Date.now` ni `performance.now`.
- Canvas y Skia presentan el mismo contenido y transición con iguales dimensiones/estado/seed.
- No se crean recursos gráficos ni arrays de gran tamaño cada frame.
- Todas las cachés tienen límites verificables y lifecycle de invalidación.
- El modo headless y calidad baja conservan un fallback válido.
- No se amplían allowlists de colores ni se introducen nuevos `any`/casts inseguros.
- Ejecutar las suites específicas de OutRun, checks de tipos/lint y `pnpm run ci`; registrar comandos, resultado y duración real.
- Revisar capturas comparables en web y móvil; no aceptar solo tests de geometría como prueba de calidad visual.
- Medir frame time/memoria antes y después; no declarar “60 FPS” sin medición.

## 11. Riesgos y decisiones pendientes

1. **Doble fuente de región:** hoy coexisten stage visual, scenarioId de segmentos y mod. LANDSCAPE-02 debe fijar precedencia.
2. **Paridad backend:** Shogun es Canvas-only; OutRun requiere Canvas/Skia.
3. **Memoria:** las panorámicas grandes pueden superar el coste de los paths actuales; el presupuesto debe expresarse en bytes/píxeles.
4. **Repetición:** un único bitmap puede delatar el loop; diseñar wrapping seamless y variantes deterministas.
5. **Estética:** reutilizar el lenguaje de profundidad/atmósfera de Shogun, no su identidad japonesa literal.
6. **Rendimiento móvil:** capas y gradientes pueden aumentar fill-rate; medir en hardware real.
7. **Alcance:** no añadir simultáneamente clima dinámico, partículas, arquitectura y nuevas regiones. Primero validar una panorámica costa.

## 12. Plantilla de cierre para el implementador

Al terminar cada PR, entregar:

- commit y PR;
- archivos modificados y motivo;
- evidencia del flujo de región desde stage/segment hasta layout y renderer;
- decisiones de caché y lifecycle;
- tests nuevos y comandos ejecutados;
- resultado de `pnpm run ci` (o motivo concreto si no se ejecutó);
- capturas Canvas/Skia con mismo viewport/seed/estado;
- frame time y memoria antes/después en web y móvil;
- regresiones conocidas y siguiente incremento recomendado.

**Decisión final:** aprobar LANDSCAPE-01 como auditoría estática; ejecutar una validación dinámica breve del catálogo roadside y baseline de rendimiento; cerrar el contrato LANDSCAPE-02; y solo entonces implementar el piloto panorámico de costa en LANDSCAPE-03. No portar `ShogunDrawers` ni añadir ocho biomas en el primer ciclo.
