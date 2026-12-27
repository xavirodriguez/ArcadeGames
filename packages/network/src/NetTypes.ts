/**
 * Network protocol and synchronization data structures.
 *
 * This module re-exports the canonical network types from @arcadekernel/core.
 * @packageDocumentation
 */

export type {
  Entity,
  InputFrame,
  PredictedState,
  EntitySnapshot,
  ReplayFrame,
  ReplayData,
  FullSnapshotPayload,
  DeltaSnapshotPayload,
  ServerUpdatePayload,
  InputFrameSchema,
  MAX_INPUT_ACTIONS,
  MAX_ACTION_KEY_LENGTH,
  MAX_AXIS_KEY_LENGTH,
} from "@arcadekernel/core";
