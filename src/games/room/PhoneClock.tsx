// ABOUTME: The countdown on a phone's game screen, the same in every game so it's easy to find: a clock mark and the
// ABOUTME: time on a block of the style's alert color, flashing in the last seconds.
import './PhoneClock.css'

interface PhoneClockProps {
  secondsLeft: number
  testId: string
  /** Seconds left at which the clock starts to flash and is read out as it changes. */
  lowAt?: number
  /** The time as shown, when it isn't plain seconds, such as "4:25". */
  text?: string
}

export function PhoneClock({ secondsLeft, testId, lowAt = 10, text }: PhoneClockProps) {
  const low = secondsLeft <= lowAt
  return (
    <span className="phone-clock" role="timer" aria-live={low ? 'polite' : 'off'} data-low={low || undefined} data-testid={testId}>
      <svg className="phone-clock__mark" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 4.4V8l2.5 1.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      {text ?? `${secondsLeft} s`}
      <span className="visually-hidden"> left</span>
    </span>
  )
}
