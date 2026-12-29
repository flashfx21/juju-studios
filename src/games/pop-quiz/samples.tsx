// ABOUTME: Pop Quiz's sample screens for the admin Screens page: the made-up sample quiz played by the real rules and
// ABOUTME: stopped at each moment worth checking, as a player's phone, the host's phone and the TV.
import { useState, type ComponentType } from 'react'
import sample from '../../../packs/pop-quiz/sample.json'
import { SAMPLE_ME, SAMPLE_NAMES, sampleContext, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { TvFrame } from '../room/TvFrame'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId } from '../types'
import type { Quiz } from './checkQuiz'
import { PhoneScreen } from './PhoneScreen'
import { privateView, publicView } from './roomViews'
import { rules, type PopQuizInput, type PopQuizState, type TiebreakerCount } from './rules'
import { TvScreen } from './TvScreen'
import { popQuizLabel, popQuizStatus } from './tvText'
import { manifest } from './manifest'

const QUIZ = sample as Quiz
/** Juju (the sample "me") hosts, so the other six play. */
const PLAYERS = samplePlayerIds().filter((id) => id !== SAMPLE_ME)
/** The player whose phone the player samples show. */
const ME = PLAYERS[0]
/** Seconds on the clock in the samples where the quiz is open. */
const SECONDS_LEFT = 205
const LOW_SECONDS = 25

/** Who gets each question right, in quiz order. It leaves the first three players level on top. */
const RIGHT: PlayerId[][] = [
  [ME, PLAYERS[1], PLAYERS[2], PLAYERS[3]],
  [PLAYERS[1], PLAYERS[2]],
  [PLAYERS[1], PLAYERS[2], PLAYERS[3]],
  [ME, PLAYERS[1], PLAYERS[3]],
  [ME, PLAYERS[2], PLAYERS[4]],
  [ME, PLAYERS[4], PLAYERS[5]],
]
/** Questions a player never answers: the player on screen skips question 3, and one other skips question 2. */
const SKIPPED: Record<PlayerId, number[]> = { [ME]: [2], [PLAYERS[5]]: [1] }
/** How far off each tied player's guess is, per tiebreaker. The first leaves two level, an equal distance over and under. */
const GUESS_OFFSETS: Record<PlayerId, number>[] = [
  { [ME]: -6, [PLAYERS[1]]: 6, [PLAYERS[2]]: 40, [PLAYERS[3]]: 100, [PLAYERS[4]]: -75 },
  { [ME]: 2, [PLAYERS[1]]: -11, [PLAYERS[2]]: 1, [PLAYERS[3]]: 30 },
]

const tick = (state: PopQuizState) => rules.onTimer(state, sampleContext())
const act = (state: PopQuizState, player: PlayerId, input: PopQuizInput) => rules.onInput(state, player, input, sampleContext())

/** The player answers the first \`count\` questions of their own order, right or wrong as the tables above say. */
function answer(state: PopQuizState, player: PlayerId, count = state.quiz.questions.length, right = RIGHT): PopQuizState {
  let next = state
  const answering = state.orders[player].filter((question) => !SKIPPED[player]?.includes(question))
  for (const question of answering.slice(0, count)) {
    const { answerIndex } = state.quiz.questions[question]
    const option = right[question].includes(player) ? answerIndex : (answerIndex + 1 + (PLAYERS.indexOf(player) % 3)) % 4
    next = act(next, player, { type: 'pick', question, option })
  }
  return next
}

/** The player finishes: every answer, a guess for each tiebreaker they have one for, and Submit. */
function finish(state: PopQuizState, player: PlayerId, right = RIGHT): PopQuizState {
  let next = answer(state, player, undefined, right)
  for (let tiebreaker = 0; tiebreaker < state.tiebreakerCount; tiebreaker++) {
    const offset = GUESS_OFFSETS[tiebreaker][player]
    if (offset !== undefined) next = act(next, player, { type: 'guess', tiebreaker, value: state.quiz.tiebreakers[tiebreaker].answer + offset })
  }
  return act(next, player, { type: 'submit' })
}

/** The whole quiz taken by everyone, in the order given, which is the order they submit in. */
function taken(tiebreakers: TiebreakerCount, order: readonly PlayerId[], right = RIGHT): PopQuizState {
  const open = tick(rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ, tiebreakers }, sampleContext()))
  return order.reduce((state, player) => finish(state, player, right), open)
}

/** One game of the sample quiz, stopped at each moment the samples show. */
function moments() {
  const title = rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ, tiebreakers: 2 }, sampleContext())
  const open = tick(title)
  // Part way: one player has submitted, the others are at different places.
  let some = finish(open, PLAYERS[1])
  some = answer(answer(answer(some, PLAYERS[2], 4), PLAYERS[3], 2), ME, 3)
  const submitted = finish(some, ME)
  // Everyone submits, so the host's walk-through starts.
  const asked = taken(2, [PLAYERS[1], ME, PLAYERS[2], PLAYERS[3], PLAYERS[4], PLAYERS[5]])
  const rightReveal = tick(asked)
  const wrongReveal = tick(tick(rightReveal))
  const missedReveal = tick(tick(wrongReveal))
  // Question 4 has a host note.
  const noted = tick(missedReveal)
  let lastReveal = tick(noted)
  while (lastReveal.reviewIndex < QUIZ.questions.length - 1 || !lastReveal.revealed) lastReveal = tick(lastReveal)
  const stillLevel = tick(lastReveal)
  const settled = tick(stillLevel)
  const final = tick(settled)
  // One tiebreaker only: the same two stay level, and whoever submitted first takes it.
  let bySubmit = taken(1, [PLAYERS[1], ME, PLAYERS[2], PLAYERS[3], PLAYERS[4], PLAYERS[5]])
  while (bySubmit.phase === 'review') bySubmit = tick(bySubmit)
  // The same quiz with the player on screen also right on question 2, so nobody is level on top.
  let clearWinner = taken(
    1,
    PLAYERS,
    RIGHT.map((players, i) => (i === 1 ? [ME, ...players] : players)),
  )
  while (clearWinner.phase !== 'over') clearWinner = tick(clearWinner)
  return {
    title,
    open,
    some,
    submitted,
    asked,
    rightReveal,
    wrongReveal,
    missedReveal,
    noted,
    lastReveal,
    stillLevel,
    settled,
    final,
    bySubmit,
    clearWinner,
  }
}

function phone(start: PopQuizState, who: PlayerId, secondsLeft: number): ComponentType {
  return function Phone() {
    const [state, setState] = useState(start)
    return (
      <PhoneScreen
        view={publicView(state)}
        mine={privateView(state, who, who === SAMPLE_ME)}
        player={who}
        names={SAMPLE_NAMES}
        isHost={who === SAMPLE_ME}
        secondsLeft={state.phase === 'quiz' ? secondsLeft : null}
        onPick={(question, option) => setState((s) => act(s, who, { type: 'pick', question, option }))}
        onGuess={(tiebreaker, value) => setState((s) => act(s, who, { type: 'guess', tiebreaker, value }))}
        onSubmit={() => setState((s) => act(s, who, { type: 'submit' }))}
        onNext={() => setState((s) => (s.phase === 'quiz' ? s : tick(s)))}
        onEndQuiz={() => setState((s) => (s.phase === 'quiz' ? tick(s) : s))}
        summaryAction={
          who === SAMPLE_ME && (
            <button type="button" className="phone-button" data-testid="room-play-again" onClick={() => setState(start)}>
              Play again
            </button>
          )
        }
      />
    )
  }
}

function tv(start: PopQuizState, secondsLeft: number): ComponentType {
  return function Tv() {
    const looks = useSampleLooks()
    const view = publicView(start)
    return (
      <TvFrame title={manifest.title} aside={popQuizLabel(view)} status={popQuizStatus(view)}>
        <TvScreen view={view} looks={looks} host={looks[SAMPLE_ME]} secondsLeft={start.phase === 'quiz' ? secondsLeft : null} />
      </TvFrame>
    )
  }
}

const game = moments()

/** A moment as a player's phone and the TV, and the same moment as the host's phone. */
function moment(id: string, name: string, state: PopQuizState, secondsLeft = SECONDS_LEFT): ScreenSample[] {
  return [
    { id, name, Phone: phone(state, ME, secondsLeft), Tv: tv(state, secondsLeft) },
    { id: `${id}-host`, name: `Host's phone: ${name}`, Phone: phone(state, SAMPLE_ME, secondsLeft) },
  ]
}

export const SAMPLES: ScreenSample[] = [
  ...moment('title', "The quiz's title card", game.title),
  ...moment('quiz', 'Quiz open, nothing answered', game.open),
  ...moment('quiz-some', 'Quiz open, 3 of 6 answered, one player submitted', game.some),
  ...moment('quiz-low', 'Quiz open, 25 seconds left', game.some, LOW_SECONDS),
  ...moment('quiz-submitted', 'Quiz submitted, waiting for the others', game.submitted),
  ...moment('review-question', 'Answers, question 1 before its answer', game.asked),
  ...moment('reveal-right', 'Answer, question 1, got it right', game.rightReveal),
  ...moment('reveal-wrong', 'Answer, question 2, got it wrong, one player without an answer', game.wrongReveal),
  ...moment('reveal-missed', 'Answer, question 3, no answer sent', game.missedReveal),
  ...moment('review-note', 'Answers, question 4 before its answer, with a host note', game.noted),
  ...moment('reveal-last', 'Answer, last question, three tied for first', game.lastReveal),
  ...moment('tiebreak-level', 'Tiebreaker 1, two still level', game.stillLevel),
  ...moment('tiebreak-settled', 'Tiebreaker 2, a winner', game.settled),
  ...moment('tiebreak-submit', 'One tiebreaker, still level, first to submit wins', game.bySubmit),
  ...moment('final', 'Final standings after tiebreakers', game.final),
  ...moment('final-clear', 'Final standings, no tie for first', game.clearWinner),
]
