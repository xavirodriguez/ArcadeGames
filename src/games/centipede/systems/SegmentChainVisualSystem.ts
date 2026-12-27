import { System, World } from "@arcadekernel/core";
import { CentipedeComponentRegistry, CentipedeEventRegistry } from "../types/CentipedeTypes";
import { CentipedeConfig, DEFAULT_CENTIPEDE_CONFIG } from "../types/CentipedeConfigSchema";

export class SegmentChainVisualSystem extends System<CentipedeComponentRegistry, CentipedeEventRegistry> {
  public update(world: World<CentipedeComponentRegistry, CentipedeEventRegistry>, dt: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const stiffness = config.visual.springStiffness;
    const damping = config.visual.springDamping;

    const segments = world.query("CentipedeSegment", "SegmentVisual", "Transform");

    for (const entity of segments) {
      const seg = world.getComponent(entity, "CentipedeSegment");
      const vis = world.getMutableComponent(entity, "SegmentVisual");
      const transform = world.getComponent(entity, "Transform");

      if (!seg || !vis || !transform) continue;

      if (vis.popTimerMs > 0) {
        vis.popTimerMs -= dt * 1000;
      }

      const targetX = transform.x;
      const targetY = transform.y;

      const dx = targetX - vis.visualX;
      const dy = targetY - vis.visualY;

      const ax = dx * stiffness - vis.vx * damping;
      const ay = dy * stiffness - vis.vy * damping;

      vis.vx += ax * dt;
      vis.vy += ay * dt;

      vis.visualX += vis.vx * dt;
      vis.visualY += vis.vy * dt;

      if (vis.vx !== 0 || vis.vy !== 0) {
        vis.angle = Math.atan2(vis.vy, vis.vx);
      } else {
        vis.angle = seg.dirX >= 0 ? 0 : Math.PI;
      }
    }

    // Distance constraint per chain to prevent chain stretching or bunching
    const chainGroups = new Map<string, Array<{ entity: number; segIndex: number }>>();
    for (const entity of segments) {
      const seg = world.getComponent(entity, "CentipedeSegment");
      if (seg) {
        if (!chainGroups.has(seg.chainId)) chainGroups.set(seg.chainId, []);
        chainGroups.get(seg.chainId)!.push({ entity, segIndex: seg.segmentIndex });
      }
    }

    const targetDistance = config.CELL_SIZE * 0.8;
    for (const [_, chain] of chainGroups) {
      chain.sort((a, b) => a.segIndex - b.segIndex);
      for (let i = 1; i < chain.length; i++) {
        const prevVis = world.getComponent(chain[i - 1].entity, "SegmentVisual");
        const currVis = world.getMutableComponent(chain[i].entity, "SegmentVisual");
        if (!prevVis || !currVis) continue;

        const dx = currVis.visualX - prevVis.visualX;
        const dy = currVis.visualY - prevVis.visualY;
        const dist = Math.hypot(dx, dy);

        if (dist > 0.001) {
          const desiredDist = targetDistance;
          // Clamp distance constraint tightly
          if (dist > desiredDist * 1.25 || dist < desiredDist * 0.6) {
            const scale = desiredDist / dist;
            currVis.visualX = prevVis.visualX + dx * scale;
            currVis.visualY = prevVis.visualY + dy * scale;
          }
        }
      }
    }
  }
}
