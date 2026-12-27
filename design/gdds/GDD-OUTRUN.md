# Game Design Document: Outrun

> **Game ID:** `OUTRUN`
> **Version:** 1.0.0
> **Status:** APPROVED
> **Last Updated:** 2026-12-03
> **Owner:** game-designer
> **Approved By:** creative-director, technical-director, art-director

---

## 1. Game Overview

### 1.1 Core Concept
**Endless pseudo-3D arcade racer** — Drive a sports car down a branching highway. Dodge traffic, chase the horizon, reach checkpoints before time runs out. Fork in the road → choose your path → different scenery. Pure **speed fantasy** with **branching progression**.

### 1.2 Genre & Pillars
| Pillar | Description |
|--------|-------------|
| **Speed Illusion** | 60fps scaling sprites + palette cycling = 300km/h feel on 2D hardware |
| **Branching Freedom** | Every checkpoint: Left or Right → 15+ unique routes, replay value |
| **Synthwave Aesthetic** | Sunset gradients, palm silhouettes, scanlines, FM synthesis soundtrack |
| **Accessible Mastery** | Simple controls (steer, gas, brake), deep technique (drafting, perfect lines) |

### 1.3 Target Platforms
- **Primary:** Mobile (portrait/landscape) — tilt/touch steer
- **Secondary:** Web — keyboard/gamepad
- **Tertiary:** Desktop native — gamepad + analog trigger

### 1.4 Session Length
- **Single run:** 3–5 minutes (5 stages × 45s)
- **Full route:** 15–20 minutes (all 15 endings)
- **Designed for:** "One more route" compulsion

---

## 2. Player Experience

### 2.1 Core Loop
```
START → ACCELERATE → DODGE TRAFFIC → HIT CHECKPOINT → CHOOSE FORK
  ↑                                                          ↓
  ←─────── TIME EXTENDED ←─────── STAGE CLEAR ←──────────────┘
```

### 2.2 Player Verbs
| Verb | Input (Mobile) | Input (Desktop) | Notes |
|------|----------------|-----------------|-------|
| **Steer** | Tilt / Touch drag / Virtual wheel | Left Stick / Wheel / A-D | Analog, rate-limited |
| **Accelerate** | Auto / Hold gas btn / Right trigger | Right Trigger / W / Up | Binary or analog |
| **Brake** | Tap brake btn / Left trigger | Left Trigger / S / Down | Hard brake, no drift |
| **Shift** | Auto / Tap shift zone | B / Space / Shoulder | Low/High gear (2-speed) |
| **Pause** | Pause btn | Esc / Start | Overlay |

### 2.3 Game Feel Targets
| Metric | Target | Implementation |
|--------|--------|----------------|
| **Steering response** | ≤ 16ms | Direct position mapping, no lag |
| **Speed sensation** | 300km/h visual | Sprite scaling + road texture velocity |
| **Traffic impact** | 8-tick freeze | `GameplayFreeze` + screen shake + debris |
| **Checkpoint rush** | 4s slow-mo | `timeScale = 0.3` + color flash |
| **Fork anticipation** | 3s warning | Sign sprites + road marking change |

---

## 3. Game Systems

### 3.1 Road System (GDD-OUTRUN-03.1)
**Purpose:** Generate infinite pseudo-3D road with curves, hills, forks.

#### 3.1.1 Road Segments
- **Segment length:** 200 world units (~30m visual)
- **Curve:** Horizontal offset per segment (sinusoidal + noise)
- **Hill:** Vertical offset per segment (clamped derivative)
- **Fork:** At checkpoint segments → splits into 2 parallel roads

#### 3.1.2 Road Geometry (Projection)
```
Screen Y = horizonY + (segmentY - cameraY) * perspectiveScale / segmentZ
Screen X = centerX + (segmentX - cameraX) * perspectiveScale / segmentZ
Scale = perspectiveScale / segmentZ
```
- **Perspective scale:** 320 (tuned for 16:9)
- **Horizon:** 40% screen height
- **Draw distance:** 120 segments (adaptive LOD)

#### 3.1.3 Color Scripting
| Stage | Sky Gradient | Road | Grass | Palms | Signs |
|-------|--------------|------|-------|-------|-------|
| 1 (Day) | Cyan → Peach | Gray | Green | Green | White/Red |
| 2 (Sunset) | Orange → Purple | Red | Dark Green | Silhouette | Neon |
| 3 (Night) | Indigo → Black | Dark Gray | Teal | Lit | Neon+Glow |
| 4 (Dawn) | Pink → Blue | Light Gray | Mint | Green | Pastel |
| 5 (Final) | Rainbow cycle | White | Gold | Animated | Hologram |

**Palette cycling:** 60-frame cycle per stage (ADR-005 sound sync)

### 3.2 Traffic System (GDD-OUTRUN-03.2)
**Purpose:** Spawn, move, despawn traffic cars — the primary obstacle.

#### 3.2.1 Traffic Types
| Type | Sprite | Speed | Behavior | Lanes |
|------|--------|-------|----------|-------|
| **Sedan** | 4-frame | 160 km/h | Steady, lane-centered | All |
| **Sports** | 4-frame | 200 km/h | Occasional lane change | Left 2 |
| **Truck** | 2-frame | 120 km/h | Never changes lane | Right 2 |
| **Bus** | 2-frame | 100 km/h | Wide, blocks 1.5 lanes | Right |

#### 3.2.2 Spawn Rules
- **Density:** Increases per stage (Stage 1: 8/km → Stage 5: 24/km)
- **Spawn ahead:** 80 segments in front of player
- **Despawn behind:** 10 segments behind player
- **Lane distribution:** Weighted toward player's lane (pressure)

#### 3.2.3 Collision
- **Player hits traffic:** Hard stop (speed = 0), 8-tick freeze, -5s time
- **Traffic hits traffic:** Rare, both stop, debris particles
- **Drafting:** Within 2m behind traffic → +10% speed (visual wind lines)

### 3.3 Player Car System (GDD-OUTRUN-03.3)
**Purpose:** Car physics, gear shifting, visual feedback.

#### 3.3.1 Physics (Arcade, not Sim)
```typescript
// Per tick
if (accelerating) {
  targetSpeed = gear === 'low' ? 180 : 320; // km/h
  acceleration = (targetSpeed - speed) * 0.02;
} else if (braking) {
  acceleration = -15; // km/h per tick
} else {
  acceleration = -speed * 0.005; // drag
}
speed += acceleration;
speed = clamp(speed, 0, maxSpeed);
```

#### 3.3.2 Gears
| Gear | Max Speed | Acceleration | Use Case |
|------|-----------|--------------|----------|
| **Low (1)** | 180 km/h | High | Start, after crash, tight corners |
| **High (2)** | 320 km/h | Low | Straightaways, high speed |

- **Shift threshold:** Auto at 160 km/h (configurable)
- **Manual shift:** Player can override for technique

#### 3.3.3 Visual Feedback
- **Speed lines:** Radial streaks at >250 km/h (Skia shader)
- **Tire smoke:** On hard brake/turn (particles)
- **Suspension:** Sprite Y-offset on hills (procedural)

### 3.4 Checkpoint & Time System (GDD-OUTRUN-03.4)
**Purpose:** Time pressure, progression, fork choice.

#### 3.4.1 Time Budget
| Stage | Base Time | Extension | Max Time |
|-------|-----------|-----------|----------|
| 1 | 45s | +40s | 85s |
| 2 | 45s | +35s | 80s |
| 3 | 45s | +30s | 75s |
| 4 | 45s | +25s | 70s |
| 5 | 45s | +20s | 65s |

#### 3.4.2 Checkpoint Sequence
1. **Approach:** "CHECKPOINT" sign at 20 segments out
2. **Gate:** Arch with timer display
3. **Pass:** Time extends, "TIME EXTENDED" flash
4. **Fork:** Road splits → "LEFT / RIGHT" signs
5. **Choice:** Player steers → commits at 5 segments
6. **Merge:** Roads rejoin at next checkpoint

#### 3.4.3 Endings (15 Total)
```
Stage 1: L/R → 2 paths
Stage 2: L/R → 4 paths
Stage 3: L/R → 8 paths
Stage 4: L/R → 16 paths (15 unique + 1 merge)
Stage 5: Final → Ending cinematic
```
Each ending: Unique palette + scenery + music variation

---

## 4. Technical Requirements

### 4.1 Determinism (REQ-OUTRUN-04.1)
- **Seed:** Determines road curve/hill noise, traffic spawn pattern, palette cycle phase
- **Same seed = identical road** — critical for replay/leaderboards
- **Random source:** `world.gameplayRandom` for traffic, `world.renderRandom` for visual particles

### 4.2 Rendering (REQ-OUTRUN-04.2)
- **Technique:** Sprite scaling (billboard) — no 3D mesh
- **Road:** Segment strips drawn back-to-front (painter's algorithm)
- **Sprites:** Pre-scaled atlas at 4 LODs (far/med/near/close)
- **Palettes:** Runtime palette swap via shader (Skia) / pixel manipulation (Canvas)
- **Scanlines:** Optional CRT shader (Skia only)

### 4.3 Audio (REQ-OUTRUN-04.3)
- **Engine:** `@arcadekernel/arcade-sound-kit` + **FM synthesis** recipes
- **Tracks:** 5 stage tracks + 15 ending variations (procedural)
- **Adaptive:** Tempo matches speed, layers add at checkpoints
- **SFX:** Engine (tone+noise), Tire squeal (noise sweep), Crash (composite)

### 4.4 Mods System (REQ-OUTRUN-04.4)
- **Visual Mods:** Palette overrides, shader toggles, scanlines, CRT
- **Gameplay Mods:** Classic (original physics), Arcade (assist), Time Attack (ghost)
- **Defined in:** `src/games/outrun/mods/` — hot-swappable at runtime

---

## 5. UI/UX

### 5.1 HUD (GDD-OUTRUN-05.1)
| Element | Position | Style |
|---------|----------|-------|
| **Speedometer** | Bottom-center | Analog needle, km/h + mph |
| **Timer** | Top-center | Digital, red < 10s, flash < 5s |
| **Stage** | Top-left | "STAGE 1/5" pixel font |
| **Gear** | Bottom-right | "1" / "2" large, color-coded |
| **Next Fork** | Top-right (when near) | Arrow + distance |

### 5.2 Menus
| Screen | Elements |
|--------|----------|
| **Title** | Logo, "INSERT COIN", High Scores, Settings, Mods |
| **Car Select** | 4 cars (stats: accel, top speed, handling) |
| **Route Map** | Tree of 15 endings, unlocked highlighted |
| **Pause** | Resume, Restart Stage, Quit, Mods, Settings |
| **Ending** | Cinematic, "CONGRATULATIONS", Stats, Save Replay |

### 5.3 Touch Controls (Mobile)
- **Tilt Steer:** Device orientation → steer angle (calibrated)
- **Touch Steer:** Drag left/right half-screen → steer rate
- **Virtual Wheel:** On-screen wheel (optional)
- **Gas/Brake:** Right side hold zones (configurable)
- **Haptics:** Engine rumble (speed-dependent), Crash heavy

---

## 6. Content Scope

### 6.1 Assets Required
| Asset | Count | Spec |
|-------|-------|------|
| Road segments | 1 atlas | 256×256, 4 palettes × 4 LODs |
| Player car | 4 cars × 4 frames | 64×32, steering frames |
| Traffic cars | 4 types × 2 colors × 4 frames | 48×24 |
| Scenery (palms, signs, mountains) | 20+ | Billboard sprites, multiple LODs |
| Sky gradients | 5 stages × 60 frames | 512×256, palette cycled |
| UI elements | 1 atlas | Speedometer, fonts, icons |
| VFX | 3 | Tire smoke, crash debris, speed lines |

### 6.2 Palette System
- **Base palette:** 16 colors per stage (Art Bible §2)
- **Runtime swap:** Shader uniform (Skia) / Canvas `globalCompositeOperation`
- **Cycle:** 60-frame automatic + checkpoint flash override

---

## 7. Acceptance Criteria

| ID | Criterion | Test Method |
|----|-----------|-------------|
| AC-01 | Road generates deterministically from seed | Replay test (10 seeds × 5 stages) |
| AC-02 | Traffic spawns/despawns correctly | Density test + visual verification |
| AC-03 | Car physics matches spec | Unit test + playtest feel |
| AC-04 | Checkpoint time extension works | Integration test |
| AC-05 | Fork choice commits correctly | 100 runs each fork → correct ending |
| AC-06 | All 15 endings reachable | Automated traversal test |
| AC-07 | Palette cycling smooth (60fps) | Performance test |
| AC-08 | Dual renderer parity | Visual diff < 2px (scaling artifacts OK) |
| AC-09 | Mods hot-swap without restart | Manual test each mod |
| AC-10 | All CI gates pass | `pnpm run check:agent-guardrails` |

---

## 8. Traceability Matrix

| Requirement | ADR | System | Story | Test |
|-------------|-----|--------|-------|------|
| GDD-OUTRUN-03.1 | ADR-001, ADR-002 | RoadSystem | ST-011 | `RoadSystem.test.ts` |
| GDD-OUTRUN-03.2 | ADR-001 | TrafficSystem | ST-012 | `TrafficSystem.test.ts` |
| GDD-OUTRUN-03.3 | ADR-001, ADR-010 | CarSystem | ST-010 | `CarSystem.test.ts` |
| GDD-OUTRUN-03.4 | ADR-004 | CheckpointSystem | ST-013 | `CheckpointSystem.test.ts` |
| REQ-OUTRUN-04.2 | ADR-002, ADR-006 | Renderers | ST-014 | Visual diff |
| REQ-OUTRUN-04.3 | ADR-005 | Audio | ST-015 | Sound manifest |
| REQ-OUTRUN-04.4 | ADR-007 | ModsSystem | ST-016 | Mod swap test |

---

## 9. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Road projection jitter at high speed | High | Medium | Fixed-point segment positions, sub-pixel camera |
| Traffic spawn clustering | Medium | High | Poisson-disc spawn distribution |
| Palette cycling banding on Canvas | Medium | Low | Dithering + 60-frame cycle length |
| Mod system conflicts | Low | High | Strict mod isolation, validation on load |
| 15 endings content scope | Medium | Medium | Procedural variation + palette swap (not unique assets) |

---

## 10. Future Extensions

| Feature | Priority | Notes |
|---------|----------|-------|
| **Ghost Car** | High | Race against best run (deterministic replay) |
| **Multiplayer Relay** | Medium | Pass checkpoint → next player continues |
| **Track Editor** | Low | Community routes (seed + mods) |
| **Dynamic Weather** | Low | Rain/fog shaders (Skia only) |
| **VR Mode** | Low | Stereo projection (experimental) |

---

*This GDD is the single source of truth for Outrun implementation. The branching road + palette cycling + mods architecture is the technical identity. Changes require `/design-review` and `/propagate-design-change`.*