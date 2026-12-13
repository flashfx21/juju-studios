// ABOUTME: Runs Fleet Hunt's headless simulator from the command line and prints its report: npm run sim:fleet-hunt -- [games] [seed].
// ABOUTME: Loads the TypeScript through Vite, which is already installed, so it needs no build and no extra package.
import { runnerImport } from 'vite'

const games = Number(process.argv[2] ?? 3000)
const seed = process.argv[3] ?? 'fleet'
if (!Number.isInteger(games) || games < 1) throw new Error('Usage: npm run sim:fleet-hunt -- [games] [seed]')

const { module } = await runnerImport('/src/games/fleet-hunt/sim.ts', { configFile: false, logLevel: 'error' })
console.log(module.simReport(games, seed))
