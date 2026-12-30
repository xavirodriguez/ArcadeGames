/**
 * @packageDocumentation
 * Dependency-light entrypoint for ArcadeKernel's platform contracts, Web adapters,
 * typed versioned persistence, and audio cue/loop arbitration.
 *
 * Excludes Zod, msgpackr, Node built-ins, Expo, React Native, Skia and Colyseus.
 */
export {
  InMemoryKeyValueStorage,
  VersionedStore,
  isQuotaExceededError,
  type AsyncKeyValueStorageAdapter,
  type KeyValueStorageAdapter,
  type StorageFailureReason,
  type StorageMigration,
  type StorageResult,
  type SyncKeyValueStorageAdapter,
  type VersionedEnvelope,
  type VersionedStoreOptions,
} from "./persistence/TypedStorage";
export {
  createWebStorageAdapter,
  type WebStorageLike,
} from "./persistence/WebStorageAdapter";
export {
  bindLifecycleToLoop,
  type AppLifecycleAdapter,
  type BindLifecycleOptions,
  type LifecyclePauseTarget,
} from "./platform/AppLifecycle";
export {
  DEFAULT_HAPTIC_DEVICE_PATTERNS,
  NullHapticsAdapter,
  createHapticsAdapterFromDevice,
  type HapticsAdapter,
  type SemanticHapticCue,
} from "./platform/HapticsAdapter";
export {
  DEFAULT_WEB_HAPTIC_PATTERNS,
  createWebAppLifecycleAdapter,
  createWebHapticsAdapter,
  type WebAppLifecycleOptions,
  type WebHapticsAdapterOptions,
} from "./platform/WebPlatformAdapters";
export {
  AudioCueController,
  type AudioCueControllerConfig,
  type AudioCuePlayResult,
  type AudioCuePolicy,
  type AudioRandomSource,
} from "./audio/AudioCueController";
export {
  ContinuousAudioLoopController,
  type ContinuousAudioLoopConfig,
  type ContinuousLoopModulationState,
} from "./audio/ContinuousAudioLoopController";
export {
  ManifestAudioController,
  type AudioEventBusLike,
  type AudioEventCueBinding,
  type ManifestAudioControllerOptions,
  type ManifestAudioData,
  type ManifestBgmEntry,
  type ManifestSfxEntry,
} from "./audio/ManifestAudioController";
export {
  appendSeedQueryParams,
  createWebClipboardAdapter,
  createWebDeepLinkSeedAdapter,
  parseSeedParam,
  type ClipboardAdapter,
  type DeepLinkSeedAdapter,
} from "./platform/ClipboardAndLinks";
export {
  InputEdgeTracker,
  type ActionEdgeSnapshot,
} from "./input/InputActionBuffer";
export {
  CampaignFlow,
  type CampaignChapterSpec,
  type CampaignEventEmitterLike,
  type CampaignPhase,
  type CampaignProgressRecord,
  type CampaignProgressStoreLike,
} from "./runtime/CampaignFlow";
