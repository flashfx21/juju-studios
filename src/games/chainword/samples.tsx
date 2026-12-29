// ABOUTME: Chainword's sample screens for the admin Screens page: seven players race one chain by the real rules on a made-up
// ABOUTME: timeline, stopped at each moment worth checking. Typing on a sample carries on with the real rules.
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { seededRandom } from '../../engine/seededRandom'
import { PhoneClock } from '../room/PhoneClock'
import { PlayerDot } from '../room/RoomPage'
import { SAMPLE_ME, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { TvFrame } from '../room/TvFrame'
import type { PlayerLook } from '../room/usePlayerLooks'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId } from '../types'
import { chainFor, readChainCode } from './chainCode'
import { PhoneScreen, type OtherPlayer } from './PhoneScreen'
import { deadlineOf, gameOver, placeText, progressOf, standings, timeText, wordsDoneText, type ChainPlay, type Progress } from './roomProgress'
import { answersFor, endGame, markGuess, MISSED_WORD_COST, rules, type ChainwordState } from './rules'
import { TvScreen } from './TvScreen'
import { chainwordChainLabel, chainwordStatus } from './tvText'
import './Playtest.css'
import './Together.css'
import { manifest } from './manifest'

const PLAYERS = samplePlayerIds()
/** 3 words of 5 letters. The code fixes the chain, so the samples are the same on every load. */
const CHAIN_CODE = 'JJST53'
const SETTINGS = readChainCode(CHAIN_CODE)!.settings
const CHAIN = chainFor(CHAIN_CODE)
/** The game starts at 0 on the samples' clock, so every time below is milliseconds into the game. */
const PLAY: ChainPlay = { chainCode: CHAIN_CODE, players: PLAYERS, startedAt: 0, endedAt: null }
const DEADLINE = deadlineOf(PLAY)

/**
 * How each player's chain goes, in the players' order (the first is the phone the samples show): what each word costs
 * (the guess that solves it, or 7 for a miss) and the seconds they take over a guess. The last is too slow to finish.
 */
const RACERS: { costs: number[]; pace: [number, number] }[] = [
  { costs: [4, 7, 3], pace: [14, 20] },
  { costs: [3, 4, 4], pace: [12, 18] },
  { costs: [5, 3, 6], pace: [15, 20] },
  { costs: [2, 5, 3], pace: [8, 12] },
  { costs: [6, 7, 5], pace: [13, 17] },
  { costs: [4, 4, 7], pace: [15, 19] },
  { costs: [3, 6, 4], pace: [52, 58] },
]

/** How much of the answer a guess finds: 2 for each green, 1 for each yellow. */
function closeness(guess: string, answer: string): number {
  return markGuess(guess, answer).reduce((sum, mark) => sum + (mark === 'green' ? 2 : mark === 'yellow' ? 1 : 0), 0)
}

/** Wrong guesses for a word: answers of the same length that share letters with it, the closest last. */
function wrongGuesses(answer: string, count: number, random: () => number): string[] {
  const pool = answersFor(SETTINGS.wordLength).filter((word) => word !== answer && closeness(word, answer) > 0)
  const picks: string[] = []
  while (picks.length < count) picks.push(...pool.splice(Math.floor(random() * pool.length), 1))
  return picks.sort((a, b) => closeness(a, answer) - closeness(b, answer))
}

interface TimedGuess {
  word: string
  /** Milliseconds into the game. */
  at: number
}

/** Every guess a player makes over the whole chain, with when they make it. */
function guessesOf(player: PlayerId): TimedGuess[] {
  const { costs, pace } = RACERS[PLAYERS.indexOf(player)]
  const random = seededRandom(`chainword-samples-${player}`)
  let at = 0
  return costs.flatMap((cost, i) => {
    const words = cost === MISSED_WORD_COST ? wrongGuesses(CHAIN[i], cost - 1, random) : [...wrongGuesses(CHAIN[i], cost - 1, random), CHAIN[i]]
    return words.map((word) => {
      at += Math.round((pace[0] + (pace[1] - pace[0]) * random()) * 1000)
      return { word, at }
    })
  })
}

const GUESSES: Record<PlayerId, TimedGuess[]> = Object.fromEntries(PLAYERS.map((player) => [player, guessesOf(player)]))

/** A player's own game at `now`, after at most `limit` guesses. Once the clock has run out, the rest of the chain is missed. */
function gameOf(player: PlayerId, now: number, limit = Infinity): ChainwordState {
  let state = rules.setup([player], SETTINGS, { now: PLAY.startedAt, random: readChainCode(CHAIN_CODE)!.random })
  for (const guess of GUESSES[player].slice(0, limit)) {
    if (guess.at > now) break
    state = rules.onInput(state, player, { type: 'guess', word: guess.word }, { now: guess.at, random: Math.random })
  }
  return now >= DEADLINE ? endGame(state, { now: DEADLINE, random: Math.random }) : state
}

interface Moment {
  /** The shown phone's own game. */
  mine: ChainwordState
  now: number
  /** What everyone else has shared with the room by now. */
  others: Record<PlayerId, Progress>
}

/** The game once the shown player has made this many guesses: at the moment of the last one, unless `now` says later. */
function moment(guesses: number, now = GUESSES[SAMPLE_ME][guesses - 1]?.at ?? 0): Moment {
  const others = PLAYERS.filter((player) => player !== SAMPLE_ME).map((player) => [player, progressOf(gameOf(player, now), player)])
  return { mine: gameOf(SAMPLE_ME, now, guesses), now, others: Object.fromEntries(others) }
}

/** The on-screen keys that type a word and enter it. */
function keysFor(word: string): string[] {
  return [...[...word].map((letter) => `cw-key-${letter}`), 'cw-key-enter']
}

/** The shown player's next guess after `made` guesses, as taps on the keyboard. */
function nextGuessKeys(made: number): string[] {
  return keysFor(GUESSES[SAMPLE_ME][made].word)
}

const TAP_MS = 20

/**
 * Taps the buttons inside the returned box, by test id, once the screen is drawn. The phone keeps the result panel and the
 * look back at a word in its own state, so the samples reach those the way a player does.
 */
function useTaps(taps: string[]) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let next = 0
    let timer: ReturnType<typeof setTimeout>
    function tap() {
      if (next >= taps.length) return
      box.current?.querySelector<HTMLElement>(`[data-testid="${taps[next]}"]`)?.click()
      next++
      timer = setTimeout(tap, TAP_MS)
    }
    timer = setTimeout(tap, TAP_MS)
    return () => clearTimeout(timer)
  }, [taps])
  return box
}

function secondsLeftAt(now: number): number {
  return Math.max(0, Math.ceil((DEADLINE - now) / 1000))
}

function finishedCount(shared: Record<PlayerId, Progress>): number {
  return PLAYERS.filter((id) => shared[id]?.finished).length
}

/** The room's line under the top bar: the chain's clock and how many have finished. */
function infoLine(shared: Record<PlayerId, Progress>, now: number): ReactNode {
  return (
    <p className="cwt-info" data-testid="cwt-info">
      <PhoneClock secondsLeft={secondsLeftAt(now)} testId="cwt-clock" text={timeText(secondsLeftAt(now) * 1000)} />
      <span role="status" data-testid="cwt-finished">
        {finishedCount(shared)} of {PLAYERS.length} done
      </span>
    </p>
  )
}

/** The room's list after your chain: who has finished while the game runs, then the final standings and the host's Play again. */
function results(shared: Record<PlayerId, Progress>, over: boolean, looks: Record<PlayerId, PlayerLook>): ReactNode {
  const ranked = standings(PLAYERS, shared)
  const rows = over ? ranked : [...ranked].sort((a, b) => PLAYERS.indexOf(a.player) - PLAYERS.indexOf(b.player))
  return (
    <div className="cwt-results">
      <p className="cwt-results__heading" role="status">
        {over ? 'Final standings' : "Who's finished"}
      </p>
      <ol className="cwt-standings" aria-label={over ? 'Final standings' : "Who's finished"}>
        {rows.map(({ player, place, progress }) => (
          <li key={player} className="cwt-standings__row" data-testid={`cwt-standing-${player}`}>
            {over && <span className="cwt-standings__place">{placeText(place)}</span>}
            <PlayerDot look={looks[player]} />
            <span className="cwt-standings__name">{looks[player].name}</span>
            <span className="cwt-standings__score">
              {!over
                ? progress.finished
                  ? 'Finished'
                  : 'Still playing'
                : progress.finished
                  ? `${progress.totalGuesses} guesses · ${timeText(progress.timeMs ?? 0)}`
                  : wordsDoneText(progress, SETTINGS.chainLength)}
            </span>
          </li>
        ))}
      </ol>
      {!over && <p className="cwt-results__note">Waiting for everyone to finish, or end the game from the menu.</p>}
      {over && (
        <button type="button" className="phone-button" data-testid="room-play-again">
          Play again
        </button>
      )}
    </div>
  )
}

function phone({ mine, now, others }: Moment, taps: string[] = []): ComponentType {
  return function Phone() {
    const [state, setState] = useState(mine)
    const box = useTaps(taps)
    const looks = useSampleLooks()
    const shared = { ...others, [SAMPLE_ME]: progressOf(state, SAMPLE_ME) }
    const over = gameOver(PLAY, shared, now)
    const everyoneElse: OtherPlayer[] = PLAYERS.filter((id) => id !== SAMPLE_ME).map((id) => ({
      id,
      name: looks[id].name,
      badge: <PlayerDot look={looks[id]} />,
      words: shared[id].words,
    }))
    return (
      <div ref={box} style={{ display: 'contents' }}>
        <PhoneScreen
          state={state}
          player={SAMPLE_ME}
          onGuess={(word, wordIndex) => setState((s) => rules.onInput(s, SAMPLE_ME, { type: 'guess', word, wordIndex }, { now, random: Math.random }))}
          infoLine={infoLine(shared, now)}
          others={over ? everyoneElse : undefined}
          summaryAction={results(shared, over, looks)}
        />
      </div>
    )
  }
}

function tv({ mine, now, others }: Moment): ComponentType {
  return function Tv() {
    const looks = useSampleLooks()
    const shared = { ...others, [SAMPLE_ME]: progressOf(mine, SAMPLE_ME) }
    const over = gameOver(PLAY, shared, now)
    return (
      <TvFrame title={manifest.title} aside={chainwordChainLabel(PLAY, over)} status={chainwordStatus(PLAY, shared, now)}>
        <TvScreen play={PLAY} shared={shared} looks={looks} secondsLeft={over ? null : secondsLeftAt(now)} over={over} />
      </TvFrame>
    )
  }
}

/** Guesses the shown player has made by the end of word 1 (solved in 4), word 2 (missed, all 6 used) and word 3 (solved in 3). */
const AFTER_WORD = [4, 10, 13]

function sample(id: string, name: string, at: Moment, taps?: string[]): ScreenSample {
  return { id, name, Phone: phone(at, taps), Tv: tv(at) }
}

export const SAMPLES: ScreenSample[] = [
  sample('first-guess', 'First guess, empty board', moment(0)),
  sample('mid-word', 'Word 1, two guesses in, marks on the keyboard', moment(2)),
  sample('solved', 'Word 1 just solved: the result panel', moment(AFTER_WORD[0] - 1), nextGuessKeys(AFTER_WORD[0] - 1)),
  sample('next-word', 'Between words: word 2, no guesses yet', moment(AFTER_WORD[0])),
  sample('missed', 'Word 2 missed: out of guesses', moment(AFTER_WORD[1] - 1), nextGuessKeys(AFTER_WORD[1] - 1)),
  sample('last-seconds', 'Word 3, 5 seconds left on the clock', moment(AFTER_WORD[1] + 1, DEADLINE - 5000)),
  sample('finished', 'Chain finished, waiting for the others', moment(AFTER_WORD[2])),
  sample('everyone', "Game over: everyone's guesses on word 1", moment(AFTER_WORD[2], DEADLINE), ['cw-everyone-0']),
  sample('final', 'Game over: final standings', moment(AFTER_WORD[2], DEADLINE)),
]
