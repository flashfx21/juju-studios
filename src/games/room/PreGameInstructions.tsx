// ABOUTME: A game's instructions on every phone before it starts: the steps and scoring from its How to play page,
// ABOUTME: an "I got it" for each player and who has tapped it so far; the host gets Start game and a way back to the settings.
import { useState, type ComponentType } from 'react'
import type { HowToPlay } from '../types'
import { readersLine, type Reader } from './readersLine'
import './PreGameInstructions.css'

interface PreGameInstructionsProps {
  Title: ComponentType
  words: HowToPlay
  /** The people who read the instructions (everyone but the host), by player id, with their names. */
  readers: readonly Reader[]
  /** Who has tapped "I got it". */
  gotIt: Record<string, true>
  /** This phone's player. */
  me: string
  isHost: boolean
  onGotIt: () => Promise<void>
  onStart: () => void
  onBack: () => Promise<void>
}

export function PreGameInstructions({ Title, words, readers, gotIt, me, isHost, onGotIt, onStart, onBack }: PreGameInstructionsProps) {
  const [problem, setProblem] = useState('')
  const everyone = readers.every((reader) => gotIt[reader.id])
  const mine = gotIt[me] === true

  function save(write: Promise<void>) {
    setProblem('')
    write.catch((error) => {
      console.error('Saving on the instructions failed', error)
      setProblem("That didn't go through. Check you're online and try again.")
    })
  }

  return (
    <div className="pregame" data-testid="pregame-instructions">
      <Title />
      <h2 className="pregame__heading" id="pregame-heading">
        How to play
      </h2>
      {/* The words scroll inside the screen, so a keyboard can reach them too. */}
      <div className="pregame__words" role="region" aria-labelledby="pregame-heading" tabIndex={0} data-testid="pregame-words">
        <p className="pregame__intro">{words.intro}</p>
        <ol className="pregame__list">
          {words.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <h3 className="pregame__subheading">Scoring</h3>
        <ul className="pregame__list">
          {words.scoring.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <p className="room-status pregame__readers" role="status" data-testid="pregame-readers">
        {readersLine(readers, gotIt)}
      </p>
      {isHost ? (
        <>
          <button type="button" className="phone-button" data-testid="pregame-start" onClick={onStart}>
            {everyone ? 'Start game' : 'Start anyway'}
          </button>
          <button type="button" className="phone-link phone-link--quiet" data-testid="pregame-back" onClick={() => save(onBack())}>
            Back to settings
          </button>
        </>
      ) : mine ? (
        <p className="room-status pregame__set" data-testid="pregame-set">
          You're set. Waiting for the host to start.
        </p>
      ) : readers.some((reader) => reader.id === me) ? (
        <button type="button" className="phone-button" data-testid="pregame-got-it" onClick={() => save(onGotIt())}>
          I got it
        </button>
      ) : null}
      {problem && (
        <p className="preview-note" role="alert">
          {problem}
        </p>
      )}
    </div>
  )
}
