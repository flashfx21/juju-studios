// ABOUTME: The site at phone size on a desktop screen: add ?phone to the address and the whole site runs inside a phone-sized frame.
// ABOUTME: The frame is a real small window to the site inside it, so phone layouts, heights and the phone-or-TV choice behave as on a phone.
import { useEffect, useState } from 'react'
import './PhonePreview.css'

/** Phone screens to try, as the browser sees them (toolbars taken off the height). */
const SIZES = [
  { id: '390x844', name: 'Tall phone', width: 390, height: 844 },
  { id: '390x664', name: 'Phone with toolbars', width: 390, height: 664 },
  { id: '375x600', name: 'Small phone', width: 375, height: 600 },
  { id: '360x560', name: 'Smallest phone', width: 360, height: 560 },
]

export function PhonePreview() {
  const [size, setSize] = useState(() => SIZES.find((s) => s.id === new URLSearchParams(window.location.search).get('phone')) ?? SIZES[0])
  const [page, setPage] = useState(window.location.hash || '#/')
  /** The site's own window inside the frame, once it has loaded. */
  const [inside, setInside] = useState<Window | null>(null)
  /** Where the framed site opens: this address without ?phone. Fixed, so moving around inside never reloads the frame. */
  const [start] = useState(() => window.location.pathname + window.location.hash)

  // The address bar follows the page inside the frame, so a reload or a copied link comes back to the same place.
  useEffect(() => {
    if (!inside) return
    const follow = () => {
      setPage(inside.location.hash || '#/')
      window.history.replaceState(null, '', `${window.location.pathname}?phone=${size.id}${inside.location.hash}`)
    }
    follow()
    inside.addEventListener('hashchange', follow)
    return () => inside.removeEventListener('hashchange', follow)
  }, [inside, size])

  return (
    <div className="phone-preview">
      <header className="phone-preview__bar">
        <h1 className="phone-preview__title">Phone preview</h1>
        <div className="phone-preview__sizes" role="group" aria-label="Phone size">
          {SIZES.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === size.id} data-testid={`preview-size-${s.id}`} onClick={() => setSize(s)}>
              {s.name} <span className="phone-preview__dims">{s.id}</span>
            </button>
          ))}
        </div>
        <p className="phone-preview__page" data-testid="preview-page">
          {page}
        </p>
        <a className="phone-preview__leave" href={window.location.pathname + page} data-testid="preview-leave">
          Leave preview
        </a>
      </header>
      <div className="phone-preview__stage">
        <iframe
          onLoad={(event) => setInside(event.currentTarget.contentWindow)}
          className="phone-preview__frame"
          title={`The site at ${size.id}`}
          src={start}
          style={{ width: size.width, height: size.height }}
          data-testid="preview-frame"
        />
      </div>
    </div>
  )
}
