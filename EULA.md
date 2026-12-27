# Contrato de licencia de usuario final (EULA) — ArcadeKernel

> **DRAFT — revisión humana obligatoria.** Borrador coherente con las
> funcionalidades reales verificadas de los tres productos de release
> (Asteroids, Platformer, Micro Racers): juegos arcade para un jugador,
> offline según los manifests (`usesNetwork: false`). No ha sido revisado ni
> aprobado por un asesor jurídico. Los datos entre corchetes `[…]` deben
> completarse antes de cualquier publicación.

## 1. Objeto

Este acuerdo regula el uso de ArcadeKernel y de sus tres productos
independientes —Asteroids, Platformer y Micro Racers (identidad técnica
`racing`)— tal como se definen en `production/release/release-targets.json`.
Cada producto se distribuye como aplicación independiente (web, Android e
iOS son plataformas objetivo declaradas, actualmente «NOT VERIFIED» en el
manifest de release).

## 2. Licencia

Sujeto a este acuerdo, `[TITULAR: nombre del editor/responsable]` te concede
una licencia personal, no exclusiva, intransferible y revocable para
instalar y usar cada producto con fines exclusivamente personales y de
entretenimiento en tus propios dispositivos.

## 3. Qué puedes hacer

- Jugar en modo para un jugador sin conexión a red en los tres productos, tal
  como declaran sus manifests (`src/manifests/asteroids.ts:20`,
  `src/manifests/all-manifests.ts:29`): progresar, completar misiones y
  niveles, guardar puntuaciones y perfil localmente en tu dispositivo
  (véase `PRIVACY.md`).
- Usar los ajustes de accesibilidad y estimulación visual disponibles
  (p. ej. nivel de juice y modo de baja estimulación, véase
  `design/accessibility-requirements.md`).

## 4. Qué no puedes hacer

- Copiar, redistribuir, vender, sublicenciar o poner el software a disposición
  de terceros, salvo en la medida en que lo permita la ley.
- Aplicar ingeniería inversa al software más allá de lo permitido por la
  legislación aplicable, ni usarlo para crear obras derivadas destinadas a
  distribución.
- Eludir medidas tecnológicas de protección o usar el producto en servicios
  de terceros (p. ej. streaming comercial) sin autorización `[del titular]`.
- Usar los productos para fines ilícitos o que infrinjan derechos de terceros.

## 5. Propiedad intelectual

El software y sus contenidos (código, arte, música generada proceduralmente
con `packages/arcade-sound-kit`, textos) son propiedad de `[TITULAR]` o de
sus licenciantes. Las bibliotecas de terceros (Expo, React Native, Skia,
Colyseus y demás dependencias declaradas en los `package.json`) se rigen por
sus propias licencias y atribuciones, cuya publicación completa sigue siendo
un ítem abierto de release (`production/release/release-checklist-v0.1.0.md`,
§ Store & Legal).

## 6. Datos y privacidad

El tratamiento de datos locales se describe en `PRIVACY.md` (borrador). En
resumen verificado: perfil, puntuaciones y ajustes se guardan en tu
dispositivo; no se encontró telemetría de terceros en el código inspeccionado
de los tres targets al 2026-12-12.

## 7. Sin garantías

En la medida máxima permitida por la ley, los productos se proporcionan «tal
cual», sin garantías expresas o implícitas. `[Cláusula de limitación de
responsabilidad: pendiente de redacción legal.]` Nada en este borrador
limita los derechos que no puedan limitarse según la legislación aplicable
en tu jurisdicción.

## 8. Edad, cuentas y contenido generado por el usuario

- `[Pendiente de revisión legal: clasificación por edades y edad mínima.]`
- El nombre visible del perfil lo introduces tú (máx. 20 caracteres,
  `src/services/PlayerProfileService.ts`) y permanece en tu dispositivo.
  Eres responsable de no introducir datos personales de terceros.
- No se requiere cuenta para los tres productos en su configuración de
  release offline declarada.

## 9. Actualizaciones y cambios

El titular puede publicar actualizaciones (incluidas, en su caso, vía
mecanismos de la plataforma) y modificar este acuerdo. Los cambios sustanciales
deberán anunciarse `[mecanismo pendiente]`. La versión aplicable es la vigente
al usar el producto.

## 10. Resolución y ley aplicable

El incumplimiento de este acuerdo puede dar lugar a la terminación de la
licencia. `[Ley aplicable y jurisdicción: pendiente de decisión del titular
y revisión legal.]`

---

*Estado: DRAFT — no publicar sin revisión y aprobación humana.*
*Redactado el 2026-12-12 a partir de las funcionalidades verificadas en la
rama `fix/3games` (HEAD `82cdc3206`).*
