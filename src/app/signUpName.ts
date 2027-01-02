// ABOUTME: Remembers the name typed at sign-up, so profile setup starts with it filled in once an admin lets the player in.
// ABOUTME: Kept on this device (localStorage); cleared once the profile is saved.

const KEY = 'juju.signUpName'

export function saveSignUpName(name: string) {
  try {
    localStorage.setItem(KEY, name)
  } catch {
    // Storage blocked: profile setup starts with an empty name.
  }
}

export function loadSignUpName(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearSignUpName() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing stored to clear.
  }
}
