// ABOUTME: Pin Drop pieces shared by the solo and two-phone playtests: the round photo.
// ABOUTME: The photo stands in for the TV until Pin Drop has a TV screen; tap it to open it, then pinch or use the buttons to zoom in.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { creditText } from './format'
import { MAX_ZOOM, NO_ZOOM, panBy, zoomAt, ZOOM_STEP, type PhotoZoom, type Size } from './photoZoom'
import type { Photo } from './rules'
import './Pieces.css'

/** A finger that moves less than this many pixels has tapped, not dragged. */
const TAP_SLOP = 8

interface Point {
  x: number
  y: number
}

/**
 * The photo full screen. Two fingers pinch to zoom and one drags the zoomed photo; the buttons do the same for a
 * keyboard or mouse. A tap on the whole photo, the Close button or Escape shuts it.
 */
function OpenPhoto({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const [zoom, setZoom] = useState<PhotoZoom>(NO_ZOOM)
  const area = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  /** Fingers on the photo now, by pointer id, measured from the middle of the area. */
  const fingers = useRef(new Map<number, Point>())
  /** False once this touch has dragged or pinched, so lifting the finger is not taken as a tap. */
  const tapping = useRef(false)

  useEffect(() => {
    close.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function box(): Size {
    const rect = area.current!.getBoundingClientRect()
    return { width: rect.width, height: rect.height }
  }

  function fromMiddle(event: ReactPointerEvent): Point {
    const rect = area.current!.getBoundingClientRect()
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 }
  }

  function down(event: ReactPointerEvent) {
    event.currentTarget.setPointerCapture(event.pointerId)
    tapping.current = fingers.current.size === 0
    fingers.current.set(event.pointerId, fromMiddle(event))
  }

  function move(event: ReactPointerEvent) {
    const before = fingers.current.get(event.pointerId)
    if (!before) return
    const now = fromMiddle(event)
    if (Math.hypot(now.x - before.x, now.y - before.y) === 0) return
    const others = [...fingers.current.entries()].filter(([id]) => id !== event.pointerId).map(([, point]) => point)
    fingers.current.set(event.pointerId, now)
    const size = box()

    if (others.length === 0) {
      if (tapping.current && Math.hypot(now.x - before.x, now.y - before.y) < TAP_SLOP && zoom.scale === 1) return
      tapping.current = false
      setZoom((current) => panBy(current, now.x - before.x, now.y - before.y, size))
      return
    }

    // Two fingers: the gap between them sets the size, and the spot midway between them stays under them.
    tapping.current = false
    const other = others[0]
    const gapBefore = Math.hypot(before.x - other.x, before.y - other.y)
    const gapNow = Math.hypot(now.x - other.x, now.y - other.y)
    if (gapBefore === 0) return
    const midBefore = { x: (before.x + other.x) / 2, y: (before.y + other.y) / 2 }
    const midNow = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }
    setZoom((current) => panBy(zoomAt(current, gapNow / gapBefore, midBefore, size), midNow.x - midBefore.x, midNow.y - midBefore.y, size))
  }

  function up(event: ReactPointerEvent) {
    fingers.current.delete(event.pointerId)
  }

  /** A tap on the whole photo shuts it. The click comes after the finger lifts, so nothing under the photo is tapped by it. */
  function tap() {
    if (tapping.current && zoom.scale === 1) onClose()
  }

  function step(factor: number) {
    setZoom((current) => zoomAt(current, factor, { x: 0, y: 0 }, box()))
  }

  return (
    <div className="pd-open" role="dialog" aria-modal="true" aria-label="The photo, full screen" data-testid="pd-photo-open">
      <div
        ref={area}
        className="pd-open__area"
        data-zoomed={zoom.scale > 1 || undefined}
        data-testid="pd-photo-area"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={tap}
      >
        <img
          className="pd-open__image"
          src={photo.image}
          alt=""
          draggable={false}
          style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}
          data-testid="pd-photo-big"
        />
      </div>
      <p className="pd-open__hint">{zoom.scale > 1 ? 'Drag to look around.' : 'Pinch to zoom in. Tap the photo to close.'}</p>
      <div className="pd-open__bar">
        <button
          type="button"
          className="pd-open__button"
          aria-label="Zoom out"
          aria-disabled={zoom.scale <= 1 || undefined}
          data-testid="pd-photo-zoom-out"
          onClick={() => step(1 / ZOOM_STEP)}
        >
          <span aria-hidden="true">−</span>
        </button>
        <button
          type="button"
          className="pd-open__button"
          aria-label="Zoom in"
          aria-disabled={zoom.scale >= MAX_ZOOM || undefined}
          data-testid="pd-photo-zoom-in"
          onClick={() => step(ZOOM_STEP)}
        >
          <span aria-hidden="true">+</span>
        </button>
        <button ref={close} type="button" className="pd-open__button pd-open__button--close" data-testid="pd-photo-close" onClick={onClose}>
          Close
        </button>
      </div>
      {!photo.creditSpoiler && <p className="pd-open__credit">{creditText(photo)}</p>}
    </div>
  )
}

/** The round's photo, small above the map; tap it to open it full screen, where it can be zoomed. A credit that names the place waits. */
export function RoundPhoto({ photo }: { photo: Photo }) {
  const [big, setBig] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const opener = useRef<HTMLButtonElement>(null)

  function shut() {
    setBig(false)
    opener.current?.focus()
  }

  if (failed) {
    return (
      <div className="pd-tv pd-tv--failed" role="alert">
        <span>The photo didn't load.</span>
        <button
          type="button"
          className="playtest-dev__button"
          data-testid="pd-photo-retry"
          onClick={() => {
            setFailed(false)
            setAttempt((n) => n + 1)
          }}
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <figure className="pd-tv">
      <button
        ref={opener}
        type="button"
        className="pd-tv__button"
        aria-label="Photo. Tap to see it full screen and zoom in"
        aria-expanded={big}
        data-testid="pd-photo"
        onClick={() => setBig(true)}
      >
        <img key={attempt} className="pd-tv__image" src={photo.image} alt="" onError={() => setFailed(true)} />
      </button>
      {!photo.creditSpoiler && <figcaption className="pd-tv__credit">{creditText(photo)}</figcaption>}
      {big && <OpenPhoto photo={photo} onClose={shut} />}
    </figure>
  )
}
