// ABOUTME: Games that can be playtested in Solo play at #/playtest/<game-id>, for signed-in players.
// ABOUTME: Each page loads only when opened, so its code and word lists stay out of the main download.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { rememberRoom } from '../engine/rememberedRoom'

export interface PlaytestEntry {
  title: string
  Page: LazyExoticComponent<ComponentType>
  /** Extra clean-up when a player taps Exit game, such as forgetting the room this phone was in. */
  onExit?: () => void
}

export const PLAYTESTS: Record<string, PlaytestEntry> = {
  chainword: {
    title: 'Chainword',
    Page: lazy(() => import('../games/chainword/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'chainword-together': {
    title: 'Chainword with others (two or more phones)',
    Page: lazy(() => import('../games/chainword/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('chainword', ''),
  },
  'dial-it-in': {
    title: 'Dial It In',
    Page: lazy(() => import('../games/dial-it-in/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'dial-it-in-together': {
    title: 'Dial It In with others (two or more phones)',
    Page: lazy(() => import('../games/dial-it-in/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('dial-it-in', ''),
  },
  'dont-jinx-it-together': {
    title: "Don't Jinx It with others (three or more phones)",
    Page: lazy(() => import('../games/dont-jinx-it/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('dont-jinx-it', ''),
  },
  'dont-jinx-it': {
    title: "Don't Jinx It",
    Page: lazy(() => import('../games/dont-jinx-it/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'pin-drop': {
    title: 'Pin Drop',
    Page: lazy(() => import('../games/pin-drop/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'pin-drop-together': {
    title: 'Pin Drop with others (two or more phones)',
    Page: lazy(() => import('../games/pin-drop/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('pin-drop', ''),
  },
  'zero-in': {
    title: 'Zero In',
    Page: lazy(() => import('../games/zero-in/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'zero-in-together': {
    title: 'Zero In with others (two or more phones)',
    Page: lazy(() => import('../games/zero-in/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('zero-in', ''),
  },
  dibs: {
    title: 'Dibs',
    Page: lazy(() => import('../games/dibs/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'dibs-together': {
    title: 'Dibs with others (two or more phones)',
    Page: lazy(() => import('../games/dibs/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('dibs', ''),
  },
  'no-filler': {
    title: 'No Filler',
    Page: lazy(() => import('../games/no-filler/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'no-filler-together': {
    title: 'No Filler with others (three or more phones)',
    Page: lazy(() => import('../games/no-filler/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('no-filler', ''),
  },
  'sketch-showdown-together': {
    title: 'Sketch Showdown with others (two teams of phones)',
    Page: lazy(() => import('../games/sketch-showdown/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('sketch-showdown', ''),
  },
  'sketch-showdown': {
    title: 'Sketch Showdown',
    Page: lazy(() => import('../games/sketch-showdown/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'pop-quiz': {
    title: 'Pop Quiz (practice quiz, with bots)',
    Page: lazy(() => import('../games/pop-quiz/Playtest').then((module) => ({ default: module.Playtest }))),
  },
  'pop-quiz-together': {
    title: 'Pop Quiz (two or more phones and a host)',
    Page: lazy(() => import('../games/pop-quiz/Together').then((module) => ({ default: module.Together }))),
    onExit: () => rememberRoom('pop-quiz', ''),
  },
  'fleet-hunt': {
    title: 'Fleet Hunt',
    Page: lazy(() => import('../games/fleet-hunt/Playtest').then((module) => ({ default: module.Playtest }))),
  },
}
