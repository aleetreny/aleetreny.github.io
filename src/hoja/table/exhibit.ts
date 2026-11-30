export const EXHIBIT = { heightShare: 0.70, widthShare: 0.55, maxPxPerMm: 9 } as const;

/** CSS px per mm at which an object of `size` mm is exhibited in a viewport of `viewport` CSS px. */
export function exhibitScale(size: { w: number; h: number }, viewport: { w: number; h: number }): number {
  return Math.min(
    viewport.h * EXHIBIT.heightShare / size.h,
    viewport.w * EXHIBIT.widthShare / size.w,
    EXHIBIT.maxPxPerMm,
  );
}
