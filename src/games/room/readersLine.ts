// ABOUTME: The line under a game's instructions that says who has tapped "I got it" and who is still reading.
// ABOUTME: The host reads it to decide whether to start; every phone and the count use the same words.

/** Someone who reads the instructions: everyone in the room but the host. */
export interface Reader {
  id: string
  name: string
}

/** "Got it: 3 of 7. Still reading: Sam and Jo." Empty when the host is alone. */
export function readersLine(readers: readonly Reader[], gotIt: Record<string, true>): string {
  if (readers.length === 0) return ''
  const reading = readers.filter((reader) => !gotIt[reader.id]).map((reader) => reader.name)
  if (reading.length === 0) return readers.length === 1 ? `${readers[0].name} has got it.` : "Everyone's got it."
  const names = reading.length === 1 ? reading[0] : `${reading.slice(0, -1).join(', ')} and ${reading[reading.length - 1]}`
  return `Got it: ${readers.length - reading.length} of ${readers.length}. Still reading: ${names}.`
}
