// ABOUTME: The admin Screens page (#/screens): pick a game and a moment, and see the real phone or TV screen for it
// ABOUTME: in all three styles side by side, without playing a game. Each preview is the sample page in its own frame.
import { useState } from 'react'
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
  /** How much the preview is shrunk on the page; the screen inside is still laid out at its full size. */
  scale: number
}

const PHONE_SIZES: FrameSize[] = [
  { id: 'tall', label: 'Phone 390 x 844', width: 390, height: 844, scale: 1 },
  { id: 'safari', label: 'iPhone in Safari 390 x 664', width: 390, height: 664, scale: 1 },
  { id: 'small', label: 'Small phone 375 x 548', width: 375, height: 548, scale: 1 },
  { id: 'tablet', label: 'Tablet 768 x 1024', width: 768, height: 1024, scale: 0.6 },
]

const TV_SIZES: FrameSize[] = [
  { id: 'half', label: 'TV at half size', width: 1280, height: 720, scale: 0.5 },
  { id: 'full', label: 'TV at full size', width: 1280, height: 720, scale: 1 },
]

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
  const [hidden, setHidden] = useState<string[]>([])
  // Changing this redraws every preview from the sample's first moment.
  const [restarts, setRestarts] = useState(0)

  if (access === 'checking') return <Message text="Loading..." />
  if (access === 'no') return <Message text="The Screens page is for admins." />
  if (!game) return <Message text="No game has sample screens yet." />

  const withView = (samples ?? []).filter((s) => (view === 'tv' ? s.Tv : s.Phone))
  const sample = withView.find((s) => s.id === sampleId) ?? withView[0]
  const sizes = view === 'tv' ? TV_SIZES : PHONE_SIZES
  const size = sizes.find((s) => s.id === sizeIds[view]) ?? sizes[0]
  const styles = LOBBY_STYLES.filter((style) => !hidden.includes(style.id))

  return (
    <main className="screens">
      <header className="screens__header">
        <h1 className="screens__title">Screens</h1>
        <p className="screens__intro">Real game screens at made-up moments. Buttons inside a preview play on with the real rules.</p>
        <a href={href('admin')} data-testid="screens-admin">
          Admin
        </a>
        <a href={href('home')} data-testid="screens-home">
          Home
        </a>
      </header>

      <nav className="screens__row" aria-label="Game">
        {GAMES.map((g) => (
          <a
            key={g.id}
            className="screens__chip"
            href={href('screens', g.id)}
            aria-current={g.id === game.id ? 'page' : undefined}
            data-testid={`screens-game-${g.id}`}
          >
            {g.label}
          </a>
        ))}
      </nav>

      <div className="screens__row">
        <div className="screens__row" role="group" aria-label="Phone or TV">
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
        <div className="screens__row" role="group" aria-label="Styles shown">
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
        <button type="button" className="screens__chip" data-testid="screens-restart" onClick={() => setRestarts((count) => count + 1)}>
          Restart previews
        </button>
      </div>

      <div className="screens__body">
        <nav className="screens__samples" aria-label="Moment">
          {samples === null && <p role="status">Loading...</p>}
          {samples !== null && withView.length === 0 && <p>No {view === 'tv' ? 'TV' : 'phone'} samples for this game.</p>}
          {withView.map((s) => (
            <a
              key={s.id}
              className="screens__sample"
              href={href('screens', game.id, s.id, view)}
              aria-current={s.id === sample?.id ? 'page' : undefined}
              data-testid={`screens-sample-${s.id}`}
            >
              {s.name}
            </a>
          ))}
        </nav>

        {sample && (
          <div className="screens__previews">
            {styles.map((style) => {
              const address = `${window.location.pathname}${href('sample', game.id, sample.id, view, style.id)}`
              return (
                <figure key={style.id} className="screens__preview">
                  <figcaption>
                    {style.label} ·{' '}
                    <a href={address} target="_blank" rel="noreferrer">
                      Open alone
                    </a>
                  </figcaption>
                  <div className="screens__frame" style={{ width: size.width * size.scale, height: size.height * size.scale }}>
                    <iframe
                      key={`${game.id}-${sample.id}-${view}-${restarts}`}
                      title={`${sample.name}, ${style.label}`}
                      src={address}
                      width={size.width}
                      height={size.height}
                      style={{ transform: `scale(${size.scale})` }}
                      data-testid={`screens-frame-${style.id}`}
                    />
                  </div>
                </figure>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
