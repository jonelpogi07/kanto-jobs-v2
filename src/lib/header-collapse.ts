/**
 * Hiding Explore's header gives up `hideDistance` px of layout, so the feed's scroll range shrinks by
 * that much. Scrolling up within `nearTop` of the top brings the header back, so a feed whose remaining
 * range is only a little longer than that makes the header flip on every nudge (hide, re-show, hide...)
 * and the list springs under the finger. Only hide it when a comfortable stretch of feed remains
 * (three near-top zones) that is not in the reveal zone.
 */
export function canCollapseHeader(scrollRange: number, hideDistance: number, nearTop: number): boolean {
  return scrollRange - hideDistance > nearTop * 3
}
