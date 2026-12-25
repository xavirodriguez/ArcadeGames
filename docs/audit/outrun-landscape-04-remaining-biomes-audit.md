# OutRun — Auditoría de los paisajes pendientes (LANDSCAPE-04)

**Fecha:** 2026-12-25  
**Repositorio:** `xavirodriguez/ArcadeGames`  
**Rama auditada:** `master`  
**Alcance:** paisajes adicionales a las familias actuales `coast`, `desert` y `sierra`.  
**Tipo:** auditoría estática de código y definición de viabilidad. No modifica código de juego.

## 1. Objetivo y criterio

Evaluar los paisajes propuestos para ampliar la sensación de viaje de OutRun, separando:

1. **Paisajes realmente nuevos**, que necesitan identidad regional y soporte en el modelo.
2. **Variantes de familias existentes**, que pueden aportar variedad sin crear un bioma nuevo.
3. **Ideas que conviene posponer**, por coste, solapamiento o riesgo de perder la identidad visual del juego.

La unidad de diseño no debe ser solo una paleta o una colección de objetos. Un paisaje reconocible combina horizonte, relieve, vegetación, arquitectura distante, atmósfera, roadside y una transición legible a velocidad.

## 2. Estado real del sistema que condiciona la expansión

### 2.1 El código actual tiene tres familias, no ocho

Evidencia inspeccionada:

- `src/games/outrun/types/OutrunVisualTypes.ts`: `OutrunDecor = "sierra" | "coast" | "desert"`.
- `src/games/outrun/config/visualDefaults.ts`: cinco etapas, con combinaciones de hora y decorado: dawn/sierra, noon/coast, afternoon/desert, twilight/sierra y night/coast.
- `src/games/outrun/utils/palette.ts`: la región visual se deriva de la etapa según el progreso de carrera; la transición mezcla paletas y perfiles.
- `src/games/outrun/rendering/OutrunScenery.ts`: el layout de fondo contiene cielo, nubes, estrellas, astro, suelo y tres capas de perfiles montañosos. Los perfiles especiales disponibles son costa y desierto; el resto usa el perfil sierra.
- `src/games/outrun/__tests__/OutrunScenery.test.ts`: las pruebas enumeran exactamente las tres decoraciones y verifican perfiles, transición y paralaje.
- `src/games/outrun/OutrunGame.ts`: la carretera asigna seis tramos temáticos por proporción de recorrido, alternando `classic_coast`, `coast`, `classic_desert`, `desert`, `classic_mountain` y `mountain`. Cada cuatro segmentos se intenta generar un objeto roadside.
- `src/games/outrun/mods/classic/ClassicTheme.ts`: costa genera palmeras/faros; desierto cactus/arbustos secos; montaña árboles/pinos/rocas. Cualquier otro escenario cae actualmente en el caso por defecto de árboles.

**Consecuencia importante:** crear un nuevo tipo en `OutrunDecor` no crearía por sí solo un nuevo paisaje de carrera. También habría que decidir cómo se representa en las etapas visuales, cómo se asigna a segmentos, cómo genera roadside el mod y cómo lo resuelve el scenery layout.

### 2.2 Hay dos selectores relacionados, pero distintos

- La decoración del fondo se resuelve desde `config.visual.stages` y el progreso de carrera.
- El roadside se genera desde `RoadSegment.scenarioId` y `resolveScenarioDecorKind(scenarioId, slotHash)` durante la generación de carretera.

No se debe ampliar uno y olvidar el otro. LANDSCAPE-02 debe establecer la fuente de verdad y la relación entre ambos; evitar una segunda selección regional paralela en el mod.

### 2.3 Límites visuales y técnicos

- El Art Bible de OutRun prioriza bloques de color planos, siluetas geométricas y legibilidad a velocidad; explícitamente evita texturas, blur, glow y estética synthwave genérica.
- Canvas y Skia tienen que recibir el mismo layout/datos visuales y mantener paridad.
- El patrón de Shogun de generar panorámicas offscreen una vez puede inspirar el pipeline, pero su caché es Canvas/DOM-specific y su drawer no es portable directamente.
- SumiEAtmosphere incluye perfiles conceptuales forest/coast/mountain/winter/village y helpers Canvas/Skia para niebla, pero sus capas/paralaje y partículas están acopladas a contratos compartidos distintos. Es referencia, no una API regional lista para OutRun.
- No se ha medido el rendimiento de nuevos paisajes ni su coste en dispositivos móviles.

## 3. Matriz de paisajes candidatos

| Candidato | Relación con lo actual | Novedad visual | Coste relativo | Prioridad |
|---|---|---:|---:|---:|
| Bosque húmedo / bosque oriental | Región nueva | Alta | Medio-alto | P1 |
| Mediterráneo rural | Variante de coast + sierra | Media-alta | Bajo-medio | P1 |
| Alpes / alta montaña | Extensión de sierra | Media | Bajo-medio | P1 |
| Costa tropical / selva costera | Variante de coast | Alta | Medio | P2 |
| Campo otoñal | Variante de bosque/sierra | Media | Medio | P2 |
| Cañones / mesetas | Variante de desert | Media-alta | Bajo-medio | P2 |
| Metrópolis nocturna | Región nueva, muy distinta | Muy alta | Alto | P3 |
| Humedal / delta | Región nueva | Alta | Alto | P3 |

Los costes son estimaciones arquitectónicas, no mediciones de implementación.

## 4. Auditoría por paisaje

### 4.1 Bosque húmedo / bosque oriental — candidato a primera región nueva

**Identidad visual propuesta**
- Horizonte de copas en varias alturas, con masas de árboles reconocibles y claros.
- Una capa lejana de colinas o montañas muy suaves para conservar profundidad.
- Bruma estratificada entre copas y horizonte; no una niebla uniforme que reduzca el contraste.
- Roadside de pinos/árboles existente como base, ampliado con árboles de copa ancha, helechos/arbustos simplificados y rocas húmedas.
- Posibles elementos distantes: puente, cascada como silueta vertical o línea de río; evitar llenar el borde de carretera con props pequeños.

**Qué puede reutilizarse**
- `pine`, `tree`, `rock` ya son kinds reconocidos por `OutrunRoadsideArtwork`.
- El sistema actual de tres capas de paralaje y el haze por profundidad.
- `REGIONAL_ATMOSPHERES.forest` en SumiEAtmosphere como referencia para capas y niebla, sin importar sus partículas ni sus colores.
- El patrón de panorámica prerenderizada de Shogun, adaptado a un recurso backend-neutral.

**Trabajo nuevo**
- Nuevo perfil de horizonte forestal; el perfil de montaña actual no puede sustituir una línea de copas.
- Descripción de capas de vegetación distante/media y niebla.
- Reglas de roadside específicas y validación de su frecuencia real.
- Integración de la región con etapas y segmentos.

**Riesgos**
- La repetición de una silueta de árboles puede parecer una pared estática.
- Una bruma demasiado opaca perjudica la lectura del horizonte y la carretera.
- Dibujar muchas copas/hojas por frame elevaría el coste sin aportar detalle visible a velocidad.

**Recomendación:** primer bioma realmente nuevo, después del piloto costero. Priorizar siluetas grandes y pocas capas; no crear un sistema de follaje procedural complejo.

### 4.2 Mediterráneo rural — máxima relación coste/beneficio

**Identidad visual propuesta**
- Colinas secas y suaves, campos escalonados, cipreses, olivares simplificados y pequeñas poblaciones lejanas.
- Carreteras visualmente abiertas, muros de piedra y vegetación baja.
- Variantes de costa rocosa y calas, pero sin convertirlo en otra costa tropical.
- Paletas cálidas de mediodía y tarde, con versiones de amanecer y noche.

**Qué puede reutilizarse**
- Familia `coast` y sus perfiles actuales.
- `tree`, `pine`, `rock`, `lighthouse` y `dry_shrub`; el alias `cypress -> pine` ya existe, aunque la silueta de pino no equivale a un ciprés mediterráneo.
- Paletas y mezcla horaria existentes.

**Trabajo nuevo**
- Variantes de perfil de colina y acantilado; no hace falta una nueva categoría de región si el contrato permite perfiles/variantes dentro de coast.
- Siluetas de ciprés, olivo y pueblo distante; evaluar si se resuelven como panorama o roadside.
- Reglas para distinguir costa rocosa, interior rural y pueblo sin añadir demasiados IDs.

**Riesgos**
- El uso exclusivo de palmeras/faros haría que el Mediterráneo pareciese la costa actual.
- Los edificios cercanos pueden competir con la carretera; deben permanecer en el horizonte o en grupos muy espaciados.

**Recomendación:** desarrollar como perfil/variante de coast, no como nuevo decorado global inicialmente. Es el incremento de menor coste con una identidad geográfica fuerte.

### 4.3 Alpes / alta montaña — extensión de sierra, no bioma nuevo

**Identidad visual propuesta**
- Picos más altos y angulosos, nieve en las cumbres, valles y paredes rocosas.
- Bosques de coníferas en las capas medias y puentes o túneles como hitos puntuales.
- Contraste entre cumbres frías y valle más cálido; puede funcionar de día, al amanecer y de noche.

**Qué puede reutilizarse**
- Decorado `sierra`, snow caps, perfiles montañosos y paralaje existentes.
- `pine`, `rock` y `tree`.
- Haze y mezcla horaria.

**Trabajo nuevo**
- Perfil alpino diferenciado de la sierra actual, con picos más altos y valles más profundos.
- Ajuste del criterio de nieve para evitar que cualquier pico alto reciba una tapa blanca artificial.
- Opcionalmente, un perfil de túnel/puente como hito de panorama, no como modificación de geometría de carretera.

**Riesgos**
- La sierra actual ya contiene cumbres y nieve: una nueva etiqueta sin una silueta y composición claramente distintas sería una falsa ampliación.
- El detalle de nieve y roca puede perderse en pantallas pequeñas.

**Recomendación:** variante `alpine` dentro de sierra o perfil regional equivalente. No añadir una cuarta familia `OutrunDecor` solo por cambiar el nombre.

### 4.4 Costa tropical / selva costera — variante de coast con identidad fuerte

**Identidad visual propuesta**
- Mar abierto, islas o promontorios, vegetación tropical y laderas densas.
- Palmeras actuales como roadside, pero con masas de vegetación y relieve en el horizonte.
- Agua y cielo de alto contraste; atardecer cálido o mediodía saturado.

**Qué puede reutilizarse**
- Decorado `coast`, palmeras y faros.
- Perfil de costa, suelo y tokens de agua existentes.
- Panorámica costera propuesta en LANDSCAPE-03.

**Trabajo nuevo**
- Variantes de horizonte (islas, acantilados, bahías) y composición de vegetación.
- Reglas de selección estable por seed/segmento para evitar que todas las secciones repitan el mismo perfil.
- Variantes de paleta compatibles con colorblind.

**Riesgos**
- Es fácil que se convierta en una repetición de palmeras y mar.
- Si se añade antes de resolver el pipeline de panoramas, duplica trabajo.

**Recomendación:** no tratarla como bioma nuevo. Añadirla como una variante de panorama coast una vez validado el piloto costero.

### 4.5 Campo otoñal — variante estacional de bosque/sierra

**Identidad visual propuesta**
- Colinas suaves, arboledas caducifolias, campos y árboles aislados.
- Hojas como masas cromáticas grandes, no partículas pequeñas.
- Niebla baja en valles y pueblos muy lejanos.

**Qué puede reutilizarse**
- Sierra y perfiles de montaña.
- Árboles y arbustos actuales, más una silueta caducifolia.
- Paletas horarias ya existentes como estructura, no necesariamente como valores finales.

**Trabajo nuevo**
- Perfil de colina y catálogo de masas arbóreas otoñales.
- Separar la estación del día: otoño no debe quedar codificado como hora o como región independiente si solo cambia la vegetación.

**Riesgos**
- Introducir estación, clima y hora como ejes separados aumenta combinaciones y pruebas.
- Partículas de hojas implicarían lifecycle y coste extra; no son necesarias para reconocer el paisaje.

**Recomendación:** variante de bosque/estación para una fase posterior. Empezar con siluetas estáticas y color regional.

### 4.6 Cañones / mesetas — extensión de desert

**Identidad visual propuesta**
- Mesetas, paredes escalonadas, cañones y arcos rocosos como siluetas de horizonte.
- Suelo árido, vegetación escasa y cambios de escala entre pared lejana y roca cercana.
- Cactus y arbustos actuales; torres eólicas como elemento aislado.

**Qué puede reutilizarse**
- Decorado `desert`, perfil y mezcla de suelo árido.
- `cactus`, `dry_shrub`, `rock` y `wind_tower`.
- Haze de profundidad.

**Trabajo nuevo**
- Perfil de horizonte con mesetas y paredes verticales, diferente de las montañas bajas actuales.
- Variante de panorama con capas de cañón.
- Composición para evitar que las paredes parezcan montañas repetidas.

**Riesgos**
- Las capas actuales de montaña interpolan puntos con topología similar; un cañón requiere siluetas con entrantes/mesetas y puede no mezclarse bien con el perfil existente.
- No interpolar perfiles de topología incompatible punto a punto.

**Recomendación:** variante de desert basada en panorama y perfil propio. No requiere nueva categoría de decorado si se puede seleccionar como variante de paisaje.

### 4.7 Metrópolis nocturna — alto impacto, alto coste

**Identidad visual propuesta**
- Skyline de edificios en capas, puentes elevados y luces como bloques discretos.
- Horizonte con contaminación lumínica y cielo nocturno.
- Carretera que atraviesa una periferia urbana o una vía elevada, manteniendo el foco en el trazado.

**Qué puede reutilizarse**
- Hora `night`, astro lunar, estrellas y paleta nocturna.
- Billboards, banners, arcos y roadside genérico.
- Patrón de siluetas arquitectónicas de Shogun como referencia técnica; no importar su arquitectura ni el drawer.
- Canvas/Skia pueden dibujar geometría vectorial simple si el layout es compartido.

**Trabajo nuevo**
- Skyline panorámico en capas, siluetas de edificios con variación determinista.
- Luces de ventanas como patrones estáticos, no cientos de elementos animados.
- Hitos urbanos y perfil de carretera visual (puentes/túneles como arte de fondo), sin cambiar geometría o física.
- Contrato de calidad para limitar número de capas/luces.

**Riesgos**
- La ciudad puede dominar la escena y reducir la legibilidad de carretera, coches y señales.
- Requiere más arte y composición que una variante natural.
- Si se representa solo mediante billboards y luces roadside, parecerá un circuito con anuncios, no una metrópolis.
- La noche actual no basta para definir una región urbana: hora y geografía deben seguir siendo ejes separados.

**Recomendación:** fase posterior a bosque y costa. Hacerla como región nueva solo cuando exista el sistema de panorámicas y presupuesto de capas.

### 4.8 Humedal / delta — posponer

**Identidad visual propuesta**
- Agua plana, juncos, islas bajas, puentes y bruma.
- Horizonte horizontal y abierto, distinto de costa con acantilados.

**Reutilización**
- Tokens de agua y composición de costa; niebla de SumiEAtmosphere como referencia.
- Árboles/arbustos existentes.

**Trabajo nuevo**
- Perfil de horizonte bajo, vegetación vertical de juncos y puentes distantes.
- Reglas de composición para diferenciar agua interior de costa marítima.

**Riesgos**
- Mucho solapamiento con coast, pero exige nuevos props y siluetas para ser reconocible.
- Puede tener poco contraste visual a velocidad si el horizonte es demasiado plano.

**Recomendación:** no priorizar hasta que coast y forest estén resueltos.

## 5. Qué no debe hacerse

1. No añadir todos los candidatos como nuevos valores de `OutrunDecor`.
2. No asociar región a hora: una ciudad puede ser de día y una costa puede ser nocturna.
3. No duplicar la selección de región entre visual stages, `scenarioId` y visual mod.
4. No resolver el paisaje mediante un número creciente de objetos roadside: la mayor parte de la identidad debe vivir en el horizonte/panorama.
5. No copiar `ShogunDrawers` ni usar directamente su caché Canvas en el renderer Skia.
6. No introducir partículas, clima dinámico o shaders antes de demostrar el coste y la paridad.
7. No cambiar road geometry, segmentos, física, tráfico, rutas ni determinismo del gameplay para crear variedad visual.
8. No añadir colores literales fuera de las convenciones y tokens existentes.

## 6. Arquitectura recomendada para soportar el catálogo

Mantener separadas estas dimensiones:

- **Región/familia:** coast, desert, sierra, forest, urban, etc.
- **Variante de paisaje:** mediterranean coast, tropical coast, alpine sierra, canyon desert, autumn forest.
- **Hora:** dawn, noon, afternoon, twilight, night.
- **Atmósfera opcional:** clear, haze, mist, storm; introducir solo si existe necesidad real y combinaciones controladas.
- **Calidad:** low/high.

La selección de variante debe ser determinista y estable para un tramo o etapa. La hora no debe cambiar el ID regional. El layout debe resolverse fuera de los drawers por frame y ser consumido por Canvas y Skia.

El descriptor regional debería definir, como mínimo:
- perfiles de horizonte por profundidad;
- clave/variante de panorama;
- capas y factores de paralaje;
- perfil roadside (kinds permitidos, pesos y frecuencia);
- atmósfera y límites de opacidad;
- reglas de transición compatibles;
- presupuesto low/high.

No convertir el descriptor en un motor genérico de escenas. Debe ser un contrato pequeño de presentación.

## 7. Orden recomendado de ejecución

### Fase A — Cerrar la infraestructura compartida
1. LANDSCAPE-02: contrato regional/variante y fuente única de verdad.
2. LANDSCAPE-03A: abstracción de recurso y caché de panorama con límites de memoria/lifecycle.
3. LANDSCAPE-03B: piloto coast Canvas/Skia y comparación visual.

### Fase B — Completar familias con alta reutilización
4. Mediterráneo rural como variante de coast.
5. Alpes como variante de sierra.
6. Cañones como variante de desert.

### Fase C — Introducir regiones nuevas
7. Bosque húmedo como primera región nueva.
8. Campo otoñal como variante estacional del bosque.
9. Metrópolis nocturna.
10. Costa tropical y humedal solo si la variedad adicional compensa el coste.

**No abrir PRs de contenido para varios paisajes a la vez.** Cada incremento debe demostrar una diferencia visual real, paridad Canvas/Skia, coste aceptable y transición sin pop.

## 8. Criterios de aceptación para cada paisaje

- La silueta se reconoce a tamaño móvil y en movimiento, no solo en una captura ampliada.
- La carretera, el coche, el tráfico y las señales mantienen prioridad visual.
- El paisaje es estable para la misma seed/estado; no usa `Math.random`, reloj de pared ni estado oculto.
- La transición de entrada/salida no produce saltos ni mezcla perfiles incompatibles.
- Canvas y Skia reciben el mismo layout y ofrecen composición equivalente.
- Low quality reduce capas/recursos de forma medible.
- Los recursos gráficos tienen caché acotada y liberación explícita cuando corresponda.
- Existe fallback headless y no se accede a `document` durante importación.
- Las pruebas cubren ID/variante, transición, determinismo, calidad, caché y paridad.
- No cambia la geometría de carretera, física, tráfico, rutas ni replay.
- Se ejecutan las suites OutRun, typecheck/lint y `pnpm run ci`; el informe debe indicar exactamente qué se ejecutó y sus resultados.

## 9. Estado y límites de esta auditoría

**Completado:** lectura estática de los contratos regionales, defaults, resolver de paleta, scenery layout, generación de segmentos/roadside, tema Classic, pruebas de scenery y referencias Shogun/SumiEAtmosphere.

**No realizado:** ejecución del juego, capturas, medición FPS/memoria, prueba en móvil, verificación visual de cada candidato o implementación.

Por tanto, la matriz de viabilidad y el orden propuesto son decisiones de ingeniería preliminares. La aceptación final de cada paisaje requiere prototipo y medición.

## 10. Conclusión

La expansión más eficiente no es pasar de tres decorados a diez regiones independientes. Es construir un pequeño sistema de **familias y variantes**:

- costa → mediterránea / tropical;
- sierra → alpina;
- desierto → cañones;
- bosque → húmedo / otoñal;
- ciudad → región nueva de alto coste.

Prioridad inmediata: cerrar el contrato y el piloto costero ya definidos en LANDSCAPE-01/02/03. Después, Mediterráneo y Alpes ofrecen diversidad con bajo coste relativo; bosque húmedo es el primer bioma nuevo que justifica ampliar el modelo. La metrópolis nocturna debe esperar a que el pipeline de panorámicas y su presupuesto estén probados.
