# Later

Ideas and features deliberately left out for now. Each line says why it waits.

## Tabled

- **Sound on the TV** (Host settings toggle, music and buzzers). Tabled Nov 11, 2026: Julian needs to find commission-free (royalty-free) music and sound files first. The design's Sound row is not built until there is audio to control.
- **Sound on phones** (Julian, Dec 13, 2026, from the Dec 11 game night): at least a countdown sound and a lock-in sound, to help people notice the clock. His worry: phones all making noise in one room. Not built; the clock was made easier to see instead.

## Waiting on another piece

- **Dec 11 game-night feedback, still open** (Dec 13, 2026):
  - **Dibs point values.** The Dibs bonus (+1 per player who gets Taken on your answer) is a placeholder; Julian wants to revisit points per action.
  - **Left from the results audit.** Chainword's phone clock may keep counting after everyone finishes (read from the code); Dibs orders tied players differently on the phone and the TV; no sample screens yet for Don't Jinx It with two clues each, No Filler's sudden-death reveal or Sketch Showdown's "You got it".
  - **Teams.** A host reload on the roster screen resets Turns, Pace and Guesses per drawing (they live on the host's phone); storing them with the roster would fix it. The live flow has not been played in a real room.
  - **Dibs.** On a 375x548 phone in the rec room style the line under the vote buttons is cut off; the solo playtest reads "You's challenge failed".
  - **Clock.** Every phone clock is the shared one or, for No Filler's big speaking clock, the same alert color. TV clocks were not touched.
  - **Page zoom on iPhones.** Game screens refuse a pinch or double-tap zoom (`PhoneFrame` with `fit`); not yet checked on a real iPhone. A page already zoomed before a game starts can't be zoomed back out from the game screen.
  - **Samples that copy room markup.** Dial It In's and Chainword's samples repeat pieces that live in `Together.tsx` (the clock line, Next round, the finished list). Exporting those pieces with plain props would stop them drifting.

- **Playing from a PC as a player.** On hold (Julian, Nov 11) while phone playtests come first. Today a wide landscape screen always gets the TV screens; the proposal is that joining makes you a player on any device and hosting makes you the TV. Fits with the rooms work.

- **TV audit, Dec 15: calls for Julian.** Found in the audit of every game's TV screens and left as they are. **What the TV shows:** Don't Jinx It names who jinxed whom before the guess, and the card order tells who wrote a surviving clue (as designed in the handoff; more than the guesser's phone shows). Dibs lists In or Out per player during the race. Chainword shows which word each player is on, and a tick for a missed word mid-game. **What a curious player could read with dev tools:** anyone with a room's 4-letter code can now read that room's public state without signing in (names, scores, what is on the TV); Chainword's progress, Dial It In's coming cards and Pin Drop's photo address (77 of 93 name the place) are in it. **Readability:** much arcade text is under 22px (Dibs' verdict line is 15px); at 10 players the lock lists and score tables are drawn at about half size; No Filler hides voter names at 6 or more players and never shows sudden-death points; Sketch Showdown's end gallery marks each round's winner with a tick in the team's color and by side, with no team name. **Missing states:** a player who left shows as "Player"; a host phone that falls asleep leaves the TV at 0:00; Pin Drop's reveal map has no fallback when map tiles fail; a real TV browser is untested. **Small:** `inkUsed` in Sketch Showdown's rules is no longer used by any screen; Zero In's number line hides a fifth identical guess; "Map labels" is in Pin Drop's docs but not built.
- **Sketch Showdown: team swap, mid-stroke sync, drawing bots.** Rooms pick teams at random; the spec's host swap and lock waits for the engine's teams. Teammates see each stroke when the drawer lifts their finger, not while it's drawn. Bots don't draw, so a bot team's canvas stays blank.
- **One host account open twice.** If the host's account has the same room game open in two tabs or on two devices, both run the game and fight over it (seen in testing with a leftover tab). The TV view's display-only mode will need the same guard: only one runner per room.
- **Admin room controls** (close a stuck room, remove a player). Wanted (Julian, Nov 13); waits for rooms.
- **Shared host runner** (audit, Nov 16; Julian: next). The runner is copied in six games. One in `src/games/room/` would also fix: Zero In writing every view one after another on each draft; Sketch Showdown re-uploading the whole game per stroke; late inputs landing in the wrong turn in Don't Jinx It (Skip word racing Submit) and Dial It In (Pin Drop's inputs already name their round); a failed publish going unnoticed; no tests on any runner.
- **Chainword: saved order can differ from the final standings** (audit, Nov 16). A phone that is locked when the clock runs out is saved last, then ranked higher on screen once it reports. The host could count that player's remaining words as missed, as it does for bots.
- **Contrast** (audit, Nov 16, by calculation): arcade vote rows (white on bright tile colors, as low as 1.27:1), the rec room's room code (gold on cream, 1.93:1), small selected-state text in game show (3.15:1).
- **Lobby and sign-in loose ends** (audit, Nov 16): the recap's "start a new lobby" leads back to the finished room; a per-game room code left over from a lobby night redirects that game's page; sign-in lands on the placeholder lobby; flags and profile read as "no" for a moment while loading; a failed profile read shows first-time setup.
- **Small accessibility fixes** (audit, Nov 16): focus is lost after picking a menu item or closing the End game dialog; room join errors aren't announced; Admin's Color and Symbol labels aren't tied to their buttons; "Tap again to delete" may stay armed on iPhone (untested).
- **Stale docs** (audit, Nov 16): the Chainword spec (others' guesses show only at the end) and the Dibs spec (scores wait for Next; a late joiner waits for the next game) disagree with the code.
- **Answers that can still be looked up** (audit, Nov 16). The packs ship with the site, so a player who opens dev tools can match Pin Drop's photo address (its file name often names the place) or a Zero In question to its answer. Hiding them needs the answers kept off the phones, which the free plan has no server for.
- **Admin score fixes** (fix or remove a game result). Wanted (Julian, Nov 13); waits for saved results.
- **Real QR codes** on the Host or join, Host sign-in and lobby screens. Screens show the address as text for now; scannable codes need a QR library (a new dependency).
- **"New" badge** on Pin Drop's picker tile. Only shown on playable games, and every game is coming soon for now.
- **Lobby vote timer, "Lock in", ties (spin), "In the lead", remote focus.** Tonight's lobby votes on phones and shows on a TV at `#/tv` (Nov 16, display only).
- **Chainword on the TV during play** (Nov 17). The TV shows which word each player is on; phones show only Finished or Still playing. Julian to confirm, or drop the word position from the TV.
- **Chainword's phone clock** (Nov 17). `InfoLine` in `Together.tsx` compares a server-time deadline with the phone's own clock, so a phone with a wrong clock shows a wrong countdown (the game still ends on the shared clock). The TV converts with `fromSharedTime`; the phone needs the same.
- **Sketch Showdown's end-of-game TV view** (Nov 17) carries every round's strokes; a long game of very heavy drawings could pass the 1,000,000 character limit, and the TV would then stay on its last screen while phones carry on.
- **A shared step timer for TV reveals** (Nov 17). `useSteps` is copied in the Zero In, Dibs, Dial It In and Pin Drop TV screens.
- **No Filler prompt testing** (No Filler, Nov 17). Card stats in the database (plays, pass rate, split votes, flags, voids), Flag this card on the result screen, test cards mixed in, and the CSV export. Waits for a first game night with the starter pack.
- **No Filler brand look** (No Filler, Nov 17). Black with Anton, as on the printed cards. Anton would be a new font; the build uses the three lobby styles with the game's own green, yellow and red.
- **No Filler pause** (No Filler, Nov 17). The spec voids a turn that is paused; the suite has no pause in rooms yet.
- **No Filler: removing a player mid-game** (No Filler, Nov 17). The spec takes them out of the turn order at their current score. Until then the host skips their turns.
- **No Filler "Waiting for [Name]"** (No Filler, Nov 17). Spotting an offline speaker after 20 s needs presence. The host's Skip turn covers it by hand.
- **Pause on the TV.** Zero In's spec has a paused overlay; there's no pause in rooms yet.
- **Phone lobby, waiting room, TV lobby, instructions, pause, game over, leaderboard, loading states, error screens, create account / password reset, picker spin and remote focus.** Designed in all three styles (Nov 11 design update), not built yet.
- **Room Open / Locked** toggle in Host settings. Designed; built when rooms exist, since it has nothing to lock yet.
- **Take an approval back** (Jan 2). Admin can approve or decline a password sign-up, but there is no button to remove `approved/{uid}` afterwards; it can be deleted in the Firebase console.
- **Microsoft and Yahoo sign-in buttons** (Jan 2). Left out while passwords cover non-Google players; each needs an app registered with that company.
- **An admin setting a player's password** (Jan 2). Needs server code (not on Spark); the fallback for someone whose password email never arrives is a script on Julian's PC, not written.
- **Verified badge** on Profile. Left off until sign-in is connected, so nothing claims an email is verified when it isn't.
- **Profile stats** (games played, total points, average) show 0 until results are saved.
- **"Save and go back"** on Profile returns to the front door until the waiting room is built.
- **Unit tests** for the form checks (`src/app/formRules.ts`) and settings. Vitest is installed now (`npm test`); these tests are not written yet.
- **Pop Quiz: later** (15 Pop Quiz, Dec 23). From the spec: a host who plays along, on/off switches for every game, a quiz editor, CSV import and a preview, scheduled quizzes, teams, picture questions, converting the older quizzes. From the build: passing the host role mid-game (the page offers only Close the room); a way for an admin to try the game in a room while it stays hidden from everyone else (today the switch must be on).
- **Pop Quiz on the shortest phones** (15 Pop Quiz, Dec 23). Everything fits at 390x844. Everything also fits at 390x664. At 375x548 the quiz step (question, four answers, Previous and Next, Submit) and the host's answer pages scroll a little, so Submit or the host's Next can be under the fold.
- **Sketch Showdown sends the whole drawing on every stroke** (found Dec 26, looking into a phone that lagged). Each stroke rewrites the full drawing to the drawer's teammates, so a busy drawing costs more with every stroke and a phone on a weak connection falls behind. Views now go out together and only when changed; the deeper fix is to send each stroke once and let phones add it to what they have. That changes how the room stores a drawing, so it needs Julian's OK.
- **Instructions before a game, outside tonight's lobby** (Dec 26). Rooms opened from a game's own page start without them; only a room for the night shows them and has the switch.
- **Instructions on a late joiner's phone** (Dec 26). Someone who joins after the room has played a game never sees that game's instructions; the room remembers games, not people.
- **Chainword on the shortest phones** (found Dec 26). The chain bar now has its own row, so at 360x560 in rec room (with the Solo play header) the board's tiles are about 8px; they were already too small to read there. Fine at 390x664.
- **Dial It In: the dial itself is unchanged** (Dec 26). The number box moved above it instead; plus and minus buttons or tap-a-number-on-the-face were not built.
- **Sign-in screen remembers how this phone signed in last time** (Dec 26, not picked): "Last time you used Google as m...", to stop second accounts before they happen.
- **A sign-in URL to text** (Dec 26, not picked): needs the Admin SDK and a service-account key on Julian's PC.
- **Admin control over each game's default settings** (Dec 27, Julian: "potentially"). Each game's admin page lists what the host picks; nothing can be set there yet. Needs a decision on what a default means (the host's starting choice, or locked for everyone) and a place to store it.
- **Keyboard, not built** (Dec 26): a setting to turn the buzz off, taller keys for Chainword (its board takes the space), and more key contrast.
- **Dibs on the TV cuts long answers short** with an ellipsis at review in rec room (found Dec 26).
- **Dibs review on the shortest phones in rec room** (found Dec 26). With ten answers at 375x548 each cell shows the answer only; the name and note are clipped.
- **Sketch Showdown on very short phones in rec room** (found Dec 26). At 360x560 the host's End round button is partly or fully cut off during the race, and Play again is clipped by 16px at game over.
- **Game show primary button text is 3.15:1**, the style card label 4.43:1, and the rec room vote chip state 3.4:1 (contrast scan, Dec 26). Large or bold text, so borderline rather than failing; not changed.
- **Phone game screens scroll 1px sideways** (found Dec 23). The tilted question card pokes 1px past the scrolling column in Zero In and Pop Quiz, so a desktop browser shows a sideways scrollbar. Phones hide it.
