// ABOUTME: The username, initials, color and symbol being picked on Join, profile setup or Profile, with their checks.
// ABOUTME: Initials follow the username until the player types their own.
import { useState } from 'react'
import type { Profile } from '../engine/net/profiles'
import type { PlayerColorId } from '../ui/playerColors'
import { randomPlayerSymbol, type PlayerSymbolId } from '../ui/playerSymbols'
import { checkInitials, checkUsername, INITIALS_LENGTH, lettersOnly } from './formRules'
import { loadSignUpName } from './signUpName'

export interface ProfileDraft {
  username: string
  initials: string
  color: PlayerColorId
  /** Undefined only on an older profile that has never picked one. */
  symbol: PlayerSymbolId | undefined
  errors: { username: string; initials: string }
  changeUsername: (name: string) => void
  changeInitials: (initials: string) => void
  setColor: (color: PlayerColorId) => void
  setSymbol: (symbol: PlayerSymbolId) => void
  /** Shows any errors; returns the id suffix of the first bad field ("username" or "initials"), or "". */
  check: (asksInitials: boolean) => string
  /** The draft as a profile to save; initials fall back to the username's letters. */
  toProfile: () => Profile
}

export function useProfileDraft(start: Profile | null): ProfileDraft {
  // A new profile starts from the name typed at sign-up, when this device has one.
  const [username, setUsername] = useState(() => start?.username ?? loadSignUpName())
  const [initials, setInitials] = useState(() => start?.initials ?? lettersOnly(loadSignUpName(), INITIALS_LENGTH))
  const [initialsEdited, setInitialsEdited] = useState(start !== null)
  const [color, setColor] = useState<PlayerColorId>(start?.color ?? 'red')
  // A new profile starts with a random symbol so setup has no extra step.
  const [symbol, setSymbol] = useState<PlayerSymbolId | undefined>(() => (start ? start.symbol : randomPlayerSymbol()))
  const [errors, setErrors] = useState({ username: '', initials: '' })

  return {
    username,
    initials,
    color,
    symbol,
    errors,
    changeUsername(name) {
      setUsername(name)
      if (!initialsEdited) setInitials(lettersOnly(name, INITIALS_LENGTH))
    },
    changeInitials(value) {
      setInitials(value)
      setInitialsEdited(true)
    },
    setColor,
    setSymbol,
    check(asksInitials) {
      const noLetters = !initials && !lettersOnly(username, INITIALS_LENGTH)
      const found = {
        username: checkUsername(username) || (noLetters && !asksInitials ? 'Use at least one letter (it makes your initials).' : ''),
        initials: asksInitials ? checkInitials(initials) : '',
      }
      setErrors(found)
      return found.username ? 'username' : found.initials ? 'initials' : ''
    },
    toProfile() {
      const profile: Profile = {
        username: username.trim(),
        initials: initials || lettersOnly(username, INITIALS_LENGTH),
        color,
      }
      // Left out when unset: the database refuses undefined values.
      if (symbol) profile.symbol = symbol
      return profile
    },
  }
}
