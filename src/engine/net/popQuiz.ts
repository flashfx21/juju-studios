// ABOUTME: Pop Quiz's switch and quizzes in the Realtime Database: popQuiz/settings (on or off, and which quizzes are active)
// ABOUTME: and popQuiz/quizzes/{id} (a whole quiz with its answers, as JSON). Anyone may read the switch; only admins the quizzes.

import { get, onValue, ref, remove, set } from 'firebase/database'
import { firebaseBackend } from './firebase'

export interface PopQuizSwitch {
  on: boolean
  /** The ids of the quizzes a host may play. With more than one, the host picks in the room. Ids only: titles stay with the quizzes, where only admins can read them. */
  active: string[]
}

export const POP_QUIZ_OFF: PopQuizSwitch = { on: false, active: [] }

/** Whether a game can start: the switch is on and at least one quiz is active. */
export function popQuizOpen(settings: PopQuizSwitch | null): boolean {
  return settings !== null && settings.on && settings.active.length > 0
}

function popQuizRef(path: string) {
  return ref(firebaseBackend().database, `popQuiz/${path}`)
}

/** Calls back with the switch, and again on every change. A switch that can't be read counts as off. Returns a stop function. */
export function watchPopQuizSwitch(onChange: (settings: PopQuizSwitch) => void): () => void {
  return onValue(
    popQuizRef('settings'),
    (snapshot) => {
      const value = snapshot.val() as { on?: unknown; active?: unknown; live?: unknown } | null
      const active = Object.keys((value?.active ?? {}) as Record<string, unknown>).sort()
      // Settings saved when only one quiz could be chosen name it as "live".
      if (active.length === 0 && typeof value?.live === 'string') active.push(value.live)
      onChange({ on: value?.on === true, active })
    },
    () => onChange(POP_QUIZ_OFF),
  )
}

/** Admin only: turns the game on or off and names the active quizzes. The rules refuse "on" with no active quiz, and a quiz that isn't saved. */
export function setPopQuizSwitch(settings: PopQuizSwitch): Promise<void> {
  return set(popQuizRef('settings'), { on: settings.on, active: Object.fromEntries(settings.active.map((id) => [id, true])) })
}

/** Admin only: every saved quiz as stored (JSON text by quiz id), kept up to date. Returns a stop function. */
export function watchQuizzes(onChange: (quizzes: Record<string, string>) => void, onError: (error: Error) => void): () => void {
  return onValue(popQuizRef('quizzes'), (snapshot) => onChange((snapshot.val() as Record<string, string> | null) ?? {}), onError)
}

/** Admin only: saves a quiz under its id, replacing any quiz already saved there. */
export function saveQuiz(id: string, quiz: unknown): Promise<void> {
  return set(popQuizRef(`quizzes/${id}`), JSON.stringify(quiz))
}

/** Admin only: deletes a saved quiz. The rules refuse an active one. */
export function deleteQuiz(id: string): Promise<void> {
  return remove(popQuizRef(`quizzes/${id}`))
}

/** Admin only: one saved quiz as it was stored, not yet checked; null when there is none or it can't be read as JSON. */
export async function readQuiz(id: string): Promise<unknown> {
  const snapshot = await get(popQuizRef(`quizzes/${id}`))
  if (!snapshot.exists()) return null
  try {
    return JSON.parse(String(snapshot.val()))
  } catch {
    return null
  }
}
