// ABOUTME: Tests for the game tile colors: every game past the design phase has colors in every lobby style,
// ABOUTME: and each game's text color reads clearly on its tile color. Run with `npm test`.
import { describe, expect, it } from 'vitest'
import { LINEUP } from '../games/lineup'
import { GAME_TILE_COLORS } from './gameTileColors'
import { LOBBY_STYLES } from './themes/lobbyStyles'

/** Relative luminance of a "#RRGGBB" color, as WCAG defines it. */
function luminance(hex: string): number {
  const value = parseInt(hex.slice(1), 16)
  const [r, g, b] = [value >> 16, (value >> 8) & 255, value & 255].map((channel) => {
    const share = channel / 255
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const styles = LOBBY_STYLES.map((style) => style.id)

describe('game tile colors', () => {
  it('gives every game that can be picked its own colors in every style', () => {
    const pickable = LINEUP.filter((game) => game.phase !== 'not-started' && game.phase !== 'design')
    for (const style of styles) {
      for (const game of pickable) expect(GAME_TILE_COLORS[style][game.id], `${game.id} in ${style}`).toBeDefined()
    }
  })

  it('keeps each text color readable on its tile color (4.5 to 1 or better)', () => {
    for (const style of styles) {
      for (const [game, colors] of Object.entries(GAME_TILE_COLORS[style])) {
        expect(contrast(colors.bg, colors.ink), `${game} in ${style}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
