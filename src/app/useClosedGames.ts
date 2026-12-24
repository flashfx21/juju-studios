// ABOUTME: Games an admin has switched off. Any game can be switched off on the Admin page, and Pop Quiz is also closed
// ABOUTME: until its own switch is on with a live quiz. Nobody can start a closed game. A switch that hasn't loaded counts as off for Pop Quiz.
import { useEffect, useMemo, useState } from 'react'
import { watchGamesOff } from '../engine/net/gameSwitches'
import { watchPopQuizSwitch, type PopQuizSwitch } from '../engine/net/popQuiz'
import { useMe } from './useMe'

const POP_QUIZ = 'pop-quiz'
const NONE: ReadonlySet<string> = new Set()
const POP_QUIZ_CLOSED: ReadonlySet<string> = new Set([POP_QUIZ])

/** Pop Quiz's switch, kept up to date. Null until it has loaded. */
export function usePopQuizSwitch(): PopQuizSwitch | null {
  const [settings, setSettings] = useState<PopQuizSwitch | null>(null)
  useEffect(() => watchPopQuizSwitch(setSettings), [])
  return settings
}

/** The ids of the games switched off on the Admin page, kept up to date. Empty until it has loaded. */
export function useGamesOff(): ReadonlySet<string> {
  const [off, setOff] = useState<ReadonlySet<string>>(NONE)
  useEffect(() => watchGamesOff((ids) => setOff(new Set(ids))), [])
  return off
}

/** Pop Quiz while it is closed, unless this person is an admin: they shouldn't see any sign of it, its scores included. */
export function useSecretGames(): ReadonlySet<string> {
  const me = useMe()
  const settings = usePopQuizSwitch()
  const open = settings?.on && settings.live !== null
  return open || (me.kind === 'signed-in' && me.isAdmin) ? NONE : POP_QUIZ_CLOSED
}

/** The ids of games that can't be started right now. */
export function useClosedGames(): ReadonlySet<string> {
  const settings = usePopQuizSwitch()
  const off = useGamesOff()
  const popQuizClosed = !(settings?.on && settings.live !== null)
  return useMemo(() => (popQuizClosed ? new Set([...off, POP_QUIZ]) : off), [off, popQuizClosed])
}

/** The ids of games this person shouldn't see listed for play: games switched off, for everyone, and Pop Quiz while it is closed, unless they are an admin. */
export function useHiddenGames(): ReadonlySet<string> {
  const secret = useSecretGames()
  const off = useGamesOff()
  return useMemo(() => (secret.size ? new Set([...off, ...secret]) : off), [off, secret])
}
