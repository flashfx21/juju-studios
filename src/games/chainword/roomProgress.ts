// ABOUTME: Chainword in a room: what each phone shares (word results, and guesses once a word is done), the standings, and bots.
// ABOUTME: Pure, so tests can check the standings order and seed the bots.
import type { Room } from '../../engine/net/rooms'
import { seededRandom } from '../../engine/seededRandom'
import type { BotSkill } from '../room/bots'
import type { PlayerId } from '../types'
import { readChainCode } from './chainCode'
import { GUESSES_PER_WORD, isWordDone, MISSED_WORD_COST, totalGuesses, totalTime, type ChainwordState } from './rules'

/** One finished word: how many guesses it cost (7 for a missed word) and, from people, the guesses themselves. */
export interface WordProgress {
  solved: boolean
  cost: number
  /** The guesses in order. Bots have none. The word in progress never shares its guesses. */
  guesses?: string[]
}

/** What one player shares with the room. */
export interface Progress {
  /** Finished words by their place in the chain; null for a word not finished yet. Words past the last finished one are left off. */
  words: (WordProgress | null)[]
  /** Guesses made on words still open. */
  current: number
  finished: boolean
  /** Guesses so far, missed words counting 7: the same total the phone shows. */
  totalGuesses: number
  /** From the start of the game to finishing the chain; null until finished. */
  timeMs: number | null
}

/** The progress a player's own game state shares. */
export function progressOf(state: ChainwordState, player: PlayerId): Progress {
  const run = state.runs[player]
  const finished = run.finishedAt !== null
  const words: Progress['words'] = run.attempts.map((attempt) =>
    finished || isWordDone(attempt)
      ? { solved: attempt.solved, cost: attempt.solved ? attempt.guesses.length : MISSED_WORD_COST, guesses: attempt.guesses }
      : null,
  )
  while (words.length > 0 && words[words.length - 1] === null) words.pop()
  const open = run.attempts.filter((attempt) => !finished && !isWordDone(attempt))
  return {
    words,
    current: open.reduce((sum, attempt) => sum + attempt.guesses.length, 0),
    finished,
    totalGuesses: totalGuesses(run),
    timeMs: totalTime(state, run),
  }
}

export interface Standing {
  player: PlayerId
  /** 1 is first. Players level on everything share a place. */
  place: number
  progress: Progress
}

/** How many chain words a player has finished. */
export function wordsDone(progress: Progress): number {
  return progress.words.filter((word) => word !== null).length
}

/** "1 of 3 words done", for a player who hasn't finished the chain. */
export function wordsDoneText(progress: Progress, chainLength: number): string {
  return `${wordsDone(progress)} of ${chainLength} words done`
}

/** Nobody has shared anything yet: no word finished, no guesses. */
export const NOT_STARTED: Progress = { words: [], current: 0, finished: false, totalGuesses: 0, timeMs: null }

/**
 * Standings: finished players first, by fewest guesses then fastest time (the game's own order);
 * then players still going, most words finished first, then fewest guesses.
 */
export function standings(players: readonly PlayerId[], shared: Record<PlayerId, Progress>): Standing[] {
  const rows = players.map((player) => ({ player, progress: shared[player] ?? NOT_STARTED }))
  const compare = (a: Progress, b: Progress) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1
    if (a.finished) return a.totalGuesses - b.totalGuesses || (a.timeMs ?? 0) - (b.timeMs ?? 0)
    return wordsDone(b) - wordsDone(a) || a.totalGuesses - b.totalGuesses
  }
  rows.sort((a, b) => compare(a.progress, b.progress))
  return rows.map((row, i) => {
    let place = i + 1
    for (let j = i - 1; j >= 0 && compare(rows[j].progress, row.progress) === 0; j--) place = j + 1
    return { ...row, place }
  })
}

/** The game is over once every player has finished their chain. */
export function everyoneFinished(players: readonly PlayerId[], shared: Record<PlayerId, Progress>): boolean {
  return players.every((player) => shared[player]?.finished)
}

/** The whole chain's time limit: 100 seconds a word, so a 3-word chain gets 5 minutes. */
export const SECONDS_PER_WORD = 100

export function chainTimeLimitMs(chainLength: number): number {
  return chainLength * SECONDS_PER_WORD * 1000
}

/** The standings as a finishing order: each place's players together, best first. */
export function finishingOrderOf(table: Standing[]): PlayerId[][] {
  const order: PlayerId[][] = []
  for (const row of table) {
    const last = order[order.length - 1]
    const lastPlace = last ? table.find((other) => other.player === last[0])!.place : null
    if (last && lastPlace === row.place) last.push(row.player)
    else order.push([row.player])
  }
  return order
}

/** What the host writes to the room: the chain code (never the words), who plays, and when it started or was ended. */
export interface ChainPlay {
  chainCode: string
  players: PlayerId[]
  startedAt: number
  endedAt: number | null
}

/** When the chain's clock runs out. */
export function deadlineOf(play: ChainPlay): number {
  return play.startedAt + chainTimeLimitMs(readChainCode(play.chainCode)!.settings.chainLength)
}

/** Phones get a few seconds after the clock runs out to share their last word before the game counts as over. */
export const REPORT_GRACE_MS = 5000

/**
 * When the game stopped for everyone still playing: the host's End game, or the clock running out.
 * Null while the game is still on.
 */
export function stoppedAt(play: ChainPlay, now: number): number | null {
  if (play.endedAt !== null) return play.endedAt
  const deadline = deadlineOf(play)
  return now >= deadline ? deadline : null
}

/** Over once everyone has finished, or (for anyone whose phone has gone quiet) a moment after the game stopped. */
export function gameOver(play: ChainPlay, shared: Record<PlayerId, Progress>, now: number): boolean {
  const stopped = stoppedAt(play, now)
  return everyoneFinished(play.players, shared) || (stopped !== null && now >= stopped + REPORT_GRACE_MS)
}

export function placeText(place: number): string {
  const suffix = place % 10 === 1 && place !== 11 ? 'st' : place % 10 === 2 && place !== 12 ? 'nd' : place % 10 === 3 && place !== 13 ? 'rd' : 'th'
  return `${place}${suffix}`
}

export function timeText(ms: number): string {
  const seconds = Math.round(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Every player's shared progress, read from the room. */
export function sharedProgress(room: Room): Record<PlayerId, Progress> {
  const shared: Record<PlayerId, Progress> = {}
  for (const [id, json] of Object.entries(room.progress)) {
    try {
      shared[id] = JSON.parse(json) as Progress
    } catch {
      // A garbled entry is left out.
    }
  }
  return shared
}

/** Chance of solving a word on guess 1 to 6, then of missing it. Sharp bots solve sooner and miss less. */
const GUESS_ODDS: Record<BotSkill, number[]> = {
  sharp: [0.01, 0.08, 0.3, 0.33, 0.17, 0.08, 0.03],
  casual: [0, 0.04, 0.17, 0.3, 0.25, 0.14, 0.1],
}

/** Seconds a bot spends on each guess: [quickest, slowest]. */
const SECONDS_PER_GUESS: Record<BotSkill, [number, number]> = {
  sharp: [10, 22],
  casual: [15, 35],
}

/** One bot's whole game, decided up front from its seed: for each word, how many guesses and how long each took. */
function botPlan(seed: string, skill: BotSkill, chainLength: number): { guesses: number; solved: boolean; secondsEach: number[] }[] {
  const random = seededRandom(seed)
  const [quickest, slowest] = SECONDS_PER_GUESS[skill]
  return Array.from({ length: chainLength }, () => {
    let roll = random()
    let outcome = 0
    while (outcome < GUESS_ODDS[skill].length - 1 && roll >= GUESS_ODDS[skill][outcome]) {
      roll -= GUESS_ODDS[skill][outcome]
      outcome++
    }
    const solved = outcome < GUESSES_PER_WORD
    const guesses = solved ? outcome + 1 : GUESSES_PER_WORD
    const secondsEach = Array.from({ length: guesses }, () => quickest + (slowest - quickest) * random())
    return { guesses, solved, secondsEach }
  })
}

/**
 * Where a bot is after `elapsedMs` of play. The same seed always gives the same game, so a host that reloads
 * shows the same bot. When the host ends the game, words the bot hadn't finished count as missed.
 */
export function botProgress(seed: string, skill: BotSkill, chainLength: number, elapsedMs: number, endedAtMs: number | null): Progress {
  const plan = botPlan(seed, skill, chainLength)
  const words: WordProgress[] = []
  let clock = 0
  let current = 0
  const limit = endedAtMs === null ? elapsedMs : Math.min(elapsedMs, endedAtMs)
  for (const word of plan) {
    let used = 0
    while (used < word.guesses && clock + word.secondsEach[used] * 1000 <= limit) {
      clock += word.secondsEach[used] * 1000
      used++
    }
    if (used < word.guesses) {
      current = used
      break
    }
    words.push({ solved: word.solved, cost: word.solved ? word.guesses : MISSED_WORD_COST })
  }
  const finishedChain = words.length === chainLength
  if (finishedChain || endedAtMs === null || elapsedMs < endedAtMs) {
    const total = words.reduce((sum, w) => sum + w.cost, 0) + (finishedChain ? 0 : current)
    return { words, current: finishedChain ? 0 : current, finished: finishedChain, totalGuesses: total, timeMs: finishedChain ? clock : null }
  }
  // Ended early: the word in progress and the rest count as missed.
  while (words.length < chainLength) words.push({ solved: false, cost: MISSED_WORD_COST })
  return { words, current: 0, finished: true, totalGuesses: words.reduce((sum, w) => sum + w.cost, 0), timeMs: endedAtMs }
}
