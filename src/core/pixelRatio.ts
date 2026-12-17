/** OWNER: controller. DPR is applied once, from the active QualityProfile. */

export function resolvePixelRatio(devicePixelRatio: number, pixelRatioCap: number): number {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1
  const cap = Number.isFinite(pixelRatioCap) && pixelRatioCap > 0 ? pixelRatioCap : 1
  return Math.min(dpr, cap)
}
