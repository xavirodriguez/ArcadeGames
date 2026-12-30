/**
 * @packageDocumentation
 * Backend-agnostic immediate 2D surface contract and headless VFX primitives
 * shared across Web Canvas 2D and native Skia adapters.
 */

export type {
  IRenderSurface2D,
  SurfaceBlendMode,
  SurfaceColorStop,
  SurfacePoint2D,
  SurfaceTextAlign,
  SurfaceTextBaseline,
  SurfaceTextOptions,
} from "./IRenderSurface2D";

export {
  drawSurfaceTrailRibbon,
  type SurfaceTrailRibbonOptions,
} from "./drawSurfaceTrail";

export {
  drawSurfaceDirectionalShadow,
  drawSurfaceHazardStripes,
  drawSurfaceRivet,
  drawSurfaceVoronoiCraters,
} from "./drawSurfacePrimitives";

export {
  VisualFXController,
  type VisualDeflectWave,
  type VisualFXControllerConfig,
  type VisualParticle,
  type VisualRandomSource,
  type VisualShardFX,
} from "./VisualFXController";

export {
  MockRenderSurface2D,
  type RecordedSurfaceCommand,
} from "./MockRenderSurface2D";

export {
  ParallaxLayerManager,
  computeParallaxTileSpan,
  type ParallaxLayerSpec,
} from "./ParallaxLayerManager";

export {
  RenderLayerToggleRegistry,
  type RenderLayerCostTier,
  type RenderLayerDescriptor,
} from "./RenderLayerRegistry";

export {
  drawSurfaceBeltShadow,
  drawSurfaceGroundShockwave,
  drawSurfaceGroundTelegraph,
  drawSurfaceSilhouetteAfterimage,
  drawSurfaceSwingArc,
  type SilhouetteAfterimageSample,
} from "./drawBelt25DPrimitives";

export {
  drawRig2D,
  type Rig2DDrawOptions,
  type Rig2DNodeSpec,
  type Rig2DPoseOverride,
} from "./Rig2DDrawer";

export {
  generateProceduralTexturePixels,
  periodicFbm2D,
  periodicValueNoise2D,
  tileableHash2D,
} from "./ProceduralNoise";
