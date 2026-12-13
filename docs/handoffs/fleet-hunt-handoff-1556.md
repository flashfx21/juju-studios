# Fleet Hunt (working title): Claude Code Handoff

**Game ID:** `fleet-hunt` (placeholder; rename before any results are saved)
**Repo file:** `docs/games/14-fleet-hunt.md` (copy this doc there)
**Branch:** `game/fleet-hunt`
**Status:** Core rules settled Dec 12 to 13, 2026. Moving to development. Boat roster not final: exploring it is part of this build (section 9).
**Players:** 2 to 8 (proposed)
**Length:** target 5 to 8 min (design goal, not playtested)
**Modes:** Individual, free-for-all

Labels used below: **Decided** = Julian's call. **Proposed** = Claude's default, change it if playtests say so. Nothing here is built yet.

---

## 1. Pitch
A one-ship naval hunt. Every round, each captain secretly chooses: fire at an opponent, or move to hide. Moves happen first, then all shots land at once, so every shot is a guess about where the target will be, not where it was.

## 2. Pairs with
- `juju-engine-tech-stack-0852.md`: stack, cartridge contract, data model
- `juju-engine-requirements-2149.md`: engine requirements
- Cartridge contract: `manifest.ts`, `rules.ts`, `TvScreen.tsx`, `PhoneScreen.tsx`, `Instructions.tsx`, `rules.test.ts`
- Reports a finishing order only. The engine handles leaderboard points

## 3. Decided
- Each player has **their own grid**. A shot names a target player and a tile on that player's grid. No shared map, no friendly fire, no collisions
- Each player has **one ship**, and **every ship is one tile**
- Each round, every player secretly picks **one action**. All actions are revealed and resolved together
- **Moves resolve before shots.** Leading a shot (predicting where a ship will be) is the core skill
- Ships **can move back into tiles that were missed earlier**
- **Two shot types at minimum:** Precision and Wide net (section 5)
- **Hit information is private** between attacker and victim (section 6)
- **Shrinking grid** stays in, as the pacing clock that caps match length
- **Eliminated players** spectate or have only light impact. No revenge mechanics: nothing an eliminated player does can be aimed at a chosen player
- **Boat types:** picked by everyone at the same time and revealed at game start. **Duplicates allowed**
- **Balance goal:** clear counterplay for every boat (a visible weakness others can act on), rock-paper-scissors in spirit. Not perfect balance
- Ties are possible (simultaneous sinkings)
- Timer setting is called **Pace** (suite-wide name)

## 4. Setup
1. Everyone picks a boat type on their phone in secret. All picks are revealed together on the TV
2. Everyone secretly places their ship on any tile of their own grid
3. Grid: **6×6** per player (Proposed)
4. HP is public. Boat types are public

## 5. A round
**Actions (pick one, in secret, within the Pace timer):**
| Action | Effect |
|---|---|
| **Move** | Move up to your boat's Move value in orthogonal steps (turns allowed). Can't enter closed tiles |
| **Precision** | Pick an opponent and one tile. 2 damage if their ship is on it |
| **Wide net** | Pick an opponent and a center tile. Hits a 3×3 area (clipped at the edges). 1 damage |
| **Ability** | Boat-specific (section 8). Uses your action. Usable once every 3 rounds |

No action by the timer = **Hold** (stay put, no shot). (Proposed)

**Odds reference, blind shot on a full 6×6 grid:** Precision 1/36 (about 3%). Wide net 9/36 (25%).

**Resolution order (Proposed):**
1. Instant defensive abilities (e.g. Dive)
2. All moves. Mines trigger on any tile a ship enters or passes through
3. All shots and abilities that deal damage, simultaneously
4. Damage applied together. Ships at 0 HP sink (ties possible)
5. Public reveals (Floodlight, ghost flare), then any post-reveal free moves
6. Shrink, if this is a shrink round
7. Round summary

## 6. Information rules
| Event | Attacker learns | Victim learns | Everyone else |
|---|---|---|---|
| Precision hit | Exact tile | Hit taken, attacker's **quarter** | Victim's HP drops |
| Wide net hit | "Somewhere in that 3×3" | Hit taken, attacker's quarter | Victim's HP drops |
| Miss | Miss marker on that grid | Nothing (Proposed) | Nothing |

- **Quarter** = which quarter of the attacker's own current playable grid they're in (3×3 blocks on 6×6; 2×2 blocks on 4×4)
- **Misses fade:** miss markers dim over 2 rounds on the attacker's view, to show the information is going stale
- The TV never shows who shot whom. It shows HP changes, sinkings, shrinks and public reveals only
- Hidden consequence (intended): with public boat types, a hit with no reveal can only come from a Raider

## 7. Shrinking grid, ghosts, ties, finishing order
**Shrink (Proposed):** every 3 rounds the outer ring of every grid closes (6×6 → 4×4 → 2×2). A ship on a closing tile takes 1 damage and is pushed to the nearest open tile. On a 4×4, a wide net covers 9/16 (about 56%), so odds rise on their own.

**Ghosts (Proposed):** eliminated players spectate. Every 3 rounds, the ghosts' **flare** reveals one **randomly chosen** surviving player's quarter to everyone. Random target means no revenge. Turn the flare off when a Lighthouse is in the game (it would double up).

**Ties:** if all remaining ships sink in the same round, the one with the most HP at the start of that round wins. Still tied = shared win.

**Finishing order:** last ship afloat first, then in reverse order of sinking. Same-round sinkings: higher HP at round start ranks higher, otherwise tied.

## 8. Boat candidates (roster NOT final)
All are one tile. Abilities use your action and wait 3 rounds between uses.

| Boat | HP | Move | Shots | Ability | Counterplay (its weakness) |
|---|---|---|---|---|---|
| **Frigate** | 3 | 2 | Both | None. The baseline | None special; outplay it |
| **Scout** | 2 | 3 | Both | **Sonar:** privately reveals one opponent's quarter | 2 HP: one precision hit sinks it. Mines and torpedoes catch runners |
| **Submarine** | 2 | 2 | Precision only | **Dive:** immune to all shots this round | 2 safe rounds after each dive; can't search |
| **Dreadnought** | 4 | 1 | Both | **Armor** (passive): precision deals only 1 | Moves 1, so a wide net on its last known spot always catches it |
| **Lighthouse** | 3 | 2 | Both | **Floodlight:** reveals every ship's quarter to everyone, its own included; then it gets a free 1-tile move | Exposes itself and doesn't attack that round |
| **Minelayer** | 3 | 2 | Both | **Mine:** hidden mine on one tile of an opponent's grid, 1 damage when entered or crossed, max 2 active | Mines only hurt movers; hold still |
| **Tender** | 3 | 2 | Precision only | **Patch:** +1 HP, up to starting HP (public) | Burst damage outpaces healing; can't search |
| **Raider** | 2 | 2 | Wide net only | **Silent guns** (passive): its hits don't reveal its quarter | 2 HP, chip damage only, can't finish alone; public types give it away |
| **Torpedo** | 3 | 2 | Precision + Torpedo | **Torpedo lane** (replaces Wide net, Proposed): a full row or column, 1 damage; a hit tells the attacker only the row or column | Step out of the lane |

Torpedo blind odds on 6×6: 6/36 (about 17%).

**Draft counter triangle (unverified):** Trappers (Minelayer, Torpedo, Raider) beat Runners (Scout, Submarine). Runners beat Sustain (Tender). Sustain beats Trappers. Dreadnought and Lighthouse don't fit cleanly; check them in the sim.

## 9. Boat exploration (Claude Code task)
Goal: choose a v1 roster of about 4 boats with Julian, backed by numbers instead of hunches.
1. Make boats **data-driven** (`boats.ts`: HP, Move, shot list, ability, cooldown), so tuning is editing numbers, not code
2. Build **heuristic bots**: random searcher, hunter (follows up hits with leading shots), runner (moves when located), plus ability use
3. Build a **headless sim** (Vitest or a Node script, no Firebase) that plays thousands of games
4. Output a **matchup grid**: every boat vs every boat, at 2, 3 and 4 players separately
5. **Counterplay check:** every boat beats at least one other boat and loses to at least one. Soft target: no pairing past about 60/40 (design goal, not measured). Mirrors are 50/50 by definition
6. Report findings and a recommended roster to Julian. **He makes the final roster call**
7. Bots are crude; the sim finds broken numbers, paper playtests judge the feel

## 10. Host settings
- **Pace:** Quick 15 s / Normal 20 s (default) / Relaxed 30 s per round (Proposed seconds)
- **Boats:** Frigate only (learning mode) or Full roster (Proposed)

## 11. Build order
1. Copy this spec to `docs/games/14-fleet-hunt.md`; `manifest.ts` with status **coming soon**
2. `rules.ts`, **Frigate only**: placement, moves, both shots, resolution order, private info, shrink, ghosts, ties, finishing order. Tests first
3. Bots and the headless sim
4. Boat definitions and abilities, one at a time, each with tests
5. Run the exploration (section 9) and report
6. Placeholder TV and phone screens to play locally with the emulator and bot players
7. Final screens after Claude Design

## 12. Tests to write (`rules.test.ts`)
- A ship that moves 2 out of a wide net's 3×3 is not hit; one that stays or moves 1 is
- Precision deals 2, wide net deals 1; wide net clips at grid edges and after shrinks
- Shots on the same victim from several attackers all apply
- A ship can re-enter a previously missed tile
- Attacker sees only hit/miss and the right area; victim sees only the attacker's quarter; nothing leaks to others' private state
- Simultaneous sinkings resolve by HP at round start, then shared win
- Shrink damage and push-in; closed tiles can't be entered
- Ghost flare only targets surviving players, at random
- Dive blocks all damage that round; Armor caps precision at 1; mines trigger when crossing; Patch caps at starting HP; Raider hits give no quarter

## 13. Engine pieces it needs
Private per-player state (own grid, intel on each opponent), simultaneous secret input, Pace timer, round reveal sequence, host Next, eliminated-player spectator view, bots.

## 14. Screens (for Claude Design, later)
Style note: break from Claude Design's defaults (no colored accent borders, no palettes of near-identical colors). Portrait phones; tablets must work.

**TV:** instructions; boat pick reveal; round view (all players, boat types, HP bars, lock lights, Pace timer); round results (HP changes, sinkings, public reveals, shrink); game over.

**Phone:** boat pick; ship placement; action picker (Move / Precision / Wide net / Ability); target picker (choose opponent, then their grid with your intel: hit areas, fading misses, known quarters); own grid; round result (private hits and quarters); spectator and ghost view.

## 15. Open questions
1. Name (placeholder `fleet-hunt`)
2. Final roster of about 4 boats (after the exploration)
3. Grid 6×6 and shrink every 3 rounds: confirm at first playtest
4. Does a victim learn about misses aimed at them? (Proposed: no)
5. Does a sunk ship still learn the quarter of the attacker who sank it? (Proposed: yes, display only)
6. Max players: 8?

## 16. Naming and IP
"Battleship" is a Hasbro trademark. Mechanics aren't protected, but avoid the name, its peg-board look and its phrases (e.g. "You sank my..."). Trademark search on the final name before anything goes public (CLO; not yet done). The repo is family-and-friends testing only.
