# Gate Evidence

Cada gate del roadmap (`M0`–`M6`) deja un archivo `M<N>.md` en este directorio.
El gate no existe hasta que el archivo está completo y firmado.

## Plantilla

```markdown
# Gate M<N> — <nombre>

> Fecha:
> Commit:
> Owner:
> Alcance verificado:

## Comandos ejecutados

| Comando | Resultado | Evidencia |
|---|---|---|
| `pnpm run test:ci` | PASS/FAIL | enlace/log |
| `pnpm run check:agent-guardrails` | PASS/FAIL | enlace/log |
| perfil en dispositivo | PASS/FAIL | captura |

## AC / criterios cubiertos

| Criterio | Evidencia | Estado |
|---|---|---|

## Bugs y waivers

| Bug | Severidad | Owner | Fecha | Decisión |
|---|---|---|---|---|

## Riesgos residuales

-

## Veredicto

PASS / CONCERNS / FAIL

## Firmas

- Producer:
- QA:
- Technical:
```

## Comandos por gate

| Gate | Comandos obligatorios |
|---|---|
| M0 | `pnpm run test:ci`, `pnpm run check:agent-guardrails`, `pnpm run docs:check`, `pnpm run typecheck:app`, `pnpm exec jest src/games/vertical-shmup --runInBand` |
| M1–M4 | `pnpm run test:ci`, `pnpm run check:agent-guardrails`, `pnpm run typecheck:app`, jest del shmup |
| M5 | M1–M4 + perfil en dispositivo + soak + renderer parity |
| M6 | M1–M5 + `pnpm run ci` + smoke E2E móvil |

> **Importante:** `pnpm run ci` **no** ejecuta Jest (`pnpm run test:ci` / `pnpm run test:games:ci` son los comandos de suite completa).

## Artefactos actuales en `production/qa/gates/`

- [M0.md](./M0.md)
- [M0-CHECKLIST.md](./M0-CHECKLIST.md)
- [M0-APPROVAL.md](./M0-APPROVAL.md)
- [M0-LEAD-PROGRAMMER-COORDINATION.md](./M0-LEAD-PROGRAMMER-COORDINATION.md)
- [M0-WAIVER-DRAFT-2026-12-05.md](./M0-WAIVER-DRAFT-2026-12-05.md)
- [RATCHET-WAIVER-2026-12-05.md](./RATCHET-WAIVER-2026-12-05.md)

> **M0:** BUG-002/003/004 deben estar verdes o con waiver firmado antes del
> **2026-12-09**. M1 no empieza antes del **2026-12-10**.

## Reglas

- Un gate con `FAIL` no avanza; un gate con `CONCERNS` avanza solo con waivers firmados y fecha.
- Los tests que no se ejecutaron se declaran como no ejecutados; nunca se asumen verdes.
- Toda evidencia debe ser reproducible desde el commit indicado.
- Los enlaces a capturas/perfiles deben sobrevivir al cierre del sprint.
