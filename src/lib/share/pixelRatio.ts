/** iOS Safari draws an empty canvas above about 16.7M pixels; stay under it. */
export const MAX_IMAGE_PIXELS = 16_000_000;

/**
 * Pixel ratio for the share image: 2× for sharp text, lowered for very tall
 * cards so the canvas stays under the limit, never below 1× (FR-21).
 */
export function sharePixelRatio(width: number, height: number): number {
  const fit = Math.sqrt(MAX_IMAGE_PIXELS / (width * height));
  // Round down to 3 decimals so floating point can't push us over the limit.
  return Math.min(2, Math.max(1, Math.floor(fit * 1000) / 1000));
}
