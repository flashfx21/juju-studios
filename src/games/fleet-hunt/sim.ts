// ABOUTME: Fleet Hunt's headless simulator: bots play whole games through the rules alone (no screens, no backend), thousands at a time,
// ABOUTME: and the numbers come back: how long games run, how often they tie, which kind of bot wins. Run with `npm run sim:fleet-hunt`.
import { seededRandom } from '../../engine/seededRandom'
import type { FinishingOrder, PlayerId, RulesContext } from '../types'
import { botAction, botPlacement, type BotKind } from './bots'
import { PACE_SECONDS } from './paceSeconds'
import { afloat, DEFAULT_SETTINGS, lastPossibleRound, MAX_SHRINKS, PLACEMENT_SECONDS, playerView, rules } from './rules'
import { manifest } from './manifest'

export interface GameResult {
  rounds: number
  order: FinishingOrder
  /** Seats that share first place: more than one is a shared win. */
  winners: number[]
  /** The ring closed: the grids got down to their final 4x4. */
  reachedSmallestGrid: boolean
  /** The storm hit at least once. */
  stormed: boolean
}

/** Plays one game to the end, one bot per seat. Throws if a bot's action is refused or the game outlasts the last possible round. */
export function playGame(bots: readonly BotKind[], random: () => number): GameResult {
  const ctx: RulesContext = { now: 0, random }
  const players: PlayerId[] = bots.map((_, seat) => `seat-${seat + 1}`)
  const kindOf = (player: PlayerId) => bots[players.indexOf(player)]
  let state = rules.setup(players, DEFAULT_SETTINGS, ctx)
  for (const player of players) {
    state = rules.onInput(state, player, { type: 'place', tile: botPlacement(playerView(state, player), random) }, ctx)
  }
  while (!rules.isOver(state)) {
    if (state.round > lastPossibleRound()) throw new Error(`Round ${state.round}: the game should have ended by round ${lastPossibleRound()}.`)
    for (const player of afloat(state)) {
      const action = botAction(kindOf(player), playerView(state, player), random)
      const next = rules.onInput(state, player, { type: 'act', action }, ctx)
      if (next === state) throw new Error(`Round ${state.round}: ${kindOf(player)} chose an action the rules refuse: ${JSON.stringify(action)}`)
      state = next
    }
    state = rules.onTimer(state, ctx)
  }
  const order = rules.finishingOrder(state)
  return {
    rounds: state.round,
    order,
    winners: order[0].map((player) => players.indexOf(player)),
    reachedSmallestGrid: state.shrinks === MAX_SHRINKS,
    stormed: state.summaries.some((summary) => summary.storm),
  }
}

export interface SimOptions {
  games: number
  /** One bot per seat. */
  bots: readonly BotKind[]
  seed: string
}

export interface SimStats {
  games: number
  bots: readonly BotKind[]
  rounds: { mean: number; median: number; p90: number; max: number }
  /** Share of games won by more than one captain. */
  sharedWins: number
  /** Share of games that got down to the final 4x4 grid, and that the storm hit. */
  reachedSmallestGrid: number
  stormed: number
  /** Wins per seat for each kind of bot at the table; a shared win counts as a part of one. An even table gives 1 / players. */
  winRate: Partial<Record<BotKind, number>>
}

/** Plays the games, each with its own seed, and adds them up. The same options always give the same numbers. */
export function simulate({ games, bots, seed }: SimOptions): SimStats {
  const rounds: number[] = []
  const wins: Partial<Record<BotKind, number>> = {}
  let sharedWins = 0
  let reachedSmallestGrid = 0
  let stormed = 0
  for (let game = 0; game < games; game++) {
    const result = playGame(bots, seededRandom(`${seed}-${bots.join('-')}-${game}`))
    rounds.push(result.rounds)
    if (result.winners.length > 1) sharedWins++
    if (result.reachedSmallestGrid) reachedSmallestGrid++
    if (result.stormed) stormed++
    for (const seat of result.winners) wins[bots[seat]] = (wins[bots[seat]] ?? 0) + 1 / result.winners.length
  }
  rounds.sort((a, b) => a - b)
  const winRate: Partial<Record<BotKind, number>> = {}
  for (const kind of new Set(bots)) winRate[kind] = (wins[kind] ?? 0) / (games * bots.filter((bot) => bot === kind).length)
  return {
    games,
    bots,
    rounds: {
      mean: rounds.reduce((sum, n) => sum + n, 0) / games,
      median: rounds[Math.floor(games / 2)],
      p90: rounds[Math.floor(games * 0.9)],
      max: rounds[games - 1],
    },
    sharedWins: sharedWins / games,
    reachedSmallestGrid: reachedSmallestGrid / games,
    stormed: stormed / games,
    winRate,
  }
}

/** A rough allowance for reading the round summary before the host taps Next. */
export const SUMMARY_SECONDS = 10

/** Minutes a game of this many rounds takes at Normal pace if every round uses its whole clock, placement included. */
export function minutesAtNormalPace(rounds: number): number {
  return (PLACEMENT_SECONDS + rounds * (PACE_SECONDS.normal + SUMMARY_SECONDS)) / 60
}

const PLAYER_COUNTS = [2, 3, 4, 6, 8]

/** The tables worth comparing at each player count: each kind against itself, then mixed tables. */
function tables(players: number): BotKind[][] {
  const all = (kind: BotKind): BotKind[] => Array.from({ length: players }, () => kind)
  const cycle = (kinds: BotKind[]): BotKind[] => Array.from({ length: players }, (_, seat) => kinds[seat % kinds.length])
  const mixed: BotKind[][] =
    players === 2
      ? [
          ['hunter', 'searcher'],
          ['hunter', 'runner'],
          ['runner', 'searcher'],
          ['hunter', 'dodger'],
        ]
      : [cycle(['hunter', 'runner', 'searcher']), cycle(['hunter', 'runner']), [...all('hunter').slice(1), 'dodger']]
  return [all('searcher'), all('hunter'), all('runner'), ...mixed]
}

function tableName(bots: readonly BotKind[]): string {
  const kinds = [...new Set(bots)]
  return kinds.map((kind) => `${bots.filter((bot) => bot === kind).length} ${kind}`).join(' + ')
}

/** The whole report as text: one line per table, at 2, 3, 4, 6 and 8 players. */
export function simReport(games: number, seed: string): string {
  const percent = (share: number) => `${(share * 100).toFixed(1)}%`
  const lines = [
    `${manifest.title} simulator: ${games} games per table, seed "${seed}", Frigate only.`,
    `Minutes are at Normal pace: ${PLACEMENT_SECONDS} s to place, then ${PACE_SECONDS.normal} s a round plus ${SUMMARY_SECONDS} s for the summary. Target: 5 to 8 minutes.`,
    `Win rates are per seat; an even table gives 1 / players. No game may pass round ${lastPossibleRound()}.`,
  ]
  for (const players of PLAYER_COUNTS) {
    lines.push('', `${players} players (even share ${percent(1 / players)})`)
    for (const bots of tables(players)) {
      const stats = simulate({ games, bots, seed })
      const { mean, median, p90, max } = stats.rounds
      const wins = Object.entries(stats.winRate)
        .map(([kind, rate]) => `${kind} ${percent(rate)}`)
        .join(', ')
      lines.push(
        `  ${tableName(bots)}`,
        `    rounds: mean ${mean.toFixed(1)}, median ${median}, 90th ${p90}, max ${max}` +
          ` | minutes: mean ${minutesAtNormalPace(mean).toFixed(1)}, median ${minutesAtNormalPace(median).toFixed(1)}, 90th ${minutesAtNormalPace(p90).toFixed(1)}, max ${minutesAtNormalPace(max).toFixed(1)}`,
        `    shared wins ${percent(stats.sharedWins)} | reached 4x4 ${percent(stats.reachedSmallestGrid)} | storm ${percent(stats.stormed)} | wins per seat: ${wins}`,
      )
    }
  }
  return lines.join('\n')
}
