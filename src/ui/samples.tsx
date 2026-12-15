// ABOUTME: Sample screens for shared pieces that sit outside any one game, for the admin Screens page: the profile's
// ABOUTME: symbol picker in a light and a dark player color, and the archived symbols the picker doesn't offer.
import { useState, type ComponentType, type CSSProperties } from 'react'
import type { ScreenSample } from '../games/screenSamples'
import { inkOn, PLAYER_COLORS, type PlayerColorId } from './playerColors'
import { PlayerSymbol } from './PlayerSymbol'
import { ARCHIVED_SYMBOL_IDS, PLAYER_SYMBOLS, type PlayerSymbolId } from './playerSymbols'
import { SymbolPicker } from './SymbolPicker'
import { useLobbyStyle } from './themes/useLobbyStyle'
import './SymbolPicker.css'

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

/** The archived symbols at picker size in two player colors. */
function archivedSymbols(): ComponentType {
  return function Phone() {
    const style = useLobbyStyle()
    return (
      <div className="cue-card">
        {(['gold', 'blue'] as const).map((color) => {
          const hex = PLAYER_COLORS[style][color]
          return (
            <div key={color} className="symbol-picker" style={{ '--player': hex, '--player-ink': inkOn(hex), marginBottom: 16 } as CSSProperties}>
              {ARCHIVED_SYMBOL_IDS.map((id) => (
                <span key={id} className="symbol-picker__button">
                  <span className="symbol-picker__circle">
                    <PlayerSymbol symbol={id} />
                  </span>
                  <span className="symbol-picker__name">{PLAYER_SYMBOLS[id].name}</span>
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
  { id: 'symbols-archived', name: 'Archived symbols (not in the picker)', Phone: archivedSymbols() },
]
