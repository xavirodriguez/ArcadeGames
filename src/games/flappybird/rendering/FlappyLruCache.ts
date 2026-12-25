/**
 * Bounded least-recently-used cache for Flappy Bird presentation caches (TD-008).
 * Re-exported from the shared presentation cache utility to avoid duplication.
 */
export { BoundedLruCache } from "../../shared/rendering/BoundedLruCache";

/** Default capacity for the Flappy Bird gradient/shader caches. */
export const FLAPPY_VISUAL_CACHE_MAX_ENTRIES = 40;
