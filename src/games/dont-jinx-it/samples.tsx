// ABOUTME: Don't Jinx It's sample screens for the admin Screens page: one seeded game played by the real rules, with clues
// ABOUTME: chosen to jinx or survive, stopped at each moment worth checking. Tapping through a sample carries on with the real rules.
import { useEffect, useState, type ComponentType } from 'react'
import { loadDictionary, type Dictionary } from '../../engine/dictionary'
import { seededRandom } from '../../engine/seededRandom'
import { PLAYER_COLOR_IDS, PLAYER_COLORS } from '../../ui/playerColors'
import { useLobbyStyle } from '../../ui/themes/useLobbyStyle'
import { SAMPLE_ME, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { TvFrame } from '../room/TvFrame'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId, RulesContext } from '../types'
import { PhoneScreen } from './PhoneScreen'
import type { Seat } from './Pieces'
import { cluesFor } from './roomBots'
import {
  clueProblems,
  currentTurn,
  DEFAULT_SETTINGS,
  isCloseCall,
  PACE_SECONDS,
  playerView,
  rules,
  tvView,
  writersFor,
  type DontJinxItInput,
  type DontJinxItState,
  type GuessResult,
} from './rules'
import { PhaseScreen } from './TvScreen'
import { djiStatus, djiTurnLabel } from './tvText'
import { manifest } from './manifest'

const PLAYERS = samplePlayerIds()
/** Seconds on the clock in the writing and guessing samples. */
const SECONDS_LEFT = 24
/** Early enough in the writing time that Skip word is still open. */
const SKIP_OPEN_SECONDS_LEFT = 52
const LAST_SECONDS = 5

/** Clues anyone might write for any word, for when a word's listed clues run out. */
const EVERYDAY_CLUES = ['fun', 'big', 'hot', 'cold', 'water', 'food', 'home', 'happy', 'loud', 'green', 'fast', 'summer']
/** How the guess goes on the turns the samples only pass through, in turn. */
const LATER_RESULTS: GuessResult[] = ['correct', 'miss']

/** Clues for a word that all survive when written together: the bots' listed clues, most obvious first, then everyday words. */
function cluePool(word: string): string[] {
  const pool: string[] = []
  for (const clue of [...cluesFor(word), ...EVERYDAY_CLUES]) {
    const allowed = clueProblems([clue], word)[0] === null
    if (allowed && !pool.some((other) => other === clue || isCloseCall(other, clue))) pool.push(clue)
  }
  return pool
}

/** Another form of a clue that the rules count as a close call with it; the clue itself (an exact match) when no ending makes one. */
function closeCallFor(clue: string, word: string): string {
  const forms = ['s', 'es', 'ing', 'ed'].map((ending) => clue + ending)
  return forms.find((form) => isCloseCall(clue, form) && clueProblems([form], word)[0] === null) ?? clue
}

/** One seeded game, stopped at each moment the samples show. The shown player guesses on turn 1 and writes on every turn after. */
function moments() {
  const context: RulesContext = { now: 0, random: seededRandom('dont-jinx-it-samples') }
  const tick = (state: DontJinxItState) => rules.onTimer(state, context)

  /** Writers send one clue each, in turn order, starting with the writer at `first`. The pile opens once everyone is in. */
  function write(state: DontJinxItState, clues: string[], first = 0): DontJinxItState {
    const writers = writersFor(state, currentTurn(state))
    return clues.reduce((next, clue, i) => rules.onInput(next, writers[first + i], { type: 'clues', words: [clue] }, context), state)
  }

  /** The guesser answers: the word, a spare word from the deck, or a pass. */
  function guess(state: DontJinxItState, result: GuessResult): DontJinxItState {
    const turn = currentTurn(state)
    const input: DontJinxItInput = result === 'pass' ? { type: 'pass' } : { type: 'guess', word: result === 'correct' ? turn.word : state.spareWords[0] }
    return rules.onInput(state, turn.guesser, input, context)
  }

  // Turn 1, the shown player guesses: two writers jinx each other, or (the other way it could go) all six clues survive.
  let state = rules.setup(PLAYERS, DEFAULT_SETTINGS, context)
  let pool = cluePool(currentTurn(state).word)
  const guesserWait = write(state, [pool[1], pool[0], pool[2]])
  const guessMine = tick(write(guesserWait, [pool[0], pool[3], pool[4]], 3))
  const guessMineMany = tick(write(guesserWait, [pool[5], pool[3], pool[4]], 3))
  const verdictCorrect = guess(guessMine, 'correct')
  const resultGuesser = tick(verdictCorrect)
  state = tick(resultGuesser)

  // Turn 2, the shown player writes first: a jinxed pair and a close call leave two clues, and the guess misses.
  let word = currentTurn(state).word
  pool = cluePool(word)
  const writing = write(state, [pool[0], pool[0], pool[2]], 1)
  const lastSeconds = write(writing, [closeCallFor(pool[2], word), pool[3]], 4)
  const submitted = write(writing, [pool[1]])
  const pile = write(lastSeconds, [pool[1]])
  const guessWriter = tick(pile)
  const verdictMiss = guess(guessWriter, 'miss')
  const resultMiss = tick(verdictMiss)
  state = tick(resultMiss)

  // Turn 3: all six clues survive, and the guesser passes.
  pool = cluePool(currentTurn(state).word)
  const guessWriterMany = tick(write(state, pool.slice(0, 6)))
  const verdictPass = guess(guessWriterMany, 'pass')
  state = tick(tick(verdictPass))

  // Turn 4: three jinxed pairs, so nothing survives.
  pool = cluePool(currentTurn(state).word)
  const shutout = tick(write(state, [pool[0], pool[0], pool[1], pool[1], pool[2], pool[2]]))
  state = tick(tick(guess(shutout, 'pass')))

  // The rest of the game: every clue survives, and the guesses go right and wrong in turn.
  while (!rules.isOver(state)) {
    word = currentTurn(state).word
    const guessing = tick(write(state, cluePool(word).slice(0, 6)))
    state = tick(tick(guess(guessing, LATER_RESULTS[state.turnIndex % LATER_RESULTS.length])))
  }

  return {
    guesserWait,
    guessMine,
    guessMineMany,
    verdictCorrect,
    resultGuesser,
    writing,
    lastSeconds,
    submitted,
    pile,
    guessWriter,
    verdictMiss,
    resultMiss,
    guessWriterMany,
    verdictPass,
    shutout,
    over: state,
  }
}

/** Every sample player as this game seats them: a name and a player color. */
function useSampleSeats(): Record<PlayerId, Seat> {
  const style = useLobbyStyle()
  const looks = useSampleLooks()
  return Object.fromEntries(
    PLAYERS.map((id): [PlayerId, Seat] => {
      const color = PLAYER_COLOR_IDS.find((colorId) => PLAYER_COLORS[style][colorId] === looks[id].color) ?? 'silver'
      return [id, { name: looks[id].name, color }]
    }),
  )
}

function isTimed(state: DontJinxItState): boolean {
  return state.phase === 'write' || state.phase === 'guess'
}

/** The time on the samples' clock: this far into the turn's writing time, or at its end once writing is over. */
function nowOf(state: DontJinxItState, secondsLeft: number): number {
  const writeSeconds = PACE_SECONDS[state.pace].write
  return currentTurn(state).writeStartedAt + (state.phase === 'write' ? writeSeconds - secondsLeft : writeSeconds) * 1000
}

function standingsOf(state: DontJinxItState) {
  return rules.isOver(state) ? rules.finishingOrder(state) : null
}

function phone(start: DontJinxItState, secondsLeft: number): ComponentType {
  return function Phone() {
    const [state, setState] = useState(start)
    const [dictionary, setDictionary] = useState<Dictionary | null>(null)
    useEffect(() => {
      loadDictionary().then(setDictionary, () => setDictionary(null))
    }, [])
    const seats = useSampleSeats()
    const sameStep = state.phase === start.phase && state.turnIndex === start.turnIndex
    const seconds = sameStep ? secondsLeft : SECONDS_LEFT
    const context: RulesContext = { now: nowOf(state, seconds), random: Math.random }
    const apply = (input: DontJinxItInput) => setState((s) => rules.onInput(s, SAMPLE_ME, input, context))
    const lastTurn = state.turnIndex === state.turns.length - 1
    return (
      <PhoneScreen
        view={playerView(state, SAMPLE_ME, context.now)}
        player={SAMPLE_ME}
        seats={seats}
        secondsLeft={isTimed(state) ? seconds : null}
        isKnownWord={dictionary ? (word) => dictionary.has(word) : null}
        standings={standingsOf(state)}
        onClues={(words) => apply({ type: 'clues', words })}
        onRewrite={() => apply({ type: 'rewrite' })}
        onSkip={() => apply({ type: 'skip' })}
        onGuess={(word) => apply({ type: 'guess', word })}
        onPass={() => apply({ type: 'pass' })}
        revealAction={
          <button type="button" className="phone-button" data-testid="djit-next" onClick={() => setState((s) => rules.onTimer(s, context))}>
            {lastTurn ? 'Final standings' : 'Next turn'}
          </button>
        }
        summaryAction={
          <button type="button" className="phone-button" data-testid="room-play-again">
            Play again
          </button>
        }
      />
    )
  }
}

function tv(start: DontJinxItState, secondsLeft: number): ComponentType {
  return function Tv() {
    const seats = useSampleSeats()
    const view = tvView(start)
    return (
      <TvFrame title={manifest.title} aside={djiTurnLabel(view)} status={djiStatus(view, seats[view.guesser].name)}>
        <div className="dji-tv-body" data-testid="dji-tv-body">
          <PhaseScreen view={view} seats={seats} secondsLeft={isTimed(start) ? secondsLeft : null} standings={standingsOf(start)} />
        </div>
      </TvFrame>
    )
  }
}

function sample(id: string, name: string, state: DontJinxItState, secondsLeft = SECONDS_LEFT): ScreenSample {
  return { id, name, Phone: phone(state, secondsLeft), Tv: tv(state, secondsLeft) }
}

const game = moments()

export const SAMPLES: ScreenSample[] = [
  sample('guesser-wait', 'The guesser waiting while clues come in, 3 of 6 in (turn 1)', game.guesserWait),
  sample('guess-mine', 'Survivors as the guesser, with the guess form: 4 of 6 survived', game.guessMine),
  sample('guess-mine-many', 'Survivors as the guesser: all 6 survived', game.guessMineMany),
  sample('verdict-correct', 'Verdict: a right guess', game.verdictCorrect),
  sample('result-guesser', 'Turn result as the guesser: who wrote what', game.resultGuesser),
  sample('write', 'Writing a clue, Skip word still open (turn 2)', game.writing, SKIP_OPEN_SECONDS_LEFT),
  sample('write-last-seconds', `Writing a clue, ${LAST_SECONDS} seconds left, everyone else in`, game.lastSeconds, LAST_SECONDS),
  sample('submitted', 'Clue submitted and waiting, 4 of 6 in', game.submitted),
  sample('pile', 'The pile reveal: a jinxed pair and a close call', game.pile),
  sample('guess-writer', 'Survivors as a clue giver: 2 of 6 survived', game.guessWriter),
  sample('verdict-miss', 'Verdict: a wrong guess', game.verdictMiss),
  sample('result-miss', 'Turn result as a clue giver, after a wrong guess', game.resultMiss),
  sample('guess-writer-many', 'Survivors as a clue giver: all 6 survived (turn 3)', game.guessWriterMany),
  sample('verdict-pass', 'Verdict: a pass', game.verdictPass),
  sample('shutout', 'Shutout: nothing survived (turn 4)', game.shutout),
  sample('over', 'Game over: final standings', game.over),
]
