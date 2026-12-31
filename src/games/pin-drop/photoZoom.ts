// ABOUTME: The arithmetic behind zooming the opened Pin Drop photo: how far in it is and where it has been dragged to.
// ABOUTME: Pure functions, so pinching, dragging and the zoom buttons all move the photo by the same rules.

/** How the photo is drawn inside its box: its size (1 fills the box) and how far its center has moved, in pixels. */
export interface PhotoZoom {
  scale: number
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

export const NO_ZOOM: PhotoZoom = { scale: 1, x: 0, y: 0 }
export const MAX_ZOOM = 5
/** How much one press of a zoom button changes the size. */
export const ZOOM_STEP = 1.5

function between(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}

/** Keeps the size in range and the photo from being dragged out of its box. */
function kept(zoom: PhotoZoom, box: Size): PhotoZoom {
  const scale = between(zoom.scale, 1, MAX_ZOOM)
  if (scale === 1) return NO_ZOOM
  const reachX = ((scale - 1) * box.width) / 2
  const reachY = ((scale - 1) * box.height) / 2
  return { scale, x: between(zoom.x, -reachX, reachX), y: between(zoom.y, -reachY, reachY) }
}

/** Drags the photo. It only moves once it is zoomed in. */
export function panBy(zoom: PhotoZoom, dx: number, dy: number, box: Size): PhotoZoom {
  return kept({ ...zoom, x: zoom.x + dx, y: zoom.y + dy }, box)
}

/**
 * Zooms by a factor, keeping the spot under `point` still. The point is measured from the middle of the box;
 * the middle itself is { x: 0, y: 0 }.
 */
export function zoomAt(zoom: PhotoZoom, factor: number, point: { x: number; y: number }, box: Size): PhotoZoom {
  const scale = between(zoom.scale * factor, 1, MAX_ZOOM)
  const change = scale / zoom.scale
  return kept({ scale, x: point.x - (point.x - zoom.x) * change, y: point.y - (point.y - zoom.y) * change }, box)
}
