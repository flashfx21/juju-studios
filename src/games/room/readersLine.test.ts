// ABOUTME: Checks the line that tells the host who has tapped "I got it" on a game's instructions:
// ABOUTME: the count, the names still reading, and the words once everyone has.
import { describe, expect, it } from 'vitest'
import { readersLine } from './readersLine'

const readers = [
  { id: 'a', name: 'Ana' },
  { id: 'b', name: 'Ben' },
  { id: 'c', name: 'Cy' },
]

describe('readersLine', () => {
  it('counts who has got it and names everyone still reading', () => {
    expect(readersLine(readers, {})).toBe('Got it: 0 of 3. Still reading: Ana, Ben and Cy.')
    expect(readersLine(readers, { b: true })).toBe('Got it: 1 of 3. Still reading: Ana and Cy.')
    expect(readersLine(readers, { a: true, b: true })).toBe('Got it: 2 of 3. Still reading: Cy.')
  })

  it("says so when everyone's got it", () => {
    expect(readersLine(readers, { a: true, b: true, c: true })).toBe("Everyone's got it.")
    expect(readersLine(readers.slice(0, 1), { a: true })).toBe('Ana has got it.')
  })

  it('ignores a tap from someone who is not a reader, such as a player who left', () => {
    expect(readersLine(readers.slice(0, 2), { a: true, gone: true })).toBe('Got it: 1 of 2. Still reading: Ben.')
  })

  it('says nothing when the host is alone', () => {
    expect(readersLine([], {})).toBe('')
  })
})
