// ABOUTME: Top-level screen switch: applies this person's style, the host's settings and who is signed in, then shows the screen in the URL hash.
// ABOUTME: Screens with a TV and a phone version pick one by screen shape (see useScreenKind).
import { useEffect, useLayoutEffect } from 'react'
import { Admin, type AdminSubPage } from './app/Admin'
import { GamePicker } from './app/GamePicker'
import { GameVote } from './app/GameVote'
import { HostOrJoinPhone, HostOrJoinTv } from './app/HostOrJoin'
import { HostSettings } from './app/HostSettings'
import { HostSignInTv } from './app/HostSignInTv'
import { HowToPlay } from './app/HowToPlay'
import { Join } from './app/Join'
import { Leaderboard } from './app/Leaderboard'
import { LobbyPlaceholder } from './app/LobbyPlaceholder'
import { LobbyRoom } from './app/LobbyRoom'
import { TvRoom } from './app/TvRoom'
import { PlaytestPage } from './app/PlaytestPage'
import { Profile } from './app/Profile'
import { SampleScreen } from './app/SampleScreen'
import { Screens } from './app/Screens'
import { SignIn } from './app/SignIn'
import { useHashRoute, type Route } from './app/useHashRoute'
import { useHostSettings, type HostSettings as Settings } from './app/useHostSettings'
import { MeProvider } from './app/MeProvider'
import { useMe } from './app/useMe'
import { useMyStyle } from './app/useMyStyle'
import { WaitingForOk } from './app/WaitingForOk'
import { saveProfileStyle } from './engine/net/profiles'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { isLobbyStyleId, type LobbyStyleId } from './ui/themes/lobbyStyles'
import { LobbyStyleContext } from './ui/themes/useLobbyStyle'
import { useScreenKind, type ScreenKind } from './ui/useScreenKind'

interface ScreenProps {
  route: Route
  kind: ScreenKind
  settings: Settings
  updateSettings: (change: Partial<Settings>) => void
  style: LobbyStyleId
  setStyle: (style: LobbyStyleId) => void
}

function CurrentScreen({ route, kind, settings, updateSettings, style, setStyle: setDeviceStyle }: ScreenProps) {
  const me = useMe()
  const signedIn = me.kind === 'signed-in' && me.profile ? me.player.uid : null
  const savedStyle = me.kind === 'signed-in' ? me.profile?.style : undefined

  // A signed-in player's saved style follows them to this device.
  useEffect(() => {
    if (savedStyle) setDeviceStyle(savedStyle)
  }, [savedStyle, setDeviceStyle])

  /** Picking a style applies it here and, when signed in, saves it to the profile. */
  function setStyle(next: LobbyStyleId) {
    setDeviceStyle(next)
    if (signedIn) void saveProfileStyle(signedIn, next).catch((error: unknown) => console.error('Saving the style failed', error))
  }
  // Sample screens are made-up games: they need no profile.
  const view = route.parts[1] === 'tv' ? 'tv' : 'phone'
  if (route.screen === 'sample') return <SampleScreen gameId={route.step} sampleId={route.parts[0] ?? ''} view={view} />
  if (route.screen === 'screens') return <Screens gameId={route.step} sampleId={route.parts[0] ?? ''} view={view} />

  // A password sign-up can do nothing until an admin lets it in.
  if (me.kind === 'waiting') return <WaitingForOk player={me.player} />

  // Everyone has a profile: a signed-in player without one sets it up before anything else.
  if (me.kind === 'signed-in' && me.profile === null && route.screen !== 'sign-in' && route.screen !== 'sign-up') {
    return <Profile style={style} onStyleChange={setStyle} />
  }

  switch (route.screen) {
    case 'settings':
      return <HostSettings settings={settings} onChange={updateSettings} style={style} onStyleChange={setStyle} />
    case 'profile':
      return <Profile style={style} onStyleChange={setStyle} />
    case 'picker':
      return kind === 'tv' ? (
        <GamePicker gameChoice={settings.gameChoice} />
      ) : (
        <GameVote gameChoice={settings.gameChoice} />
      )
    case 'host':
      return kind === 'tv' ? <HostSignInTv /> : <SignIn step="" />
    case 'sign-in':
      return <SignIn step={route.step} />
    case 'sign-up':
      return <SignIn step={route.step} signingUp />
    case 'join':
      return <Join />
    case 'playtest':
      return <PlaytestPage gameId={route.step} />
    case 'lobby':
      return <LobbyPlaceholder />
    case 'admin':
      return <Admin style={style} onStyleChange={setStyle} open={adminSubPage(route.step, route.parts[0])} />
    case 'room':
      return <LobbyRoom />
    case 'leaderboard':
      return <Leaderboard />
    case 'tv':
      return <TvRoom />
    case 'how-to-play':
      return <HowToPlay gameId={route.step} />
    default:
      return kind === 'tv' ? <HostOrJoinTv /> : <HostOrJoinPhone />
  }
}

/** The admin page open under the tabs, from an address such as #/admin/lobby/<id>. */
function adminSubPage(step: string | undefined, id: string | undefined): AdminSubPage | undefined {
  return id && (step === 'player' || step === 'lobby' || step === 'game') ? { kind: step, id } : undefined
}

function App() {
  const [style, setStyle] = useMyStyle()
  const [settings, updateSettings] = useHostSettings()
  const route = useHashRoute()
  const kind = useScreenKind()
  // A sample screen shows in the style its address names, without changing this person's own style.
  const sampleStyle = route.screen === 'sample' && isLobbyStyleId(route.parts[2]) ? route.parts[2] : null
  const shownStyle = sampleStyle ?? style
  // The admin page and the leaderboard are plain on purpose (tokens in src/ui/themes/plain.css), whatever this person's style is.
  const pageTheme = route.screen === 'admin' || route.screen === 'leaderboard' ? 'plain' : shownStyle
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = pageTheme
  }, [pageTheme, style])

  return (
    <LobbyStyleContext.Provider value={shownStyle}>
      <ErrorBoundary>
        <MeProvider>
          <CurrentScreen
            route={route}
            kind={kind}
            settings={settings}
            updateSettings={updateSettings}
            style={style}
            setStyle={setStyle}
          />
        </MeProvider>
      </ErrorBoundary>
    </LobbyStyleContext.Provider>
  )
}

export default App
