// ABOUTME: An on-screen QWERTY keyboard for word games (Chainword, Dibs): letter keys, Delete, an optional Enter,
// ABOUTME: and an optional last row the game fills (Dibs puts Space and Submit there). Taps never move focus, and a key types the moment a finger lands.
import { useRef, type PointerEvent, type ReactNode } from 'react'
import './LetterKeyboard.css'

const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

/** A click this soon after a finger landed on the key is that same tap, already typed. */
const SAME_TAP_MS = 700

interface KeyProps {
  label: ReactNode
  onPress: () => void
  testId: string
  ariaLabel?: string
  /** wide: Enter, Delete and other word keys. space: a space bar. primary: the game's main action, in its button color. */
  kind?: 'wide' | 'space' | 'primary'
  /** A game's mark on the key, such as Chainword's green, yellow or gray. */
  mark?: string
  /**
   * When a tap counts. touch (the default): the moment the finger lands, so two thumbs can overlap and no letter is
   * lost (a browser sends a click for one finger at a time only). release: when the finger lifts on the key, for
   * keys that commit something (Enter, Submit), so sliding off cancels.
   */
  pressOn?: 'touch' | 'release'
}

/** One key. Games use it for the keys in their own last row. */
export function Key({ label, onPress, testId, ariaLabel, kind, mark, pressOn = 'touch' }: KeyProps) {
  const typedAt = useRef(0)

  function onPointerDown(event: PointerEvent) {
    // Taps shouldn't move focus onto a key, so a physical Enter still means the game's Enter.
    event.preventDefault()
    if (pressOn !== 'touch' || event.button !== 0) return
    typedAt.current = event.timeStamp
    onPress()
  }

  /** Keyboards and screen readers press with a click and no finger; a finger's own click has already typed. */
  function onClick(event: { timeStamp: number }) {
    if (pressOn === 'touch' && event.timeStamp - typedAt.current < SAME_TAP_MS) return
    onPress()
  }

  return (
    <button
      type="button"
      className={kind ? `letter-key letter-key--${kind}` : 'letter-key'}
      data-mark={mark}
      data-testid={testId}
      aria-label={ariaLabel}
      onPointerDown={onPointerDown}
      onClick={onClick}
    >
      {label}
    </button>
  )
}

interface LetterKeyboardProps {
  onLetter: (letter: string) => void
  onDelete: () => void
  /** When given, an Enter key sits at the left of the bottom letter row. */
  onEnter?: () => void
  /** A game's mark for a letter's key. */
  markOf?: (letter: string) => string | undefined
  /** What a screen reader hears for a letter's key; the capital letter when left out. */
  labelOf?: (letter: string) => string
  /** Start of every key's test id: `<prefix>-keyboard`, `<prefix>-key-a`, `<prefix>-key-enter`, `<prefix>-key-delete`. */
  testIdPrefix: string
  /** A last row under the letters. */
  children?: ReactNode
}

export function LetterKeyboard({ onLetter, onDelete, onEnter, markOf, labelOf, testIdPrefix, children }: LetterKeyboardProps) {
  return (
    <div className="letter-keys" role="group" aria-label="Keyboard" data-testid={`${testIdPrefix}-keyboard`}>
      {KEY_ROWS.map((row, r) => (
        <div key={row} className="letter-keys__row" data-row={r}>
          {r === 2 && onEnter && <Key label="Enter" kind="wide" pressOn="release" testId={`${testIdPrefix}-key-enter`} onPress={onEnter} />}
          {[...row].map((letter) => (
            <Key
              key={letter}
              label={letter.toUpperCase()}
              mark={markOf?.(letter)}
              ariaLabel={labelOf?.(letter)}
              testId={`${testIdPrefix}-key-${letter}`}
              onPress={() => onLetter(letter)}
            />
          ))}
          {r === 2 && <Key label="⌫" kind="wide" ariaLabel="Delete letter" testId={`${testIdPrefix}-key-delete`} onPress={onDelete} />}
        </div>
      ))}
      {children && <div className="letter-keys__row">{children}</div>}
    </div>
  )
}
