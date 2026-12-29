// ABOUTME: Sketch Showdown's sample screens for the admin Screens page: one seeded game played by the real rules, with a doodle
// ABOUTME: per team, stopped at each moment worth checking. Tapping, drawing or guessing on a sample carries on with the real rules.
// The waiting room's teams and the roster come first: made-up picks, kept on the sample itself.
import { useState, type ComponentType } from 'react'
import type { TeamMode } from '../../engine/net/rooms'
import { seededRandom } from '../../engine/seededRandom'
import { SAMPLE_ME, SAMPLE_NAMES, samplePlayerIds, useSampleLooks } from '../room/samplePlayers'
import { TeamPicker } from '../room/TeamPicker'
import { pickedTeams, placeUnassigned, shuffledTeams, teamsProblem, type TeamPicks } from '../room/teamPicks'
import { TeamRoster, TvTeamRoster } from '../room/TeamRoster'
import { TvFrame } from '../room/TvFrame'
import type { ScreenSample } from '../screenSamples'
import type { PlayerId, RulesContext } from '../types'
import { Gallery } from './Gallery'
import { guessMatches } from './matching'
import { PhoneScreen, SketchShowdownTitle } from './PhoneScreen'
import { BOT_TEAM_NOTE, TEAM_SIZES } from './roomTeams'
import {
  COUNTDOWN_SECONDS,
  currentRound,
  DEFAULT_SETTINGS,
  type GuessLimit,
  playerView,
  sketchShowdownRules,
  TEAM_INDEXES,
  tvView,
  type BrushSize,
  type Phase,
  type SketchShowdownInput,
  type SketchShowdownState,
  type Stroke,
  type TeamIndex,
} from './rules'
import { TEAM_LOOKS } from './teams'
import { TvScreen } from './TvScreen'
import { sketchRoundLabel, sketchStatus } from './tvText'
import { manifest } from './manifest'

const PLAYERS = samplePlayerIds()
/** Pencils get the shown player and the next three; Crayons the last three. */
const TEAMS: [PlayerId[], PlayerId[]] = [PLAYERS.slice(0, 4), PLAYERS.slice(4)]
/** Who wins each regular round, one per player on the bigger team: level at the end, so the game goes to sudden death. */
const WINNERS: TeamIndex[] = [0, 1, 1, 0]
/** Each team's nominee for the sudden-death round: not the shown player, who guesses in it. */
const NOMINEES: [PlayerId, PlayerId] = [TEAMS[0][1], TEAMS[1][0]]

/** The samples take every guess as a real word, so no word list loads: the answer and its other forms win, a typo doesn't. */
const isWord = () => true
const RULES = sketchShowdownRules(isWord)

/** Seconds on the clock in each timed step. */
const SECONDS: Record<Phase, number | null> = { pick: 11, countdown: 3, race: 24, reveal: null, vote: 9, over: null }
const LAST_SECONDS = 4

const WRONG_GUESSES = ['banana', 'robot', 'cloud', 'shoe', 'kite', 'spoon', 'moon', 'boat', 'lamp', 'ladder', 'pizza', 'drum', 'whale', 'sock']
/** Wrong guesses each team makes in a race. */
const WRONG_PER_TEAM = 3

function brush(color: number, size: BrushSize, points: [number, number][]): Stroke {
  return { tool: 'brush', color, size, points }
}

function circle(x: number, y: number, radius: number): [number, number][] {
  return Array.from({ length: 25 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)]
  })
}

/** What each team's drawer draws every round, whatever the clue: a house under the sun, and a tree on a hill. */
const DOODLES: [Stroke[], Stroke[]] = [
  [
    brush(0, 'M', [[0.28, 0.52], [0.72, 0.52], [0.72, 0.86], [0.28, 0.86], [0.28, 0.52]]),
    brush(3, 'L', [[0.22, 0.52], [0.5, 0.26], [0.78, 0.52]]),
    brush(10, 'M', [[0.45, 0.86], [0.45, 0.66], [0.56, 0.66], [0.56, 0.86]]),
    brush(5, 'L', circle(0.82, 0.16, 0.07)),
  ],
  [
    brush(6, 'M', [[0.05, 0.85], [0.3, 0.78], [0.6, 0.8], [0.95, 0.88]]),
    brush(10, 'L', [[0.5, 0.8], [0.5, 0.5]]),
    brush(6, 'XL', circle(0.5, 0.36, 0.14)),
    brush(7, 'M', [[0.12, 0.2], [0.2, 0.14], [0.3, 0.2]]),
  ],
]

/** The game at one moment, with the time on the samples' own clock (milliseconds from the start of the game). */
interface Moment {
  state: SketchShowdownState
  now: number
}

interface RoundMoments {
  pick: Moment
  /** The Pencils' drawer has picked; the Crayons' drawer hasn't. */
  picked: Moment
  countdown: Moment
  /** Both drawings done and each team's wrong guesses in. */
  race: Moment
  reveal: Moment
  /** The reveal had time run out instead. */
  nobody: Moment
  /** A wrong guess nobody has made this round. */
  spareGuess: string
}

/** One seeded game, stopped at each moment the samples show. */
function moments() {
  const random = seededRandom('sketch-showdown-samples')
  let clock = 0
  /** The rules' context, this many seconds after the last one. */
  const after = (seconds: number): RulesContext => {
    clock += seconds * 1000
    return { now: clock, random }
  }
  const at = (state: SketchShowdownState): Moment => ({ state, now: clock })

  /** Plays the round that `start` is picking for: the drawers pick different clues, draw, and guessers miss until `winner` gets it. */
  function playRound(start: SketchShowdownState, winner: TeamIndex): RoundMoments {
    const pick = at(start)
    const { drawers } = currentRound(start)
    const picked = at(RULES.onInput(start, drawers[0], { type: 'pick', option: 0 }, after(4)))
    const countdown = at(RULES.onInput(picked.state, drawers[1], { type: 'pick', option: 1 }, after(3)))
    let state = RULES.onTimer(countdown.state, after(COUNTDOWN_SECONDS))
    const clue = currentRound(state).clue!
    const offset = (start.rounds.length - 1) * WRONG_PER_TEAM
    const wrong = [...WRONG_GUESSES.slice(offset), ...WRONG_GUESSES.slice(0, offset)].filter((word) => !guessMatches(word, clue, isWord))
    const guessers = TEAM_INDEXES.map((team) => start.teams[team].filter((id) => id !== drawers[team]))
    for (const team of TEAM_INDEXES) {
      for (const stroke of DOODLES[team]) state = RULES.onInput(state, drawers[team], { type: 'stroke', stroke }, after(2))
    }
    for (let i = 0; i < WRONG_PER_TEAM; i++) {
      for (const team of TEAM_INDEXES) {
        const text = wrong[team * WRONG_PER_TEAM + i]
        state = RULES.onInput(state, guessers[team][i % guessers[team].length], { type: 'guess', text }, after(3))
      }
    }
    const race = at(state)
    // A teammate of the shown player gets it when their team wins, so the reveal names someone else.
    const solver = guessers[winner].find((id) => id !== SAMPLE_ME) ?? guessers[winner][0]
    const reveal = at(RULES.onInput(state, solver, { type: 'guess', text: clue.answer }, after(5)))
    const nobody = at(RULES.onTimer(state, after(0)))
    return { pick, picked, countdown, race, reveal, nobody, spareGuess: wrong[TEAM_INDEXES.length * WRONG_PER_TEAM] }
  }

  let state = RULES.setup(PLAYERS, DEFAULT_SETTINGS, after(0), TEAMS)
  const rounds: RoundMoments[] = []
  for (const winner of WINNERS) {
    const round = playRound(state, winner)
    rounds.push(round)
    state = RULES.onTimer(round.reveal.state, after(8))
  }
  const vote = at(state)
  for (const team of TEAM_INDEXES) {
    for (const voter of TEAMS[team]) state = RULES.onInput(state, voter, { type: 'vote', nominee: NOMINEES[team] }, after(1))
  }
  const suddenDeath = playRound(RULES.onTimer(state, after(2)), 0)
  const over = at(RULES.onTimer(suddenDeath.reveal.state, after(8)))

  const draws = (round: RoundMoments) => currentRound(round.pick.state).drawers.includes(SAMPLE_ME)
  return {
    /** The round the shown player draws in, and the first one they guess in. */
    drawing: rounds.find(draws)!,
    guessing: rounds.find((round) => !draws(round))!,
    won: rounds[WINNERS.indexOf(0)],
    lost: rounds[WINNERS.indexOf(1)],
    vote,
    suddenDeath,
    over,
  }
}

interface SampleOptions {
  /** Seconds on the clock, when not the step's usual. */
  secondsLeft?: number
  /** A guess the shown player sends as the sample opens, so its 2-second lockout shows. */
  firstGuess?: string
}

function phone(start: Moment, options: SampleOptions): ComponentType {
  return function Phone() {
    // The samples' clock carries on from this moment while the sample is open; lockouts reach the screen in real time, as in a room.
    const [ahead] = useState(() => Date.now() - start.now)
    const context = (): RulesContext => ({ now: Date.now() - ahead, random: Math.random })
    const [state, setState] = useState(() =>
      options.firstGuess === undefined
        ? start.state
        : RULES.onInput(start.state, SAMPLE_ME, { type: 'guess', text: options.firstGuess }, { now: start.now, random: Math.random }),
    )
    const apply = (input: SketchShowdownInput) => setState((s) => RULES.onInput(s, SAMPLE_ME, input, context()))
    const tick = () => setState((s) => RULES.onTimer(s, context()))
    const view = playerView(state, SAMPLE_ME)
    const gallery = tvView(state).gallery
    return (
      <PhoneScreen
        view={{ ...view, lockedUntil: view.lockedUntil + ahead }}
        player={SAMPLE_ME}
        names={SAMPLE_NAMES}
        teammates={state.teams[view.team]}
        isHost
        secondsLeft={state.phase === start.state.phase ? (options.secondsLeft ?? SECONDS[state.phase]) : SECONDS[state.phase]}
        onPick={(option) => apply({ type: 'pick', option })}
        onStroke={(stroke) => apply({ type: 'stroke', stroke })}
        onUndo={() => apply({ type: 'undo' })}
        onClear={() => apply({ type: 'clear' })}
        onGuess={(text) => apply({ type: 'guess', text })}
        onVote={(nominee) => apply({ type: 'vote', nominee })}
        onNext={tick}
        raceAction={
          <button type="button" className="phone-link phone-link--quiet" data-testid="sst-end-round" onClick={tick}>
            End round
          </button>
        }
        summaryAction={
          <>
            {gallery && <Gallery items={gallery} />}
            <button type="button" className="phone-button" data-testid="room-play-again">
              Play again
            </button>
          </>
        }
      />
    )
  }
}

function tv(start: Moment, options: SampleOptions): ComponentType {
  return function Tv() {
    const looks = useSampleLooks()
    const view = tvView(start.state)
    return (
      <TvFrame title={manifest.title} aside={sketchRoundLabel(view)} status={sketchStatus(view)}>
        <TvScreen view={view} looks={looks} secondsLeft={options.secondsLeft ?? SECONDS[view.phase]} />
      </TvFrame>
    )
  }
}

function sample(id: string, name: string, at: Moment, options: SampleOptions = {}): ScreenSample {
  return { id, name, Phone: phone(at, options), Tv: tv(at, options) }
}

const game = moments()

const TEAM_NAMES = [TEAM_LOOKS[0].name, TEAM_LOOKS[1].name] as const

/** The teams in the waiting room, as the host or as a player; taps change the sample's own picks. */
function teamsSample(id: string, name: string, mode: TeamMode, isHost: boolean, start: TeamPicks, fixed?: string): ScreenSample {
  function Phone() {
    const looks = useSampleLooks()
    const [teams, setTeams] = useState({ mode, picks: start })
    const picked = pickedTeams(teams.picks, PLAYERS)
    return (
      <div className="room-waiting">
        <TeamPicker
          teamLooks={TEAM_LOOKS}
          mode={teams.mode}
          teams={picked.teams}
          unassigned={picked.unassigned}
          looks={looks}
          me={SAMPLE_ME}
          isHost={isHost}
          fixed={fixed}
          problem={teamsProblem(picked, TEAM_SIZES, TEAM_NAMES, SAMPLE_NAMES)}
          onMode={(next) => setTeams({ mode: next, picks: next === 'random' ? placeUnassigned(teams.picks, PLAYERS, Math.random) : teams.picks })}
          onPlace={(player, team) => setTeams({ ...teams, picks: { ...teams.picks, [player]: team } })}
          onShuffle={() => setTeams({ ...teams, picks: shuffledTeams(PLAYERS, Math.random) })}
        />
      </div>
    )
  }
  return { id, name, Phone }
}

function rosterSample(id: string, name: string, isHost: boolean): ScreenSample {
  return {
    id,
    name,
    Phone: function Phone() {
      const looks = useSampleLooks()
      return <TeamRoster Title={SketchShowdownTitle} teamLooks={TEAM_LOOKS} roster={TEAMS} looks={looks} me={SAMPLE_ME} isHost={isHost} onStart={() => {}} onBack={() => {}} />
    },
    Tv: function Tv() {
      const looks = useSampleLooks()
      return <TvTeamRoster title={manifest.title} teamLooks={TEAM_LOOKS} roster={TEAMS} looks={looks} />
    },
  }
}

const SPLIT: TeamPicks = Object.fromEntries([...TEAMS[0].map((id) => [id, 0]), ...TEAMS[1].map((id) => [id, 1])])
/** Two people haven't picked yet, the shown player among them. */
const HALF_PICKED: TeamPicks = Object.fromEntries(Object.entries(SPLIT).filter(([id]) => id !== SAMPLE_ME && id !== TEAMS[1][2]))
/** Everyone is placed, with Crayons one short of a team. */
const LOPSIDED: TeamPicks = { ...Object.fromEntries(PLAYERS.map((id) => [id, 0])), [TEAMS[1][0]]: 1 }

/** The same moment in a game where the host limited guesses per drawing. */
function limited(at: Moment, guessLimit: GuessLimit): Moment {
  return { ...at, state: { ...at.state, settings: { ...at.state.settings, guessLimit } } }
}

function roundOf(round: RoundMoments): string {
  return `round ${round.pick.state.rounds.length}`
}

export const SAMPLES: ScreenSample[] = [
  teamsSample('teams-random', 'Waiting room teams, host: random split with Shuffle', 'random', true, SPLIT),
  teamsSample('teams-pick', 'Waiting room teams, a player: players pick, two with no team yet', 'pick', false, HALF_PICKED),
  teamsSample('teams-pick-host', 'Waiting room teams, host: players pick, two with no team yet', 'pick', true, HALF_PICKED),
  teamsSample('teams-assign', 'Waiting room teams, host assigns: Crayons too small to start', 'assign', true, LOPSIDED),
  teamsSample('teams-bots', 'Waiting room teams with bots chosen: nobody picks', 'random', true, SPLIT, BOT_TEAM_NOTE),
  rosterSample('roster', 'Team roster after Start, host: Start the game or Back', true),
  rosterSample('roster-player', 'Team roster after Start, a player', false),
  sample('pick', `Drawer picking a clue (${roundOf(game.drawing)})`, game.drawing.pick),
  sample('picked', 'Drawer has picked, waiting for the other drawer', game.drawing.picked),
  sample('countdown', 'Countdown as the drawer, 3 seconds left', game.drawing.countdown),
  sample('race-drawer', 'Race as the drawer: tools, a drawing and the team guess strip', game.drawing.race),
  sample('race-guesser', `Race as a guesser, wrong guesses in the strip (${roundOf(game.guessing)})`, game.guessing.race),
  sample('race-limit', 'Race as a guesser, 3 guesses each: guesses left', limited(game.guessing.race, 'three')),
  sample('race-limit-one', 'Race as a guesser, 1 guess each', limited(game.guessing.race, 'one')),
  sample('race-locked', 'Race as a guesser, just guessed wrong: locked out for 2 seconds', game.guessing.race, { firstGuess: game.guessing.spareGuess }),
  sample('reveal-won', `Reveal: my team got it (${roundOf(game.won)})`, game.won.reveal),
  sample('reveal-lost', `Reveal: the other team got it (${roundOf(game.lost)})`, game.lost.reveal),
  sample('reveal-nobody', 'Reveal: time ran out and nobody got it', game.guessing.nobody),
  sample('vote', 'Sudden-death vote, level at 2 to 2', game.vote),
  sample('sudden-death', `Sudden-death race as a guesser, ${LAST_SECONDS} seconds left`, game.suddenDeath.race, { secondsLeft: LAST_SECONDS }),
  sample('over', 'Game over, with the gallery', game.over),
]
