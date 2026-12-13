// ABOUTME: Sample screens for shared pieces that sit outside any one game, for the admin Screens page: the profile's
// ABOUTME: symbol picker in a light and a dark player color, and symbols drawn as candidates that players can't pick yet.
import { useState, type ComponentType, type CSSProperties } from 'react'
import type { ScreenSample } from '../games/screenSamples'
import { inkOn, PLAYER_COLORS, type PlayerColorId } from './playerColors'
import { ringOfCircles, type PlayerSymbol, type PlayerSymbolId } from './playerSymbols'
import { SymbolPicker } from './SymbolPicker'
import { useLobbyStyle } from './themes/useLobbyStyle'
import './PlayerSymbol.css'
import './SymbolPicker.css'

/** Symbols drawn for Julian to judge. One he keeps moves to playerSymbols.ts and the database rules. */
const CANDIDATE_SYMBOLS: PlayerSymbol[] = [
  {
    name: 'Shark',
    markup:
      // Side view, swimming left: a long body, a tall back fin, a forked tail, a side fin, an eye and gills.
      '<path d="M17.6 12.4l5-5.6-1.4 5.6 1.4 5.2z"/>' +
      '<path d="M10.6 8.8l4-6 .8 6.4z"/>' +
      '<path d="M8.6 15.4l2.6 5 1.6-4.6z"/>' +
      '<path d="M1.2 13C3.8 9.4 8.8 8 13 8.4c2.6.2 4.4 1.8 5.8 3.8-1.6 2.6-4.2 4-7.2 4.2-4 .3-7.8-.8-10.4-3.4z"/>' +
      '<circle class="cut" cx="5.6" cy="11.6" r="0.9"/>' +
      '<path class="cut-line" d="M8.8 10.2v3.2M10.4 10v3.4M2.8 13.8q1.8.9 3.4.3" stroke-width="0.7"/>',
  },
  {
    name: 'Dragon',
    markup:
      // Front view: two horns, frills at the cheeks, slanted eyes, a long snout with nostrils and two fangs.
      '<path d="M12 22.6c-3 0-5-1.8-5-4.4v-3.4C4.8 14 3.2 12 3 9.4l2.8 1.2L6.2 1.6l3.8 5.2h4l3.8-5.2.4 9 2.8-1.2c-.2 2.6-1.8 4.6-4 5.4v3.4c0 2.6-2 4.4-5 4.4z"/>' +
      '<path class="cut" d="M7.6 10.2l3.2 1.6-3 .8zM16.4 10.2l-3.2 1.6 3 .8z"/>' +
      '<circle class="cut" cx="10.6" cy="17.6" r="0.8"/><circle class="cut" cx="13.4" cy="17.6" r="0.8"/>' +
      '<path class="cut" d="M9.4 20.4l.8 1.8.8-1.8zM13 20.4l.8 1.8.8-1.8z"/>',
  },
  {
    name: 'Flower',
    markup:
      // Six round petals around a center, on a stem with one leaf.
      `${ringOfCircles(12, 8.4, 4.6, 3, 6)}<circle cx="12" cy="8.4" r="3"/>` +
      '<circle class="cut" cx="12" cy="8.4" r="2.4"/>' +
      '<path class="line" d="M12 15.6v7.6" stroke-width="1.6"/>' +
      '<path d="M12 21c2.2-3 5.2-3.2 6.6-1.8-1.6 2.2-4.4 2.8-6.6 1.8z"/>',
  },
  {
    name: 'Robot',
    markup:
      // A square head with an antenna, round eyes, a grille mouth and a bolt at each side.
      '<path class="line" d="M12 5.6V2.8" stroke-width="1.4"/><circle cx="12" cy="2.2" r="1.5"/>' +
      '<rect x="4.4" y="5.6" width="15.2" height="14.4" rx="2.4"/>' +
      '<rect x="1.6" y="10.4" width="2.2" height="4.8" rx="0.8"/><rect x="20.2" y="10.4" width="2.2" height="4.8" rx="0.8"/>' +
      '<circle class="cut" cx="8.8" cy="11" r="2"/><circle class="cut" cx="15.2" cy="11" r="2"/>' +
      '<circle cx="8.8" cy="11" r="0.8"/><circle cx="15.2" cy="11" r="0.8"/>' +
      '<rect class="cut" x="7.6" y="15.2" width="8.8" height="2.6" rx="0.6"/>' +
      '<path class="line" d="M10 15.2v2.6M12 15.2v2.6M14 15.2v2.6" stroke-width="0.7"/>',
  },
]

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

/** The candidates at picker size in two player colors, and small, as they'd sit beside a name. */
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
  { id: 'symbol-candidates', name: 'Candidate symbols: shark, dragon, flower, robot (not in the picker)', Phone: candidates() },
]
