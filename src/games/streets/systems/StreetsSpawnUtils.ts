import {
  createDeferredEntity,
  createTransformComponent,
  type Entity,
  type RenderComponent,
  type World,
} from "@arcadekernel/core";
import { clampLaneZ } from "../streetsRules";
import type { EnemyArchetype, StreetStageSpec } from "../streetsStages";
import type {
  FighterArchetype,
  FighterTeam,
  StreetDropKind,
  StreetsComponentRegistry,
  StreetsEventRegistry,
} from "../types/StreetsTypes";

type EnemySpec = { readonly name: string; readonly hp: number; readonly speedMult: number; readonly dmg: number };

const BASE_ARCHETYPE_META: Record<EnemyArchetype, EnemySpec> = {
  galsia: { name: "Galsia", hp: 58, speedMult: 1, dmg: 9 },
  signal: { name: "Signal", hp: 50, speedMult: 1.28, dmg: 10 },
  donovan: { name: "Donovan", hp: 96, speedMult: 0.78, dmg: 14 },
  boss: { name: "El Carnicero", hp: 210, speedMult: 0.94, dmg: 15 },
};

const enemySpecCache = new Map<number, Record<FighterArchetype, EnemySpec>>();

export function getEnemySpec(
  stage: StreetStageSpec,
  archetype: FighterArchetype
): EnemySpec {
  let byArch = enemySpecCache.get(stage.id);
  if (!byArch) {
    const build = (key: EnemyArchetype): EnemySpec => {
      const base = BASE_ARCHETYPE_META[key];
      return {
        name: base.name,
        hp: Math.round(base.hp * stage.enemyHpScale),
        speedMult: base.speedMult,
        dmg: Math.max(5, Math.round(base.dmg * stage.enemyDmgScale)),
      };
    };
    byArch = {
      hero: build("galsia"),
      galsia: build("galsia"),
      signal: build("signal"),
      donovan: build("donovan"),
      boss: {
        name: stage.bossName,
        hp: stage.bossHp,
        speedMult: stage.bossSpeedMult,
        dmg: stage.bossDmg,
      },
    };
    enemySpecCache.set(stage.id, byArch);
  }
  return byArch[archetype];
}

function createRenderComp(
  shape: string,
  order: number,
  depthSort: boolean
): RenderComponent {
  return {
    type: "Render",
    shape,
    order,
    visible: true,
    opacity: 1,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0,
    depthSort,
  };
}

export function spawnFloatText(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>,
  x: number,
  z: number,
  y: number,
  text: string,
  color: string
): Entity {
  const { entity, add } = createDeferredEntity(world);
  add(createTransformComponent(x, z - y - 78));
  add(createRenderComp("street_float_text", 10, false));
  add({
    type: "FloatText",
    text,
    color,
    z,
    age: 0,
    maxAge: 0.75,
  });
  return entity;
}

export function spawnPickup(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>,
  x: number,
  z: number,
  kind: StreetDropKind
): Entity {
  const clampedZ = clampLaneZ(z);
  const { entity, add } = createDeferredEntity(world);
  add(createTransformComponent(x, clampedZ));
  add(createRenderComp("street_pickup", 0, true));
  add({ type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
  add({
    type: "StreetPickup",
    kind,
    z: clampedZ,
    y: 24,
    vy: 190,
    bobPhase: world.gameplayRandom.nextFloat() * 6,
  });
  return entity;
}

export function spawnProp(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>,
  x: number,
  z: number,
  kind: "crate" | "barrel",
  drop: StreetDropKind | "none"
): Entity {
  const clampedZ = clampLaneZ(z);
  const { entity, add } = createDeferredEntity(world);
  add(createTransformComponent(x, clampedZ));
  add(createRenderComp("street_prop", 0, true));
  add({
    type: "StreetProp",
    kind,
    z: clampedZ,
    hp: 20,
    maxHp: 20,
    hitFlash: 0,
    drop,
  });
  return entity;
}

export function spawnFighter(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>,
  team: FighterTeam,
  archetype: FighterArchetype,
  x: number,
  z: number,
  stage: StreetStageSpec,
  enemyHpMult: number
): Entity {
  const isPlayer = team === "player";
  const eSpec = isPlayer ? null : getEnemySpec(stage, archetype);
  const baseHp = isPlayer ? 100 : Math.round((eSpec?.hp ?? 58) * enemyHpMult);
  const name = isPlayer ? "Axel" : (eSpec?.name ?? "Galsia");
  const clampedZ = clampLaneZ(z);

  const { entity, add } = createDeferredEntity(world);
  add(createTransformComponent(x, clampedZ));
  add(createRenderComp("street_fighter", 0, true));
  add({ type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
  add({
    type: "Fighter",
    team,
    archetype,
    name,
    z: clampedZ,
    y: 0,
    vy: 0,
    facing: isPlayer ? 1 : -1,
    hp: baseHp,
    maxHp: baseHp,
    ghostHp: baseHp,
    action: "idle",
    attackKind: "none",
    actionTimer: 0,
    actionDuration: 0,
    hitApplied: false,
    comboStep: 0,
    comboWindow: 0,
    weaponHits: 0,
    walkPhase: 0,
    hitFlash: 0,
    invuln: isPlayer ? 1.2 : 0,
    aiCooldown: 0.4 + world.gameplayRandom.nextFloat() * 0.8,
    telegraph: 0,
    flankSide: world.gameplayRandom.nextFloat() > 0.5 ? 1 : -1,
    squashX: 1,
    squashY: 1,
  });
  return entity;
}

export function clearStageEntities(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>
): void {
  for (const e of [...world.query("StreetProp")]) world.commands.removeEntity(e);
  for (const e of [...world.query("StreetPickup")]) world.commands.removeEntity(e);
  for (const e of [...world.query("FloatText")]) world.commands.removeEntity(e);
  for (const e of [...world.query("Fighter")]) {
    const f = world.getComponent(e, "Fighter");
    if (f && f.team === "enemy") world.commands.removeEntity(e);
  }
  if (!world.isUpdating) {
    world.flush();
  }
}

export function findPlayerEntity(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>
): Entity | undefined {
  const fighters = world.query("Fighter");
  for (let i = 0; i < fighters.length; i++) {
    const f = world.getComponent(fighters[i]!, "Fighter");
    if (f?.team === "player") return fighters[i];
  }
  return undefined;
}

export function populateStage(
  world: World<StreetsComponentRegistry, StreetsEventRegistry>,
  stage: StreetStageSpec,
  carryOverPlayer: boolean,
  enemyHpMult: number
): void {
  world.mutateSingleton("StreetState", (ss) => {
    ss.stageIndex = stage.id - 1;
    ss.stageIntroTimer = 2.1;
    ss.stageTransitionTimer = 0;
    ss.cameraX = 0;
    ss.zoneIndex = 0;
    ss.zoneSpawned = [true, false, false];
    ss.zoneCleared = [false, false, false];
    ss.goArrowTimer = 0;
    ss.lastHitEnemyId = 0;
    ss.lastHitTimer = 0;
  });

  world.mutateSingleton("MetaState", (m) => {
    m.wave = stage.id;
  });

  const playerEntity = carryOverPlayer ? findPlayerEntity(world) : undefined;
  if (carryOverPlayer && playerEntity !== undefined) {
    const heroT = world.getMutableComponent(playerEntity, "Transform");
    const heroV = world.getMutableComponent(playerEntity, "Velocity");
    const hero = world.getMutableComponent(playerEntity, "Fighter");
    if (heroT) {
      heroT.x = 160;
      heroT.y = 396;
      heroT.dirty = true;
    }
    if (heroV) {
      heroV.vx = 0;
      heroV.vy = 0;
    }
    if (hero) {
      hero.z = 396;
      hero.y = 0;
      hero.vy = 0;
      hero.facing = 1;
      hero.action = "idle";
      hero.attackKind = "none";
      hero.hp = Math.min(hero.maxHp, hero.hp + 40);
      hero.ghostHp = hero.hp;
      hero.invuln = 1.6;
    }
  } else {
    spawnFighter(world, "player", "hero", 160, 396, stage, enemyHpMult);
  }

  for (const p of stage.props) {
    spawnProp(world, p.x, p.z, p.kind, p.drop);
  }

  for (const spec of stage.zones[0]!.enemies) {
    spawnFighter(
      world,
      "enemy",
      spec.archetype,
      stage.zones[0]!.lockX + spec.offsetX,
      spec.z,
      stage,
      enemyHpMult
    );
  }
}
