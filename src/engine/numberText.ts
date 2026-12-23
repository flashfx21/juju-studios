// ABOUTME: Whole numbers as players type and read them: turning typed digits into a number, and place words like "3rd".
// ABOUTME: Shared by the games that take a number as an answer.

/** The biggest number a phone accepts: 9 digits. */
export const MAX_WHOLE_NUMBER = 999_999_999

/** What a player typed as a number: digits only (commas and spaces are fine), up to 9 digits. Null if it isn't one. */
export function readWholeNumber(typed: string): number | null {
  const digits = typed.replace(/[,\s]/g, '')
  if (!/^\d{1,9}$/.test(digits)) return null
  const value = Number(digits)
  return value <= MAX_WHOLE_NUMBER ? value : null
}

/** "1st", "2nd", "3rd", "11th". */
export function placeText(place: number): string {
  const tens = place % 100
  if (tens >= 11 && tens <= 13) return `${place}th`
  return `${place}${{ 1: 'st', 2: 'nd', 3: 'rd' }[place % 10] ?? 'th'}`
}
