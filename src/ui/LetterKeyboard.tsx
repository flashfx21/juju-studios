// ABOUTME: An on-screen QWERTY keyboard for word games (Chainword, Dibs): letter keys, Delete, an optional Enter,
// ABOUTME: and an optional last row the game fills (Dibs puts its marks, Space and Submit there). Taps never move focus, a key types
// ABOUTME: the moment a finger lands, and a finger that lands between keys or just off one presses the nearest key.
import { createContext, useContext, useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import './LetterKeyboard.css'

const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

/** A click this soon after a finger pressed a key is that same tap, already handled. */
const SAME_TAP_MS = 700

/** A held key that repeats (Delete) starts after this long, then presses this often. */
const REPEAT_AFTER_MS = 450
const REPEAT_EVERY_MS = 90

/** A short buzz under the finger on phones that allow it (Android; iPhones don't). */
const BUZZ_MS = 8

type PressOn = 'touch' | 'release'

/** What the keyboard needs from a key to press it for a finger. */
interface KeyActions {
  press: () => void
  pressOn: PressOn
  repeats: boolean
}

/** One keyboard's keys by their buttons, and when a finger last pressed or lifted from one. */
interface KeyboardKeys {
  actions: Map<HTMLElement, { current: KeyActions }>
  fingerAt: number
}

const KeyboardContext = createContext<{ current: KeyboardKeys } | null>(null)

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
  pressOn?: PressOn
  /** Holding the key presses it again and again (Delete). */
  repeats?: boolean
}

/**
 * One key. Games use it for the keys in their own last row. Inside a LetterKeyboard the keyboard presses it for fingers
 * and the mouse; on its own it is a plain button.
 */
export function Key({ label, onPress, testId, ariaLabel, kind, mark, pressOn = 'touch', repeats = false }: KeyProps) {
  const keys = useContext(KeyboardContext)
  const button = useRef<HTMLButtonElement>(null)
  const actions = useRef<KeyActions>({ press: onPress, pressOn, repeats })
  useEffect(() => {
    actions.current = { press: onPress, pressOn, repeats }
  })
  useEffect(() => {
    const element = button.current
    if (!keys || !element) return
    const all = keys.current.actions
    all.set(element, actions)
    return () => {
      all.delete(element)
    }
  }, [keys])

  /** Keyboards and screen readers press with a click and no finger; a finger's own click has already been handled. */
  function onClick(event: { timeStamp: number }) {
    if (keys && event.timeStamp - keys.current.fingerAt < SAME_TAP_MS) return
    onPress()
  }

  return (
    <button
      ref={button}
      type="button"
      className={kind ? `letter-key letter-key--${kind}` : 'letter-key'}
      data-mark={mark}
      // A one-character key shows its character above the finger while it is pressed.
      data-pop={!kind && typeof label === 'string' ? label : undefined}
      data-testid={testId}
      aria-label={ariaLabel}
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

/** A finger (or the mouse button) down on a key, and the timer that repeats the key while it is held. */
interface Held {
  key: HTMLElement
  timer?: ReturnType<typeof setTimeout>
}

/** How far a point is from a box, squared; 0 inside it. */
function distanceTo(box: DOMRect, x: number, y: number): number {
  const dx = Math.max(box.left - x, 0, x - box.right)
  const dy = Math.max(box.top - y, 0, y - box.bottom)
  return dx * dx + dy * dy
}

export function LetterKeyboard({ onLetter, onDelete, onEnter, markOf, labelOf, testIdPrefix, children }: LetterKeyboardProps) {
  const keys = useRef<KeyboardKeys>({ actions: new Map(), fingerAt: -Infinity })
  const held = useRef(new Map<number, Held>())

  /** The key nearest a point on the keyboard; none for a point off the keyboard. */
  function keyAt(board: HTMLElement, x: number, y: number): HTMLElement | null {
    const edge = board.getBoundingClientRect()
    if (x < edge.left || x > edge.right || y < edge.top || y > edge.bottom) return null
    let nearest: HTMLElement | null = null
    let least = Infinity
    for (const key of keys.current.actions.keys()) {
      const distance = distanceTo(key.getBoundingClientRect(), x, y)
      if (distance < least) {
        least = distance
        nearest = key
      }
    }
    return nearest
  }

  function letGo(pointerId: number) {
    const hold = held.current.get(pointerId)
    if (!hold) return
    // The one timer id covers both the wait before repeating and the repeating itself.
    clearTimeout(hold.timer)
    clearInterval(hold.timer)
    held.current.delete(pointerId)
    if (![...held.current.values()].some((other) => other.key === hold.key)) delete hold.key.dataset.pressed
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    // Taps shouldn't move focus onto a key, so a physical Enter still means the game's Enter.
    event.preventDefault()
    const key = keyAt(event.currentTarget, event.clientX, event.clientY)
    const actions = key && keys.current.actions.get(key)
    if (!key || !actions) return
    // The lift comes back to the keyboard even when the finger or mouse has slid off it.
    event.currentTarget.setPointerCapture(event.pointerId)
    keys.current.fingerAt = event.timeStamp
    const hold: Held = { key }
    held.current.set(event.pointerId, hold)
    key.dataset.pressed = ''
    if (actions.current.pressOn !== 'touch') return
    actions.current.press()
    if (event.pointerType === 'touch' && 'vibrate' in navigator) navigator.vibrate(BUZZ_MS)
    if (actions.current.repeats) {
      hold.timer = setTimeout(() => {
        hold.timer = setInterval(() => actions.current.press(), REPEAT_EVERY_MS)
      }, REPEAT_AFTER_MS)
    }
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const hold = held.current.get(event.pointerId)
    if (!hold) return
    letGo(event.pointerId)
    keys.current.fingerAt = event.timeStamp
    const actions = keys.current.actions.get(hold.key)
    if (actions?.current.pressOn === 'release' && keyAt(event.currentTarget, event.clientX, event.clientY) === hold.key) actions.current.press()
  }

  // A keyboard that goes away mid-press (the answer was sent) stops any repeating key.
  useEffect(() => {
    const holds = held.current
    return () => {
      for (const pointerId of [...holds.keys()]) letGo(pointerId)
    }
  }, [])

  return (
    <KeyboardContext.Provider value={keys}>
    <div
      className="letter-keys"
      role="group"
      aria-label="Keyboard"
      data-testid={`${testIdPrefix}-keyboard`}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={(event) => letGo(event.pointerId)}
    >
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
          {r === 2 && <Key label="⌫" kind="wide" ariaLabel="Delete letter" repeats testId={`${testIdPrefix}-key-delete`} onPress={onDelete} />}
        </div>
      ))}
      {children && <div className="letter-keys__row">{children}</div>}
    </div>
    </KeyboardContext.Provider>
  )
}
