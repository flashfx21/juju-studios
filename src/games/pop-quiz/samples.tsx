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
import { currentTiebreak, rules, tiebreakerOf, type PopQuizInput, type PopQuizState } from './rules'
import { TvScreen } from './TvScreen'
import { popQuizLabel, popQuizStatus } from './tvText'

const QUIZ = sample as Quiz
/** Juju (the sample "me") hosts, so the other six play. */
const PLAYERS = samplePlayerIds().filter((id) => id !== SAMPLE_ME)
/** The player whose phone the player samples show. */
const ME = PLAYERS[0]
/** Seconds on the clock in the samples where one is running. */
const SECONDS_LEFT = 18
const LOW_SECONDS = 4

const tick = (state: PopQuizState) => rules.onTimer(state, sampleContext())
const act = (state: PopQuizState, player: PlayerId, input: PopQuizInput) => rules.onInput(state, player, input, sampleContext())
const pick = (state: PopQuizState, player: PlayerId, option: number) => act(state, player, { type: 'pick', option })
const guess = (state: PopQuizState, player: PlayerId, value: number) => act(state, player, { type: 'guess', value })

/** Everyone in `right` picks the right option and everyone else a wrong one; players in `skip` never answer. */
function answer(state: PopQuizState, right: readonly PlayerId[], skip: readonly PlayerId[] = []): PopQuizState {
  const { answerIndex } = state.quiz.questions[state.questionIndex]
  let next = state
  for (const player of PLAYERS) {
    if (!skip.includes(player))
      next = pick(next, player, right.includes(player) ? answerIndex : (answerIndex + 1 + (PLAYERS.indexOf(player) % 3)) % 4)
  }
  return next.phase === 'question' ? tick(next) : next
}

/** One game of the sample quiz, stopped at each moment the samples show. It ends with three players tied for first. */
function moments() {
  const title = rules.setup(PLAYERS, { pace: 'normal', quiz: QUIZ }, sampleContext())
  const question = tick(title)
  // Question 1: two players are in before the player on screen picks.
  let some = question
  for (const player of PLAYERS.slice(1, 3)) some = pick(some, player, QUIZ.questions[0].answerIndex)
  const picked = pick(some, ME, QUIZ.questions[0].answerIndex)
  const rightReveal = answer(some, [ME, ...PLAYERS.slice(1, 4)])
  // Question 2: the player on screen gets it wrong, and one player never answers.
  const wrongReveal = answer(tick(rightReveal), PLAYERS.slice(1, 3), [PLAYERS[5]])
  // Question 3: the player on screen never answers.
  const missedReveal = answer(tick(wrongReveal), PLAYERS.slice(1, 4), [ME])
  // Question 4 has a host note; question 5 is a long one.
  const noted = tick(missedReveal)
  const long = tick(answer(noted, [ME, PLAYERS[1], PLAYERS[3]]))
  // The last question leaves three players level on top.
  const lastReveal = answer(tick(answer(long, [ME, PLAYERS[2], PLAYERS[4]])), [ME, PLAYERS[4], PLAYERS[5]])
  const tiebreak = tick(lastReveal)
  const round = currentTiebreak(tiebreak)!
  const target = tiebreakerOf(tiebreak, round).answer
  const [first, second, third] = round.contenders
  const guessed = guess(tiebreak, first, target - 6)
  // Two guesses the same distance off, one under and one over, so the tiebreaker goes again with those two.
  const stillLevel = guess(guess(guessed, second, target + 6), third, target + 40)
  const secondTiebreak = tick(stillLevel)
  const secondTarget = tiebreakerOf(secondTiebreak, currentTiebreak(secondTiebreak)!).answer
  const settled = guess(guess(secondTiebreak, first, secondTarget + 2), second, secondTarget - 11)
  const final = tick(settled)
  // The same quiz ended with no tie on top.
  const clearWinner = tick(answer(tick(answer(long, [ME, PLAYERS[2], PLAYERS[4]])), [ME, PLAYERS[5]]))
  return {
    title,
    question,
    some,
    picked,
    rightReveal,
    wrongReveal,
    missedReveal,
    noted,
    long,
    lastReveal,
    tiebreak,
    guessed,
    stillLevel,
    secondTiebreak,
    settled,
    final,
    clearWinner,
  }
}

function isTimed(state: PopQuizState): boolean {
  return state.phase === 'question' || state.phase === 'tiebreak'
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
        secondsLeft={isTimed(state) ? secondsLeft : null}
        onPick={(option) => setState((s) => pick(s, who, option))}
        onGuess={(value) => setState((s) => guess(s, who, value))}
        onNext={() => setState(tick)}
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
      <TvFrame title="Pop Quiz" aside={popQuizLabel(view)} status={popQuizStatus(view)}>
        <TvScreen view={view} looks={looks} host={looks[SAMPLE_ME]} secondsLeft={isTimed(start) ? secondsLeft : null} />
      </TvFrame>
    )
  }
}

const game = moments()

/** A moment as a player's phone and the TV, and the same moment as the host's phone. */
function moment(
  id: string,
  name: string,
  state: PopQuizState,
  { who = ME, secondsLeft = SECONDS_LEFT }: { who?: PlayerId; secondsLeft?: number } = {},
): ScreenSample[] {
  return [
    { id, name, Phone: phone(state, who, secondsLeft), Tv: tv(state, secondsLeft) },
    { id: `${id}-host`, name: `Host's phone: ${name}`, Phone: phone(state, SAMPLE_ME, secondsLeft) },
  ]
}

const watcher = PLAYERS.find((id) => !currentTiebreak(game.tiebreak)!.contenders.includes(id))!

export const SAMPLES: ScreenSample[] = [
  ...moment('title', "The quiz's title card", game.title),
  ...moment('question', 'Question 1, nobody in yet', game.question),
  ...moment('question-some', 'Question 1, 2 of 6 answered', game.some),
  ...moment('question-picked', 'Question 1, answer sent', game.picked),
  ...moment('question-low', 'Question 1, 4 seconds left', game.some, { secondsLeft: LOW_SECONDS }),
  ...moment('question-note', 'Question 4, with a host note', game.noted),
  ...moment('question-long', 'Question 5, a long question', game.long),
  ...moment('reveal-right', 'Answer, question 1, got it right', game.rightReveal),
  ...moment('reveal-wrong', 'Answer, question 2, got it wrong, one player without an answer', game.wrongReveal),
  ...moment('reveal-missed', 'Answer, question 3, no answer sent', game.missedReveal),
  ...moment('reveal-last', 'Answer, last question, three tied for first', game.lastReveal),
  ...moment('tiebreak', 'Tiebreaker, tied for first, nothing sent', game.tiebreak),
  ...moment('tiebreak-sent', 'Tiebreaker, guess sent', game.guessed),
  { id: 'tiebreak-watching', name: 'Tiebreaker, a player who is not in it', Phone: phone(game.tiebreak, watcher, SECONDS_LEFT) },
  ...moment('tiebreak-level', 'Tiebreaker result, two still level', game.stillLevel),
  ...moment('tiebreak-second', 'Second tiebreaker', game.secondTiebreak),
  ...moment('tiebreak-settled', 'Tiebreaker result, a winner', game.settled),
  ...moment('final', 'Final standings after tiebreakers', game.final),
  ...moment('final-clear', 'Final standings, no tie for first', game.clearWinner),
]
