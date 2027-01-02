// ABOUTME: The admin page (#/admin): tabs for players (who hosts, who playtests, admins, points), lobbies (open now, and the history of saved games), games (on or off), points (seasons and point changes), screens and logo drafts, then your style.
// ABOUTME: A past lobby (#/admin/lobby/<id>) and a game (#/admin/game/<id>, where Pop Quiz keeps its quizzes) open their own pages too.
// ABOUTME: A player's name opens their own page (#/admin/player/<uid>): their profile, points, access and sign-in email (with a link to email them), marked as an admin's edit of someone else.
// ABOUTME: Plain and dense on purpose, with no lobby style: tables of information first. Shown only to admins; the database rules refuse these changes from anyone else.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { planMerge } from '../engine/accountMerge'
import { standings } from '../engine/leaderboard'
import { lobbyTotals, pastLobbies, type PastLobby } from '../engine/lobbyHistory'
import {
  closeRoom,
  closeRooms,
  deleteResult,
  mergePlayers,
  resetProfile,
  setAdmin,
  setHost,
  setPlaytester,
  watchAdmins,
  watchOpenRooms,
  watchPlayers,
  type OpenRoom,
} from '../engine/net/admin'
import { emailPasswordReset, emailSignInLink } from '../engine/net/auth'
import { watchEmails } from '../engine/net/emails'
import { setGameOff } from '../engine/net/gameSwitches'
import { SIGN_IN_EMAIL_SENDER } from './signInEmail'
import { saveProfile, type Profile } from '../engine/net/profiles'
import { LOBBY } from '../engine/net/rooms'
import { addScoreAdjustment, resetEveryonesScores, resetPlayerScores, watchScores, type Scores } from '../engine/net/scores'
import { gameTitle, LINEUP, type GamePhase } from '../games/lineup'
import { FrameTop, MenuItems } from '../ui/FrameMenu'
import { CodeBoxes } from '../ui/CodeBoxes'
import { ColorSwatches } from '../ui/ColorSwatches'
import { ConfirmButton } from '../ui/ConfirmButton'
import { OptionRow } from '../ui/OptionRow'
import '../ui/PhoneForm.css'
import { PLAYER_COLORS } from '../ui/playerColors'
import { StyleCards } from '../ui/StyleCards'
import { SymbolPicker } from '../ui/SymbolPicker'
import { TabPanel, Tabs } from '../ui/Tabs'
import { Field, TextField } from '../ui/TextField'
import { LOBBY_STYLES, type LobbyStyleId } from '../ui/themes/lobbyStyles'
import { useLobbyStyle } from '../ui/themes/useLobbyStyle'
import { PlayerBadge } from './PlayerBadge'
import { LogosPanel } from './AdminLogos'
import { SignUpRequests } from './AdminSignUps'
import { PopQuizPanel, PopQuizSwitchButton } from './AdminPopQuiz'
import { howToPlayFor } from './howToPlayPages'
import { useGamesOff, usePopQuizSwitch } from './useClosedGames'
import { goTo, href } from './useHashRoute'
import { useMe } from './useMe'
import { useProfileDraft } from './useProfileDraft'
import './Admin.css'

interface AdminProps {
  style: LobbyStyleId
  onStyleChange: (style: LobbyStyleId) => void
  /** The page open under the tabs (#/admin/player/<uid>, #/admin/lobby/<id>, #/admin/game/<id>); the tabs when left out. */
  open?: AdminSubPage
}

export interface AdminSubPage {
  kind: 'player' | 'lobby' | 'game'
  id: string
}

/** The tab each kind of page belongs to, and the words on the way back to it. */
const SUB_PAGE_HOME: Record<AdminSubPage['kind'], { tab: AdminTab; back: string }> = {
  player: { tab: 'players', back: 'All players' },
  lobby: { tab: 'lobbies', back: 'All lobbies' },
  game: { tab: 'games', back: 'All games' },
}

/** The page around the admin screens: wide, plain and left-aligned, with the same top-left menu as every phone screen. */
function AdminFrame({ children }: { children?: ReactNode }) {
  return (
    <main className="admin-page" aria-label="Admin">
      <div className="admin-page__inner">
        <FrameTop>{children}</FrameTop>
      </div>
    </main>
  )
}

export function Admin({ style, onStyleChange, open }: AdminProps) {
  const me = useMe()
  if (me.kind === 'checking' || (me.kind === 'signed-in' && me.profile === undefined)) {
    return <AdminFrame />
  }
  if (me.kind !== 'signed-in' || !me.isAdmin) {
    return (
      <AdminFrame>
        <h1 className="admin-page__title">Admin</h1>
        <p className="admin-note" data-testid="admin-only">
          This page is for admins.
        </p>
        <MenuItems>
          <a href={href('home')} data-testid="menu-home">
            Home
          </a>
        </MenuItems>
      </AdminFrame>
    )
  }
  return <AdminPage selfUid={me.player.uid} style={style} onStyleChange={onStyleChange} open={open} />
}

type AdminTab = 'players' | 'games' | 'lobbies' | 'points' | 'screens' | 'logos'
const TABS: { id: AdminTab; label: string }[] = [
  { id: 'players', label: 'Players' },
  { id: 'games', label: 'Games' },
  { id: 'lobbies', label: 'Lobbies' },
  { id: 'points', label: 'Points' },
  { id: 'screens', label: 'Screens' },
  { id: 'logos', label: 'Logos' },
]

interface AdminData {
  profiles: Record<string, Profile>
  playtesters: Record<string, boolean>
  hosts: Record<string, boolean>
  admins: Record<string, boolean>
  /** Sign-in emails by player id: only players who have opened the site since emails were recorded. */
  emails: Record<string, string>
  scores: Scores | null
  rooms: OpenRoom[]
}

/** Runs an admin change, turning a failure into a message on the page. */
/** Runs an admin change; true when it saved. A failure shows at the top of the page. */
const POP_QUIZ = 'pop-quiz'

type Run = (action: () => Promise<void>, failure: string) => Promise<boolean>

function roomGameTitle(id: string): string {
  return id === LOBBY ? "Tonight's lobby" : gameTitle(id)
}

function dateText(at: number): string {
  return at ? new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'unknown time'
}

function nameOf(data: AdminData, uid: string): string {
  return data.profiles[uid]?.username ?? 'Former player'
}

function AdminPage({ selfUid, style, onStyleChange, open }: { selfUid: string } & AdminProps) {
  const [tab, setTab] = useState<AdminTab>('players')
  // Opening a player, lobby or game page picks its tab, so the way back lands on the list it belongs to.
  const [openKind, setOpenKind] = useState(open?.kind)
  if (open?.kind !== openKind) {
    setOpenKind(open?.kind)
    if (open) setTab(SUB_PAGE_HOME[open.kind].tab)
  }
  const [problem, setProblem] = useState('')
  const [data, setData] = useState<AdminData>({ profiles: {}, playtesters: {}, hosts: {}, admins: {}, emails: {}, scores: null, rooms: [] })
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const failed = (error: Error) => {
      console.error('Reading admin data failed', error)
      setProblem("Couldn't load everything. Check you're online.")
    }
    const stops = [
      watchPlayers((profiles, playtesters, hosts) => {
        setData((d) => ({ ...d, profiles, playtesters, hosts }))
        setLoaded(true)
      }, failed),
      watchAdmins((admins) => setData((d) => ({ ...d, admins })), failed),
      watchEmails((emails) => setData((d) => ({ ...d, emails })), failed),
      watchScores((scores) => setData((d) => ({ ...d, scores })), failed),
      watchOpenRooms((rooms) => setData((d) => ({ ...d, rooms })), failed),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])

  const run: Run = async (action, failure) => {
    setProblem('')
    try {
      await action()
      return true
    } catch (error) {
      console.error(failure, error)
      setProblem(`${failure}. Check you're online and try again.`)
      return false
    }
  }

  if (open) {
    return (
      <AdminFrame>
        <PlayerBadge />
        <h1 className="admin-page__title">Admin</h1>
        {problem && (
          <p className="admin-problem" role="alert">
            {problem}
          </p>
        )}
        {!loaded && !problem && <p className="admin-note">Loading...</p>}
        {loaded && open.kind === 'player' && <PlayerPage key={open.id} uid={open.id} data={data} selfUid={selfUid} run={run} />}
        {loaded && open.kind === 'lobby' && <LobbyPage lobbyId={open.id} data={data} run={run} />}
        {loaded && open.kind === 'game' && <GamePage gameId={open.id} run={run} />}
        <MenuItems>
          <a href={href('admin')} data-testid="admin-back">
            {SUB_PAGE_HOME[open.kind].back}
          </a>
          <a href={href('home')} data-testid="menu-home">
            Home
          </a>
        </MenuItems>
      </AdminFrame>
    )
  }

  return (
    <AdminFrame>
      <PlayerBadge />
      <h1 className="admin-page__title">Admin</h1>
      {problem && (
        <p className="admin-problem" role="alert">
          {problem}
        </p>
      )}
      <Tabs tabs={TABS} current={tab} idPrefix="admin" label="Admin sections" onChange={setTab} />
      <TabPanel idPrefix="admin" id={tab}>
        {!loaded && !problem && <p className="admin-note">Loading...</p>}
        {loaded && tab === 'players' && <PlayersPanel data={data} selfUid={selfUid} run={run} />}
        {loaded && tab === 'lobbies' && <LobbiesPanel data={data} run={run} />}
        {loaded && tab === 'games' && <GamesPanel run={run} />}
        {loaded && tab === 'points' && <PointsPanel data={data} run={run} />}
        {loaded && tab === 'screens' && (
          <>
            <p className="admin-note">Every game's phone and TV screens at made-up moments, in each lobby style.</p>
            <a className="admin-button admin-button--main admin-link" href={href('screens')} data-testid="admin-screens">
              Open Screens
            </a>
          </>
        )}
        {loaded && tab === 'logos' && <LogosPanel />}
      </TabPanel>
      <details className="admin-fold">
        <summary id="admin-style-heading" data-testid="admin-style-toggle">
          Your style: {LOBBY_STYLES.find((entry) => entry.id === style)?.label}
        </summary>
        <StyleCards current={style} size="phone" labelledBy="admin-style-heading" onPick={onStyleChange} />
      </details>
      <MenuItems>
        <a href={href('home')} data-testid="admin-back">
          Home
        </a>
      </MenuItems>
    </AdminFrame>
  )
}

// ---------- Players ----------

/** A player's leaderboard total, rounded as the tables show it. */
function totalOf(data: AdminData, uid: string): number {
  const totals = data.scores ? standings(data.scores.games, data.scores.adjustments, data.scores.resets, 'all') : []
  return Math.round(totals.find((row) => row.uid === uid)?.total ?? 0)
}

/** What was last typed into Find a player, so it is still there on the way back from a player's page. */
let lastSearch = ''

function PlayersPanel({ data, selfUid, run }: { data: AdminData; selfUid: string; run: Run }) {
  const [search, setSearch] = useState(lastSearch)
  const totals = data.scores ? standings(data.scores.games, data.scores.adjustments, data.scores.resets, 'all') : []
  const everyone = Object.entries(data.profiles).sort(([, a], [, b]) => a.username.localeCompare(b.username))
  const wanted = search.trim().toLowerCase()
  const rows = everyone.filter(
    ([uid, profile]) =>
      profile.username.toLowerCase().includes(wanted) || profile.initials.toLowerCase() === wanted || (wanted !== '' && (data.emails[uid] ?? '').toLowerCase().includes(wanted)),
  )
  return (
    <>
      <SignUpRequests run={run} />
      <div className="admin-search">
        <label htmlFor="admin-search">Find a player</label>
        <input
          id="admin-search"
          type="search"
          autoComplete="off"
          value={search}
          data-testid="admin-search"
          onChange={(event) => {
            lastSearch = event.target.value
            setSearch(event.target.value)
          }}
        />
        <span role="status" data-testid="admin-search-count">
          {wanted ? `${rows.length} of ${everyone.length}` : everyone.length} {everyone.length === 1 ? 'player' : 'players'}
        </span>
      </div>
      <p className="admin-note">
        Tap a name for the player's profile, points and reset. Host: may open rooms and save results. Playtest: sees games still in testing. Admins always have
        both.
      </p>
      <div>
        <table className="admin-table admin-table--players" data-testid="admin-players">
          <caption className="visually-hidden">Players</caption>
          <thead>
            <tr>
              <th scope="col">Player</th>
              <th scope="col" className="admin-table__num">
                Points
              </th>
              <th scope="col">Host</th>
              <th scope="col">Playtest</th>
              <th scope="col">Admin</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([uid, profile]) => (
              <PlayerRow
                key={uid}
                uid={uid}
                profile={profile}
                isSelf={uid === selfUid}
                playtester={data.playtesters[uid] === true}
                host={data.hosts[uid] === true}
                admin={data.admins[uid] === true}
                total={Math.round(totals.find((row) => row.uid === uid)?.total ?? 0)}
                run={run}
              />
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

interface PlayerAccess {
  uid: string
  name: string
  isSelf: boolean
  playtester: boolean
  host: boolean
  admin: boolean
  run: Run
}

/** Host on or off: who may open rooms. An admin, and you yourself, always host: the switch shows On and doesn't change. */
function HostSwitch({ uid, name, isSelf, host, admin, run }: PlayerAccess) {
  const fixed = isSelf || admin
  return (
    <button
      type="button"
      className="admin-switch"
      aria-pressed={host || fixed}
      aria-disabled={fixed || undefined}
      aria-label={`Host, ${name}: ${host || fixed ? 'on' : 'off'}`}
      data-testid={`admin-host-${uid.slice(0, 6)}`}
      onClick={() => {
        if (!fixed) void run(() => setHost(uid, !host), "Host didn't change")
      }}
    >
      {host || fixed ? 'On' : 'Off'}
    </button>
  )
}

/** Playtest on or off: who sees the games still in testing. Fixed On for admins and yourself, like Host. */
function PlaytestSwitch({ uid, name, isSelf, playtester, admin, run }: PlayerAccess) {
  const fixed = isSelf || admin
  return (
    <button
      type="button"
      className="admin-switch"
      aria-pressed={playtester || fixed}
      aria-disabled={fixed || undefined}
      aria-label={`Playtest, ${name}: ${playtester || fixed ? 'on' : 'off'}`}
      data-testid={`admin-solo-play-${uid.slice(0, 6)}`}
      onClick={() => {
        if (!fixed) void run(() => setPlaytester(uid, !playtester), "Playtest didn't change")
      }}
    >
      {playtester || fixed ? 'On' : 'Off'}
    </button>
  )
}

/** Admin on or off, asking for a second tap either way. You can't change your own. */
function AdminSwitch({ uid, isSelf, admin, run }: PlayerAccess) {
  const testId = `admin-admin-${uid.slice(0, 6)}`
  if (isSelf) {
    return (
      <button type="button" className="admin-switch" aria-pressed="true" aria-disabled="true" aria-label="Admin: you" data-testid={testId}>
        You
      </button>
    )
  }
  return admin ? (
    <ConfirmButton
      label="On"
      confirmLabel="Tap again: remove admin"
      className="admin-switch admin-switch--on"
      testId={testId}
      onConfirm={() => void run(() => setAdmin(uid, false), "Admin didn't change")}
    />
  ) : (
    <ConfirmButton
      label="Off"
      confirmLabel="Tap again: make admin"
      className="admin-switch"
      testId={testId}
      onConfirm={() => void run(() => setAdmin(uid, true), "Admin didn't change")}
    />
  )
}

interface PlayerRowProps extends Omit<PlayerAccess, 'name'> {
  profile: Profile
  total: number
}

function PlayerRow({ profile, total, ...access }: PlayerRowProps) {
  const style = useLobbyStyle()
  const { uid, isSelf } = access
  const short = uid.slice(0, 6)
  const name = profile.username

  return (
    <tr data-testid={`admin-player-${short}`}>
      <th scope="row">
        <span className="admin-player__who">
          <span className="admin-player__dot" style={{ background: PLAYER_COLORS[style][profile.color] }} aria-hidden="true" />
          <a className="admin-player__name" href={href('admin', 'player', uid)} data-testid={`admin-edit-${short}`}>
            {name}
            {isSelf ? ' (you)' : ''}
          </a>
        </span>
      </th>
      <td className="admin-table__num" data-testid={`admin-total-${short}`}>
        {total}
      </td>
      <td>
        <HostSwitch {...access} name={name} />
      </td>
      <td>
        <PlaytestSwitch {...access} name={name} />
      </td>
      <td>
        <AdminSwitch {...access} name={name} />
      </td>
    </tr>
  )
}

/**
 * One player's own page: a banner that says whose profile this is, then their access, profile and points.
 * Everything here changes that player, not the admin doing it.
 */
/** For one person with two accounts: moves this account's saved games and score changes to the account they keep, and clears this profile. */
function MergeAway({ uid, name, data, run }: { uid: string; name: string; data: AdminData; run: Run }) {
  const [into, setInto] = useState('')
  const short = uid.slice(0, 6)
  const others = Object.entries(data.profiles)
    .filter(([other]) => other !== uid)
    .sort(([, a], [, b]) => a.username.localeCompare(b.username))
  const kept = data.profiles[into]
  const plan = kept && data.scores ? planMerge(data.scores.games, data.scores.adjustments, data.scores.resets, uid, into) : null
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

  async function merge() {
    if (!plan || !kept || !data.scores) return
    const games = data.scores.games
    const merged = await run(() => mergePlayers(uid, into, plan, games), "The accounts didn't merge")
    if (merged) goTo('admin', 'player', into)
  }

  return (
    <section className="admin-section" aria-labelledby="admin-merge-heading">
      <h3 className="admin-heading" id="admin-merge-heading">
        Merge into another player
      </h3>
      <p className="admin-note">
        For one person with two accounts. {name}'s saved games and point changes move to the account they keep, and this profile is cleared. It can't be undone.
      </p>
      <label className="admin-merge__pick" htmlFor="admin-merge-into">
        <span>The account they keep</span>
        <select id="admin-merge-into" value={into} data-testid="admin-merge-into" onChange={(event) => setInto(event.target.value)}>
          <option value="">Choose a player</option>
          {others.map(([other, profile]) => (
            <option key={other} value={other}>
              {profile.username}
              {data.emails[other] ? ` (${data.emails[other]})` : ''}
            </option>
          ))}
        </select>
      </label>
      {plan && kept && (
        <>
          <p className="admin-merge__plan" data-testid="admin-merge-plan">
            Moves {count(plan.games.length, 'game', 'games')} and {count(plan.adjustments.length, 'point change', 'point changes')} ({count(plan.points, 'point', 'points')}) to{' '}
            {kept.username}.{plan.shared.length > 0 && ` In ${count(plan.shared.length, 'game', 'games')} both accounts played, ${kept.username}'s result stays and ${name}'s is removed.`}
          </p>
          <ConfirmButton
            label={`Merge into ${kept.username}`}
            confirmLabel="Tap again to merge"
            className="admin-button admin-button--start"
            testId={`admin-merge-${short}`}
            onConfirm={() => void merge()}
          />
        </>
      )}
    </section>
  )
}

const LINK_RESULT = {
  'daily-limit': "Not sent: the site has used today's sign-in emails (5 a day). Try again tomorrow.",
  'reset-limit': "Not sent: the site has used today's password emails. Try again tomorrow.",
  failed: "Not sent. Check you're online and try again.",
}

/** The player's sign-in email, and buttons that email them a link to pick a password or a one-time sign-in link: for someone who can't get back into their account. */
function SignInHelp({ name, short, email, isSelf }: { name: string; short: string; email: string | undefined; isSelf: boolean }) {
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState('')

  async function send(address: string) {
    setSending(true)
    setResult('')
    const outcome = await emailSignInLink(address)
    setSending(false)
    setResult(
      outcome === 'sent'
        ? `Sent to ${address}, from ${SIGN_IN_EMAIL_SENDER}. It may land in spam. The link asks them to type this email, then signs them in on that phone.`
        : LINK_RESULT[outcome],
    )
  }

  async function sendPasswordLink(address: string) {
    setSending(true)
    setResult('')
    const outcome = await emailPasswordReset(address)
    setSending(false)
    setResult(
      outcome === 'sent'
        ? `Sent to ${address}, from ${SIGN_IN_EMAIL_SENDER}. It may land in spam. The link opens a page where they pick a password; then they sign in with it.`
        : LINK_RESULT[outcome],
    )
  }

  return (
    <section className="admin-section" aria-labelledby="admin-sign-in-heading">
      <h3 className="admin-heading" id="admin-sign-in-heading">
        Sign-in
      </h3>
      {email ? (
        <>
          <p className="admin-sign-in__email" data-testid="admin-email">
            {email}
          </p>
          {!isSelf && (
            <>
              <p className="admin-note">
                Emails {name} a link to pick a password for this account, so they can sign in without an email from then on. These don't count toward the 5 a
                day.
              </p>
              <ConfirmButton
                label={sending ? 'Sending' : 'Email a password link'}
                confirmLabel="Tap again to send"
                className="admin-button admin-button--start"
                testId={`admin-send-password-${short}`}
                onConfirm={() => {
                  if (!sending) void sendPasswordLink(email)
                }}
              />
              <p className="admin-note">Emails {name} a link that signs them back into this account. The site can send 5 of these a day.</p>
              <ConfirmButton
                label={sending ? 'Sending' : 'Email a sign-in link'}
                confirmLabel="Tap again to send"
                className="admin-button admin-button--start"
                testId={`admin-send-link-${short}`}
                onConfirm={() => {
                  if (!sending) void send(email)
                }}
              />
            </>
          )}
        </>
      ) : (
        <p className="admin-note" data-testid="admin-no-email">
          No email recorded yet. It is saved the next time {name} opens the site while signed in.
        </p>
      )}
      <p className="admin-saved" role="status" data-testid="admin-link-result">
        {result}
      </p>
    </section>
  )
}

function PlayerPage({ uid, data, selfUid, run }: { uid: string; data: AdminData; selfUid: string; run: Run }) {
  const style = useLobbyStyle()
  const [saved, setSaved] = useState(false)
  const profile = data.profiles[uid]
  if (!profile) {
    return (
      <>
        <p className="admin-note" data-testid="admin-no-player">
          There's no player with that id. They may have been reset.
        </p>
        <a className="admin-button admin-link" href={href('admin')} data-testid="admin-all-players">
          All players
        </a>
      </>
    )
  }
  const isSelf = uid === selfUid
  const name = profile.username
  const short = uid.slice(0, 6)
  const total = totalOf(data, uid)
  const access: PlayerAccess = {
    uid,
    name,
    isSelf,
    playtester: data.playtesters[uid] === true,
    host: data.hosts[uid] === true,
    admin: data.admins[uid] === true,
    run,
  }
  return (
    <div className="admin-player-page" data-testid={`admin-player-page-${short}`}>
      <a className="admin-button admin-link" href={href('admin')} data-testid="admin-all-players">
        <span aria-hidden="true">&lt;</span> All players
      </a>
      <div className="admin-editing" data-own={isSelf || undefined} data-testid="admin-editing">
        <span className="admin-player__dot" style={{ background: PLAYER_COLORS[style][profile.color] }} aria-hidden="true" />
        <h2 className="admin-editing__name">{name}</h2>
        <p className="admin-editing__what">
          {isSelf ? 'This is your own profile.' : `Admin edit: you are changing ${name}'s profile, not your own.`}
        </p>
      </div>

      <section className="admin-section" aria-labelledby="admin-access-heading">
        <h3 className="admin-heading" id="admin-access-heading">
          Access
        </h3>
        <dl className="admin-access">
          <div>
            <dt>Host</dt>
            <dd>
              <HostSwitch {...access} /> <span className="admin-note">may open rooms and save results</span>
            </dd>
          </div>
          <div>
            <dt>Playtest</dt>
            <dd>
              <PlaytestSwitch {...access} /> <span className="admin-note">sees games still in testing</span>
            </dd>
          </div>
          <div>
            <dt>Admin</dt>
            <dd>
              <AdminSwitch {...access} /> <span className="admin-note">this page; always hosts and playtests</span>
            </dd>
          </div>
        </dl>
      </section>

      <SignInHelp key={uid} name={name} short={short} email={data.emails[uid]} isSelf={isSelf} />

      <section className="admin-section" aria-labelledby="admin-profile-heading">
        <h3 className="admin-heading" id="admin-profile-heading">
          Profile
        </h3>
        <ProfileEditor uid={uid} profile={profile} run={run} onChange={() => setSaved(false)} onDone={() => setSaved(true)} />
        {saved && (
          <p className="admin-saved" role="status" data-testid="admin-saved">
            Saved {name}'s profile.
          </p>
        )}
      </section>

      <section className="admin-section" aria-labelledby="admin-points-heading">
        <h3 className="admin-heading" id="admin-points-heading">
          Points
        </h3>
        <PointsEditor uid={uid} name={name} total={total} selfUid={selfUid} run={run} />
      </section>

      {!isSelf && <MergeAway key={`merge-${uid}`} uid={uid} name={name} data={data} run={run} />}

      {!isSelf && (
        <section className="admin-section" aria-labelledby="admin-reset-heading">
          <h3 className="admin-heading" id="admin-reset-heading">
            Reset
          </h3>
          <p className="admin-note">Clears {name}'s profile, so they set it up again the next time they sign in. Their saved games stay.</p>
          <ConfirmButton
            label="Reset profile"
            confirmLabel="Tap again to reset"
            className="admin-button admin-button--start"
            testId={`admin-reset-${short}`}
            onConfirm={() => void run(() => resetProfile(uid), "The profile didn't reset")}
          />
        </section>
      )}
    </div>
  )
}

const STYLE_IDS = LOBBY_STYLES.map((s) => s.id)
const STYLE_NAMES = Object.fromEntries(LOBBY_STYLES.map((s) => [s.id, s.label])) as Record<LobbyStyleId, string>

/** Another player's name, initials, color, symbol and style, with the same checks as Profile. */
function ProfileEditor({ uid, profile, run, onChange, onDone }: { uid: string; profile: Profile; run: Run; onChange: () => void; onDone: () => void }) {
  const style = useLobbyStyle()
  const draft = useProfileDraft(profile)
  const [theirStyle, setTheirStyle] = useState<LobbyStyleId>(profile.style ?? 'game-show')
  const short = uid.slice(0, 6)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (draft.check(true)) return
    if (await run(() => saveProfile(uid, { ...draft.toProfile(), style: theirStyle }), "The profile didn't save")) onDone()
  }

  return (
    <form className="admin-panel" noValidate onSubmit={save} onChange={onChange} onClick={onChange} aria-label={`Edit ${profile.username}`}>
      <TextField
        id={`admin-name-${short}`}
        label="Username"
        autoComplete="off"
        value={draft.username}
        error={draft.errors.username}
        testId={`admin-name-${short}`}
        onChange={draft.changeUsername}
      />
      <Field id={`admin-initials-${short}`} label="Initials" error={draft.errors.initials}>
        <CodeBoxes
          id={`admin-initials-${short}`}
          value={draft.initials}
          length={3}
          invalid={!!draft.errors.initials}
          describedBy={draft.errors.initials ? `admin-initials-${short}-error` : undefined}
          variant="initials"
          testId={`admin-initials-${short}`}
          onChange={draft.changeInitials}
        />
      </Field>
      <span className="field__label">Color</span>
      <ColorSwatches style={style} value={draft.color} testIdPrefix={`admin-color-${short}`} onPick={draft.setColor} />
      <span className="field__label">Symbol</span>
      <SymbolPicker colorHex={PLAYER_COLORS[style][draft.color]} value={draft.symbol} testIdPrefix={`admin-symbol-${short}`} onPick={draft.setSymbol} />
      <OptionRow label="Style" options={STYLE_IDS} names={STYLE_NAMES} value={theirStyle} onChoose={setTheirStyle} />
      <button type="submit" className="admin-button admin-button--main" data-testid={`admin-save-${short}`}>
        Save profile
      </button>
    </form>
  )
}

/** Add or take away points with a reason, or start this player again from 0. */
function PointsEditor({ uid, name, total, selfUid, run }: { uid: string; name: string; total: number; selfUid: string; run: Run }) {
  const [points, setPoints] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({ points: '', reason: '' })
  const saving = useRef(false)
  const short = uid.slice(0, 6)

  async function add(event: FormEvent) {
    event.preventDefault()
    const value = Number(points)
    const found = {
      points: points.trim() === '' || !Number.isInteger(value) || value === 0 || Math.abs(value) > 1000 ? 'Enter a whole number from -1000 to 1000, not 0.' : '',
      reason: reason.trim() === '' ? 'Say why, so the change makes sense later.' : reason.trim().length > 80 ? 'Keep it to 80 letters.' : '',
    }
    setErrors(found)
    if (found.points || found.reason || saving.current) return
    saving.current = true
    const saved = await run(() => addScoreAdjustment(uid, value, reason.trim(), selfUid), "The points didn't save")
    saving.current = false
    if (!saved) return
    setPoints('')
    setReason('')
  }

  return (
    <form className="admin-panel" noValidate onSubmit={add} aria-label={`Points for ${name}`}>
      <p className="admin-note">
        {name} has {total} leaderboard points. Use a minus sign to take points away.
      </p>
      <TextField id={`admin-pts-${short}`} label="Points" autoComplete="off" value={points} error={errors.points} testId={`admin-pts-${short}`} onChange={setPoints} />
      <TextField id={`admin-why-${short}`} label="Reason" autoComplete="off" value={reason} error={errors.reason} testId={`admin-why-${short}`} onChange={setReason} />
      <span className="admin-actions">
        <button type="submit" className="admin-button admin-button--main" data-testid={`admin-add-points-${short}`}>
          Change points
        </button>
        <ConfirmButton
          label={`Reset ${name} to 0`}
          confirmLabel="Tap again to reset to 0"
          className="admin-button"
          testId={`admin-zero-${short}`}
          onConfirm={() => void run(() => resetPlayerScores(uid), "The reset didn't save")}
        />
      </span>
    </form>
  )
}

// ---------- Scores ----------

/** Seasons (everyone back to 0) and the log of every point change an admin has made. */
function PointsPanel({ data, run }: { data: AdminData; run: Run }) {
  const changes = [...(data.scores?.adjustments ?? [])].sort((a, b) => b.at - a.at)
  const season = data.scores?.resets.everyone ?? 0
  return (
    <>
      <p className="admin-note">
        {season ? `This season started ${dateText(season)}.` : 'No season reset yet: every saved game counts.'} A new season starts everyone at 0; saved games stay in the
        database.
      </p>
      <ConfirmButton
        label="Start a new season"
        confirmLabel="Tap again: everyone back to 0"
        className="admin-button"
        testId="admin-new-season"
        onConfirm={() => void run(() => resetEveryonesScores(), "The new season didn't start")}
      />
      <h2 className="admin-heading">Point changes ({changes.length})</h2>
      {changes.length === 0 ? (
        <p className="admin-note">No point changes yet. Add one from a player's page: tap their name on the Players tab.</p>
      ) : (
        <div className="admin-scroll">
          <table className="admin-table" data-testid="admin-changes">
            <caption className="visually-hidden">Point changes, newest first</caption>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Player</th>
                <th scope="col" className="admin-table__num">
                  Points
                </th>
                <th scope="col">Reason</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((change) => (
                <tr key={change.id}>
                  <td className="admin-table__when">{dateText(change.at)}</td>
                  <th scope="row">{nameOf(data, change.uid)}</th>
                  <td className="admin-table__num">{change.points > 0 ? `+${change.points}` : change.points}</td>
                  <td>{change.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

// ---------- Games ----------

const PHASE_NAMES: Record<GamePhase, string> = {
  'not-started': 'Not started',
  design: 'Design',
  development: 'Development',
  'solo-test': 'Solo test',
  'group-test': 'Group test',
  production: 'Production',
}

/** A game's on or off switch. */
function GameSwitch({ id, title, on, run }: { id: string; title: string; on: boolean; run: Run }) {
  return (
    <button
      type="button"
      className="admin-switch"
      aria-pressed={on}
      aria-label={`${title}: ${on ? 'on, tap to turn off' : 'off, tap to turn on'}`}
      data-testid={`admin-switch-${id}`}
      onClick={() => void run(() => setGameOff(id, on), "The switch didn't change")}
    >
      {on ? 'On' : 'Off'}
    </button>
  )
}

/** One switch per game: off takes the game out of the picker, the vote, tonight's lobby, How to play and Solo play for everyone. */
function GameSwitches({ run }: { run: Run }) {
  const off = useGamesOff()
  const popQuiz = usePopQuizSwitch()
  const games = LINEUP.filter((game) => game.id !== POP_QUIZ)
  return (
    <section className="admin-section" aria-labelledby="admin-switches-heading">
      <h2 className="admin-heading" id="admin-switches-heading">
        Games in the lobby:{' '}
        <span role="status" data-testid="admin-switches-count">
          {games.length - games.filter((game) => off.has(game.id)).length} of {games.length} on
        </span>
      </h2>
      <p className="admin-note">
        Off hides a game from the picker, the vote, tonight's lobby, How to play and Solo play for everyone. Nothing is deleted, and a game already running
        carries on. A game's name opens its page. {gameTitle(POP_QUIZ)} is switched on its own page, where its quizzes are.
      </p>
      <div className="admin-scroll">
        <table className="admin-table" data-testid="admin-switches">
          <caption className="visually-hidden">Games, in lineup order</caption>
          <thead>
            <tr>
              <th scope="col" className="admin-table__num">
                No.
              </th>
              <th scope="col">Game</th>
              <th scope="col">Phase</th>
              <th scope="col">In the lobby</th>
            </tr>
          </thead>
          <tbody>
            {LINEUP.map((game) => (
              <tr key={game.id}>
                <td className="admin-table__num">{game.number}</td>
                <th scope="row">
                  <a className="admin-player__name" href={href('admin', 'game', game.id)} data-testid={`admin-open-game-${game.id}`}>
                    {game.title}
                  </a>
                </th>
                <td>{PHASE_NAMES[game.phase]}</td>
                <td>
                  {game.id === POP_QUIZ ? (
                    <span data-testid="admin-pop-quiz-state">{popQuiz === null ? '' : popQuiz.on ? 'On (its page)' : 'Off (its page)'}</span>
                  ) : (
                    <GameSwitch id={game.id} title={game.title} on={!off.has(game.id)} run={run} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Every game with its switch. A game's name opens its own page. */
function GamesPanel({ run }: { run: Run }) {
  return <GameSwitches run={run} />
}

/** One game's page: its phase, its switch, and whatever an admin controls for it. */
function GamePage({ gameId, run }: { gameId: string; run: Run }) {
  const off = useGamesOff()
  const game = LINEUP.find((entry) => entry.id === gameId)
  const back = (
    <a className="admin-button admin-link" href={href('admin')} data-testid="admin-all-games">
      <span aria-hidden="true">&lt;</span> All games
    </a>
  )
  if (!game) {
    return (
      <>
        <p className="admin-note" data-testid="admin-no-game">
          There's no game with that id.
        </p>
        {back}
      </>
    )
  }
  const picks = howToPlayFor(game.id)?.words.hostPicks ?? []
  const on = !off.has(game.id)
  return (
    <div className="admin-player-page" data-testid={`admin-game-page-${game.id}`}>
      {back}
      <div className="admin-page__title-row">
        <h2 className="admin-page__subtitle">
          {game.number} {game.title}
        </h2>
        {game.id === POP_QUIZ ? <PopQuizSwitchButton run={run} /> : <GameSwitch id={game.id} title={game.title} on={on} run={run} />}
      </div>
      <p className="admin-note">Phase: {PHASE_NAMES[game.phase]}.</p>
      {game.id === POP_QUIZ ? (
        <PopQuizPanel run={run} />
      ) : (
        <>
          <section className="admin-section" aria-labelledby="admin-game-settings-heading">
            <h3 className="admin-heading" id="admin-game-settings-heading">
              Settings
            </h3>
            {picks.length > 0 ? (
              <>
                <p className="admin-note">The host picks these in the room, each time:</p>
                <ul className="admin-plain-list" data-testid="admin-game-picks">
                  {picks.map((pick) => (
                    <li key={pick}>{pick}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="admin-note">Nothing for the host to pick.</p>
            )}
            <p className="admin-note">There are no admin settings for this game yet.</p>
          </section>
        </>
      )}
    </div>
  )
}

// ---------- Lobbies ----------

function timeText(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** Players in a lobby, by anyone's entry in any of its games. */
function lobbyPlayers(lobby: PastLobby): number {
  return lobbyTotals(lobby).length
}

/** Rooms open now, then every past lobby that saved a game. A past lobby opens its own page. */
function LobbiesPanel({ data, run }: { data: AdminData; run: Run }) {
  const lobbies = pastLobbies(data.scores?.games ?? [])
  return (
    <>
      {data.rooms.length > 0 && (
        <ConfirmButton
          label={`Close all open (${data.rooms.length})`}
          confirmLabel={`Tap again to close all ${data.rooms.length}`}
          className="admin-button"
          testId="admin-close-all"
          onConfirm={() => void run(() => closeRooms(data.rooms.map((room) => room.code)), "The rooms didn't close")}
        />
      )}
      <h2 className="admin-heading">Open now ({data.rooms.length})</h2>
      <p className="admin-note">
        Rooms stay open until someone closes them. Close a stuck or finished room; anyone still in it sees the room is gone, with a Back button.
      </p>
      {data.rooms.length > 0 && (
        <div className="admin-scroll">
          <table className="admin-table" data-testid="admin-rooms">
            <caption className="visually-hidden">Open rooms, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Playing</th>
                <th scope="col">Host</th>
                <th scope="col" className="admin-table__num">
                  Players
                </th>
                <th scope="col">Opened</th>
                <th scope="col">
                  <span className="visually-hidden">Close</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rooms.map((room) => (
                <tr key={room.code} data-testid={`admin-room-${room.code}`}>
                  <th scope="row" className="admin-table__code">{room.code}</th>
                  <td>{room.lobby ? `Tonight's lobby${room.game !== LOBBY ? `, playing ${gameTitle(room.game)}` : ''}` : roomGameTitle(room.game)}</td>
                  <td>{nameOf(data, room.host)}</td>
                  <td className="admin-table__num">{room.players.length}</td>
                  <td className="admin-table__when">{dateText(room.createdAt)}</td>
                  <td>
                    <ConfirmButton
                      label="Close"
                      confirmLabel="Tap again to close"
                      className="admin-button"
                      testId={`admin-close-${room.code}`}
                      onConfirm={() => void run(() => closeRoom(room.code), "The room didn't close")}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h2 className="admin-heading">History ({lobbies.length})</h2>
      <p className="admin-note">Every lobby that saved a game, newest first. Open one to see its games and who scored what.</p>
      {lobbies.length === 0 ? (
        <p className="admin-note">No saved games yet.</p>
      ) : (
        <div className="admin-scroll">
          <table className="admin-table" data-testid="admin-lobbies">
            <caption className="visually-hidden">Past lobbies, newest first</caption>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Room</th>
                <th scope="col" className="admin-table__num">
                  Games
                </th>
                <th scope="col" className="admin-table__num">
                  Players
                </th>
                <th scope="col">Most points</th>
              </tr>
            </thead>
            <tbody>
              {lobbies.map((lobby) => {
                const [top] = lobbyTotals(lobby)
                return (
                  <tr key={lobby.id} data-testid={`admin-lobby-${lobby.id}`}>
                    <th scope="row" className="admin-table__when">
                      <a className="admin-player__name" href={href('admin', 'lobby', lobby.id)} data-testid={`admin-open-lobby-${lobby.id}`}>
                        {dateText(lobby.startedAt)}
                      </a>
                    </th>
                    <td>{lobby.room}</td>
                    <td className="admin-table__num">{lobby.games.length}</td>
                    <td className="admin-table__num">{lobbyPlayers(lobby)}</td>
                    <td>{top ? `${nameOf(data, top.uid)} ${Math.round(top.points)}` : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

/** One past lobby: who scored what across it, then each game with its places. A bad or test game is deleted here. */
function LobbyPage({ lobbyId, data, run }: { lobbyId: string; data: AdminData; run: Run }) {
  const lobby = pastLobbies(data.scores?.games ?? []).find((entry) => entry.id === lobbyId)
  const back = (
    <a className="admin-button admin-link" href={href('admin')} data-testid="admin-all-lobbies">
      <span aria-hidden="true">&lt;</span> All lobbies
    </a>
  )
  if (!lobby) {
    return (
      <>
        <p className="admin-note" data-testid="admin-no-lobby">
          There's no lobby with that id. Its games may have been deleted.
        </p>
        {back}
      </>
    )
  }
  const totals = lobbyTotals(lobby)
  return (
    <div className="admin-player-page" data-testid="admin-lobby-page">
      {back}
      <h2 className="admin-page__subtitle">
        Room {lobby.room}, {dateText(lobby.startedAt)}
      </h2>
      <p className="admin-note" data-testid="admin-lobby-facts">
        {lobby.games.length} {lobby.games.length === 1 ? 'game' : 'games'}, {totals.length} {totals.length === 1 ? 'player' : 'players'}
        {lobby.games.length > 1 ? `, last game saved ${timeText(lobby.endedAt)}` : ''}.
      </p>
      <section className="admin-section" aria-labelledby="admin-lobby-totals-heading">
        <h3 className="admin-heading" id="admin-lobby-totals-heading">
          Points in this lobby
        </h3>
        <div className="admin-scroll">
          <table className="admin-table" data-testid="admin-lobby-totals">
            <caption className="visually-hidden">Each player's points in this lobby, most first</caption>
            <thead>
              <tr>
                <th scope="col">Player</th>
                <th scope="col" className="admin-table__num">
                  Games
                </th>
                <th scope="col" className="admin-table__num">
                  Points
                </th>
              </tr>
            </thead>
            <tbody>
              {totals.map((row) => (
                <tr key={row.uid}>
                  <th scope="row">
                    {data.profiles[row.uid] ? (
                      <a className="admin-player__name" href={href('admin', 'player', row.uid)}>
                        {nameOf(data, row.uid)}
                      </a>
                    ) : (
                      nameOf(data, row.uid)
                    )}
                  </th>
                  <td className="admin-table__num">{row.games}</td>
                  <td className="admin-table__num">{Math.round(row.points)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-section" aria-labelledby="admin-lobby-games-heading">
        <h3 className="admin-heading" id="admin-lobby-games-heading">
          Games
        </h3>
        <p className="admin-note">In the order played. Delete a bad or test game and it stops counting on the leaderboard.</p>
        <div className="admin-scroll">
          <table className="admin-table" data-testid="admin-games">
            <caption className="visually-hidden">This lobby's games, in the order played</caption>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Game</th>
                <th scope="col">Points, by place</th>
                <th scope="col">
                  <span className="visually-hidden">Delete</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {lobby.games.map((game) => (
                <tr key={game.id} data-testid={`admin-game-${game.id}`}>
                  <td className="admin-table__when">{timeText(game.at)}</td>
                  <th scope="row">{roomGameTitle(game.game)}</th>
                  <td>
                    {Object.entries(game.players)
                      .sort(([, a], [, b]) => a.place - b.place)
                      .map(([uid, result]) => `${nameOf(data, uid)} ${Math.round(result.points)}`)
                      .join(', ')}
                  </td>
                  <td>
                    <ConfirmButton
                      label="Delete"
                      confirmLabel="Tap again to delete"
                      className="admin-button"
                      testId={`admin-delete-${game.id}`}
                      onConfirm={() => void run(() => deleteResult(game.id), "The game didn't delete")}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
