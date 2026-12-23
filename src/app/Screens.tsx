// ABOUTME: The admin Screens page (#/screens): pick a game and a moment from the menu, and see the real phone or TV screen
// ABOUTME: for it in all three styles side by side, filling the window. Each preview is the sample page in its own frame.
import { useCallback, useRef, useState } from 'react'
import { LINEUP } from '../games/lineup'
import { LOBBY_STYLES } from '../ui/themes/lobbyStyles'
import { SAMPLE_GAMES, SHARED_PIECES, useSamples, type SampleView } from './sampleGames'
import { href } from './useHashRoute'
import { useSampleAccess } from './useSampleAccess'
import './Screens.css'

interface FrameSize {
  id: string
  label: string
  width: number
  height: number
}

const PHONE_SIZES: FrameSize[] = [
  { id: 'tall', label: 'Phone 390 x 844', width: 390, height: 844 },
  { id: 'safari', label: 'iPhone in Safari 390 x 664', width: 390, height: 664 },
  { id: 'small', label: 'Small phone 375 x 548', width: 375, height: 548 },
  { id: 'tablet', label: 'Tablet 768 x 1024', width: 768, height: 1024 },
]

const TV_SIZES: FrameSize[] = [{ id: 'tv', label: 'TV 1280 x 720', width: 1280, height: 720 }]

type Zoom = 'fit' | 'actual'

/** Space around and between previews, and what a preview's caption and border take from the room it is given, in pixels. */
const STAGE_PADDING = 12
const PREVIEW_GAP = 20
const CAPTION_HEIGHT = 30
const FRAME_BORDER = 2
/** The smallest a preview is drawn to fit the window. Below this the window scrolls instead. */
const SMALLEST_FIT = 0.2

interface Box {
  width: number
  height: number
}

/** The size of the element given the returned ref, without its scrollbars, kept current as the window changes. */
function useBoxSize(): [(element: HTMLElement | null) => void, Box | null] {
  const [box, setBox] = useState<Box | null>(null)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((element: HTMLElement | null) => {
    observer.current?.disconnect()
    if (!element) return
    // Measured once straight away, so the first drawing already fits; the observer keeps it current after that.
    const measure = () => setBox({ width: element.clientWidth, height: element.clientHeight })
    measure()
    observer.current = new ResizeObserver(measure)
    observer.current.observe(element)
  }, [])
  return [ref, box]
}

/** How much each preview is shrunk so that `count` of them sit in one row inside the box; the screen inside is still laid out at its full size. */
function fitScale(box: Box | null, size: FrameSize, count: number): number {
  if (!box || count === 0) return 1
  const width = (box.width - STAGE_PADDING * 2 - PREVIEW_GAP * (count - 1)) / count - FRAME_BORDER
  const height = box.height - STAGE_PADDING * 2 - CAPTION_HEIGHT - FRAME_BORDER
  return Math.max(SMALLEST_FIT, Math.min(1, width / size.width, height / size.height))
}

const GAMES = [
  ...LINEUP.filter((game) => game.id in SAMPLE_GAMES).map((game) => ({ id: game.id, label: `${game.number} ${game.title}` })),
  { id: SHARED_PIECES, label: 'Shared pieces' },
]

function Message({ text }: { text: string }) {
  return (
    <main className="screens">
      <h1 className="screens__title">Screens</h1>
      <p role="status">{text}</p>
      <a href={href('home')}>Home</a>
    </main>
  )
}

export function Screens({ gameId, sampleId, view }: { gameId: string; sampleId: string; view: SampleView }) {
  const access = useSampleAccess()
  const game = GAMES.find((g) => g.id === gameId) ?? GAMES[0]
  const samples = useSamples(game?.id ?? '')
  const [sizeIds, setSizeIds] = useState({ phone: PHONE_SIZES[0].id, tv: TV_SIZES[0].id })
  const [zoom, setZoom] = useState<Zoom>('fit')
  const [hidden, setHidden] = useState<string[]>([])
  // Changing this redraws every preview from the sample's first moment.
  const [restarts, setRestarts] = useState(0)
  const menu = useRef<HTMLDivElement>(null)
  const [stageRef, stage] = useBoxSize()

  if (access === 'checking') return <Message text="Loading..." />
  if (access === 'no') return <Message text="The Screens page is for admins." />
  if (!game) return <Message text="No game has sample screens yet." />

  const withView = (samples ?? []).filter((s) => (view === 'tv' ? s.Tv : s.Phone))
  const sample = withView.find((s) => s.id === sampleId) ?? withView[0]
  const position = sample ? withView.indexOf(sample) : -1
  const sizes = view === 'tv' ? TV_SIZES : PHONE_SIZES
  const size = sizes.find((s) => s.id === sizeIds[view]) ?? sizes[0]
  const styles = LOBBY_STYLES.filter((style) => !hidden.includes(style.id))
  const scale = zoom === 'fit' ? fitScale(stage, size, styles.length) : 1
  /** The moment `steps` after this one, going round at either end. */
  const neighbour = (steps: number) => withView[(position + steps + withView.length) % withView.length]

  return (
    <main className="screens screens--previews">
      <header className="screens__bar">
        <a className="screens__chip screens__home" href={href('home')} data-testid="screens-home">
          <span aria-hidden="true">⌂</span> Home
        </a>
        <h1 className="screens__title">Screens</h1>
        <button type="button" className="screens__chip screens__picker" popoverTarget="screens-menu" data-testid="screens-menu-button">
          <span className="screens__picked">
            {game.label}
            {sample ? ` · ${sample.name}` : ''}
          </span>
          <span aria-hidden="true">▾</span>
        </button>
        {sample && withView.length > 1 && (
          <nav className="screens__group" aria-label="Step through moments">
            <a className="screens__chip" href={href('screens', game.id, neighbour(-1).id, view)} aria-label="Previous moment" data-testid="screens-previous">
              <span aria-hidden="true">‹</span>
            </a>
            <span data-testid="screens-position">
              {position + 1} of {withView.length}
            </span>
            <a className="screens__chip" href={href('screens', game.id, neighbour(1).id, view)} aria-label="Next moment" data-testid="screens-next">
              <span aria-hidden="true">›</span>
            </a>
          </nav>
        )}
        <div className="screens__group" role="group" aria-label="Phone or TV">
          {(['phone', 'tv'] as const).map((v) => (
            <a
              key={v}
              className="screens__chip"
              href={href('screens', game.id, sample?.id ?? '-', v)}
              aria-current={v === view ? 'true' : undefined}
              data-testid={`screens-view-${v}`}
            >
              {v === 'tv' ? 'TV' : 'Phone'}
            </a>
          ))}
        </div>
        <button type="button" className="screens__chip" data-testid="screens-restart" onClick={() => setRestarts((count) => count + 1)}>
          Restart
        </button>
        <span className="screens__links">
          <a className="screens__chip" href={href('admin')} data-testid="screens-admin">
            Admin
          </a>
        </span>
      </header>

      <div ref={menu} id="screens-menu" popover="auto" className="screens__menu" data-testid="screens-menu">
        <nav className="screens__column" aria-label="Game">
          <h2 className="screens__heading">Game</h2>
          {GAMES.map((g) => (
            <a
              key={g.id}
              className="screens__sample"
              href={href('screens', g.id, '-', view)}
              aria-current={g.id === game.id ? 'page' : undefined}
              data-testid={`screens-game-${g.id}`}
            >
              {g.label}
            </a>
          ))}
        </nav>

        <nav className="screens__column" aria-label="Moment">
          <h2 className="screens__heading">Moment</h2>
          {samples === null && <p role="status">Loading...</p>}
          {samples !== null && withView.length === 0 && <p>No {view === 'tv' ? 'TV' : 'phone'} samples for this game.</p>}
          {withView.map((s) => (
            <a
              key={s.id}
              className="screens__sample"
              href={href('screens', game.id, s.id, view)}
              aria-current={s.id === sample?.id ? 'page' : undefined}
              data-testid={`screens-sample-${s.id}`}
              onClick={() => menu.current?.hidePopover()}
            >
              {s.name}
            </a>
          ))}
        </nav>

        <div className="screens__column">
          <h2 className="screens__heading">Display</h2>
          {sizes.length > 1 && (
            <label className="screens__field">
              Size
              <select
                value={size.id}
                data-testid="screens-size"
                onChange={(event) => setSizeIds((current) => ({ ...current, [view]: event.target.value }))}
              >
                {sizes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="screens__field">
            Zoom
            <select value={zoom} data-testid="screens-zoom" onChange={(event) => setZoom(event.target.value as Zoom)}>
              <option value="fit">Fit the window</option>
              <option value="actual">Actual size</option>
            </select>
          </label>
          <div className="screens__checks" role="group" aria-label="Styles shown">
            {LOBBY_STYLES.map((style) => (
              <label key={style.id} className="screens__field">
                <input
                  type="checkbox"
                  checked={!hidden.includes(style.id)}
                  data-testid={`screens-style-${style.id}`}
                  onChange={(event) =>
                    setHidden((current) => (event.target.checked ? current.filter((id) => id !== style.id) : [...current, style.id]))
                  }
                />
                {style.label}
              </label>
            ))}
          </div>
          <p className="screens__intro">Real game screens at made-up moments. Buttons inside a preview play on with the real rules.</p>
        </div>
      </div>

      <div ref={stageRef} className="screens__stage" data-zoom={zoom} style={{ padding: STAGE_PADDING, gap: PREVIEW_GAP }}>
        {samples === null && <p role="status">Loading...</p>}
        {samples !== null && !sample && <p>No {view === 'tv' ? 'TV' : 'phone'} samples for this game.</p>}
        {sample &&
          styles.map((style) => {
            const address = `${window.location.pathname}${href('sample', game.id, sample.id, view, style.id)}`
            return (
              <figure key={style.id} className="screens__preview" style={{ width: size.width * scale + FRAME_BORDER }}>
                <figcaption style={{ height: CAPTION_HEIGHT }}>
                  {style.label}
                  {scale < 1 ? ` · ${Math.round(scale * 100)}%` : ''} ·{' '}
                  <a href={address} target="_blank" rel="noreferrer">
                    Open alone
                  </a>
                </figcaption>
                <div className="screens__frame" style={{ width: size.width * scale, height: size.height * scale }}>
                  <iframe
                    key={`${game.id}-${sample.id}-${view}-${restarts}`}
                    title={`${sample.name}, ${style.label}`}
                    src={address}
                    width={size.width}
                    height={size.height}
                    style={{ transform: `scale(${scale})` }}
                    data-testid={`screens-frame-${style.id}`}
                  />
                </div>
              </figure>
            )
          })}
      </div>
    </main>
  )
}
