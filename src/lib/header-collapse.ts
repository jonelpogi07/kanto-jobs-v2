/**
 * Hiding Explore's header gives up `hideDistance` px of layout, so the feed's scroll range shrinks by
 * that much and scrollTop is shifted down by the same amount. If the range left over is within the
 * near-top zone, that shift lands inside the zone where scrolling up reveals the header again, so the
 * page bounces. Only collapse when the remaining range clears it.
 */
export function canCollapseHeader(scrollRange: number, hideDistance: number, nearTop: number): boolean {
  return scrollRange - hideDistance > nearTop
}
