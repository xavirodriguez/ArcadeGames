import { Category, LayerSpec, SoundRecipe } from '../core/types';

export const defineSound = (
  name: string,
  spec: Omit<SoundRecipe, 'name'>
): SoundRecipe => ({ name, ...spec });

export const definePackSound = (
  name: string,
  soundCategory: SoundRecipe['category'],
  duration: number,
  soundLayers: SoundRecipe['layers'],
  extra: Partial<SoundRecipe> = {}
): SoundRecipe =>
  defineSound(name, {
    category: soundCategory,
    duration,
    layers: soundLayers,
    variation: { pitch: 0.025, levelDb: 0.7, duration: 0.06 },
    ...extra,
  });

export const layers = (...items: LayerSpec[]) => items;

export const category = (c: Category) => c;
