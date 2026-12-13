# Fleet Hunt (working title)

**Game ID:** `fleet-hunt` (placeholder; rename before any results are saved)  
**Status:** Development (started Dec 13, 2026; core rules settled Dec 12 to 13, second round of rule calls the same day). Launch phase not set. Built Dec 13: this spec, the manifest (coming soon), the rules for the Frigate only with tests (placement, moves before shots, Precision and Wide net, the 7-step resolution order, private hit information with the phone and TV filters, the ring that closes to 4x4, no wide net on 4x4, the storm from round 9, the ghosts' flare, ties, finishing order), the boat table as data with only the Frigate in it, four bots that play from a phone's view alone, a headless simulator (`npm run sim:fleet-hunt`), a placeholder phone screen in all three styles, a solo playtest against bots with a real round clock, and sample screens. Not built: every other boat and every ability (Sonar, Dive, Armor, Floodlight, Mine, Patch, Silent guns, Torpedo lane), the boat pick step, the Full roster setting (offered in the manifest, refused by the rules), the boat exploration (section 9), the TV screen, Instructions, How to play, rooms on phones (the room host runner and room bots), a visual design. Boat roster not final  
**How to try it:** Solo play, Fleet Hunt (`#/playtest/fleet-hunt`, signed-in playtesters), or single screens on the Screens page (`#/screens`, Fleet Hunt)  
**Players:** 2 to 8 (Proposed)  
**Length:** target 5 to 8 min (design goal, not playtested). The simulator's bots finish in about 4 to 6 min at Normal pace (section 17)  
**Modes:** Individual, free-for-all

Source: `docs/handoffs/fleet-hunt-handoff-1556.md`. Section numbers match the handoff; sections 17 and 18 were added by the build.

**Decided** = Julian's call. **Proposed** = a default, taken as the rule for now; change it if playtests say so. **Reading** = how an ambiguous call was built, for Julian to confirm.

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
- Dec 13 (Julian): build on `main`; build steps 1 to 3 of section 11, then stop; the room host runner is decided at step 6

**Decided Dec 13 (Julian), after the first simulator run:**
- **The grid stops shrinking at 4x4. There is no 2x2.** His words: "stop shrinking at 4x4 and disable widenet and torpedo shots probably". **Reading (to confirm):** once every grid is 4x4, Wide net (and the Torpedo lane, when it exists) can no longer be chosen; only Precision, Move and Hold are left. The "probably" is his. The cut-off is one line in `rules.ts` (`SHOTS_ON_FINAL_GRID`)
- **HP and the ring interval stay as they are for testing.** No tuning yet
- **The storm.** His words: "once the storm is in play its 1 damage per round you stay in it. that should not be a viable strategy. at least with basic boats". **Reading (to confirm):** from the end of round 9, every ship still afloat takes 1 damage at the end of every round, wherever it is, so no ship can outlast it. He may have meant a storm zone on the board that a ship can leave; that is not what is built
- **A victim learns who hit them,** as well as the attacker's quarter
- **Frigate first.** No other boats yet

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
| **Wide net** | Pick an opponent and a center tile. Hits a 3x3 area (clipped at the edges). 1 damage. Not available once the grid is 4x4 (Decided Dec 13, see the reading in section 3) |
| **Ability** | Boat-specific (section 8). Uses your action. Usable once every 3 rounds |

No action by the timer = **Hold** (stay put, no shot). (Proposed)

**Odds reference, blind shot:** on the full 6x6 grid, Precision 1/36 (about 3%) and Wide net 9/36 (25%). On the 4x4 grid, Precision 1/16 (about 6%).

**Resolution order (Proposed):**
1. Instant defensive abilities (e.g. Dive)
2. All moves. Mines trigger on any tile a ship enters or passes through
3. All shots and abilities that deal damage, simultaneously
4. Damage applied together. Ships at 0 HP sink (ties possible)
5. Public reveals (Floodlight, ghost flare), then any post-reveal free moves
6. Shrink, if this is a shrink round; then the storm, once it has started
7. Round summary

## 6. Information rules
| Event | Attacker learns | Victim learns | Everyone else |
|---|---|---|---|
| Precision hit | Exact tile | Hit taken, who fired, attacker's **quarter** | Victim's HP drops |
| Wide net hit | "Somewhere in that 3x3" | Hit taken, who fired, attacker's quarter | Victim's HP drops |
| Miss | Miss marker on that grid | Nothing (Proposed) | Nothing |

- **Quarter** = which quarter of the attacker's own current playable grid they're in (3x3 blocks on 6x6; 2x2 blocks on 4x4)
- **Misses fade:** miss markers dim over 2 rounds on the attacker's view, to show the information is going stale
- The TV never shows who shot whom. It shows HP changes, sinkings, shrinks and public reveals only
- Hidden consequence (intended): with public boat types, a hit with no reveal can only come from a Raider

## 7. Shrinking grid, storm, ghosts, ties, finishing order
**Shrink (Decided Dec 13):** at the end of round 3 the outer ring of every grid closes (6x6 to 4x4), and the grids stay 4x4 for the rest of the game. A ship on a closing tile takes 1 damage and is pushed to the nearest open tile.

**Storm (Decided Dec 13, see the reading in section 3):** the storm breaks at the end of round 9. From then on every ship afloat takes 1 damage at the end of every round. A Frigate at full HP sinks in round 11, so no game can pass round 11.

**Ghosts (Proposed):** eliminated players spectate. Every 3 rounds, the ghosts' **flare** reveals one **randomly chosen** surviving player's quarter to everyone. Random target means no revenge. Turn the flare off when a Lighthouse is in the game (it would double up).

**Ties:** if all remaining ships sink in the same round, the one with the most HP at the start of that round wins. Still tied = shared win.

**Finishing order:** last ship afloat first, then in reverse order of sinking. Same-round sinkings: higher HP at round start ranks higher, otherwise tied.

## 8. Boat candidates (roster NOT final)
All are one tile. Abilities use your action and wait 3 rounds between uses. Only the Frigate is built (Decided Dec 13: Frigate first).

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

With no wide shots on 4x4, a Raider (Wide net only) has no shot at all after round 3, and Patch would let a Tender outlast the storm by a round per use. Both need a call before those boats are built.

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
6. Placeholder TV and phone screens to play locally with the emulator and bot players. The room host runner (shared, or a copied one) is decided here. Phone side done Dec 13 as a solo playtest (no room, no TV)
7. Final screens after Claude Design

## 12. Tests to write (`rules.test.ts`)
The first eight are written. The last waits for the abilities.
- A ship that moves 2 out of a wide net's 3x3 is not hit; one that stays or moves 1 is
- Precision deals 2, wide net deals 1; wide net clips at grid edges
- Shots on the same victim from several attackers all apply
- A ship can re-enter a previously missed tile
- Attacker sees only hit/miss and the right area; victim sees only who fired and the attacker's quarter; nothing leaks to others' private state
- Simultaneous sinkings resolve by HP at round start, then shared win
- Shrink damage and push-in; closed tiles can't be entered; no wide net on 4x4; the storm from round 9 and the round-11 cap
- Ghost flare only targets surviving players, at random
- Dive blocks all damage that round; Armor caps precision at 1; mines trigger when crossing; Patch caps at starting HP; Raider hits give no quarter

## 13. Engine pieces it needs
Private per-player state (own grid, intel on each opponent), simultaneous secret input, Pace timer, round reveal sequence, host Next, eliminated-player spectator view, bots.

The rules already split the state for this: `playerView(state, player)` is everything one phone may know and `tvView(state)` is everything the TV may show. The phone screen takes only a `playerView`, and the bots choose from one, so the room layer can send each phone only its own view and run the same bots.

## 14. Screens (for Claude Design, later)
Style note: break from Claude Design's defaults (no colored accent borders, no palettes of near-identical colors). Portrait phones; tablets must work.

**TV:** instructions; boat pick reveal; round view (all players, boat types, HP bars, lock lights, Pace timer); round results (HP changes, sinkings, public reveals, shrink); game over.

**Phone:** boat pick; ship placement; action picker (Move / Precision / Wide net / Ability); target picker (choose opponent, then their grid with your intel: hit areas, fading misses, known quarters); own grid; round result (private hits and quarters); spectator and ghost view.

**Placeholder phone screen (built Dec 13, `PhoneScreen.tsx`):** plain, from the shared theme tokens, in all three styles. A strip of ships (HP as squares, a check when ready) that doubles as the grid chooser; a row of four actions, with an action that can't be used shown struck through with its reason; one grid (your own for a move, the target's for a shot). Marks on a target's grid: X for an exact hit, ? on striped tiles for "hit under a net", a ring for a miss, each faded in its second round and gone after; a dashed frame around the quarter a ship was last seen in. Every tile is a button with a spoken label ("Row 3, column 4, miss 2 rounds ago"). The round result uses the shared result block: who hit you and from where, what your action did, your HP.

## 15. Open questions
1. Name (placeholder `fleet-hunt`)
2. Final roster of about 4 boats (after the exploration)
3. Grid 6x6 and the ring after round 3: confirm at first playtest
4. Does a victim learn about misses aimed at them? (Proposed: no. Built that way)
5. Does a sunk ship still learn the quarter of the attacker who sank it? (Proposed: yes, display only. Built that way)
6. Max players: 8?
7. Confirm the two readings in section 3 (no wide shots on 4x4; the storm hits every ship every round)
8. The storm does not yet make hiding a losing strategy (section 17): a captain who never fires wins more than an even share at 3 or more players, because precision shots on 4x4 rarely land and the storm sinks the untouched ships together, as a shared win
9. Shared wins are now the usual ending at 6 and 8 players (section 17). Fine, or add a tiebreak (for example damage dealt, or a last-ship-afloat order inside the storm)?
10. Every build decision in section 18

## 16. Naming and IP
The best-known naval guessing game's name is a Hasbro trademark. Mechanics aren't protected, but avoid that name, its peg-board look and its phrases. Trademark search on the final name before anything goes public (CLO; not yet done). The repo is family-and-friends testing only.

## 17. Simulator (second run, Dec 13, with the 4x4 and storm rules)
`npm run sim:fleet-hunt -- [games] [seed]` plays whole games between bots through the rules alone and prints, for 2, 3, 4, 6 and 8 players: rounds per game, minutes at Normal pace, shared wins, and wins per seat by kind of bot. Code: `src/games/fleet-hunt/sim.ts` and `bots.ts`; the command is `scripts/sim-fleet-hunt.mjs`. It is not part of `npm test`.

Bots (all choose from one phone's view, never the full state; all place at random and step off a ring that is about to close):
- **searcher:** fires at random, wide nets while it can
- **hunter:** works out every tile each ship could be on from its own shots and sightings, then fires the shot expected to do the most damage, allowing for a move
- **runner:** a hunter that moves 2 in a straight line the round after it is hit or shown by a flare
- **dodger:** never fires, moves every round. Julian's test for the storm: this should lose

Run of Dec 13: 3000 games per table, seed "fleet", Frigate only. Minutes assume every round uses its full 20 s plus 10 s on the summary (an allowance, not measured), and 30 s to place.

| Players | Table | Rounds: mean / median / 90th / max | Minutes: mean / 90th | Shared wins | Wins per seat |
|---|---|---|---|---|---|
| 2 | hunters | 6.4 / 6 / 10 / 11 | 3.7 / 5.5 | 20.3% | 50% |
| 2 | runners | 8.2 / 9 / 10 / 11 | 4.6 / 5.5 | 17.8% | 50% |
| 2 | hunter v searcher | 7.4 / 9 / 10 / 11 | 4.2 / 5.5 | 16.2% | hunter 71.0%, searcher 29.0% |
| 2 | hunter v runner | 7.9 / 9 / 10 / 11 | 4.4 / 5.5 | 18.5% | hunter 54.7%, runner 45.3% |
| 2 | hunter v dodger | 9.2 / 10 / 11 / 11 | 5.1 / 6.0 | 25.9% | hunter 87.1%, dodger 13.0% |
| 3 | hunters | 7.9 / 9 / 11 / 11 | 4.4 / 6.0 | 15.9% | 33.3% |
| 3 | hunter, runner, searcher | 9.2 / 9 / 11 / 11 | 5.1 / 6.0 | 26.4% | hunter 36.5%, runner 36.8%, searcher 26.7% |
| 3 | 2 hunters, 1 dodger | 9.6 / 10 / 11 / 11 | 5.3 / 6.0 | 39.8% | hunter 31.0%, dodger 37.9% |
| 4 | hunters | 8.8 / 9 / 11 / 11 | 4.9 / 6.0 | 23.8% | 25% |
| 4 | 2 hunters, 2 runners | 9.8 / 10 / 11 / 11 | 5.4 / 6.0 | 36.0% | hunter 23.0%, runner 27.0% |
| 4 | 3 hunters, 1 dodger | 10.0 / 10 / 11 / 11 | 5.5 / 6.0 | 44.6% | hunter 24.3%, dodger 27.0% |
| 6 | hunters | 9.8 / 10 / 11 / 11 | 5.4 / 6.0 | 36.5% | 16.7% |
| 6 | 3 hunters, 3 runners | 10.3 / 11 / 11 / 11 | 5.7 / 6.0 | 54.9% | hunter 14.9%, runner 18.5% |
| 6 | 5 hunters, 1 dodger | 10.4 / 11 / 11 / 11 | 5.7 / 6.0 | 59.8% | hunter 15.3%, dodger 23.3% |
| 8 | hunters | 10.2 / 10 / 11 / 11 | 5.6 / 6.0 | 50.3% | 12.5% |
| 8 | 4 hunters, 4 runners | 10.7 / 11 / 11 / 11 | 5.8 / 6.0 | 71.8% | hunter 11.5%, runner 13.5% |
| 8 | 7 hunters, 1 dodger | 10.6 / 11 / 11 / 11 | 5.8 / 6.0 | 67.1% | hunter 11.7%, dodger 17.9% |

What the numbers say (bots are crude; this finds broken numbers, not the feel):
- **Games always end,** by round 11 at the latest, which is 6 minutes at Normal pace.
- **Length is closer to the target:** about 4 to 6 min (it was 3 to 5).
- **The endgame is waiting for the storm.** A blind precision shot on 4x4 lands 1 time in 16, so from round 4 few shots hit. The storm reached 31% of 2-hunter games, 64% of 4-hunter games and 98% of 8-hunter games.
- **Shared wins went up, not down:** about 1 game in 5 at 2 players, 1 in 4 to 1 in 2 at 4 players, and most games at 6 and 8. Ships nobody found reach round 9 at full HP and the storm sinks them together in round 11.
- **The dodger test fails at 3 or more players.** A captain who never fires loses badly one on one (13%), but beats an even share at 3 players (37.9% against 33.3%), 4 (27.0% against 25%), 6 (23.3% against 16.7%) and 8 (17.9% against 12.5%). The storm stops it winning alone, but it shares the win with whoever else is untouched.
- **Aiming still matters** (hunter 71 to 29 over a searcher), less than before because both are guessing on 4x4.
- **Running is close to even** one on one (45 to 55) and ahead at 4 or more players.

The first run (6x6 to 4x4 to 2x2, a storm every third round from round 9) is in the Dec 13 commit of this file: games of 3 to 5 min, shared wins about 1 in 5, and a 2x2 endgame where every wide net hit.

## 18. Build decisions (Dec 13; each is open to overrule)
Choices the handoff and Julian's calls left open, made to get the game built.

Rules:
1. **No boat pick step** while only the Frigate exists: every ship is a Frigate and the game opens on placement. The rules refuse the Full roster setting.
2. **Phases:** placement, then per round choosing and summary, then over. The summary waits for the host's Next. A finished game shows its last summary before game over.
3. **Placement has a 30 s clock** (placeholder). Ships not placed by then go on a random tile.
4. **A ship can be re-placed** until the last captain places, and **an action can be swapped** until the last captain afloat locks in. Either phase ends early once everyone is in.
5. **Hold can be chosen on purpose**, not only by running out of time.
6. **A move is sent as its path** (each tile stepped on), so mines can later trigger on tiles crossed. A path may double back.
7. **The ring closes at the end of round 3.** Rounds 1 to 3 are on 6x6, round 4 and later on 4x4.
8. **"Nearest open tile" is straight in:** an edge ship moves 1 inward, a corner ship moves diagonally. This keeps a ship in its quarter.
9. **The storm starts at the end of round 9,** where the first build had it. That leaves five rounds of precision-only play on 4x4 (rounds 4 to 8) and caps a Frigate game at round 11, about 6 minutes. One constant, `STORM_STARTS_ROUND`.
10. **The game ends the moment one ship or none is left after shots.** That round's flare, ring and storm are skipped, so neither can sink the winner.
11. **A ship sunk by the ring or the storm** sinks in that round like any other and ranks with that round's other sinkings by HP at round start.
12. **A closed tile can't be targeted,** and a wide net's center must be an open tile.
13. **A shot needs a target that is afloat** when it is locked in; nobody can fire at themselves.
14. **Finishing order in a game stopped early:** ships still afloat rank by HP.
15. **Only the fewest players is enforced** (2), like the other games; the most (8) is the room's job.
16. **The wide net goes the round after the ring closes** (round 4), since that is the first round chosen on a 4x4 grid.

Information:
17. **A sighting keeps the round and the grid size** it was made on; the screen decides how to fade it.
18. **The flare** goes up at the end of rounds 3, 6, 9 and so on, only once a ship has sunk, before the ring closes. It never fires in a 2-player game (no ghosts until the game is over). Ghosts get it too.
19. **Ghosts see what the TV shows plus what they knew** when they sank. They do nothing.
20. **The TV shows HP lost per ship with no cause,** so ring damage, storm damage and a hit look the same there (the storm itself is announced).
21. **The attacker is not told how much damage landed** beyond hit or miss (the shot type says it).
22. **A phone keeps its own action after the round resolves,** so the round result can say what it did. The finishing order is public once the game is over.

Bots and simulator:
23. **Bots place at random** and all step off a closing ring, so the numbers compare aiming and running, not who forgot the ring.
24. **The hunter assumes a ship stays put half the time** (a guess, not tuned).
25. **The dodger** is a fourth bot, added to check for stalemates and now Julian's storm test.
26. **The simulator runs through Vite** (already installed) from `scripts/sim-fleet-hunt.mjs`; no dependency added. The 10 s summary allowance is a guess.

Phone screen and solo playtest:
27. **One grid on screen at a time,** chosen by tapping a ship in the strip: yours for a move, an opponent's for a shot.
28. **Marks last 2 rounds:** full in the round after the shot, faded the round after that, then gone. Sightings the same.
29. **Tiles are named by row and column from 1,** counted on the full 6x6 grid, so a tile keeps its name after the ring closes.
30. **A placed ship needs a second tap on "Place ship",** so a stray tap doesn't start the game.
31. **Six or more ships sit in two rows** in the strip, so names stay readable.
32. **Solo playtest:** 1, 3 or 5 bots; Mixed (hunter, runner, searcher in turn), Hunters or Searchers; bots lock in 3 seconds into each round; the clock is real and the Dev box can end it early. Searchers use the casual bot names, the others the sharp ones.

Listing:
33. **Tag "Strategy", 5 minutes** in the manifest (from the simulator), no tile colors of its own (the style's default, like Dibs).
34. **An ability is an id on the boat** with a cooldown in rounds (0 for the Frigate); nothing reads them yet.
