# Biblia Narrativa — Grúas "Aster-Express" (Asteroids)

> **Documento maestro de narrativa, tono, arte narrativo, cronología, pacing HUD y guion definitivo.**  
> **Alcance:** Documentación Markdown unificada para producción de diseño, arte, audio y UI de *Asteroids* en ArcadeKernel (sin claves i18n ni código de implementación).  
> **Estado del canon:** `Established` (Bloques 1–6 consolidados y auditados).

---

## Decisiones Cerradas de Producción

1. **Líneas paralelas de la misma semana laboral (5 turnos nocturnos, Lunes 00:00 → Viernes 06:00):**
   - **Modo Clásico (`src/games/asteroids/levels/asteroidsLevels.ts`, Niveles 1–10)** = *La Ruta Troncal de Guardia Nocturna* (el servicio regular de desescombro y escolta del corredor durante la semana).
   - **Campaña Combinatoria (`src/games/asteroids/campaign20/`, Escenarios 1–20)** = *Expediente "Siniestro Total"* (4 contratos de emergencia simultáneos agrupados en las familias `space`, `enemies`, `structures` y `physics` sobre 6 biomas narrativos).
2. **Protagonista lacónico:**
   - El **Operario 07 ("Kael")** responde con réplicas secas de 1 línea, pragmáticas y sin épica grandilocuente.
3. **Exclusión cosmética estricta:**
   - Los 5 temas visuales del cliente (`neon-classic`, `paper-dusk`, `iceberg`, `nautical`, `sumi-e`) son estrictamente **fuera de lore** (capas cosméticas de presentación sin peso diegético ni mención narrativa).

---

## 1. Marco Narrativo, Arco en 4 Actos y Armonía Ludonarrativa

### 1.1 Premisa

Eres el **Operario 07 ("Kael")**, piloto de turno nocturno en una microempresa modesta de grúa, remolque y desescombro orbital: **Grúas "Aster-Express" S.L.U.** Tu jurisdicción es el **Corredor Perimetral Aster-9**, una autopista espacial de carga secundaria olvidada por las rutas principales.

El domingo por la noche, el carguero asegurado **M.V. Crisálida-IX** sufre un siniestro en circunstancias anómalas dentro del corredor. A partir del lunes a medianoche, quedas atrapado entre un jefe tacaño que exige limpiar el cascajo sin gastar batería ni combustible y la auditoría armada de **Aseguradora Galáctica Omni-Riesgo & Reaseguros S.A.** (y su brazo ejecutor, la **Flota Omega**), empeñada en declarar el incidente como siniestro no cubierto y embargar la ruta antes del amanecer del viernes.

### 1.2 Arco en 4 Actos (Lunes 00:00 → Viernes 06:00)

| Acto | Título del Acto | Modo Clásico (Ruta Troncal) | Campaña 20 (`campaign20` — Expediente "Siniestro Total") | Progresión Dramática |
| :--- | :--- | :--- | :--- | :--- |
| **Acto I** | *Despeje rutinario y letra pequeña* | **N1–N3**: `Cinturón Exterior`, `Nebulosa Ámbar`, `Arrecife de Cristal` | **`space` (Esc. 1–5)**: `Cementerio espacial`, `Campo cristalino`, `Anillos de Saturno`, `Nebulosa tóxica`, `Agujeros negros` | Limpieza rutinaria de `rock`/`crystal` y siniestros ambientales. Primeras placas del *Crisálida-IX* y evidencia de que alguien desvió el tráfico y cortó el mantenimiento del corredor. |
| **Acto II** | *Competencia desleal y sobrecarga* | **N4–N5**: `Corredor de Chatarra`, `Estación Abandonada` (Mini-Jefe: `Fragata Corsaria`) | **`enemies` (Esc. 6–10)**: `Invasión alienígena`, `Enjambre biológico`, `Drones de seguridad`, `Cazadores invisibles`, `Leviatán espacial` (`leviathan_body` + 4 `leviathan_part`) | Saqueadores ilegales, drones con órdenes de silencio, plagas carroñeras y el choque contra la Unidad Autófaga `"Leviatán-0"`, que devoró restos clave del *Crisálida-IX*. |
| **Acto III** | *Demolición sin permiso de obra* | **N6–N8**: `Vía Láctea Interior`, `Campo de Minas`, `Órbita Anillada` | **`structures` (Esc. 11–15)**: `Estación abandonada`, `Fortaleza orbital`, `Planeta fragmentado`, `Campo de minas`, `Desguace magnético` | Estructuras embargadas, torretas, reactores, generadores de escudo, núcleo de fortaleza e imanes con inversión de polaridad. Emerge el manifiesto oculto y el fraude actuarial. |
| **Acto IV** | *Siniestro total y hora extra cósmica* | **N9–N10**: `Tormenta Solar` (`solarPulse`), `Núcleo de Singularidad` (Jefe Final: `Acorazado Omega`) | **`physics` (Esc. 16–20)**: `Distorsión temporal`, `Universo espejo`, `Tormenta solar` (`survival` 28 s), `Portal dimensional`, `Espacio fracturado` | Anomalías métricas ilegales, llamas solares, portales enlazados y fractura espacial. Kael desmantela el Acelerador de Compresión Métrica, derrota al `Acorazado Omega` y recupera las cajas negras y la **Llave de Paridad** antes de fichar a las 06:00. |

### 1.3 Armonía Ludonarrativa

Cada mecánica central de juego tiene justificación directa dentro del oficio de grúa y desescombro espacial:

- **Fragmentación de asteroides (`rock`):** Protocolo de triturado regulado. Las rocas grandes bloquean el carril orbital; la grúa debe pulverizarlas hasta convertirlas en gravilla homologada que no comprometa los cascos de carga.
- **Screen-wrap (envolvente de pantalla):** Perímetro balizado de obra en el sector asignado. La grúa opera dentro de un cuadrante cerrado con balizas de retorno automático para no dejar escombros a la deriva sin facturar.
- **Cristal (`crystal`):** Mineral piezoeléctrico inestable pero reutilizable. Al fracturarlo libera esquirlas energéticas que recargan los condensadores del **Escudo** y la **Bomba Nova**, abaratando la factura eléctrica del taller.
- **Metal (`metal` en Modo Clásico) / Hierro (`iron` en `campaign20`):** Mismo recurso diegético bajo dos denominaciones de inventario: chatarra férrica densa y aleación industrial de fuselaje que exige doble impacto o mayor cadencia para partirse.
- **Volátil (`volatile`):** Bolsas geológicas presurizadas de hielo seco, metano e hidracina remanente. Detonan en cadena al fracturarse, convirtiéndose en demolición gratuita si Kael sabe encadenarlas.
- **Enjambre (`swarm`):** Colonias micro-parasitarias y carroñeras oportunistas de vacío que anidan en pecios y gravilla densa. Se dividen o aceleran al ser perturbadas (entidad distinta de la Unidad Autófaga `"Leviatán-0"`).
- **Desbloqueos clásicos (`unlockLabel` / `unlockHint`):** No son "poderes mágicos", sino **permisos de taller, calibraciones de consola y ampliaciones de licencia** que Despacho libera por radio conforme sube la gravedad del parte nocturno.
- **Estrellas (`1–3★`):** Nota oficial de auditoría del parte nocturno: `1★` equivale a cumplimiento mínimo con chapa abollada o exceso de gasto; `3★` acredita despeje impecable, cero impactos y encadenado de combo rentable.

---

## 2. Reparto, Perfiles de Voz y Dirección de Arte Narrativa

### 2.1 Reglas de Diálogo del Reparto

- **Longitud máxima estricta:** `<= 120` caracteres por intervención.
- **Objetivo operativo en HUD:** `<= 85` caracteres por línea (el guion definitivo de la Sección 5 cumple `<= 76` caracteres para lectura instantánea en cabina sin pausar la acción).
- **Formato de retrato:** Avatar HUD de `48x48` px (móvil compacto) / `64x64` px (pantalla amplia), con **3 estados emocionales**: `Rutina`, `Alerta` y `Triunfo`.

### 2.2 Perfiles de Personaje y Voz

#### 1. Operario 07 — "Kael" (Protagonista / Piloto)
- **Rol:** Piloto de grúa orbital en turno nocturno (`00:00–06:00`).
- **Personalidad y voz:** Seco, pragmático, lacónico. Habla en jerga de taller, mecánica y carretera nocturna. Réplicas de 1 sola línea; nunca da discursos ni presume de heroísmo.
- **Muletillas y léxico:** *turno, parte, chapa, parachoques, café, termo, llave, fichar, madrugada*.
- **Avatar HUD (`48x48` / `64x64`):** Auriculares pesados con micrófono de varilla, gorra o visera ladeada, chaqueta amarillo obra manchada de grasa y cuello subido.
  - *Rutina:* Mirada cansada, gesto neutro, visera recta, luz de cabina tenue.
  - *Alerta:* Ceño fruncido, mandíbula apretada, reflejo ámbar de alarma en el visor.
  - *Triunfo:* Media sonrisa ladeada, pulgar o ajuste breve de gorra, luz verde de parte cerrado.

#### 2. Don Braulio (Despachador y dueño de Grúas "Aster-Express")
- **Rol:** Propietario y operador de radio base desde la nave-taller.
- **Personalidad y voz:** Tacaño crónico, minimiza catástrofes cósmicas como si fueran baches de carretera, practica una falsa cercanía paternalista ("chaval", "a las seis hablamos") mientras vigila cada céntimo de combustible, munición y pintura.
- **Muletillas y léxico:** *gravilla, tarifa, presupuesto, exagerao, termo, pintura, lunes a medianoche*.
- **Avatar HUD (`48x48` / `64x64`):** Busto ancho en plano corto, bigote en bloque, gafas bajas sobre la nariz y auricular monoaural sujeto con cinta.
  - *Rutina:* Mirada sobre las gafas con calculadora o taza en mano.
  - *Alerta:* Gesto agitado, cejas alzadas y dedo señalando la pantalla de gastos.
  - *Triunfo:* Sonrisa satisfecha de contable con pulgar arriba y gesto de caja cerrada.

#### 3. Vespera Vance (Auditora Senior de Omni-Riesgo / Flota Omega)
- **Rol:** Inspectora de siniestros, ejecutora de embargos y supervisora de la Flota Omega.
- **Personalidad y voz:** Fría, distante, pasivo-agresiva. Trata a Kael siempre de "usted" ("Operario 07", "su expediente", "su nómina"). Emplea eufemismos legales y actuariales para encubrir desahucios armados y encubrimientos corporativos.
- **Muletillas y léxico:** *póliza, expediente, embargo, cláusula, informe, límite, descuento*.
- **Avatar HUD (`48x48` / `64x64`):** Silueta vertical angulosa, cuello alto asimétrico, monóculo táctico con retícula proyectada; paleta limpia en marfil, grafito y cian quirúrgico sin rastro de óxido ni desgaste.
  - *Rutina:* Rictus impasible, monóculo estable en cian frío.
  - *Alerta:* Retícula del monóculo contraída en rojo/cian intenso, barbilla alzada.
  - *Triunfo:* Inclinación mínima de cabeza, sonrisa helada apenas marcada.

#### 4. T.U.E.R.C.A. (*Terminal Unificada de Enlace, Rescate y Control de Averías*)
- **Rol:** IA de a bordo ensamblada con software contable de segunda mano y telemetría excedente.
- **Personalidad y voz:** Neurótica con la caducidad de la garantía y los relés al principio de la semana; evoluciona hacia una cómplice leal y sarcástica frente a Omni-Riesgo hacia el viernes de madrugada.
- **Muletillas y léxico:** *garantía, relés, Pista X/8, radar, filtros, escáner, parachoques*.
- **Avatar HUD (`48x48` / `64x64`):** Caja octogonal achatada montada en consola, pantalla de fósforo ámbar-verde con ondas de voz y antena superior torcida reparada con cinta aislante amarilla.
  - *Rutina:* Onda sinusoidal estable en verde/ámbar, LED de estado en reposo.
  - *Alerta:* Pantalla con icono de exclamación parpadeante, onda dentada en ámbar-rojo.
  - *Triunfo:* Trazo de guiño o curva ascendente en fósforo brillante con destello de antena.

---

### 2.3 Identidad Visual de Aster-Express (UI de Marco y Radio)

> **Regla de aislamiento:** Esta identidad visual aplica exclusivamente a la marca de la empresa, marcos de diálogo, retratos de radio y señalética narrativa de cabina. **No invade ni reescribe** los 5 temas cosméticos del canvas (`neon-classic`, `paper-dusk`, `iceberg`, `nautical`, `sumi-e`).

| Token Narrativo | Código Hex | Uso en Identidad de Marca / HUD |
| :--- | :--- | :--- |
| **Amarillo Obra** | `#F2B705` | Bandas de seguridad, emblema principal, destacados de briefing |
| **Negro Grafito** | `#1D2026` | Fondo de tarjetas de radio, placa base de consola |
| **Gris Acero** | `#6E7785` | Bordes biselados, remaches, texto secundario técnico |
| **Ámbar Advertencia** | `#FF7A1A` | Callouts P0 de peligro, alertas de T.U.E.R.C.A. |
| **Blanco Esténcil** | `#E9ECEF` | Tipografía de diálogo, numerales de parte (`OP-07`) |

- **Emblema corporativo:** Tuerca hexagonal industrial atravesada por un chevrón doble en forma de gancho de remolque.
- **Silueta de la nave del jugador:** Grúa espacial compacta y rechoncha (*stubby*), cabina adelantada blindada, brazos de acople frontales cortos y marcas visibles de rozadura de taller.

### 2.4 Los 6 Biomas Narrativos (`campaign20`)

Todos los fondos de bioma mantienen una luminancia controlada entre **`15%` y `35%`** para garantizar el contraste de proyectiles, partículas y siluetas de peligro.

| ID de Bioma (`config.ts`) | Paleta Base (Fondo / Acento) | Lectura Ambiental y Narrativa | Props Inertes de Fondo |
| :--- | :--- | :--- | :--- |
| `deep-indigo` | `#0B1021` / `#24355B` | Carretera orbital abandonada en sombra profunda; tráfico cortado y balizas muertas. | Balizas de obra apagadas, señales de desvío partidas, contenedores rotos. |
| `cobalt-nebula` | `#0D244D` / `#2F76B5` | Gas ionizado azul cobalto con descargas estáticas y estelas de patrulla. | Restos de antenas repetidoras, cables de amarre, chatarra flotante. |
| `amber-dust` | `#2B1A0B` / `#9E6224` | Nube densa de polvo mineral dorado y restos de anillos pulverizados. | Boyas de calado oxidadas, bloques de lastre, placas de señalización. |
| `emerald-rift` | `#09211B` / `#239B76` | Falla química corrosiva de tono verdoso; vapores volátiles y fauna oportunista. | Bidones fisurados, barreras de contención rotas, tuberías despresurizadas. |
| `void-violet` | `#160B24` / `#6F3CA8` | Anomalía gravitatoria y métrica; distorsión del espacio-tiempo de borde violeta. | Monolitos de calibración torcidos, restos de sondas métricas, balizas rotas. |
| `solar-ember` | `#1F0B09` / `#C9421D` | Ceniza incandescente y viento solar rasante cerca de eyecciones estelares. | Escudos térmicos calcinados, mamparos de contención, armazones ennegrecidos. |

### 2.5 Siluetas y Escala de los 3 Grandes Jefes (frente a la grúa `1×`)

1. **`Fragata Corsaria` (Escala `4–5×`) — Modo Clásico N5:**
   - **Silueta:** Cuña asimétrica agresiva parcheada por piratas con planchas robadas, proa espolonada de abordaje, cañones abanico laterales y núcleo central expuesto tras la cubierta.
2. **`Leviatán espacial` / Unidad Autófaga `"Leviatán-0"` (Escala `6–8×`) — `campaign20` Esc. 10:**
   - **Silueta:** Fundición biomecánica-mineral articulada (distinta de la plaga orgánica `swarm` del Escenario 7). Compuesta por un cuerpo central blindado (`leviathan_body`) y **4 órganos/módulos destructibles (`leviathan_part`)**: **Mandíbula**, **Aleta**, **Batería de Torretas** y **Cola**.
3. **`Acorazado Omega` (Escala `8–12×`) — Modo Clásico N10:**
   - **Silueta:** Monolito brutalista escalonado de acero mate impecable, aristas rectas sin un solo remiendo, escudos multicapa y baterías de embargo de alta densidad.

---

## 3. Facciones, Geografía, Ecología, Cronología y Misterios Canónicos

### 3.1 Facciones del Corredor Aster-9

| Facción | Canon Level | Reveal Tier | Naturaleza y Rol Narrativo | Documentos / Reglas Canónicas |
| :--- | :--- | :--- | :--- | :--- |
| **Grúas "Aster-Express" S.L.U.** | `Established` | `Visible` | Subcontrata familiar de remolque y desescombro con una sola grúa operativa de madrugada y un terminal contable reconvertido en IA (T.U.E.R.C.A.). | Parte Nocturno de Guardia y Tarifa Única de Cascajo (sin plus de peligrosidad). |
| **Aseguradora Galáctica Omni-Riesgo & Reaseguros S.A. / Flota Omega** | `Established` | `Visible` (Auditoría) / `Discoverable` (Subrogación) / `Hidden` (Acelerador) | Mega-aseguradora que controla el seguro del corredor y despliega la Flota Omega como fuerza armada de "embargo preventivo" para ocultar su fraude. | **1. Cláusula 404-B ("Acto de Singularidad Previsible")**<br>**2. Anexo IX ("Prohibición de Fuego Asegurable")**<br>**3. Cláusula de Caducidad por Silencio de Baliza (72 Horas)** |
| **Gremio de la Fragata Corsaria (Hermandad del Desguace Libre)** | `Established` | `Visible` (N5) / `Discoverable` (Vínculo de desvío) | Sindicato pirata de chatarreros armados que asalta rutas sin vigilancia y disputa a Aster-Express los restos del corredor. | **Código de Chatarra Abierta**: todo pecio con baliza apagada durante 24 horas pertenece a quien lo remolque o desguace primero. |
| **Red de Chatarreros y Drones Autónomos ("Red Enjambre")** | `Provisional` | `Visible` (Esc. 7–8) / `Discoverable` (Origen municipal) | Enjambre híbrido de colonias carroñeras de vacío (`swarm`/`divisor`) y drones municipales autónomos con certificados de mantenimiento caducados que atacan cualquier casco no registrado. | Protocolo Municipal de Limpieza Desatendida (certificados caducados hace más de un año). |

#### Detalle de las 3 Pólizas de Omni-Riesgo
1. **Cláusula 404-B ("Acto de Singularidad Previsible"):** Exime a Omni-Riesgo de indemnizar cualquier siniestro ocurrido en presencia de pozos gravitatorios o distorsiones métricas, incluso si dichas anomalías fueron inducidas artificialmente.
2. **Anexo IX ("Prohibición de Fuego Asegurable"):** Declara nula la cobertura de cualquier contratista que use explosiones en cadena, demolición con reactores o sobrecarga térmica no autorizada por un inspector de Flota Omega.
3. **Cláusula de Caducidad por Silencio de Baliza (72 Horas):** Si un buque siniestrado no emite señal oficial en 72 horas, su carga y casco pasan automáticamente a liquidación cerrada de Omni-Riesgo; de ahí la urgencia por silenciar el *M.V. Crisálida-IX* antes del viernes a las 06:00.

---

### 3.2 Taxonomía de Enemigos (6) e Interactuables (5)

#### Arquetipos de Enemigos (`EnemyWaveSpec`)
1. **`kamikaze`:** Dron o interceptor suicida de trayectoria directa. Origen: unidades de desguace o drones municipales con protocolo de colisión en cortocircuito.
2. **`sniper`:** Cazador de largo alcance con telémetro láser. Origen: unidades de precisión de la Flota Omega encargadas de neutralizar testigos o abrir fuego desde cobertura.
3. **`interceptor`:** Caza predictivo ágil que calcula el vector futuro de la grúa. Origen: patrulla estándar de interdicción de Omni-Riesgo.
4. **`divisor`:** Organismo carroñero de vacío que se escinde en dos al recibir impacto mortal (Esc. 7 y Esc. 19). Origen: fauna oportunista adaptada a restos orgánicos y químicos de las grietas `emerald-rift`.
5. **`cloaked`:** Acechador con revestimiento sigiloso que solo delata su silueta al disparar o acercarse a quemarropa (Esc. 9 y Esc. 20). Origen: escuadrón de limpieza encubierta de Omni-Riesgo.
6. **`mirror`:** Dron de calibración mimética que replica el movimiento y las maniobras del piloto (Esc. 17). Origen: unidades experimentales atrapadas en sectores de reflexión métrica.

#### Interactuables de Sector (`InteractableSpec`)
1. **`mine`:** Mina iónica estática o a la deriva con detonación por proximidad e impacto, capaz de desencadenar reacciones BFS en cadena.
2. **`turret`:** Torreta defensiva automatizada fijada a estaciones o nodos de vigilancia, con cadencia de disparo periódica.
3. **`reactor`:** Contenedor de núcleo inestable de alta potencia explosiva (`blastRadius` amplio); herramienta improvisada de demolición para Kael.
4. **`generator`:** Generador de campo protector que mantiene invulnerables los escudos del núcleo principal en fortalezas embargadas (Esc. 12).
5. **`core`:** Núcleo central de mando o archivo cifrado de fortaleza orbital; vulnerable únicamente tras sabotear todos los generadores asociados.

---

### 3.3 Geografía del Corredor: Distribución de los 6 Biomas

| Bioma | Tramos en Modo Clásico (Ruta Troncal) | Escenarios en `campaign20` (Expediente "Siniestro Total") |
| :--- | :--- | :--- |
| **`deep-indigo`** | N1 `Cinturón Exterior`, N5 `Estación Abandonada` | Esc. 1 `Cementerio espacial`, Esc. 8 `Drones de seguridad`, Esc. 11 `Estación abandonada` |
| **`cobalt-nebula`** | N4 `Corredor de Chatarra`, N8 `Órbita Anillada` | Esc. 2 `Campo cristalino`, Esc. 6 `Invasión alienígena`, Esc. 15 `Desguace magnético`, Esc. 17 `Universo espejo` |
| **`amber-dust`** | N2 `Nebulosa Ámbar` | Esc. 3 `Anillos de Saturno`, Esc. 13 `Planeta fragmentado` |
| **`emerald-rift`** | N6 `Vía Láctea Interior`, N7 `Campo de Minas` | Esc. 4 `Nebulosa tóxica`, Esc. 7 `Enjambre biológico`, Esc. 19 `Portal dimensional` |
| **`void-violet`** | N3 `Arrecife de Cristal`, N10 `Núcleo de Singularidad` | Esc. 5 `Agujeros negros`, Esc. 9 `Cazadores invisibles`, Esc. 16 `Distorsión temporal`, Esc. 20 `Espacio fracturado` |
| **`solar-ember`** | N9 `Tormenta Solar` | Esc. 10 `Leviatán espacial`, Esc. 12 `Fortaleza orbital`, Esc. 14 `Campo de minas`, Esc. 18 `Tormenta solar` |

---

### 3.4 Fundamento Técnico de las Anomalías `physics` (Escenarios 16–20)

Las anomalías de las últimas horas de la semana no son fenómenos naturales aleatorios, sino efectos secundarios en cascada de un dispositivo clandestino operado en el corredor:

1. **Distorsión temporal (Esc. 16 — `time_zone` `0.4×` / `1.65×`):** Burbujas métricas descompensadas donde el flujo local de tiempo se frena al 40% o se acelera al 165% por fugas de un reloj de fase industrial; trunca las cajas negras del *Crisálida-IX*.
2. **Espacio espejo (Esc. 17 — `reflector` + `mirror`):** Láminas de cristalización gravitatoria que rebotan proyectiles en ángulo exacto y desorientan a los drones de calibración para copiar vectores enemigos.
3. **Portales métricos (Esc. 19 — `portals` con `pairId` y cooldown anti-bucle):** Puntos de plegado espacial provocados por el sobreimpulso del acelerador; permiten saltos instantáneos de nave, proyectiles y enemigos entre pares enlazados.
4. **Espacio fracturado (Esc. 20 — `fractureInterval` + gravedad + tiempo + portales):** Colapso simultáneo de todas las capas físicas del corredor tras la sobrecarga final del **Acelerador de Compresión Métrica** instalado por Omni-Riesgo.

---

### 3.5 Cronología Canónica Completa

#### Antecedentes
- **Año `-12`:** Se inaugura el **Corredor Perimetral Aster-9** como ruta secundaria de mineral y chatarra; Grúas "Aster-Express" obtiene una licencia mínima de mantenimiento nocturno.
- **Año `-5`:** Omni-Riesgo absorbe las pólizas del corredor e introduce el **Anexo IX** y la **Cláusula 404-B**. Comienzan los recortes en balizas municipales y drones de limpieza ("Red Enjambre").
- **Año `-1`:** Omni-Riesgo instala en secreto un **Acelerador de Compresión Métrica** ilegal en el borde profundo del corredor para desviar rutas hacia peajes de su propiedad y forzar caducidades de póliza.

#### Detonante (Domingo noche)
- **Domingo, 22:40:** El carguero asegurado **M.V. Crisálida-IX** atraviesa el Corredor Aster-9 transportando cajas negras actuariales que prueban el fraude y el prototipo **Llave de Paridad**. El acelerador entra en resonancia imprevista, fractura la ruta y provoca el choque del carguero. Omni-Riesgo apaga las balizas de emergencia para activar la **Cláusula de Caducidad (72 h)** y contrata a Aster-Express por tarifa mínima para despejar "gravilla rutinaria" sin hacer preguntas.

#### Semana Laboral (5 Turnos Nocturnos, Lunes 00:00 → Viernes 06:00)
- **Turno 01 (Lunes madrugada, 00:00–06:00) — Acto I:**
  - *Clásico:* N1 `Cinturón Exterior`, N2 `Nebulosa Ámbar`.
  - *Campaña:* Esc. 1 `Cementerio espacial` (Pista 1/8), Esc. 2 `Campo cristalino`, Esc. 3 `Anillos de Saturno`.
- **Turno 02 (Martes madrugada, 00:00–06:00) — Acto I → II:**
  - *Clásico:* N3 `Arrecife de Cristal`, N4 `Corredor de Chatarra`.
  - *Campaña:* Esc. 4 `Nebulosa tóxica`, Esc. 5 `Agujeros negros` (Pista 2/8), Esc. 6 `Invasión alienígena`, Esc. 7 `Enjambre biológico`.
- **Turno 03 (Miércoles madrugada, 00:00–06:00) — Acto II → III:**
  - *Clásico:* N5 `Estación Abandonada` (`Fragata Corsaria`), N6 `Vía Láctea Interior`.
  - *Campaña:* Esc. 8 `Drones de seguridad` (Pista 3/8), Esc. 9 `Cazadores invisibles`, Esc. 10 `Leviatán espacial` (Pista 4/8), Esc. 11 `Estación abandonada`.
- **Turno 04 (Jueves madrugada, 00:00–06:00) — Acto III → IV:**
  - *Clásico:* N7 `Campo de Minas`, N8 `Órbita Anillada`.
  - *Campaña:* Esc. 12 `Fortaleza orbital` (Pista 5/8), Esc. 13 `Planeta fragmentado`, Esc. 14 `Campo de minas`, Esc. 15 `Desguace magnético` (Pista 6/8), Esc. 16 `Distorsión temporal` (Pista 7/8).
- **Turno 05 (Viernes madrugada, 00:00–06:00) — Acto IV (Cierre antes del plazo de 72 h):**
  - *Clásico:* N9 `Tormenta Solar`, N10 `Núcleo de Singularidad` (`Acorazado Omega`).
  - *Campaña:* Esc. 17 `Universo espejo`, Esc. 18 `Tormenta solar`, Esc. 19 `Portal dimensional`, Esc. 20 `Espacio fracturado` (Pista 8/8).

---

### 3.6 Los 3 Misterios Canónicos y Matriz de Trazabilidad (8 Pistas del *M.V. Crisálida-IX*)

1. **Misterio 1 — El Bucle de Subrogación 19-C:**  
   Omni-Riesgo manipuló la clasificación del siniestro mediante órdenes de silencio en torretas, manifiestos retenidos en fortaleza y bodegas desviadas por imanes para declarar el carguero perdido por negligencia ajena antes de las 72 horas.
2. **Misterio 2 — El Acelerador de Compresión Métrica ilegal:**  
   Un dispositivo clandestino de deformación espacial instalado por Omni-Riesgo en el fondo del corredor causó la caída del *Crisálida-IX*, los pozos gravitatorios anómalos, el truncamiento de relojes y la fractura espacial final.
3. **Misterio 3 — La Carga Oculta del *M.V. Crisálida-IX*:**  
   El carguero no llevaba chatarra ordinaria, sino **cajas negras actuariales** que incriminan a Omni-Riesgo y el prototipo de seguridad llamado **"Llave de Paridad"**, parte del cual acabó engullido por la Unidad Autófaga `"Leviatán-0"`.

#### Matriz de Trazabilidad 1:1 de las 8 Pistas

| Pista | Escenario (`campaign20`) | Turno | Elemento / Disparo Narrativo en Juego | Misterio Vinculado |
| :--- | :--- | :--- | :--- | :--- |
| **Pista 1/8** | Esc. 1 — `Cementerio espacial` | Turno 01 | Placa de matrícula del *M.V. Crisálida-IX* flotando junto a un reactor explosivo no registrado en el parte. | Misterio 3 (Carga y presencia real del carguero) |
| **Pista 2/8** | Esc. 5 — `Agujeros negros` | Turno 02 | Eco de baliza del *Crisálida-IX* atrapado en la órbita de los pozos gravitatorios artificiales. | Misterio 2 (Acelerador / pozos anómalos) |
| **Pista 3/8** | Esc. 8 — `Drones de seguridad` | Turno 03 | Orden de silencio cifrada sobre el *Crisálida-IX* alojada en la memoria de las cuatro torretas de vigilancia. | Misterio 1 (Bucle de Subrogación 19-C) |
| **Pista 4/8** | Esc. 10 — `Leviatán espacial` | Turno 03 | Restos estructurales del *Crisálida-IX* detectados dentro de `Leviatán-0`, concretamente al destruir la **Aleta** (`leviathan_part`). | Misterio 3 (Carga tragada por Leviatán-0) |
| **Pista 5/8** | Esc. 12 — `Fortaleza orbital` | Turno 04 | Manifiesto oficial y confidencial del *M.V. Crisálida-IX* custodiado dentro del núcleo protegido por generadores. | Misterio 1 (Encubrimiento documental) |
| **Pista 6/8** | Esc. 15 — `Desguace magnético` | Turno 04 | Al invertir polaridad los imanes, emergen planchas identificadas de la bodega del *Crisálida-IX*. | Misterio 1 (Desvío de restos a desguace) |
| **Pista 7/8** | Esc. 16 — `Distorsión temporal` | Turno 04 | Registro del reloj de a bordo del *Crisálida-IX* truncado artificialmente por compresión métrica (`0.4×`/`1.65×`). | Misterio 2 (Acelerador de Compresión Métrica) |
| **Pista 8/8** | Esc. 20 — `Espacio fracturado` | Turno 05 | Localización y destrucción del **Acelerador de Compresión Métrica** ilegal; recuperación de las cajas negras y la **Llave de Paridad**. | Misterios 2 y 3 (Convergencia y resolución final) |

---

## 4. Arquitectura de Ventanas HUD, Reglas de Pacing e Integración de Niveles

### 4.1 Superficies Narrativas No Bloqueantes

| Superficie | Duración / Comportamiento | Restricción de Control | Uso Narrativo |
| :--- | :--- | :--- | :--- |
| **Briefing Pre-Nivel** | `4.0–5.5 s`, autocerrable y **saltable** con cualquier acción o toque. | No bloquea la transición a vuelo. | Dos líneas rápidas de radio en pantalla de arranque de sector (despacho/auditoría + réplica de Kael o alerta). |
| **Micro-Callout HUD** | `3.0 s` en vuelo estándar (`3.5 s` en avisos de jefe). | **Cero captura de input** (el jugador sigue pilotando, girando y disparando sin interrupción). | Pistas del *Crisálida-IX*, desbloqueos de taller, alertas de peligro y réplicas cortas en cabina. |
| **Cierre Post-Nivel** | Visible en resumen de pantalla de sector completado (`1★` vs `3★`). | Integrado junto a puntuación `{score}` y `{stars}★`. | Sanción tacaña/legal en `1★`; validación seca o triunfo cómplice en `3★`. |

### 4.2 Silencio Inicial, Cooldowns y Cola de Prioridades (P0 / P1 / P2)

- **Silencio inicial obligatorio:** `3.5 s` libres de micro-callouts al iniciar cada nivel o escenario para lectura limpia del campo de asteroides y posicionamiento seguro.
- **Cooldown entre callouts:**
  - **Modo Clásico:** mínimo `15 s` entre callouts en vuelo (máximo `3–4` callouts por nivel).
  - **Campaña `campaign20`:** mínimo `12 s` entre callouts en escenarios estándar; reducido a `8 s` en escenarios de supervivencia corta (`survival` de `28 s`, Esc. 18 `Tormenta solar`).
- **Bloqueo de lore al final de oleada:** Prohibido disparar callouts de lore/comedia (`P2`) cuando queden `< 2` enemigos/objetivos activos o `< 4 s` de reloj restante (en `survival`).
- **Cola de prioridades con TTL (`4.0 s`):**
  - **`P0` (Peligro inminente / Jefe):** Interrumpe de inmediato el callout activo si es de menor prioridad (p. ej., Pulso Solar, Tormenta Solar, aparición de jefe, barks críticos de peligro).
  - **`P1` (Hitos / Desbloqueos / Pistas / Táctica):** Se encola con TTL de `4.0 s`; si vence el TTL antes de abrirse ventana, se descarta para no sonar desfasado.
  - **`P2` (Lore ambiental / Comedia):** Descartable si la cola está ocupada por `P0`/`P1` o si el nivel está por concluir.

### 4.3 Reglas Anti-Spam en Reintentos

1. **Omisión de briefing al reintentar:** Si el jugador reinicia o reintenta un nivel/escenario tras derrota en la misma sesión, el briefing pre-nivel se omite para volver al vuelo al instante.
2. **Sin repetición de `P2` en sesión:** Los callouts de lore/comedia (`P2`) ya reproducidos en la sesión actual no se repiten en reintentos del mismo sector.
3. **Silencio `P2` y micro-aviso anti-frustración tras `>= 3` derrotas seguidas:** Al acumular `3` o más derrotas consecutivas en un mismo nivel/escenario, los callouts `P2` se silencian automáticamente y T.U.E.R.C.A. emite un **único micro-aviso táctico `P1`** de apoyo práctico.

---

### 4.4 Fichas de Integración — Modo Clásico (Niveles 1–10)

Nombres reales alineados con `ASTEROIDS_LEVELS` en `src/games/asteroids/levels/asteroidsLevels.ts`:

| Nivel | Nombre Canónico (`asteroidsLevels.ts`) | Acto / Turno | Desbloqueo / Jefe (`unlockLabel` / `bossName`) | Mecánica / Peligro Destacado | Bioma Narrativo Asociado |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **N1** | `Cinturón Exterior` | Acto I · Turno 01 | `Escudo [E]` | Rocas `rock` clásicas, zona de calibración | `deep-indigo` |
| **N2** | `Nebulosa Ámbar` | Acto I · Turno 01 | `Hiper-dash [Shift/J]` | Polvo denso, `rock` + `crystal`, primeros OVNIs | `amber-dust` |
| **N3** | `Arrecife de Cristal` | Acto I · Turno 02 | `Cristal = +Energía` | Mayoría `crystal`, recarga de escudo y Bomba Nova | `void-violet` |
| **N4** | `Corredor de Chatarra` | Acto II · Turno 02 | `Bomba Nova [X/L]` | Rocas `metal`, patrullas OVNI, primera mina | `cobalt-nebula` |
| **N5** | `Estación Abandonada` | Acto II · Turno 03 | `Mini-Jefe` (`Fragata Corsaria`) | Abanicos láser y núcleo de la Fragata Corsaria | `deep-indigo` |
| **N6** | `Vía Láctea Interior` | Acto III · Turno 03 | `Combo x5` | Enjambres `swarm` veloces y minas | `emerald-rift` |
| **N7** | `Campo de Minas` | Acto III · Turno 04 | `Reacción en cadena` | Minas iónicas y asteroides `volatile` | `emerald-rift` |
| **N8** | `Órbita Anillada` | Acto III · Turno 04 | `Control térmico` | Cazadores rápidos y gestión de calor del láser | `cobalt-nebula` |
| **N9** | `Tormenta Solar` | Acto IV · Turno 05 | `Pulso Solar` (`solarPulse: true`) | Ráfagas solares, `volatile` y `swarm` total | `solar-ember` |
| **N10** | `Núcleo de Singularidad` | Acto IV · Turno 05 | `Jefe Final` (`Acorazado Omega`) | Escudos de acorazado, Bomba Nova y fuego sostenido | `void-violet` |

---

### 4.5 Fichas de Integración — Campaña 20 (`campaign20`, Escenarios 1–20)

Nombres, familias, biomas y objetivos alineados con `src/games/asteroids/campaign20/config/asteroids.json`:

| Esc. | Nombre (`asteroids.json`) | Familia | Bioma | Objetivo (`kind` · `label`) | Turno | Pista / Hito Canónico | Peligros / Entidades Clave |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | `Cementerio espacial` | `space` | `deep-indigo` | `destroy_all` · `Despejar sector` | 01 | **Pista 1/8** (placa del *Crisálida-IX*) | `wreck` destructible, `reactor`, `rock`/`iron`/`crystal` |
| **2** | `Campo cristalino` | `space` | `cobalt-nebula` | `destroy_all` · `Despejar sector` | 01 | Rebote de proyectiles propio | `crystal_pillar` (4), `crystal` (75%), platillo |
| **3** | `Anillos de Saturno` | `space` | `amber-dust` | `destroy_all` · `Despejar sector` | 01 | Deriva orbital y ahorro de fuel | `current` (2 corrientes opuestas), `iron` |
| **4** | `Nebulosa tóxica` | `space` | `emerald-rift` | `destroy_all` · `Despejar sector` | 02 | Gas denso y combustión | `nebula` (`drag`, `blind`, `volatile`), `kamikaze` |
| **5** | `Agujeros negros` | `space` | `void-violet` | `destroy_all` · `Despejar sector` | 02 | **Pista 2/8** (eco del *Crisálida-IX*) | `gravity` (2 pozos gravitatorios) |
| **6** | `Invasión alienígena` | `enemies` | `cobalt-nebula` | `destroy_all` · `Eliminar flota` | 02 | Desalojo de flota de interdicción | `interceptor` (2), `sniper` (1), `kamikaze` (1) |
| **7** | `Enjambre biológico` | `enemies` | `emerald-rift` | `destroy_all` · `Purgar enjambre` | 02 | Plaga carroñera (distinta de Leviatán-0) | `divisor` (3), `kamikaze` (2) |
| **8** | `Drones de seguridad` | `enemies` | `deep-indigo` | `sabotage` · `Neutralizar defensas` | 03 | **Pista 3/8** (orden de silencio) | `turret` (4), `interceptor` (1), `kamikaze` (2) |
| **9** | `Cazadores invisibles` | `enemies` | `void-violet` | `destroy_all` · `Cazar acechadores` | 03 | Escuadrón oculto de Omni-Riesgo | `cloaked` (3), `sniper` (1) |
| **10** | `Leviatán espacial` | `enemies` | `solar-ember` | `boss_parts` · `Órganos del Leviatán` | 03 | **Pista 4/8** (en **Aleta** de `Leviatán-0`) | `leviathan_body` + 4 `leviathan_part` (Mandíbula, Aleta, Torretas, Cola) |
| **11** | `Estación abandonada` | `structures` | `deep-indigo` | `destroy_all` · `Despejar estación` | 03 | Embargo y demolición con reactores | `wall` (4), `reactor` (2), `turret` (1) |
| **12** | `Fortaleza orbital` | `structures` | `solar-ember` | `sabotage` · `Sabotear fortaleza` | 04 | **Pista 5/8** (manifiesto en núcleo) | `core` (1), `generator` (2), `turret` (2), `wall` indestructibles |
| **13** | `Planeta fragmentado` | `structures` | `amber-dust` | `destroy_all` · `Despejar órbita` | 04 | Cobertura tras placas móviles | `planet_chunk` (3 móviles), `sniper` (2) |
| **14** | `Campo de minas` | `structures` | `solar-ember` | `destroy_all` · `Detonar campo` | 04 | Reacción BFS en cadena | `mine` (6 fijas/móviles), `reactor` (1), `kamikaze` (2) |
| **15** | `Desguace magnético` | `structures` | `cobalt-nebula` | `destroy_all` · `Despejar desguace` | 04 | **Pista 6/8** (placas de bodega) | `magnet` (2, inversión `5.0 s`), `wreck`, `interceptor` |
| **16** | `Distorsión temporal` | `physics` | `void-violet` | `destroy_all` · `Estabilizar sector` | 04 | **Pista 7/8** (reloj truncado) | `time_zone` (`0.4×` y `1.65×`), `interceptor`, `sniper` |
| **17** | `Universo espejo` | `physics` | `cobalt-nebula` | `destroy_all` · `Quebrar el espejo` | 05 | Calibración y drones reflejo | `reflector` (3), `mirror` (2) |
| **18** | `Tormenta solar` | `physics` | `solar-ember` | `survival` · `Sobrevivir tormenta` (`28 s`) | 05 | Cobertura obligatoria (`6.5 s` ciclo) | `solarStormInterval: 6.5`, `wall` (3), `kamikaze` (1) |
| **19** | `Portal dimensional` | `physics` | `emerald-rift` | `destroy_all` · `Cruzar y despejar` | 05 | Dos pares de portales enlazados | `portals` (`pairId` 1 y 2), `interceptor` (2), `divisor` (1) |
| **20** | `Espacio fracturado` | `physics` | `void-violet` | `destroy_all` · `Victoria final` | 05 | **Pista 8/8** (Acelerador + Llave de Paridad) | `fractureInterval: 6.0`, `gravity`, `time_zone`, `portals`, `reflector`, `mine`, `reactor`, `cloaked`, `interceptor`, `sniper` |

---

## 5. Guion Definitivo de Micro-Diálogos (Todos <= 76 caracteres)

> **Nota de validación:** Todas las líneas de esta sección respetan el límite estricto `<= 120` car., el objetivo operativo `<= 85` car. y el umbral de cabina `<= 76` car. Los marcadores `{stars}` y `{score}` son placeholders de formato en tiempo de presentación.

### 5.1 Modo Clásico (Niveles 1–10)

#### Nivel 1 — `Cinturón Exterior` (`Escudo [E]`)
- **Briefing — Don Braulio:** `"Arranca el turno de madrugada, Kael. Limpia el Cinturón; es gravilla."`
- **Briefing — T.U.E.R.C.A.:** `"Garantía nocturna activa: prohibido rayar el parachoques antes de la una."`
- **Callout — T.U.E.R.C.A.:** `"Escudo [E] calibrado. Pulsa a tiempo y devuelve los golpes."`
- **Cierre 1★ — Don Braulio:** `"{stars}★ y la aleta abollada. Con {score} pts apenas pagas el termo de café."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Escudo probado y turno limpio hasta la siguiente."`

#### Nivel 2 — `Nebulosa Ámbar` (`Hiper-dash [Shift/J]`)
- **Briefing — Vespera Vance:** `"Polvo denso en Nebulosa Ámbar. Todo salto no autorizado se descuenta."`
- **Briefing — Kael:** `"Si hay niebla a las dos, toca tirar de brújula y paciencia."`
- **Callout — T.U.E.R.C.A.:** `"Hiper-dash [Shift/J] listo. Impulso breve e invulnerable para salir vivo."`
- **Cierre 1★ — Vespera Vance:** `"{stars}★ raspadas. La póliza nocturna no cubre sustos ni {score} pts."`
- **Cierre 3★ — T.U.E.R.C.A.:** `"¡{stars}★ y {score} pts! Ni un rasguño atravesando el polvo."`

#### Nivel 3 — `Arrecife de Cristal` (`Cristal = +Energía`)
- **Briefing — Don Braulio:** `"Arrecife de Cristal. Esos minerales recargan energía; ahorra baterías."`
- **Briefing — Kael:** `"Por fin piedras que pagan la luz del taller."`
- **Callout — T.U.E.R.C.A.:** `"Cristal = +Energía activo. Rompe cristales para cargar escudo y Nova."`
- **Cierre 1★ — Don Braulio:** `"{stars}★ y {score} pts. A este ritmo me sales más caro que el generador."`
- **Cierre 3★ — Kael:** `"{score} pts, {stars}★ y baterías al cien. Siguiente parada."`

#### Nivel 4 — `Corredor de Chatarra` (`Bomba Nova [X/L]`)
- **Briefing — T.U.E.R.C.A.:** `"Rocas metálicas blindadas y OVNIs rondando a las tres de la mañana."`
- **Briefing — Don Braulio:** `"Dale doble toque al metal y barre ese corredor antes del relevo."`
- **Callout — T.U.E.R.C.A.:** `"Bomba Nova [X/L] armada. Al 80% de energía limpia el sector de golpe."`
- **Cierre 1★ — T.U.E.R.C.A.:** `"{stars}★. Los OVNIs casi nos facturan el chasis con {score} pts."`
- **Cierre 3★ — Don Braulio:** `"{stars}★ y {score} pts. Chatarra picada y cero bajas, Kael."`

#### Nivel 5 — `Estación Abandonada` (`Fragata Corsaria`)
- **Briefing — Vespera Vance:** `"Estación Abandonada tomada por piratas. Embargue esa fragata ilegal."`
- **Briefing — Kael:** `"Competencia sin licencia de madrugada. Voy sacando la llave."`
- **Callout — T.U.E.R.C.A.:** `"¡Fragata Corsaria! Esquiva los abanicos láser y dale en el núcleo."`
- **Cierre 1★ — Vespera Vance:** `"Fragata retirada con {stars}★. Anoto dos multas por chapa quemada."`
- **Cierre 3★ — Kael:** `"Fragata al desguace: {score} pts y {stars}★. Que paguen peaje."`

#### Nivel 6 — `Vía Láctea Interior` (`Combo x5`)
- **Briefing — Don Braulio:** `"Enjambres veloces en la Vía Láctea Interior. No frenes ni para toser."`
- **Briefing — T.U.E.R.C.A.:** `"Son las cuatro y el radar parpadea demasiado rápido para mis relés."`
- **Callout — Kael:** `"Combo x5 en marcha. Encadena bajas rápido y que suba la tarifa."`
- **Cierre 1★ — Kael:** `"{stars}★. A las cuatro de la mañana no doy para más acrobacias."`
- **Cierre 3★ — T.U.E.R.C.A.:** `"¡{score} pts, {stars}★! Ese combo x5 nos ha despertado de golpe."`

#### Nivel 7 — `Campo de Minas` (`Reacción en cadena`)
- **Briefing — T.U.E.R.C.A.:** `"Minas iónicas y rocas volátiles. Una chispa y volamos hasta el sábado."`
- **Briefing — Don Braulio:** `"Exagerao. Si una vuela a otra, menos trabajo para la grúa."`
- **Callout — T.U.E.R.C.A.:** `"Reacción en cadena activa. Haz volar las volátiles junto al resto."`
- **Cierre 1★ — Don Braulio:** `"{stars}★ y el parachoques negro. Con {score} pts no llega para pintura."`
- **Cierre 3★ — Kael:** `"{stars}★, {score} pts. Me ahorré media carga de munición."`

#### Nivel 8 — `Órbita Anillada` (`Control térmico`)
- **Briefing — Vespera Vance:** `"Órbita Anillada con cazadores rápidos. Vigile el gasto del láser."`
- **Briefing — Kael:** `"Las cuatro y media y el cañón pide hielo. Vamos allá."`
- **Callout — T.U.E.R.C.A.:** `"Control térmico activo. Modera las ráfagas o el láser se bloquea."`
- **Cierre 1★ — Vespera Vance:** `"{stars}★. Su informe térmico indica exceso de entusiasmo en el gatillo."`
- **Cierre 3★ — T.U.E.R.C.A.:** `"¡{score} pts y {stars}★! Temperatura estable y ni una multa."`

#### Nivel 9 — `Tormenta Solar` (`Pulso Solar`)
- **Briefing — T.U.E.R.C.A.:** `"Ráfagas solares y enjambre total. La garantía acaba de dimitir."`
- **Briefing — Don Braulio:** `"Aguanta el tirón nocturno, Kael. Es solo algo de brillo extra."`
- **Callout — T.U.E.R.C.A.:** `"¡Pulso Solar encima! Resiste el destello y no sueltes el timón."`
- **Cierre 1★ — Kael:** `"{stars}★ y el cristal tintado a la fuerza. Vaya madrugada."`
- **Cierre 3★ — Don Braulio:** `"{score} pts y {stars}★. ¡Con esa luz ni faros necesita la grúa!"`

#### Nivel 10 — `Núcleo de Singularidad` (`Acorazado Omega`)
- **Briefing — Vespera Vance:** `"Acorazado Omega en el Núcleo. Embargo total antes de las seis."`
- **Briefing — Kael:** `"Último porte antes del alba. Remolcamos eso y ficho."`
- **Callout — T.U.E.R.C.A.:** `"¡Acorazado Omega! Baja sus escudos con Bomba Nova y fuego continuo."`
- **Cierre 1★ — Don Braulio:** `"{stars}★ y medio casco frito. El lunes a medianoche te espero."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Acorazado fuera; cierro turno de madrugada."`

---

### 5.2 Modo Campaña (`campaign20`, Escenarios 1–20)

#### Escenario 1 — `Cementerio espacial` (`space` · `deep-indigo`)
- **Briefing — Don Braulio:** `"Turno de madrugada: retira restos y reactores. Ignora matrículas viejas."`
- **Callout — T.U.E.R.C.A.:** `"Pista 1/8: placa del M.V. Crisálida-IX junto a un reactor explosivo."`
- **Cierre 1★ — Don Braulio:** `"{stars}★. Deja de husmear chapas viejas y cobra los {score} pts."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. El Crisálida-IX no figura en el parte."`

#### Escenario 2 — `Campo cristalino` (`space` · `cobalt-nebula`)
- **Briefing — Vespera Vance:** `"Cristales reflectores en ruta. Cada rebote propio se cobra aparte."`
- **Callout — T.U.E.R.C.A.:** `"¡Los pilares devuelven los disparos! Vigila el rebote en cabina."`
- **Cierre 1★ — Vespera Vance:** `"{stars}★. Varios impactos propios figuran ya en su expediente."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Cristal barrido sin tragarme una bala."`

#### Escenario 3 — `Anillos de Saturno` (`space` · `amber-dust`)
- **Briefing — Don Braulio:** `"Corrientes orbitales en los anillos. Usa la deriva y ahorra fuel."`
- **Callout — Kael:** `"La corriente me arrastra la grúa. Esto parece un patín a las tres."`
- **Cierre 1★ — Don Braulio:** `"{stars}★. Has gastado más combustible que {score} pts de beneficio."`
- **Cierre 3★ — Don Braulio:** `"{stars}★ y {score} pts casi sin motor. ¡Así da gusto!"`

#### Escenario 4 — `Nebulosa tóxica` (`space` · `emerald-rift`)
- **Briefing — T.U.E.R.C.A.:** `"Gas denso, baja visibilidad y nubes volátiles antes del amanecer."`
- **Callout — T.U.E.R.C.A.:** `"¡Nube inflamable y dron kamikaze! Una chispa aquí y volamos."`
- **Cierre 1★ — T.U.E.R.C.A.:** `"{stars}★. Mis filtros nocturnos piden jubilación anticipada."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Sector ventilado antes de las seis."`

#### Escenario 5 — `Agujeros negros` (`space` · `void-violet`)
- **Briefing — Don Braulio:** `"Dos pozos gravitatorios de madrugada. Solo son baches en la ruta."`
- **Callout — T.U.E.R.C.A.:** `"Pista 2/8: eco del Crisálida-IX orbitando el pozo. ¡Curva el tiro!"`
- **Cierre 1★ — Vespera Vance:** `"{stars}★. La gravedad curvó su puntería más que sus {score} pts."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Ese eco venía pidiendo grúa urgente."`

#### Escenario 6 — `Invasión alienígena` (`enemies` · `cobalt-nebula`)
- **Briefing — Vespera Vance:** `"Flota ajena bloqueando el corredor nocturno. Proceda al desalojo."`
- **Callout — T.U.E.R.C.A.:** `"¡Interceptores y francotirador en línea! No te quedes quieto."`
- **Cierre 1★ — Don Braulio:** `"{stars}★ y el timón temblando. Al menos despejaste con {score} pts."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Desahuciados antes de las tres."`

#### Escenario 7 — `Enjambre biológico` (`enemies` · `emerald-rift`)
- **Briefing — Don Braulio:** `"Organismos que se dividen al partirlos. Más bulto, misma tarifa."`
- **Callout — Kael:** `"Partes uno y salen dos. Igual que las averías de esta grúa."`
- **Cierre 1★ — Kael:** `"{stars}★. Necesito desinfectante industrial y {score} pts más."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Bicho partido, bicho barrido."`

#### Escenario 8 — `Drones de seguridad` (`enemies` · `deep-indigo`)
- **Briefing — Vespera Vance:** `"Neutralice cuatro torretas de vigilancia. Preguntas prohibidas."`
- **Callout — T.U.E.R.C.A.:** `"Pista 3/8: orden de silencio sobre el Crisálida-IX en las torretas."`
- **Cierre 1★ — Vespera Vance:** `"{stars}★. Deje los registros cifrados donde estaban, Operario 07."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Alguien quería borrar este turno."`

#### Escenario 9 — `Cazadores invisibles` (`enemies` · `void-violet`)
- **Briefing — T.U.E.R.C.A.:** `"Naves camufladas en la oscuridad. Solo delatan posición al disparar."`
- **Callout — Kael:** `"Si abren fuego, los veo; si se acercan, saludo con el parachoques."`
- **Cierre 1★ — Kael:** `"{stars}★. Me he pasado toda la noche mirando sombras."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Acechadores fuera de inventario."`

#### Escenario 10 — `Leviatán espacial` (`enemies` · `solar-ember`)
- **Briefing — Don Braulio:** `"Unidad Autófaga Leviatán-0 delante. Parte sus cuatro módulos ya."`
- **Callout — T.U.E.R.C.A.:** `"Pista 4/8: ¡Leviatán-0 tragó al Crisálida-IX! Rompe Mandíbula y Cola."`
- **Cierre 1★ — Don Braulio:** `"{stars}★. Módulos rotos y {score} pts; deja el reactor en paz."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Ni Aleta ni Torretas salvaron a Leviatán-0."`

#### Escenario 11 — `Estación abandonada` (`structures` · `deep-indigo`)
- **Briefing — Vespera Vance:** `"Estación embargada a las cuatro. Demuela muros, torreta y rocas."`
- **Callout — T.U.E.R.C.A.:** `"Muros junto a reactores. Úsalos para volar la torreta interna."`
- **Cierre 1★ — Vespera Vance:** `"{stars}★ y escombros por todo el muelle. Al menos sumó {score} pts."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Demolición limpia sin pagar dinamita."`

#### Escenario 12 — `Fortaleza orbital` (`structures` · `solar-ember`)
- **Briefing — Don Braulio:** `"Sabotea los generadores de escudo antes de atacar el núcleo."`
- **Callout — T.U.E.R.C.A.:** `"Pista 5/8: el núcleo oculta el manifiesto del M.V. Crisálida-IX."`
- **Cierre 1★ — Vespera Vance:** `"{stars}★. Manifiesto confidencial; limite su parte a {score} pts."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Sabotaje hecho y copia en el bolsillo."`

#### Escenario 13 — `Planeta fragmentado` (`structures` · `amber-dust`)
- **Briefing — T.U.E.R.C.A.:** `"Placas planetarias a la deriva y francotiradores en la madrugada."`
- **Callout — Kael:** `"Esas placas sirven de escudo móvil. Toca bailar tras la piedra."`
- **Cierre 1★ — T.U.E.R.C.A.:** `"{stars}★. Casi nos aplasta un continente de guardia nocturna."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Cobertura impecable sin cargo adicional."`

#### Escenario 14 — `Campo de minas` (`structures` · `solar-ember`)
- **Briefing — Don Braulio:** `"Minas en cadena por proximidad. Dispara a una y disfruta el show."`
- **Callout — T.U.E.R.C.A.:** `"¡Minas móviles en cadena! Un tiro certero barre medio sector."`
- **Cierre 1★ — Don Braulio:** `"{stars}★ y el cristal picado. Con {score} pts cubrimos las chispas."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Fuegos artificiales pagados por la casa."`

#### Escenario 15 — `Desguace magnético` (`structures` · `cobalt-nebula`)
- **Briefing — Vespera Vance:** `"Imanes de polaridad alterna en el desguace. Evite colisiones."`
- **Callout — T.U.E.R.C.A.:** `"Pista 6/8: ¡imán invertido! Trae placas de bodega del Crisálida-IX."`
- **Cierre 1★ — Don Braulio:** `"{stars}★. Traes más chatarra pegada al casco que {score} pts."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Bodega identificada antes del alba."`

#### Escenario 16 — `Distorsión temporal` (`physics` · `void-violet`)
- **Briefing — Don Braulio:** `"Zonas lentas y aceleradas. Aviso: los minutos lentos no pagan doble."`
- **Callout — T.U.E.R.C.A.:** `"Pista 7/8: reloj del Crisálida-IX truncado por compresión métrica."`
- **Cierre 1★ — Vespera Vance:** `"{stars}★. Desfase anotado; su nómina sigue en horario estándar."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Alguien trucó el reloj de este sector."`

#### Escenario 17 — `Universo espejo` (`physics` · `cobalt-nebula`)
- **Briefing — T.U.E.R.C.A.:** `"Reflectores y drones espejo copiando nuestros giros en plena noche."`
- **Callout — Kael:** `"Si imitan mi vuelo, les va a tocar estrellarse igual que yo."`
- **Cierre 1★ — Vespera Vance:** `"{stars}★. Ni su reflejo aprobó la inspección nocturna."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Espejos rotos y cero mala suerte."`

#### Escenario 18 — `Tormenta solar` (`physics` · `solar-ember`)
- **Briefing — T.U.E.R.C.A.:** `"¡Tormenta solar de 28 segundos! Cúbrete tras los muros fijos."`
- **Callout — T.U.E.R.C.A.:** `"¡Llamarada encima! Esconde la grúa tras el muro o fundes chapa."`
- **Cierre 1★ — Kael:** `"{stars}★. Veintiocho segundos fritos con el café de las tres."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Bocata de las tres bien tostado."`

#### Escenario 19 — `Portal dimensional` (`physics` · `emerald-rift`)
- **Briefing — Vespera Vance:** `"Dos pares de portales abiertos. No facture kilometraje paralelo."`
- **Callout — T.U.E.R.C.A.:** `"¡Balas y naves cruzan los portales! Vigila tu espalda."`
- **Cierre 1★ — Don Braulio:** `"{stars}★. Tanto atajo y casi pierdes la carga de {score} pts."`
- **Cierre 3★ — Kael:** `"{score} pts y {stars}★. Atajo limpio rumbo al último aviso."`

#### Escenario 20 — `Espacio fracturado` (`physics` · `void-violet`)
- **Briefing — Don Braulio:** `"Cierre de guardia: gravedad, portales y fracturas. ¡Liquida todo!"`
- **Callout — T.U.E.R.C.A.:** `"Pista 8/8: ¡Acelerador de Compresión Métrica ilegal! ¡Rómpelo!"`
- **Cierre 1★ — T.U.E.R.C.A.:** `"{stars}★. Acelerador ilegal destruido; Llave de Paridad recuperada."`
- **Cierre 3★ — Kael:** `"{score} pts, {stars}★. Cajas negras y Llave del Crisálida-IX a salvo."`

---

### 5.3 Barks Reutilizables y Micro-Aviso Anti-Frustración

#### Barks Reutilizables de T.U.E.R.C.A. (5 Peligros — Prioridad `P0`)
1. **Pozo gravitatorio (`gravity`):** `"¡Pozo gravitatorio! Tira de la palanca o nos tritura."`
2. **Inversión magnética (`magnet`):** `"¡Polaridad invertida! El imán ha cambiado de humor."`
3. **Nebulosa ciega / volátil (`nebula`):** `"¡Nebulosa ciega! Si ves gas verde, no enciendas nada."`
4. **Salto de portal (`portals`):** `"¡Salto de portal! Cuidado: tus disparos vuelven detrás."`
5. **Sobrecalentamiento (`Control térmico`):** `"¡Sobrecalentamiento! Suelta el gatillo o fríes la grúa."`

#### Micro-Aviso Táctico Anti-Frustración (`>= 3` derrotas seguidas — Prioridad `P1`, válido para ambos modos)
- **T.U.E.R.C.A.:** `"Táctica: frena, dosifica ráfagas y reserva impulso para apuros."` *(63 car.)*

---

## 6. Veredicto de Auditoría y Tabla de Cierre de Canon

### 6.1 Veredicto de Auditoría (Fases 4–5)

- **Estado de auditoría:** **APROBADO** (`PASS`).
- **Validaciones superadas:**
  1. **Coherencia con el código base:** Todos los nombres de niveles del Modo Clásico (`ASTEROIDS_LEVELS` en `src/games/asteroids/levels/asteroidsLevels.ts`), familias, biomas, objetivos, interactuables, arquetipos enemigos y partes del jefe multiparte (`leviathan_body` + 4 `leviathan_part`) coinciden 1:1 con `src/games/asteroids/campaign20/config/asteroids.json` y `types/config.ts`.
  2. **Aislamiento de temas cosméticos:** Los 5 `VisualThemeId` (`neon-classic`, `paper-dusk`, `iceberg`, `nautical`, `sumi-e`) permanecen estrictamente fuera de lore.
  3. **Restricciones de longitud y pacing HUD:** El 100% de las líneas del guion definitivo en la Sección 5 respeta `<= 76` caracteres (por debajo del objetivo operativo `<= 85` y del máximo estricto `<= 120`), con reglas claras de silencio inicial (`3.5 s`), cooldowns (`15 s` / `12 s` / `8 s`), cola `P0/P1/P2` con TTL (`4.0 s`) y mitigación anti-frustración.
  4. **Trazabilidad de misterios:** Las 8 pistas del *M.V. Crisálida-IX* están ancladas 1:1 en escenarios reales de `campaign20` y cierran los 3 misterios canónicos en el Turno 05.

### 6.2 Tabla de Cierre de Canon (`Established`)

| Dominio Narrativo | Elementos Cubiertos | Canon Level |
| :--- | :--- | :--- |
| **Marco y Premisa** | Grúas "Aster-Express" S.L.U., Corredor Perimetral Aster-9, semana laboral nocturna (5 turnos), choque del *M.V. Crisálida-IX* y arco en 4 actos. | `Established` |
| **Reparto y Voces** | Kael (Operario 07), Don Braulio, Vespera Vance y T.U.E.R.C.A. (con avatares HUD de 3 estados y reglas de voz). | `Established` |
| **Arte Narrativo** | Paleta corporativa de Aster-Express, silueta de grúa *stubby*, 6 biomas de `campaign20` (`15%–35%` luminancia), 3 jefes y exclusión de los 5 temas cosméticos. | `Established` |
| **Facciones y Pólizas** | Aster-Express, Omni-Riesgo / Flota Omega (Cláusula 404-B, Anexo IX, Caducidad 72 h), Gremio de la Fragata Corsaria (Código de Chatarra Abierta). | `Established` |
| **Red Enjambre** | Drones municipales con certificados caducados y colonias `swarm`/`divisor`. | `Provisional` |
| **Geografía y Misterios** | Distribución de 6 biomas, anomalías `physics`, cronología (Año `-12` → Turno 05) y matriz de 8 pistas del *Crisálida-IX*. | `Established` |
| **Pacing y Guion Final** | Arquitectura de superficies HUD, cola `P0/P1/P2`, reglas de reintento, Modo Clásico N1–N10, `campaign20` Esc. 1–20, 5 barks y aviso táctico `P1`. | `Established` |

### 6.3 Próximos Pasos Recomendados

1. **`/design-review`:** Validar esta Biblia Narrativa junto al diseño de HUD no bloqueante antes de bajar a historias técnicas de UI.
2. **`/localize` (cuando se extraigan claves i18n):** Extraer las líneas de la Sección 5 a diccionarios propios de la app siguiendo estrictamente **ADR-026** (manteniendo simulación y módulos de juego libres de importaciones i18n).
3. **`/dev-story`:** Implementar las superficies HUD no bloqueantes (briefing saltable, micro-callouts con cola `P0/P1/P2` y cierres `1★`/`3★`) y conectar los eventos de disparo narrativo con los sistemas existentes.
