// ABOUTME: Reads the current screen (and optional step, e.g. #/sign-in/password) from the URL hash.
// ABOUTME: Hash URLs work on GitHub Pages without server rewrites, and survive a refresh.
import { useEffect, useState } from 'react'

export type Screen =
  | 'home'
  | 'host'
  | 'sign-in'
  | 'sign-up'
  | 'join'
  | 'lobby'
  | 'picker'
  | 'settings'
  | 'profile'
  | 'playtest'
  | 'admin'
  | 'room'
  | 'how-to-play'
  | 'leaderboard'
  | 'tv'
  | 'screens'
  | 'sample'

export interface Route {
  screen: Screen
  /** The part after the screen name, e.g. "password" in #/sign-in/password. */
  step: string
  /** Anything after the step, e.g. ['reveal', 'phone'] in #/screens/pin-drop/reveal/phone. */
  parts: string[]
}

const SCREENS: Screen[] = ['home', 'host', 'sign-in', 'sign-up', 'join', 'lobby', 'picker', 'settings', 'profile', 'playtest', 'admin', 'room', 'how-to-play', 'leaderboard', 'tv', 'screens', 'sample']

function routeFromHash(hash: string): Route {
  const [name = '', step = '', ...parts] = hash.replace(/^#\/?/, '').split('/')
  const screen = SCREENS.find((s) => s === name && s !== 'home') ?? 'home'
  return screen === 'home' ? { screen, step: '', parts: [] } : { screen, step, parts }
}

/** Link to a screen, optionally at a step and further parts: href('sign-in', 'password') is "#/sign-in/password". */
export function href(screen: Screen, step?: string, ...parts: string[]): string {
  if (screen === 'home') return '#/'
  return step ? `#/${[screen, step, ...parts].join('/')}` : `#/${screen}`
}

export function goTo(screen: Screen, step?: string, ...parts: string[]) {
  window.location.hash = href(screen, step, ...parts)
}

/** Back to wherever the player came from; opened straight from a link, back goes home. */
export function goBack() {
  if (window.history.length > 1) window.history.back()
  else goTo('home')
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => routeFromHash(window.location.hash))

  useEffect(() => {
    const onHashChange = () => setRoute(routeFromHash(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return route
}
