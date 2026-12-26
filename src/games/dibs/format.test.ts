// ABOUTME: Tests for Dibs' screen words: claim times, the reason a player scored what they did in a round,
// ABOUTME: and a challenge in words (challengers and reasons, who has voted which way, the verdict's consequence). Run with `npm test`.
import { describe, expect, it } from 'vitest'
import { challengersText, reasonText, secondsAt, verdictText, voteSides, votesInText } from './format'
import { DEFAULT_SETTINGS, type Challenge, type DibsSettings } from './rules'

describe('secondsAt', () => {
  it('shows tenths of a second', () => {
    expect(secondsAt(4200)).toBe('4.2 s')
    expect(secondsAt(0)).toBe('0.0 s')
  })
})

describe('reasonText', () => {
  const base = { answer: 'Rugrats', valid: true, speedRank: 2, points: 4, dibsBonus: 0, penalty: 0 }

  it('names the speed place for the first three good answers', () => {
    expect(reasonText(base)).toBe('2nd good answer: 4 points')
    expect(reasonText({ ...base, speedRank: 5, points: 2 })).toBe('Good answer: 2 points')
  })

  it('adds the Dibs bonus for players who tried the same answer later', () => {
    expect(reasonText({ ...base, dibsBonus: 2 })).toBe('2nd good answer: 4 points. Dibs on it: +2')
  })

  it('says why an answer scored nothing, and adds a failed challenge', () => {
    expect(reasonText({ ...base, answer: null, valid: false, speedRank: null, points: 0 })).toBe('No answer: 0 points')
    expect(reasonText({ ...base, valid: false, speedRank: null, points: 0, penalty: 1 })).toBe('Voted out: 0 points. Failed challenge: -1')
  })
})

describe('a challenge in words', () => {
  const names = { juju: 'Juju', jmo: 'JMohawk', gee: 'GeeGee', kali: 'KaliBear' }
  const chaos: DibsSettings = { ...DEFAULT_SETTINGS, challenges: 'chaos' }
  const one: Challenge = { author: 'gee', challengers: ['jmo'], reasons: { jmo: 'duplicate' }, votes: {}, outcome: null }
  const two: Challenge = { ...one, challengers: ['jmo', 'juju'], reasons: { jmo: 'duplicate', juju: 'made-up' } }
  const plain: Challenge = { ...two, reasons: {} }

  it('names each challenger with their reason, and only the names when no reasons were given', () => {
    expect(challengersText(two, names)).toBe('JMohawk (Duplicate), Juju (Made up)')
    expect(challengersText(plain, names)).toBe('JMohawk, Juju')
  })

  it('counts the votes in, and sorts the voters by how they voted, in the order they voted', () => {
    const voters = ['juju', 'jmo', 'kali', 'gee']
    expect(votesInText(one, voters)).toBe('0 of 4 votes in')
    expect(voteSides(one, voters)).toEqual({ valid: [], notValid: [], waiting: voters })
    const voting: Challenge = { ...one, votes: { kali: 'valid', juju: 'not-valid', gee: 'valid' } }
    expect(votesInText(voting, voters)).toBe('3 of 4 votes in')
    expect(voteSides(voting, voters)).toEqual({ valid: ['kali', 'gee'], notValid: ['juju'], waiting: ['jmo'] })
  })

  it('spells out a Civilized verdict: -2 and spent when the answer stands, handed back when it is voted out', () => {
    expect(verdictText({ ...one, outcome: 'valid' }, DEFAULT_SETTINGS, names)).toBe(
      "The answer stands. JMohawk's challenge failed: -2 points, challenge spent.",
    )
    expect(verdictText({ ...two, outcome: 'valid' }, DEFAULT_SETTINGS, names)).toBe(
      "The answer stands. JMohawk and Juju's challenges failed: -2 points each, challenges spent.",
    )
    expect(verdictText({ ...one, outcome: 'not-valid' }, DEFAULT_SETTINGS, names)).toBe('Voted out. GeeGee scores 0 this round. JMohawk gets the challenge back.')
    expect(verdictText({ ...two, outcome: 'not-valid' }, DEFAULT_SETTINGS, names)).toBe(
      'Voted out. GeeGee scores 0 this round. JMohawk and Juju get their challenges back.',
    )
  })

  it('spells out a Chaos verdict: 1 point for a failed challenge', () => {
    expect(verdictText({ ...plain, outcome: 'valid' }, chaos, names)).toBe('The answer stands. JMohawk, Juju each lose 1 point.')
    expect(verdictText({ ...plain, challengers: ['jmo'], outcome: 'valid' }, chaos, names)).toBe('The answer stands. JMohawk loses 1 point.')
    expect(verdictText({ ...plain, outcome: 'not-valid' }, chaos, names)).toBe('GeeGee scores 0 this round. Everyone after moves up.')
  })
})
