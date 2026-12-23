// ABOUTME: The admin page's Pop Quiz tab: switch the game on or off, choose which saved quiz is live, and add a quiz by
// ABOUTME: pasting or choosing its file. Every quiz is checked before it can be saved; answers are never shown here.
import { useEffect, useState } from 'react'
import practiceQuiz from '../../packs/pop-quiz/sample.json'
import { deleteQuiz, saveQuiz, setPopQuizSwitch, watchQuizzes } from '../engine/net/popQuiz'
import { checkQuiz, quizzesIn, type QuizCheck } from '../games/pop-quiz/checkQuiz'
import { ConfirmButton } from '../ui/ConfirmButton'
import { usePopQuizSwitch } from './useClosedGames'

/** Runs an admin change; true when it saved. A failure shows at the top of the page. */
type Run = (action: () => Promise<void>, failure: string) => Promise<boolean>

function countsText(check: QuizCheck & { ok: true }): string {
  const { questions, tiebreakers } = check.quiz
  return `${questions.length} ${questions.length === 1 ? 'question' : 'questions'} · ${tiebreakers.length} ${tiebreakers.length === 1 ? 'tiebreaker' : 'tiebreakers'}`
}

/** A saved quiz read back from its stored text. */
function readSaved(text: string): QuizCheck {
  try {
    return checkQuiz(JSON.parse(text))
  } catch {
    return { ok: false, errors: ["This saved quiz can't be read."] }
  }
}

/** Every quiz in the pasted text, checked; or why the text can't be read at all. */
function checkPasted(text: string): { checks: QuizCheck[] } | { problem: string } {
  if (text.trim() === '') return { problem: 'Paste a quiz file first, or choose one.' }
  try {
    return { checks: quizzesIn(JSON.parse(text)).map(checkQuiz) }
  } catch {
    return { problem: "That isn't a quiz file: it couldn't be read as JSON. Check nothing was cut off when you copied it." }
  }
}

export function PopQuizPanel({ run }: { run: Run }) {
  const settings = usePopQuizSwitch()
  const [saved, setSaved] = useState<Record<string, string> | null>(null)
  const [pasted, setPasted] = useState('')
  const [checked, setChecked] = useState<ReturnType<typeof checkPasted> | null>(null)
  const [justSaved, setJustSaved] = useState<string[]>([])

  useEffect(() => watchQuizzes(setSaved, (error) => console.error('Reading the quizzes failed', error)), [])

  async function save(id: string, quiz: unknown) {
    if (await run(() => saveQuiz(id, quiz), "The quiz wasn't saved")) setJustSaved((ids) => [...ids, id])
  }

  if (settings === null || saved === null) return <p className="cue-card__text">Loading...</p>
  const { on, live } = settings
  const ids = Object.keys(saved).sort()
  const liveTitle = live !== null && live in saved ? titleOf(saved[live], live) : null

  return (
    <>
      <section className="admin-section" aria-labelledby="pq-switch-heading">
        <h2 className="cue-card__label admin-section__heading" id="pq-switch-heading">
          The switch
        </h2>
        <p className="cue-card__text" role="status" data-testid="pq-switch-status">
          {on ? `Pop Quiz is ON. Everyone can see it. Live quiz: ${liveTitle ?? 'none'}.` : 'Pop Quiz is OFF. Only admins can see any sign of it.'}
        </p>
        <button
          type="button"
          className="admin-player__button"
          aria-pressed={on}
          aria-disabled={!on && live === null ? true : undefined}
          data-testid="pq-switch"
          onClick={() => {
            if (!on && live === null) return
            void run(() => setPopQuizSwitch({ on: !on, live }), "The switch didn't change")
          }}
        >
          {on ? 'On: tap to turn off' : 'Off: tap to turn on'}
        </button>
        {!on && live === null && <p className="cue-card__text">Make a quiz live before turning it on.</p>}
        <p className="cue-card__text">Turning it off doesn't stop a game that is already running. A running game keeps the quiz it started with.</p>
      </section>

      <section className="admin-section" aria-labelledby="pq-saved-heading">
        <h2 className="cue-card__label admin-section__heading" id="pq-saved-heading">
          Saved quizzes
        </h2>
        {ids.length === 0 ? (
          <p className="cue-card__text">No quizzes saved yet. Add one below.</p>
        ) : (
          <ul className="admin-list" aria-label="Saved quizzes" data-testid="pq-saved">
            {ids.map((id) => {
              const check = readSaved(saved[id])
              const isLive = id === live
              return (
                <li key={id} className="admin-list__row" data-testid={`pq-saved-${id}`}>
                  <span className="admin-list__main">
                    {titleOf(saved[id], id)}
                    {isLive ? ' · LIVE' : ''}
                  </span>
                  <span className="admin-list__detail">
                    {id} · {check.ok ? countsText(check) : `Can't be played: ${check.errors[0]}`}
                  </span>
                  <span className="admin-player__actions">
                    <button
                      type="button"
                      className="admin-player__button"
                      aria-pressed={isLive}
                      aria-disabled={isLive || !check.ok ? true : undefined}
                      data-testid={`pq-live-${id}`}
                      onClick={() => {
                        if (isLive || !check.ok) return
                        void run(() => setPopQuizSwitch({ on, live: id }), "The live quiz didn't change")
                      }}
                    >
                      {isLive ? 'Live' : 'Make live'}
                    </button>
                    {!isLive && (
                      <ConfirmButton
                        label="Delete"
                        confirmLabel="Tap again to delete"
                        className="admin-player__button"
                        testId={`pq-delete-${id}`}
                        onConfirm={() => void run(() => deleteQuiz(id), "The quiz wasn't deleted")}
                      />
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="admin-section" aria-labelledby="pq-add-heading">
        <h2 className="cue-card__label admin-section__heading" id="pq-add-heading">
          Add a quiz
        </h2>
        <p className="cue-card__text">For a rehearsal in a room, load the made-up practice quiz, save it and make it live. Put the real quiz back live before the party.</p>
        <button
          type="button"
          className="admin-player__button"
          data-testid="pq-load-practice"
          onClick={() => {
            const text = JSON.stringify(practiceQuiz)
            setPasted(text)
            setChecked(checkPasted(text))
            setJustSaved([])
          }}
        >
          Load the practice quiz
        </button>
        <label className="cue-card__text" htmlFor="pq-file">
          Choose a quiz file
        </label>
        <input
          id="pq-file"
          type="file"
          accept=".json,application/json"
          data-testid="pq-file"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (!file) return
            void file.text().then((text) => {
              setPasted(text)
              setChecked(checkPasted(text))
              setJustSaved([])
            })
          }}
        />
        <label className="cue-card__text" htmlFor="pq-paste">
          Or paste it here
        </label>
        <textarea
          id="pq-paste"
          className="admin-quiz__paste"
          rows={5}
          spellCheck={false}
          autoComplete="off"
          value={pasted}
          data-testid="pq-paste"
          onChange={(event) => {
            setPasted(event.target.value)
            setChecked(null)
          }}
        />
        <button
          type="button"
          className="phone-button phone-button--secondary"
          data-testid="pq-check"
          onClick={() => {
            setChecked(checkPasted(pasted))
            setJustSaved([])
          }}
        >
          Check
        </button>
        <div role="status" data-testid="pq-check-result">
          {checked && 'problem' in checked && <p className="preview-note">{checked.problem}</p>}
          {checked && 'checks' in checked && (
            <ul className="admin-list" aria-label="Quizzes found">
              {checked.checks.map((check, i) =>
                check.ok ? (
                  <li key={check.quiz.id} className="admin-list__row" data-testid={`pq-found-${check.quiz.id}`}>
                    <span className="admin-list__main">{check.quiz.title}</span>
                    <span className="admin-list__detail">
                      {check.quiz.id} · {countsText(check)} · ready to save
                    </span>
                    {check.warnings.map((warning) => (
                      <span key={warning} className="admin-list__detail">
                        Worth a look: {warning}
                      </span>
                    ))}
                    {justSaved.includes(check.quiz.id) ? (
                      <span className="admin-list__detail" data-testid={`pq-saved-note-${check.quiz.id}`}>
                        Saved.
                      </span>
                    ) : check.quiz.id in saved ? (
                      <ConfirmButton
                        label="Replace the saved quiz"
                        confirmLabel="Tap again to replace"
                        className="admin-player__button"
                        testId={`pq-save-${check.quiz.id}`}
                        onConfirm={() => void save(check.quiz.id, check.quiz)}
                      />
                    ) : (
                      <button
                        type="button"
                        className="admin-player__button"
                        data-testid={`pq-save-${check.quiz.id}`}
                        onClick={() => void save(check.quiz.id, check.quiz)}
                      >
                        Save this quiz
                      </button>
                    )}
                  </li>
                ) : (
                  <li key={i} className="admin-list__row" data-testid={`pq-refused-${i}`}>
                    <span className="admin-list__main">Quiz {i + 1} can't be saved</span>
                    {check.errors.map((error) => (
                      <span key={error} className="admin-list__detail">
                        {error}
                      </span>
                    ))}
                  </li>
                ),
              )}
            </ul>
          )}
        </div>
      </section>
    </>
  )
}

/** A saved quiz's title, or its id when the stored text can't be read. */
function titleOf(text: string, id: string): string {
  try {
    const title = (JSON.parse(text) as { title?: unknown }).title
    return typeof title === 'string' && title !== '' ? title : id
  } catch {
    return id
  }
}
