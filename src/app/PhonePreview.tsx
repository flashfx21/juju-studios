// ABOUTME: The site at phone size on a desktop screen: add ?phone to the address and the whole site runs inside a phone-sized frame.
// ABOUTME: The frame is a real small window to the site inside it, so phone layouts, heights and the phone-or-TV choice behave as on a phone.
import { useEffect, useState } from 'react'
import './PhonePreview.css'

/** Whose eyes the framed site is seen through. */
const VIEWS = [
  { id: 'me', name: 'As me' },
  { id: 'host', name: 'As a host (no admin)' },
  { id: 'player', name: 'As a player' },
]

/** Looks for the home screen's menu buttons, to compare. */
const MENUS = [
  { id: '', name: 'Menu now' },
  { id: 'a', name: 'Option A' },
  { id: 'b', name: 'Option B' },
]

/** The address of the site inside the frame: the ordinary site, told whose view and which menu look to show. */
function framed(view: string, menu: string, hash: string): string {
  const query = [view === 'me' ? '' : `as-${view}`, menu === '' ? '' : `menu=${menu}`].filter(Boolean).join('&')
  return `${window.location.pathname}${query ? '?' + query : ''}${hash}`
}

/** The preview's own choices as they sit in its address. */
function chosen(name: string, among: { id: string }[]): string {
  const value = new URLSearchParams(window.location.search).get(name) ?? ''
  return among.some((one) => one.id === value) ? value : among[0].id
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
  const [view, setView] = useState(() => chosen('view', VIEWS))
  const [menu, setMenu] = useState(() => chosen('menu', MENUS))
  /** Where the framed site opens: this address without ?phone. It changes only with the view or menu, so moving around inside never reloads the frame. */
  const [start, setStart] = useState(() => framed(view, menu, window.location.hash))

  function show(nextView: string, nextMenu: string) {
    setView(nextView)
    setMenu(nextMenu)
    setInside(null)
    setStart(framed(nextView, nextMenu, page))
  }

  // The address bar follows the page inside the frame, so a reload or a copied link comes back to the same place.
  useEffect(() => {
    if (!inside) return
    const follow = () => {
      setPage(inside.location.hash || '#/')
      window.history.replaceState(null, '', `${window.location.pathname}?phone=${size.id}${view === 'me' ? '' : '&view=' + view}${menu === '' ? '' : '&menu=' + menu}${inside.location.hash}`)
    }
    follow()
    inside.addEventListener('hashchange', follow)
    return () => inside.removeEventListener('hashchange', follow)
  }, [inside, size, view, menu])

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
          {VIEWS.map((one) => (
            <button key={one.id} type="button" aria-pressed={one.id === view} data-testid={`preview-as-${one.id}`} onClick={() => show(one.id, menu)}>
              {one.name}
            </button>
          ))}
        </div>
        <div className="phone-preview__sizes" role="group" aria-label="Home menu look">
          {MENUS.map((one) => (
            <button key={one.id} type="button" aria-pressed={one.id === menu} data-testid={`preview-menu-${one.id || 'now'}`} onClick={() => show(view, one.id)}>
              {one.name}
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
