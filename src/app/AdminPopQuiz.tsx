// ABOUTME: Pop Quiz's page in Admin (Games, Pop Quiz): its on/off switch, and the list where one or more quizzes are made active,
// ABOUTME: the made-up practice quiz among them. A quiz that can't be played can't be made active; answers are never shown here.
import { useEffect, useState } from 'react'
import practiceQuiz from '../../packs/pop-quiz/sample.json'
import { deleteQuiz, saveQuiz, setPopQuizSwitch, watchQuizzes } from '../engine/net/popQuiz'
import { checkQuiz, type QuizCheck } from '../games/pop-quiz/checkQuiz'
import { manifest } from '../games/pop-quiz/manifest'
import { ConfirmButton } from '../ui/ConfirmButton'
import { usePopQuizSwitch } from './useClosedGames'

/** The made-up practice quiz's id. */
const PRACTICE_ID = practiceQuiz.id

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

/** Pop Quiz's on/off switch. It can't be turned on until a quiz is active. */
export function PopQuizSwitchButton({ run }: { run: Run }) {
  const settings = usePopQuizSwitch()
  if (settings === null) return null
  const { on, active } = settings
  const stuck = !on && active.length === 0
  return (
    <button
      type="button"
      className="admin-switch"
      aria-pressed={on}
      aria-disabled={stuck ? true : undefined}
      aria-label={`${manifest.title}: ${on ? 'on, tap to turn off' : stuck ? 'off, make a quiz active first' : 'off, tap to turn on'}`}
      data-testid="pq-switch"
      onClick={() => {
        if (stuck) return
        void run(() => setPopQuizSwitch({ on: !on, active }), "The switch didn't change")
      }}
    >
      {on ? 'On' : 'Off'}
    </button>
  )
}

export function PopQuizPanel({ run }: { run: Run }) {
  const settings = usePopQuizSwitch()
  const [saved, setSaved] = useState<Record<string, string> | null>(null)

  useEffect(() => watchQuizzes(setSaved, (error) => console.error('Reading the quizzes failed', error)), [])

  if (settings === null || saved === null) return <p className="cue-card__text">Loading...</p>
  const { on, active } = settings
  // The practice quiz is always in the list: it is saved the first time it is made active.
  const quizzes: Record<string, string> = PRACTICE_ID in saved ? saved : { ...saved, [PRACTICE_ID]: JSON.stringify(practiceQuiz) }
  const ids = Object.keys(quizzes).sort((x, y) => Number(x === PRACTICE_ID) - Number(y === PRACTICE_ID) || x.localeCompare(y))
  const activeTitles = active.map((id) => (id in quizzes ? titleOf(quizzes[id], id) : id))
  const noneActive = activeTitles.length === 0

  /** Makes a quiz active or not. Taking the last active quiz away also switches the game off, since it would have nothing to play. */
  async function setActive(id: string, makeActive: boolean) {
    const next = makeActive ? [...active, id] : active.filter((other) => other !== id)
    await run(async () => {
      if (makeActive && !(id in saved!)) await saveQuiz(id, practiceQuiz)
      await setPopQuizSwitch({ on: on && next.length > 0, active: next })
    }, "The quiz didn't change")
  }

  return (
    <>
      <section className="admin-section" aria-labelledby="pq-saved-heading">
        <h2 className="cue-card__label admin-section__heading" id="pq-saved-heading">
          Quizzes
        </h2>
        <p className="cue-card__text" role="status" data-testid="pq-switch-status">
          {noneActive ? `Make a quiz active to turn ${manifest.title} on.` : activeTitles.length > 1 ? 'The host picks one of the active quizzes in the room.' : ''}
        </p>
        <ul className="admin-list" aria-label="Quizzes" data-testid="pq-saved">
          {ids.map((id) => {
            const check = readSaved(quizzes[id])
            const title = titleOf(quizzes[id], id)
            const isActive = active.includes(id)
            const isPractice = id === PRACTICE_ID
            return (
              <li key={id} className="admin-list__row" data-testid={`pq-saved-${id}`}>
                <span className="admin-list__main">
                  {title}
                  {isPractice ? ' · practice' : ''}
                </span>
                <span className="admin-list__detail">
                  {id} · {check.ok ? countsText(check) : `Can't be played: ${check.errors[0]}`}
                </span>
                <span className="admin-player__actions">
                  <button
                    type="button"
                    className="admin-switch"
                    aria-pressed={isActive}
                    aria-disabled={!isActive && !check.ok ? true : undefined}
                    aria-label={`${title}: ${isActive ? 'active, tap to make it not active' : 'not active, tap to make it active'}`}
                    data-testid={`pq-active-${id}`}
                    onClick={() => {
                      if (!isActive && !check.ok) return
                      void setActive(id, !isActive)
                    }}
                  >
                    {isActive ? 'Active' : 'Not active'}
                  </button>
                  {!isActive && id in saved && (
                    <ConfirmButton
                      label="Delete"
                      confirmLabel="Tap again to delete"
                      className="admin-button"
                      testId={`pq-delete-${id}`}
                      onConfirm={() => void run(() => deleteQuiz(id), "The quiz wasn't deleted")}
                    />
                  )}
                </span>
              </li>
            )
          })}
        </ul>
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
