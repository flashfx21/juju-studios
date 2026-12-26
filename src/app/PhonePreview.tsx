// ABOUTME: The site at phone size on a desktop screen: add ?phone to the address and the whole site runs inside a phone-sized frame.
// ABOUTME: The frame is a real small window to the site inside it, so phone layouts, heights and the phone-or-TV choice behave as on a phone.
import { useEffect, useState } from 'react'
import './PhonePreview.css'

/** The address of the site inside the frame: the ordinary site, with ?as-player when it is seen as a player. */
function framed(asPlayer: boolean, hash: string): string {
  return `${window.location.pathname}${asPlayer ? '?as-player' : ''}${hash}`
}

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
  /** Whose eyes the framed site is seen through: your own, or a player's with no admin rights. */
  const [asPlayer, setAsPlayer] = useState(() => new URLSearchParams(window.location.search).get('view') === 'player')
  /** Where the framed site opens: this address without ?phone. It changes only with the view, so moving around inside never reloads the frame. */
  const [start, setStart] = useState(() => framed(asPlayer, window.location.hash))

  function showAs(player: boolean) {
    setAsPlayer(player)
    setInside(null)
    setStart(framed(player, page))
  }

  // The address bar follows the page inside the frame, so a reload or a copied link comes back to the same place.
  useEffect(() => {
    if (!inside) return
    const follow = () => {
      setPage(inside.location.hash || '#/')
      window.history.replaceState(null, '', `${window.location.pathname}?phone=${size.id}${asPlayer ? '&view=player' : ''}${inside.location.hash}`)
    }
    follow()
    inside.addEventListener('hashchange', follow)
    return () => inside.removeEventListener('hashchange', follow)
  }, [inside, size, asPlayer])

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
        <div className="phone-preview__sizes" role="group" aria-label="See the site as">
          <button type="button" aria-pressed={!asPlayer} data-testid="preview-as-me" onClick={() => showAs(false)}>
            As me
          </button>
          <button type="button" aria-pressed={asPlayer} data-testid="preview-as-player" onClick={() => showAs(true)}>
            As a player (no admin)
          </button>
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
