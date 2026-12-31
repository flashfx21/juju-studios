// ABOUTME: Tests for the opened photo's zoom arithmetic: the size limits, the spot that stays still under a pinch,
// ABOUTME: and the edges the photo cannot be dragged past.
import { describe, expect, it } from 'vitest'
import { MAX_ZOOM, NO_ZOOM, panBy, zoomAt } from './photoZoom'

const BOX = { width: 400, height: 600 }
const MIDDLE = { x: 0, y: 0 }

describe('zoomAt', () => {
  it('zooms about the middle without moving the photo', () => {
    expect(zoomAt(NO_ZOOM, 2, MIDDLE, BOX)).toEqual({ scale: 2, x: 0, y: 0 })
  })

  it('keeps the spot under the fingers still', () => {
    const point = { x: 100, y: -50 }
    const zoomed = zoomAt(NO_ZOOM, 2, point, BOX)
    // The spot of the photo that sat under the point before is still under it.
    expect((point.x - zoomed.x) / zoomed.scale).toBeCloseTo(point.x)
    expect((point.y - zoomed.y) / zoomed.scale).toBeCloseTo(point.y)
  })

  it('never goes past the largest size or below the whole photo', () => {
    expect(zoomAt(NO_ZOOM, 100, MIDDLE, BOX).scale).toBe(MAX_ZOOM)
    expect(zoomAt({ scale: 2, x: 0, y: 0 }, 0.01, MIDDLE, BOX)).toEqual(NO_ZOOM)
  })

  it('puts a dragged photo back in the middle when it is zoomed all the way out', () => {
    expect(zoomAt({ scale: 2, x: 150, y: -200 }, 0.5, MIDDLE, BOX)).toEqual(NO_ZOOM)
  })
})

describe('panBy', () => {
  it('does not move a photo that is not zoomed in', () => {
    expect(panBy(NO_ZOOM, 40, 40, BOX)).toEqual(NO_ZOOM)
  })

  it('moves a zoomed photo, but not past its edge', () => {
    const zoomed = { scale: 2, x: 0, y: 0 }
    expect(panBy(zoomed, 50, -30, BOX)).toEqual({ scale: 2, x: 50, y: -30 })
    expect(panBy(zoomed, 5000, -5000, BOX)).toEqual({ scale: 2, x: 200, y: -300 })
  })
})
