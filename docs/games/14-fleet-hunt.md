# Fleet Hunt (working title)

**Game ID:** `fleet-hunt` (placeholder; rename before any results are saved)  
**Status:** Development (started Dec 13, 2026; core rules settled Dec 12 to 13). Launch phase not set. Built Dec 13: this spec, the manifest (coming soon), the rules for the Frigate only with tests (placement, moves before shots, Precision and Wide net, the 7-step resolution order, private hit information with the phone and TV filters, the shrinking grid and the storm after 2x2, the ghosts' flare, ties, finishing order), the boat table as data with only the Frigate in it, four bots that play from a phone's view alone, and a headless simulator (`npm run sim:fleet-hunt`). Not built: every other boat and every ability (Sonar, Dive, Armor, Floodlight, Mine, Patch, Silent guns, Torpedo lane), the boat pick step, the Full roster setting (offered in the manifest, refused by the rules), the boat exploration (section 9), every screen (TV, phone, Instructions, How to play, Playtest), the room host runner, room bots. The game cannot be played yet. Boat roster not final  
**Players:** 2 to 8 (Proposed)  
**Length:** target 5 to 8 min (design goal, not playtested). The simulator's bots finish in about 3 to 5 min at Normal pace (section 17)  
**Modes:** Individual, free-for-all

Source: `docs/handoffs/fleet-hunt-handoff-1556.md`. Section numbers match the handoff; sections 17 and 18 were added by the build.

**Decided** = Julian's call. **Proposed** = a default, taken as the rule for now; change it if playtests say so.

## 1. Pitch
A one-ship naval hunt. Every round, each captain secretly chooses: fire at an opponent, or move to hide. Moves happen first, then all shots land at once, so every shot is a guess about where the target will be, not where it was.

## 2. Pairs with
- `juju-engine-tech-stack-0852.md`: stack, cartridge contract, data model
- `juju-engine-requirements-2149.md`: engine requirements
- Cartridge contract: see `CLAUDE.md` (the handoff's file list is older than the contract)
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
- Dec 13: build on `main`; build steps 1 to 3 of section 11, then stop; the room host runner is decided at step 6

## 4. Setup
1. Everyone picks a boat type on their phone in secret. All picks are revealed together on the TV
2. Everyone secretly places their ship on any tile of their own grid
3. Grid: **6x6** per player (Proposed)
4. HP is public. Boat types are public

## 5. A round
**Actions (pick one, in secret, within the Pace timer):**
| Action | Effect |
|---|---|
| **Move** | Move up to your boat's Move value in orthogonal steps (turns allowed). Can't enter closed tiles |
| **Precision** | Pick an opponent and one tile. 2 damage if their ship is on it |
| **Wide net** | Pick an opponent and a center tile. Hits a 3x3 area (clipped at the edges). 1 damage |
| **Ability** | Boat-specific (section 8). Uses your action. Usable once every 3 rounds |

No action by the timer = **Hold** (stay put, no shot). (Proposed)

**Odds reference, blind shot on a full 6x6 grid:** Precision 1/36 (about 3%). Wide net 9/36 (25%).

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
| Wide net hit | "Somewhere in that 3x3" | Hit taken, attacker's quarter | Victim's HP drops |
| Miss | Miss marker on that grid | Nothing (Proposed) | Nothing |

- **Quarter** = which quarter of the attacker's own current playable grid they're in (3x3 blocks on 6x6; 2x2 blocks on 4x4)
- **Misses fade:** miss markers dim over 2 rounds on the attacker's view, to show the information is going stale
- The TV never shows who shot whom. It shows HP changes, sinkings, shrinks and public reveals only
- Hidden consequence (intended): with public boat types, a hit with no reveal can only come from a Raider

## 7. Shrinking grid, ghosts, ties, finishing order
**Shrink (Proposed):** every 3 rounds the outer ring of every grid closes (6x6 to 4x4 to 2x2). A ship on a closing tile takes 1 damage and is pushed to the nearest open tile. On a 4x4, a wide net covers 9/16 (about 56%), so odds rise on their own.

**Ghosts (Proposed):** eliminated players spectate. Every 3 rounds, the ghosts' **flare** reveals one **randomly chosen** surviving player's quarter to everyone. Random target means no revenge. Turn the flare off when a Lighthouse is in the game (it would double up).

**Ties:** if all remaining ships sink in the same round, the one with the most HP at the start of that round wins. Still tied = shared win.

**Finishing order:** last ship afloat first, then in reverse order of sinking. Same-round sinkings: higher HP at round start ranks higher, otherwise tied.

## 8. Boat candidates (roster NOT final)
All are one tile. Abilities use your action and wait 3 rounds between uses. Only the Frigate is built.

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

Torpedo blind odds on 6x6: 6/36 (about 17%).

**Draft counter triangle (unverified):** Trappers (Minelayer, Torpedo, Raider) beat Runners (Scout, Submarine). Runners beat Sustain (Tender). Sustain beats Trappers. Dreadnought and Lighthouse don't fit cleanly; check them in the sim.

## 9. Boat exploration (not started)
Goal: choose a v1 roster of about 4 boats with Julian, backed by numbers instead of hunches.
1. Make boats **data-driven** (`boats.ts`: HP, Move, shot list, ability, cooldown), so tuning is editing numbers, not code. Done for the Frigate
2. Build **heuristic bots**: random searcher, hunter (follows up hits with leading shots), runner (moves when located), plus ability use. Done, without ability use
3. Build a **headless sim** (Vitest or a Node script, no Firebase) that plays thousands of games. Done (section 17)
4. Output a **matchup grid**: every boat vs every boat, at 2, 3 and 4 players separately
5. **Counterplay check:** every boat beats at least one other boat and loses to at least one. Soft target: no pairing past about 60/40 (design goal, not measured). Mirrors are 50/50 by definition
6. Report findings and a recommended roster to Julian. **He makes the final roster call**
7. Bots are crude; the sim finds broken numbers, paper playtests judge the feel

## 10. Host settings
- **Pace:** Quick 15 s / Normal 20 s (default) / Relaxed 30 s per round (Proposed seconds)
- **Boats:** Frigate only (learning mode) or Full roster (Proposed). Only Frigate only works so far

## 11. Build order
1. Copy this spec to `docs/games/14-fleet-hunt.md`; `manifest.ts` with status **coming soon**. Done Dec 13
2. `rules.ts`, **Frigate only**: placement, moves, both shots, resolution order, private info, shrink, ghosts, ties, finishing order. Tests first. Done Dec 13
3. Bots and the headless sim. Done Dec 13
4. Boat definitions and abilities, one at a time, each with tests
5. Run the exploration (section 9) and report
6. Placeholder TV and phone screens to play locally with the emulator and bot players. The room host runner (shared, or a copied one) is decided here
7. Final screens after Claude Design

## 12. Tests to write (`rules.test.ts`)
The first eight are written. The last waits for the abilities.
- A ship that moves 2 out of a wide net's 3x3 is not hit; one that stays or moves 1 is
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

The rules already split the state for this: `playerView(state, player)` is everything one phone may know and `tvView(state)` is everything the TV may show. The room layer should send each phone only its own view.

## 14. Screens (for Claude Design, later)
Style note: break from Claude Design's defaults (no colored accent borders, no palettes of near-identical colors). Portrait phones; tablets must work.

**TV:** instructions; boat pick reveal; round view (all players, boat types, HP bars, lock lights, Pace timer); round results (HP changes, sinkings, public reveals, shrink); game over.

**Phone:** boat pick; ship placement; action picker (Move / Precision / Wide net / Ability); target picker (choose opponent, then their grid with your intel: hit areas, fading misses, known quarters); own grid; round result (private hits and quarters); spectator and ghost view.

## 15. Open questions
1. Name (placeholder `fleet-hunt`)
2. Final roster of about 4 boats (after the exploration)
3. Grid 6x6 and shrink every 3 rounds: confirm at first playtest. The simulator says games run short of the 5 to 8 min target with these numbers (section 17)
4. Does a victim learn about misses aimed at them? (Proposed: no. Built that way)
5. Does a sunk ship still learn the quarter of the attacker who sank it? (Proposed: yes, display only. Built that way)
6. Max players: 8?
7. The 2x2 grid: a wide net covers all four tiles, so every net hits and moving no longer helps (section 17). Keep it, stop at 4x4, or change the last ring?
8. Shared wins come up in about 1 game in 5 between bots (section 17). Fine, or add a tiebreak?
9. Every build decision in section 18

## 16. Naming and IP
The best-known naval guessing game's name is a Hasbro trademark. Mechanics aren't protected, but avoid that name, its peg-board look and its phrases. Trademark search on the final name before anything goes public (CLO; not yet done). The repo is family-and-friends testing only.

## 17. Simulator (first numbers, Dec 13)
`npm run sim:fleet-hunt -- [games] [seed]` plays whole games between bots through the rules alone and prints, for 2, 3, 4, 6 and 8 players: rounds per game, minutes at Normal pace, shared wins, and wins per seat by kind of bot. Code: `src/games/fleet-hunt/sim.ts` and `bots.ts`; the command is `scripts/sim-fleet-hunt.mjs`. It is not part of `npm test`.

Bots (all choose from one phone's view, never the full state; all place at random and step off a ring that is about to close):
- **searcher:** wide nets at random
- **hunter:** works out every tile each ship could be on from its own shots and sightings, then fires the shot expected to do the most damage, allowing for a move
- **runner:** a hunter that moves 2 in a straight line the round after it is hit or shown by a flare
- **dodger:** never fires, moves every round. A check for stalemates, not a real strategy

Run of Dec 13: 3000 games per table, seed "fleet", Frigate only. Minutes assume every round uses its full 20 s plus 10 s on the summary (an allowance, not measured), and 30 s to place.

| Players | Table | Rounds: mean / median / 90th / max | Minutes: mean / 90th | Shared wins | Wins per seat |
|---|---|---|---|---|---|
| 2 | hunters | 4.8 / 4 / 7 / 8 | 2.9 / 4.0 | 39.8% | 50% |
| 2 | runners | 6.2 / 7 / 8 / 8 | 3.6 / 4.5 | 21.3% | 50% |
| 2 | hunter v searcher | 5.2 / 5 / 8 / 8 | 3.1 / 4.5 | 11.3% | hunter 89.6%, searcher 10.4% |
| 2 | hunter v runner | 5.7 / 5 / 8 / 8 | 3.3 / 4.5 | 21.7% | hunter 61.1%, runner 38.9% |
| 2 | hunter v dodger | 6.4 / 7 / 8 / 9 | 3.7 / 4.5 | 0.0% | hunter 100%, dodger 0% |
| 3 | hunters | 5.4 / 5 / 7 / 9 | 3.2 / 4.0 | 12.0% | 33.3% |
| 3 | hunter, runner, searcher | 6.9 / 7 / 8 / 9 | 4.0 / 4.5 | 18.5% | hunter 39.7%, runner 30.8%, searcher 29.5% |
| 4 | hunters | 6.4 / 7 / 8 / 9 | 3.7 / 4.5 | 21.9% | 25% |
| 4 | 2 hunters, 2 runners | 7.3 / 7 / 8 / 9 | 4.1 / 4.5 | 22.2% | hunter 23.4%, runner 26.6% |
| 4 | 3 hunters, 1 dodger | 7.9 / 8 / 9 / 10 | 4.4 / 5.0 | 7.8% | hunter 30.2%, dodger 9.4% |
| 6 | hunters | 7.6 / 8 / 9 / 9 | 4.3 / 5.0 | 21.8% | 16.7% |
| 6 | 3 hunters, 3 runners | 8.2 / 8 / 9 / 10 | 4.6 / 5.0 | 24.3% | hunter 15.6%, runner 17.7% |
| 6 | 5 hunters, 1 dodger | 8.5 / 9 / 9 / 12 | 4.7 / 5.0 | 13.3% | hunter 17.1%, dodger 14.5% |
| 8 | hunters | 8.3 / 8 / 9 / 10 | 4.7 / 5.0 | 23.6% | 12.5% |
| 8 | 4 hunters, 4 runners | 8.7 / 9 / 9 / 10 | 4.8 / 5.0 | 24.0% | hunter 11.4%, runner 13.6% |
| 8 | 7 hunters, 1 dodger | 8.8 / 9 / 9 / 12 | 4.9 / 5.0 | 16.5% | hunter 12.2%, dodger 14.4% |

What the numbers say (bots are crude; this finds broken numbers, not the feel):
- **Games always end.** Longest game seen: 12 rounds. The rules cap a Frigate game at 15 (section 18, the storm).
- **Games run short of the target:** about 3 to 5 min, not 5 to 8, and real rounds end sooner than the full clock when everyone locks in.
- **The 2x2 grid ends the game, not the storm.** From round 7 a wide net covers the whole grid, so every net hits and moving does nothing. Rounds 7 to 9 are a countdown decided by HP and by who gets picked on. Almost every game is over by round 9 or 10.
- **Shared wins are common:** about 1 game in 5 at most tables, 2 in 5 between two hunters who stand still and trade nets.
- **Aiming matters:** a hunter beats a random searcher 9 times in 10 head to head.
- **Running is weak one on one** (39 to 61 against a hunter) and slightly ahead at 4 or more players.
- **Hiding pays at big tables:** a captain who never fires can't win a 2-player game, but at 8 players it wins a little more than its share (14.4% against 12.5%), because the others spend their HP on each other.

## 18. Build decisions (Dec 13; each is open to overrule)
Choices the handoff left open, made to get steps 1 to 3 built.

Rules:
1. **No boat pick step** while only the Frigate exists: every ship is a Frigate and the game opens on placement. The rules refuse the Full roster setting.
2. **Phases:** placement, then per round choosing and summary, then over. The summary waits for the host's Next. A finished game shows its last summary before game over.
3. **Placement has a 30 s clock** (placeholder). Ships not placed by then go on a random tile.
4. **A ship can be re-placed** until the last captain places, and **an action can be swapped** until the last captain afloat locks in. Either phase ends early once everyone is in.
5. **Hold can be chosen on purpose**, not only by running out of time.
6. **A move is sent as its path** (each tile stepped on), so mines can later trigger on tiles crossed. A path may double back.
7. **Rings close at the end of rounds 3 and 6.** Rounds 1 to 3 are on 6x6, 4 to 6 on 4x4, 7 and later on 2x2.
8. **"Nearest open tile" is straight in:** an edge ship moves 1 inward, a corner ship moves diagonally. This keeps a ship in its quarter.
9. **After 2x2, the storm:** each time a ring would close (rounds 9, 12, 15) every ship afloat takes 1 damage instead. This is what guarantees an end: no Frigate game can pass round 15.
10. **The game ends the moment one ship or none is left after shots.** That round's flare and ring are skipped, so a closing ring can't sink the winner.
11. **A ship sunk by a ring or the storm** sinks in that round like any other and ranks with that round's other sinkings by HP at round start.
12. **A closed tile can't be targeted,** and a wide net's center must be an open tile.
13. **A shot needs a target that is afloat** when it is locked in; nobody can fire at themselves.
14. **Finishing order in a game stopped early:** ships still afloat rank by HP.
15. **Only the fewest players is enforced** (2), like the other games; the most (8) is the room's job.

Information:
16. **A victim learns who hit them,** not only a quarter. A quarter with no name attached would be useless with 3 or more players.
17. **A quarter on the 2x2 grid is a single tile,** so a hit there gives the attacker's exact position away. The handoff only defines quarters for 6x6 and 4x4.
18. **A sighting keeps the round and the grid size** it was made on; the screen decides how to fade it.
19. **The flare** goes up at the end of rounds 3, 6, 9 and so on, only once a ship has sunk, before the ring closes. It never fires in a 2-player game (no ghosts until the game is over). Ghosts get it too.
20. **Ghosts see what the TV shows plus what they knew** when they sank. They do nothing.
21. **The TV shows HP lost per ship with no cause,** so ring damage and a hit look the same there.
22. **The attacker is not told how much damage landed** beyond hit or miss (the shot type says it).

Bots and simulator:
23. **Bots place at random** and all step off a closing ring, so the numbers compare aiming and running, not who forgot the ring.
24. **The hunter assumes a ship stays put half the time** (a guess, not tuned).
25. **The dodger** is a fourth bot, added to check for stalemates.
26. **The simulator runs through Vite** (already installed) from `scripts/sim-fleet-hunt.mjs`; no dependency added. The 10 s summary allowance is a guess.

Listing:
27. **Tag "Strategy", 5 minutes** in the manifest (from the simulator), no tile colors of its own (the style's default, like Dibs).
28. **An ability is an id on the boat** with a cooldown in rounds (0 for the Frigate); nothing reads them yet.
