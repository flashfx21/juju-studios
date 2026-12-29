// ABOUTME: Games that can be playtested in Solo play at #/playtest/<game-id>, for signed-in players.
// ABOUTME: Each page loads only when opened, so its code and word lists stay out of the main download.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { rememberRoom } from '../engine/rememberedRoom'
import { gameTitle } from '../games/lineup'

export interface PlaytestEntry {
  title: string
  Page: LazyExoticComponent<ComponentType>
  /** Extra clean-up when a player taps Exit game, such as forgetting the room this phone was in. */
  onExit?: () => void
}

export const PLAYTESTS: Record<string, PlaytestEntry> = {
  chainword: {
    title: gameTitle('chainword'),
    Page: lazy(() => import('../games/chainword/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'chainword-together': {
    title: `${gameTitle('chainword')} with others (two or more phones)`,
    Page: lazy(() => import('../games/chainword/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('chainword', ''),
  },
  'dial-it-in': {
    title: gameTitle('dial-it-in'),
    Page: lazy(() => import('../games/dial-it-in/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'dial-it-in-together': {
    title: `${gameTitle('dial-it-in')} with others (two or more phones)`,
    Page: lazy(() => import('../games/dial-it-in/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('dial-it-in', ''),
  },
  'dont-jinx-it-together': {
    title: `${gameTitle('dont-jinx-it')} with others (three or more phones)`,
    Page: lazy(() => import('../games/dont-jinx-it/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('dont-jinx-it', ''),
  },
  'dont-jinx-it': {
    title: gameTitle('dont-jinx-it'),
    Page: lazy(() => import('../games/dont-jinx-it/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'pin-drop': {
    title: gameTitle('pin-drop'),
    Page: lazy(() => import('../games/pin-drop/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'pin-drop-together': {
    title: `${gameTitle('pin-drop')} with others (two or more phones)`,
    Page: lazy(() => import('../games/pin-drop/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('pin-drop', ''),
  },
  'zero-in': {
    title: gameTitle('zero-in'),
    Page: lazy(() => import('../games/zero-in/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'zero-in-together': {
    title: `${gameTitle('zero-in')} with others (two or more phones)`,
    Page: lazy(() => import('../games/zero-in/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('zero-in', ''),
  },
  dibs: {
    title: gameTitle('dibs'),
    Page: lazy(() => import('../games/dibs/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'dibs-together': {
    title: `${gameTitle('dibs')} with others (two or more phones)`,
    Page: lazy(() => import('../games/dibs/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('dibs', ''),
  },
  'no-filler': {
    title: gameTitle('no-filler'),
    Page: lazy(() => import('../games/no-filler/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'no-filler-together': {
    title: `${gameTitle('no-filler')} with others (three or more phones)`,
    Page: lazy(() => import('../games/no-filler/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('no-filler', ''),
  },
  'sketch-showdown-together': {
    title: `${gameTitle('sketch-showdown')} with others (two teams of phones)`,
    Page: lazy(() => import('../games/sketch-showdown/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('sketch-showdown', ''),
  },
  'sketch-showdown': {
    title: gameTitle('sketch-showdown'),
    Page: lazy(() => import('../games/sketch-showdown/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'pop-quiz': {
    title: `${gameTitle('pop-quiz')} (practice quiz, with bots)`,
    Page: lazy(() => import('../games/pop-quiz/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'pop-quiz-together': {
    title: `${gameTitle('pop-quiz')} (two or more phones and a host)`,
    Page: lazy(() => import('../games/pop-quiz/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('pop-quiz', ''),
  },
  'fleet-hunt': {
    title: gameTitle('fleet-hunt'),
    Page: lazy(() => import('../games/fleet-hunt/Playtest').then((module) => ({ default: module.Playtest }))),
  },
}
