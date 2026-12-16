// ABOUTME: Keeps a TV list or table inside the height it is given: when the content is taller (ten players, long names),
// ABOUTME: the whole block is drawn smaller until it fits, so nobody's row is ever cut off. At its usual size it changes nothing.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import './FitHeight.css'

/** The smallest the content is drawn. Below this it would be unreadable from a couch, so it clips instead. */
const SMALLEST = 0.5

interface FitHeightProps {
  /** The box's height, which never comes from its content: all of its parent ('fill'), or what is left of a column after the things above it ('rest'). */
  size: 'fill' | 'rest'
  /** Where the content sits when it is shorter than the box. */
  align?: 'start' | 'center'
  children: ReactNode
}

export function FitHeight({ size, align = 'start', children }: FitHeightProps) {
  const box = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)

  useLayoutEffect(() => {
    const boxNode = box.current
    const contentNode = content.current
    if (!boxNode || !contentNode) return
    function measure() {
      // Both measured the same way, so the TV stage's own scaling cancels out.
      const room = boxNode!.getBoundingClientRect().height
      const drawn = contentNode!.getBoundingClientRect().height
      if (room === 0 || drawn === 0) return
      setZoom((current) => {
        const next = Math.max(SMALLEST, Math.min(1, (current * room) / drawn))
        // Small changes are ignored, so a row that rewraps at the new size can't set off an endless back and forth.
        return Math.abs(next - current) < 0.01 ? current : next
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(boxNode)
    observer.observe(contentNode)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={box} className="fit-height" data-size={size} data-align={align}>
      <div ref={content} className="fit-height__content" style={{ zoom }}>
        {children}
      </div>
    </div>
  )
}
