// ABOUTME: Sample screens for shared pieces that sit outside any one game, for the admin Screens page.
// ABOUTME: So far: the profile's symbol picker, once in a light player color and once in a dark one.
import { useState, type ComponentType } from 'react'
import type { ScreenSample } from '../games/screenSamples'
import { PLAYER_COLORS, type PlayerColorId } from './playerColors'
import type { PlayerSymbolId } from './playerSymbols'
import { SymbolPicker } from './SymbolPicker'
import { useLobbyStyle } from './themes/useLobbyStyle'

function symbolPicker(color: PlayerColorId): ComponentType {
  return function Phone() {
    const style = useLobbyStyle()
    const [symbol, setSymbol] = useState<PlayerSymbolId>('butterfly')
    return (
      <div className="cue-card">
        <SymbolPicker colorHex={PLAYER_COLORS[style][color]} value={symbol} testIdPrefix="sample-symbol" onPick={setSymbol} />
      </div>
    )
  }
}

export const SAMPLES: ScreenSample[] = [
  { id: 'symbols-gold', name: 'Symbol picker, gold player', Phone: symbolPicker('gold') },
  { id: 'symbols-blue', name: 'Symbol picker, blue player', Phone: symbolPicker('blue') },
]
