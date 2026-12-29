// ABOUTME: Don't Jinx It's instructions: on a room's TV before the game (steps and who's in), and the solo playtest's
// ABOUTME: version with the host's settings (pace, long game) and Start game. The length estimate is the handoff's placeholder math.
import type { Room } from '../../engine/net/rooms'
import { TvHeader } from '../../ui/TvHeader'
import { TvInstructions } from '../room/TvInstructions'
import { howToPlay } from './howToPlay'
import { PACE_NAMES } from '../../engine/pace'
import { PACE_SECONDS, PACES, type DontJinxItSettings, type Pace } from './rules'
import './TvScreen.css'
import './Instructions.css'
import { manifest } from './manifest'

interface HostInstructionsProps {
  playerCount: number
  settings: DontJinxItSettings
  onChange: (settings: DontJinxItSettings) => void
  onStart: () => void
}


/** Rough minutes per turn by pace, from the design handoff. A placeholder until real games are timed. */
const MINUTES_PER_TURN: Record<Pace, number> = { quick: 2, normal: 2.5, relaxed: 3.5 }

function lengthSummary(playerCount: number, settings: DontJinxItSettings): string {
  const turns = playerCount * (settings.longGame ? 2 : 1)
  const minutes = Math.round(turns * MINUTES_PER_TURN[settings.pace])
  return `${playerCount} players · ${turns} turns · about ${minutes} min`
}

export function Instructions({ room }: { room: Room }) {
  return (
    <TvInstructions
      room={room}
      title={manifest.title}
      steps={howToPlay.steps}
      scoring="Correct guess: the guesser gets 2, and every clue that survived gets 1. Table rule: react, but don't say any words."
    />
  )
}

export function HostInstructions({ playerCount, settings, onChange, onStart }: HostInstructionsProps) {
  return (
    <div className="tv-screen dji-tv">
      <TvHeader title={manifest.title} />
      <section className="dji-tv-panel" aria-label="How to play">
        <div className="dji-howto">
          <div className="dji-howto__rules">
            <h2 className="dji-howto__title">{manifest.title}</h2>
            <ol className="dji-howto__steps">
              {howToPlay.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="dji-howto__scoring">Correct guess: guesser +2 · every clue that survived +1</p>
            <p className="dji-howto__rule">Table rule: react, but don't say any words.</p>
          </div>
          <div className="cue-card dji-howto__settings">
            <h3 className="cue-card__label">Game settings · host</h3>
            <div className="dji-howto__group" role="group" aria-labelledby="dji-pace">
              <span className="dji-howto__name" id="dji-pace">
                Pace
              </span>
              <div className="dji-howto__options">
                {PACES.map((pace) => (
                  <button
                    key={pace}
                    type="button"
                    className="dji-howto__option"
                    aria-pressed={settings.pace === pace}
                    data-testid={`dji-pace-${pace}`}
                    onClick={() => onChange({ ...settings, pace })}
                  >
                    {PACE_NAMES[pace]}
                    <span className="dji-howto__option-note">
                      {PACE_SECONDS[pace].write}/{PACE_SECONDS[pace].guess} s
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <label className="dji-howto__check">
              <input
                type="checkbox"
                checked={settings.longGame}
                data-testid="dji-long-game"
                onChange={(event) => onChange({ ...settings, longGame: event.target.checked })}
              />
              Long game: everyone guesses twice
            </label>
            <p className="dji-howto__summary" data-testid="dji-length">
              {lengthSummary(playerCount, settings)}
            </p>
          </div>
        </div>
      </section>
      <footer className="dji-tv-hostbar">
        <span className="dji-tv-hostbar__status">Everyone read it?</span>
        <button type="button" className="dji-tv-button dji-tv-button--primary" data-testid="dji-tv-start" onClick={onStart}>
          Start game
        </button>
      </footer>
    </div>
  )
}
