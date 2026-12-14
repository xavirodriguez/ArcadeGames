/**
 * ST-102A — Theme options for the Vertical Shmup app shell.
 */

import type { ShmupVisualThemeOption } from "@/hooks/useVerticalShmupGame";

export const SHMUP_THEME_OPTIONS: ReadonlyArray<{ key: ShmupVisualThemeOption; label: string }> = [
  { key: "sumi-e", label: "Sumi-e" },
  { key: "aerial-fantasy", label: "Fantasía Aérea" },
];
