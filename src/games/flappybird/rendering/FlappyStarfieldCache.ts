import { generateStarfield, type StarfieldStar } from "../../shared/rendering/geometry";

interface CachedStarfield {
  width: number;
  height: number;
  stars: StarfieldStar[];
}

/**
 * Creates a one-entry, dimension-aware starfield cache for one render backend.
 *
 * A resize replaces the previous distribution rather than retaining one entry
 * per historical surface size. Star generation remains deterministic and
 * does not consume either gameplay or presentation RNG.
 */
export function createFlappyStarfieldCache(): (width: number, height: number) => StarfieldStar[] {
  let cached: CachedStarfield | null = null;

  return (width, height) => {
    if (cached === null || cached.width !== width || cached.height !== height) {
      cached = { width, height, stars: generateStarfield(width, height) };
    }
    return cached.stars;
  };
}
