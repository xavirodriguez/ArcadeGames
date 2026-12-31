# 14 — Glosario del motor 🟢

- **ECS**: Entity-Component-System.
- **Entity**: ID único sin datos.
- **Component**: datos puros serializables.
- **System**: lógica sobre entidades con ciertos componentes.
- **World**: contenedor central.
- **Schedule**: orden de ejecución de sistemas.
- **SystemPhase**: Input/Simulation/Transform/Collision/GameRules/Presentation.
- **BaseGame**: clase raíz de todo juego.
- **GameLoop**: bucle de timestep fijo.
- **Determinismo**: mismos inputs+semilla = mismo resultado.
- **gameplayRandom**: RNG determinista para gameplay.
- **renderRandom**: RNG para VFX (no determinista OK).
- **Snapshot**: estado serializable del mundo.
- **SoA/AoS**: Structure of Arrays / Array of Structures.
- **Hash (FNV-1a)**: verificación de estado.
- **Rollback**: rebobinar y re-simular.
- **Blueprint**: plantilla de entidad.
- **Command Buffer**: mutaciones estructurales diferidas.
- **TTL**: time to live (auto-destrucción).
- **Juice**: efectos de game feel (shake, hit-stop).
- **Broad/Narrow Phase**: filtrado + cálculo exacto de colisión.
- **SAT**: Separating Axis Theorem.
- **IRenderSurface2D**: contrato de render backend-agnóstico.
- **IAudioPlayer**: contrato de audio.
- **Colyseus**: framework multiplayer.
- **CompactInputFrame**: input comprimido a bitmask.
- **ADR**: Architecture Decision Record.

## Siguiente

→ `15-recursos-y-ejercicios.md`
