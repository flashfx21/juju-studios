// ABOUTME: Games an admin has switched off. Pop Quiz is closed until its switch is on with a live quiz; nobody can
// ABOUTME: start a closed game, and everyone but admins sees no sign of it. A switch that hasn't loaded counts as off.
import { useEffect, useState } from 'react'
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

/** The ids of games that can't be started right now. */
export function useClosedGames(): ReadonlySet<string> {
  const settings = usePopQuizSwitch()
  return settings?.on && settings.live !== null ? NONE : POP_QUIZ_CLOSED
}

/** The ids of games this person shouldn't see listed anywhere: closed games, unless they are an admin. */
export function useHiddenGames(): ReadonlySet<string> {
  const me = useMe()
  const closed = useClosedGames()
  return me.kind === 'signed-in' && me.isAdmin ? NONE : closed
}
