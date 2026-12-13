// ABOUTME: The page around every phone screen: portrait layout, the style's background, and spacing from the design.
// ABOUTME: With cardTag, the rec room wraps the screen in its cream card; with fit, it never scrolls or zooms; the top row holds the menu and badge.
import { useContext, useEffect, type ReactNode } from 'react'
import { ExitGameItem } from './ExitGameItem'
import { FrameTop } from './FrameMenu'
import { GameExitContext } from './gameExit'
import './PhoneFrame.css'

interface PhoneFrameProps {
  label: string
  /** Rec room card header text (e.g. "HOST SIGN-IN"); omit for screens that sit straight on the wood. */
  cardTag?: string
  /** Exactly one screen tall with tighter edges, for game screens that must never scroll. */
  fit?: boolean
  children?: ReactNode
}

export function PhoneFrame({ label, cardTag, fit, children }: PhoneFrameProps) {
  const inGame = useContext(GameExitContext) !== null

  // iPhones zoom the whole page on a pinch whatever the CSS says, unless the pinch gesture itself is refused.
  useEffect(() => {
    if (!fit) return
    const refuse = (event: Event) => event.preventDefault()
    document.addEventListener('gesturestart', refuse)
    return () => document.removeEventListener('gesturestart', refuse)
  }, [fit])

  const screen = <FrameTop fixedItems={inGame ? <ExitGameItem /> : undefined}>{children}</FrameTop>
  return (
    <main
      className="phone-frame"
      aria-label={label}
      data-card={cardTag ? 'true' : undefined}
      data-fit={fit ? 'true' : undefined}
    >
      <div className="phone-frame__inner">
        {cardTag ? (
          <div className="phone-frame__card">
            <div className="phone-frame__card-header">
              <div className="phone-frame__card-titles">
                <span className="phone-frame__card-logo">JuJu Studios</span>
                <span className="phone-frame__card-tag">{cardTag}</span>
              </div>
              <div className="phone-frame__tri-stripe" aria-hidden="true" />
            </div>
            <div className="phone-frame__card-body">{screen}</div>
          </div>
        ) : (
          screen
        )}
      </div>
    </main>
  )
}
