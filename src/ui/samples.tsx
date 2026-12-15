// ABOUTME: Sample screens for shared pieces that sit outside any one game, for the admin Screens page: the profile's
// ABOUTME: symbol picker in a light and a dark player color, and symbols drawn as candidates that players can't pick yet.
import { useState, type ComponentType, type CSSProperties } from 'react'
import type { ScreenSample } from '../games/screenSamples'
import { inkOn, PLAYER_COLORS, type PlayerColorId } from './playerColors'
import type { PlayerSymbol, PlayerSymbolId } from './playerSymbols'
import { SymbolPicker } from './SymbolPicker'
import { useLobbyStyle } from './themes/useLobbyStyle'
import './PlayerSymbol.css'
import './SymbolPicker.css'

/** Symbols drawn for Julian to judge. One he keeps moves to playerSymbols.ts and the database rules. */
const CANDIDATE_SYMBOLS: PlayerSymbol[] = [
  {
    name: 'Unicorn',
    markup:
      // Head in profile, facing right: a striped horn, one ear, a mane in three locks down the neck, an eye and a nostril.
      '<path d="M10 7.2C6.4 7 3.4 9.4 2.6 12.6l2.8-1C3.6 14 3 16.6 3.4 19.4l2.4-2c-.6 2-.6 3.8-.2 5.6H8z"/>' +
      '<path d="M5.5 23c0-6 1-12 4.5-15.8l.2-4.6 2.6 3.2c1.7.4 3 1.6 4 3.4l4.6 5.8c1 1.4.4 3.4-1.4 3.8-1.4.3-2.4-.4-3.4-1.6-1.2-.6-2.6-.6-3.4.2.4 2 1.4 3.8 2.8 5.6z"/>' +
      '<path d="M13.6 6.3L20.6.4l-4.2 8z"/>' +
      '<circle class="cut" cx="14.6" cy="10.6" r="1"/>' +
      '<circle class="cut" cx="20.2" cy="16.6" r="0.6"/>' +
      '<path class="cut-line" d="M10.4 8.6C8 12 7 17 7 22" stroke-width="0.8"/>' +
      '<path class="cut-line" d="M15.4 5.4l1.9 1.5M17.4 3.5l1.4 1.1" stroke-width="0.7"/>',
  },
]

function symbolPicker(color: PlayerColorId): ComponentType {
  return function Phone() {
    const style = useLobbyStyle()
    const [symbol, setSymbol] = useState<PlayerSymbolId>('money-bag')
    return (
      <div className="cue-card">
        <SymbolPicker colorHex={PLAYER_COLORS[style][color]} value={symbol} testIdPrefix="sample-symbol" onPick={setSymbol} />
      </div>
    )
  }
}

/** The candidates at picker size in two player colors. */
function candidates(): ComponentType {
  return function Phone() {
    const style = useLobbyStyle()
    return (
      <div className="cue-card">
        {(['gold', 'blue'] as const).map((color) => {
          const hex = PLAYER_COLORS[style][color]
          return (
            <div key={color} className="symbol-picker" style={{ '--player': hex, '--player-ink': inkOn(hex), marginBottom: 16 } as CSSProperties}>
              {CANDIDATE_SYMBOLS.map((symbol) => (
                <span key={symbol.name} className="symbol-picker__button">
                  <span className="symbol-picker__circle">
                    <svg
                      className="player-symbol"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                      dangerouslySetInnerHTML={{ __html: symbol.markup }}
                    />
                  </span>
                  <span className="symbol-picker__name">{symbol.name}</span>
                </span>
              ))}
            </div>
          )
        })}
      </div>
    )
  }
}

export const SAMPLES: ScreenSample[] = [
  { id: 'symbols-gold', name: 'Symbol picker, gold player', Phone: symbolPicker('gold') },
  { id: 'symbols-blue', name: 'Symbol picker, blue player', Phone: symbolPicker('blue') },
  { id: 'symbol-candidates', name: 'Candidate symbol: unicorn (not in the picker)', Phone: candidates() },
]
