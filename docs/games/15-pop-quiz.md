# Pop Quiz

**Game ID:** `pop-quiz`
**Lineup number:** 15 (14 is Fleet Hunt)
**Repo file:** `docs/games/15-pop-quiz.md` (no quiz answers in it, so it is safe in the public repo)
**Status:** Development (built Dec 23, 2026). Built: the quiz check, rules with tests, room views with leak tests, phone screens for players and the host, TV screens, instructions, How to play, sample screens, rooms on phones, the admin Pop Quiz tab, the on/off switch and the database rules. Checked on the Screens page in all three styles and in a live room on the local emulators. Solo practice with bots added the same day, when Julian wanted to try the interface alone. **Reworked the same day into a quiz everyone takes on their own phone** (section 19, "How a game plays"). Not played by people yet. **Section 19 lists where the build differs from sections 1 to 18**, which are kept as written
**How to try it:** alone: Solo play, Pop Quiz (practice quiz, with bots), as a player or as the host (`#/playtest/pop-quiz`). In a room: Admin, Games, Pop Quiz: save a quiz, make it live, switch it on. Then the game picker, Pop Quiz, Start a room (the host must be an admin), or pick it in tonight's lobby. Single screens: the Screens page (`#/screens`, Pop Quiz)
**Players:** 2 to 10, **plus the host, who never plays**. Under 3 players (not counting the host) is practice, as in every room game
**Length:** the quiz clock (2, 5 or 10 min) plus the host's walk through the answers (estimate, not playtested)
**Modes:** Individual

**Decided** = Julian's call. **Proposed** = a default, taken as the rule for now; change it if Julian or a playtest says so. Written against the repo at commit `f10e091` (Dec 21, 2026). Sections 1 to 18 are the design as handed off; section 19 is what was built.

---

## 1. Pitch
Twelve quirky questions, four choices each. Know it or guess it. Closest guess breaks a tie.

One game, many quizzes. Think of a record player: the game is the player, each quiz is a record, and the admin chooses which record is on.

## 2. Decided
- Title: **Pop Quiz**
- **The host doesn't play.** Julian writes the quizzes and knows the answers. This is the only game in the suite where he hosts without taking part (section 6)
- When no quiz is available, players see **Class Not In Session**
- A multiple choice trivia game joins the suite and shows in the game library
- An admin can turn the game on and off
- An admin decides which quiz is live
- The first quiz is the Holiday Edition 2026. More quizzes follow in the same shape
- 12 questions, 4 options each, 1 point each. No bonus round
- Options are always in alphabetical or number order. **Never shuffle them**
- Tiebreakers have no options: each player gives a number, the closest wins, and going over is allowed
- The timer varies by question; math questions get longer
- The timer setting is called **Pace** (suite-wide)

## 3. Admin controls
A new **Pop Quiz** tab on `#/admin`, beside Players, Scores, Games and Rooms.

| Control | What it does |
|---|---|
| **Game: On / Off** | Off: nobody can start it. On needs an active quiz. The switch sits beside the game's name |
| **Active quizzes** | Each quiz in the list has an Active toggle; any number can be active. With more than one, the host picks which to play in the waiting room. The made-up practice quiz is always in the list and is saved the first time it is made active. Taking the last active quiz away switches the game off |
| **Adding a quiz** | Not on the Admin page (removed Dec 27). A real quiz goes into the database from its private file |
| **Delete** | Two taps (`ConfirmButton`). Not offered for an active quiz |

**Class Not In Session (Decided wording).** Shown whenever there's nothing to play: the game is off, or no quiz is active. Use this exact text everywhere a player could run into it:
- The library tile, which stays in place but locked (Proposed). It can't be picked or voted for
- The game's own page, if someone opens it directly
- Play again, if the game was switched off in the meantime

It's only for people who could otherwise play. Before release, everyone else sees the usual In development or Coming soon tile.

**Changes mid-game (Proposed):** a running game keeps the quiz it started with. Turning the game off or switching quizzes only affects the next start, including Play again.

**The switch and the phase are separate.** While the game is in testing, On shows it only where games in testing already show (playtesters, and rooms marked `testing`). The switch never releases a game; only the Production phase does.

## 4. Where quizzes live: the database, not the repo
**Proposed, and the main technical choice here.** Other packs sit in `packs/` and ship with the site. That doesn't suit this game:
- The repo is public, so a family member could read the answers on GitHub
- Packs ship to every phone, where dev tools can find the answers (`docs/later.md`, "Answers that can still be looked up")
- Swapping quizzes would need a deploy

Only the host's phone needs the answers, so only admins and hosts can read them. This needs no server code and stays on the Spark plan.

| Path | Holds | Read | Write |
|---|---|---|---|
| `popQuiz/settings` | `on` (boolean), `live` (quiz id) | Anyone | Admins |
| `popQuiz/catalog/{quizId}` | `title`, question count, tiebreaker count | Anyone | Admins |
| `popQuiz/quizzes/{quizId}` | The full quiz, with answers | Admins and hosts | Admins |

- Settings and catalog are readable without sign-in because the lobby TV page has no sign-in and must know whether to list the game
- Save the quiz and its catalog entry in one multi-path write; delete them the same way
- Rules: `live` must exist in the catalog; `on` can't be true without `live`; quiz ids match `^[a-z0-9-]{1,40}$`; refuse unknown fields
- Put the calls in `src/engine/net/popQuiz.ts`

**Never commit quiz content.** Keep the private quiz file in `packs/pop-quiz/private/` and add that folder to `.gitignore` **before** copying the file in. Tests, samples and Solo play use a small made-up quiz in `packs/pop-quiz/sample.json`, which is safe to commit.

## 5. Quiz format
```ts
interface Quiz {
  id: string                    // "holiday-2026"
  title: string                 // "Holiday Edition 2026"
  questions: Question[]         // asked in this order, never shuffled
  tiebreakers: Tiebreaker[]     // used in this order
}
interface Question {
  id: string                    // "q01"
  prompt: string
  options: string[]             // exactly 4, already in order
  answerIndex: number           // 0 to 3
  reveal: string                // the line shown after the answer
  time: 'normal' | 'long'
  hostNote?: string             // host's phone only, e.g. how to say a name
  source: string                // for checking; never shown to players
}
interface Tiebreaker {
  id: string
  prompt: string
  answer: number                // whole number
  unit: string                  // "pounds"; empty for years
  fact: string                  // may be empty
  hostNote?: string
  source: string
}
```
`checkQuiz(value: unknown)` returns a quiz or a list of plain-English errors. Admin's Check button uses it, and so does the host's phone before a game starts. It checks: 1 to 30 questions, exactly 4 different options, `answerIndex` in range, required text not empty, at least 1 tiebreaker, whole-number tiebreaker answers from 0 to 999,999,999, and no repeated ids. Options out of alphabetical or number order are a **warning**, not an error.

The private file wraps its quizzes as `{ "quizzes": [ ... ] }`. Accept that wrapper in Add a quiz, so all of them load in one paste.

## 6. The host runs the quiz and never plays
**Decided.** In every other game the host is also a player. **Pop Quiz is the one exception**, so don't copy that assumption from Zero In's room code.
- The host isn't in `players`: no answer buttons, no score, no place in the standings, no leaderboard points or games played, and no part in tiebreakers
- The host doesn't count toward the 2-player minimum, the 10-player maximum or the 3-player practice limit. The waiting room says so: "You're hosting. You won't play this one"
- The host's phone runs the game, shows each question to read aloud with any `hostNote`, shows who has answered, and has the Next button
- The answer stays hidden on the host's phone until the reveal, so a glance across the table gives nothing away
- The TV lists the host as "Host", apart from the players
- If the host role is passed on mid-game, the new host stops answering and leaves the standings (Proposed), because their phone now holds the answers
- **Julian needs to be the room's host for this to work.** The rule follows the host role, not his account. If someone else hosts and he joins, the app treats him as a player, and questions wait for his answer until the clock runs out
- There is no setting for this. A host who plays along is in Later

Build note: Zero In shows "This game started before you joined" to anyone who isn't in `players`. The host needs their own screen, checked before that message.

## 7. How a game plays
1. **Title card** (TV): the quiz title and who's playing
2. **Question:** the TV shows the question, all four options with letters, and the clock. Phones show the question and four large buttons. The host reads aloud
3. **Answer:** a tap sends the answer. Players can change it while the question is open
4. **Close:** the question ends when everyone has answered or the clock runs out. No answer scores 0
5. **Reveal:** the right option, how many picked each option and who, the reveal line, then points and totals
6. The host taps **Next question**
7. After the last question: tiebreakers if needed, then final standings

**While a question is open,** the TV shows who has answered, never what they picked.

**Pace (Proposed seconds):**
| | Quick | Normal (default) | Relaxed |
|---|---|---|---|
| `normal` question | 15 | 25 | 40 |
| `long` question | 45 | 60 | 90 |
| Tiebreaker | 20 | 30 | 45 |

**Host settings, the whole list:** Pace. The quiz is the admin's choice, so the waiting room shows its title but doesn't offer a picker.

## 8. Scoring, ties and finishing order
- Right answer: 1 point. No speed points (Proposed): the quiz rewards a good guess, and reading aloud makes speed unfair
- **Tiebreakers are only for first place.** Players tied lower down stay tied, and the engine shares their points
- Only the tied players guess; everyone else watches
- Closest wins, over or under. No guess loses to any guess
- **Still level** (same distance, or nobody guessed): the players still level go to the next tiebreaker. The rest of the group drops out
- **Out of tiebreakers:** the players still level share first place
- Everyone who drops out of the tiebreak shares the next place. Example: Ana, Ben and Cy tie for first and Ben is closest. Order: Ben; then Ana and Cy tied; then everyone else by points
- The game reports a finishing order only. The engine handles leaderboard points

## 9. What stays secret
- The full quiz goes to the host's save only (`writeHostGame`), dealt once at setup so a host hand-off works mid-game
- The room's public state shows the current question's prompt and options. Until the reveal it hides `answerIndex`, `reveal`, `source`, `hostNote` and everyone's picks
- Later questions show nothing, not even their prompts. Tiebreakers show nothing until used
- Each player's own pick goes in their private view
- The TV reads the public state only
- Follow `src/games/zero-in/roomViews.ts` and its leak tests

## 10. Edge cases
| Situation | Result |
|---|---|
| Game switched off while votes are in | It leaves the vote list; votes for it stop counting. Start rechecks the switch |
| Someone opens the game's page directly while it's off | "Class Not In Session" and a way back |
| The live quiz can't be read or fails `checkQuiz` | The host sees why and can't start. No half-started game |
| Host role passed to someone without the Host flag | The current game continues from the host save (section 6). Play again says a host is needed, since they can't read the quiz |
| A player drops and rejoins mid-question | They can still answer while it's open |
| Late joiner | Waits for the next game |
| The same quiz played twice | Allowed for now. See question 1 in section 14 |

## 11. Files and places to touch
Follow the cartridge contract in `CLAUDE.md` (newer than the file list in the tech stack doc).

**Game folder `src/games/pop-quiz/`:** `manifest.ts`, `rules.ts`, `rules.test.ts`, `roomViews.ts`, `roomViews.test.ts`, `checkQuiz.ts`, `checkQuiz.test.ts`, `paceSeconds.ts`, `PhoneScreen.tsx`, `TvScreen.tsx`, `TvGame.tsx`, `Together.tsx`, `Instructions.tsx`, `howToPlay.ts`, `Playtest.tsx`, `samples.tsx`

**Lists to add it to:** `lineup.ts`, `room/tvGames.ts` and `TvGameScreen.tsx`, `room/roomPages.ts`, `howToPlayPages.ts`, `playtests.ts`, `sampleGames.ts`, `pickerGames.ts` (its buttons), `gameTileColors.ts` (all three styles)

**The switch:** `pickerState()` and `roomGames()` in `pickerGames.ts` decide what's offered, so gate it there. They're used by `GamePicker`, `GameVote`, `LobbyRoom` and `LobbyTv`; each needs the setting passed in. Treat "not loaded yet" as off

**Reuse:** Zero In's number entry and distance logic for tiebreakers, `PhoneClock`, `RoundSummary`, `EndGameEarly`, `FitHeight`, `TvInstructions`, `BotPicker`. Use the shared host runner if it exists by then; otherwise follow Zero In's

**Don't use** `freshFirst` or `recentlyDealt`: a quiz has a fixed order

**Check:** the TV lobby was fitted to 8 games. Confirm it with this one added

**Bots:** right about 70% of the time for Sharp and 40% for Casual (Proposed); tiebreak guesses land near the answer

## 12. Build order
1. This spec to `docs/games/15-pop-quiz.md`, the README table row, and the `lineup.ts` entry as coming soon. **The tile now shows in the library**
2. `.gitignore` entry, `checkQuiz` and the sample quiz, with tests
3. `rules.ts` and `roomViews.ts`, tests first
4. Database rules, checked on the emulators, then `net/popQuiz.ts`
5. The Admin tab. Paste in the private file, set the live quiz
6. Phone and TV screens, How to play, samples, and Solo play with bots on the sample quiz. Solo play is the exception to section 6: the tester answers as a player, with a Dev box switch to see the host's view
7. The room version and the on/off gating
8. A local playtest, then ask Julian before deploying rules or changing the phase

## 13. Tests to write
- Options keep their order from file to screen; questions keep theirs
- No answer scores 0; a changed answer counts as the last one sent; answers after the close are ignored
- A tie for first starts a tiebreaker; a tie for third doesn't
- Two equally close guesses (one over, one under) go to the next tiebreaker with only those two
- Out of tiebreakers gives a shared first place
- The host is never in the finishing order, never saved in the result, and not counted for the minimum, maximum or practice limit
- With 2 players and a host the game is practice; with 3 players and a host it saves
- **Leaks:** before the reveal, the public state and other players' views hold no answer, reveal line, host note, source, pick or future prompt
- **Rules:** a player can't read `popQuiz/quizzes`; a host can but can't write it; only admins change `settings`; a signed-out TV reads `settings` and `catalog`; `on` is refused without a live quiz
- Off, or no live quiz: Class Not In Session on the tile and the game's page; missing from the vote list, the TV lobby and Start; a running game carries on

## 14. Left to settle before the build
Asked up front, all at once. Julian's answers are in section 19.

| # | Question | Built this way unless he says otherwise |
|---|---|---|
| 1 | Do replays of a quiz count on the leaderboard? Someone who has seen the answers could collect 100 points | They count; the admin swaps quizzes |
| 2 | Branch, or build on main as with Fleet Hunt? | Main |
| 3 | Are the New Year's and Any Night quizzes approved? They're drafts; the Holiday Edition is his own | Load all three, with only the Holiday Edition live |

Anything marked **Proposed** is also open to change.

## 15. Later (not in this build)
- A host who plays along, for quizzes the host hasn't seen
- On/off switches for every game, not just this one
- A quiz editor in the app; CSV import; a preview button
- Scheduled quizzes ("live Dec 1 to Dec 31")
- Teams; picture questions; questions read aloud by the site
- Converting the 2024, 2025 and Housewarming quizzes. They need rework first: some have 3 or 5 options, open answers or multi-point questions, and some have no answer marked

## 16. Keep it distinct, and IP
- **Zero In** is about guessing numbers. Here numbers only break ties; don't add number rounds
- Multiple choice trivia is a common format. Avoid other quiz products' looks, such as four colored shapes for the answers, and game show catchphrases or sound cues
- Questions are original wording; facts aren't owned. "Pop Quiz" is a common phrase. Search it for trademarks before anything goes public (CLO; not done)

## 17. Screens
Style note: all three lobby styles. No colored accent borders, no palettes of near-identical colors. Letters A to D as well as position, so color is never the only cue.

**TV:** instructions; title card; question; reveal; tiebreaker question; tiebreaker reveal; final standings.
**Player's phone (portrait, tablets too):** waiting; question with four buttons; answer sent, with Change; reveal; tiebreaker entry; watching a tiebreaker; final place.
**Host's phone:** waiting room with the not-playing note; question to read, host note, who has answered; reveal with Next question; tiebreaker; final.
**Everywhere:** the Class Not In Session tile and page.
**Admin:** Pop Quiz's page (Admin, Games, Pop Quiz), with add, check and error states.

## 18. The private quiz file
The quiz file has answers and this repo is public. `packs/pop-quiz/private/` is in `.gitignore` and the file stays there: never commit it, and never quote its answers in docs, tests, samples or commit messages. Database rules are deployed only on Julian's OK.

## 19. As built (Dec 23, 2026)
Julian's answers to section 14, and what they changed. Where this section and an earlier one disagree, this one is what the code does.

**Julian's answers (Dec 23)**
- For Christmas Day. No Solo play page and no bots at first; later the same day he asked for a way to test the interface properly on his own, so a practice page was added (below).
- While the game is off, nobody but an admin sees any sign of it.
- Quiz content is for admins only. On the Pop Quiz page the host can close the room but not pass it to a player.
- Replays count on the leaderboard.
- Only the Holiday Edition is loaded for now. The other two quizzes are not reviewed.
- Built on `main`.
- Later on Dec 23, after trying the practice page: each player gets the questions in their own random order (to stop copying), so one clock covers the whole quiz (2, 5 or 10 minutes); Previous and Next; a Submit quiz button on the last step or once every question has an answer; the host can end the quiz early; then the host shows each answer one question at a time, the TV follows, and afterwards players page through the answers themselves. The clock is always on screen while the quiz is open. Tiebreakers are pinned to the end of everyone's quiz, outside the random order. A tie for first is settled by a tiebreaker inside the quiz; scores build up through the walk-through with standings last.

**How a game plays (replaces sections 7 and 8 where they differ)**
1. **Title card.** The host taps Start the quiz.
2. **The quiz.** Every player has all the questions on their own phone, in their own random order, then the tiebreaker (or tiebreakers) last, in quiz order. Previous and Next move between them; an answer can be changed until Submit. Submit quiz shows on the last step, or as soon as every question has an answer; if anything is blank it names what and asks first. After Submit the answers are locked.
3. **One clock for the whole quiz:** Quick 2 min, Normal 5 min, Relaxed 10 min. It is on every phone and large on the TV. The quiz closes when everyone has submitted, when the clock runs out, or when the host taps End quiz now (asked twice). Every answer sent by then counts, submitted or not.
4. **The TV** during the quiz shows the clock and how many each player has answered or that they submitted, never a question. The host's phone shows the same list.
5. **The answers.** The host goes question by question, in quiz order: the question, then Show the answer (the right answer, the reveal line, who picked what, and the scores so far), then Next question. Phones and the TV follow the host.
6. **Tiebreaker.** Only if first place is tied on points. Closest guess wins, over or under; no guess loses to any guess. Still level with more tiebreakers asked: the next one, for those players only. Still level after the last: whoever submitted first takes first place; if none of them submitted, they share it. The host shows each tiebreaker that was needed.
7. **Final standings,** then See the answers on every phone: each question and tiebreaker, paged with Previous and Next, on that phone alone.

- **Host settings:** Pace, and Tiebreakers (1, 2 or 3; 1 unless changed, and never more than the quiz has).
- 1 point per right answer. Finishing order: the tiebreak winner, then the others who were tied for first together, then the rest by points.
- A question's `time` field (normal or long) is still read by the check but no longer changes anything.

**The database (replaces the table in section 4)**

| Path | Holds | Read | Write |
|---|---|---|---|
| `popQuiz/settings` | `{ on, live? }`: the switch and the live quiz's id | Anyone, signed in or not (the TV has no sign-in) | Admins. `on: true` is refused without a saved live quiz; unknown fields are refused |
| `popQuiz/quizzes/{quizId}` | The whole quiz, answers included, as JSON text (up to 100,000 characters) | Admins | Admins. The live quiz can't be deleted |

- There is no `catalog`. Quiz titles are admin-only too; players first see a title on the title card of a game.
- **The host must be an admin**, because only admins can read a quiz. A host who is not an admin sees "Pop Quiz needs an admin as the host, because the host holds the answers." The Host flag alone is not enough (section 4 said hosts could read quizzes).
- A running game keeps the quiz it started with in the host's save, so switching off or changing the active quizzes never touches it. `popQuiz/settings` holds only the ids of the active quizzes (`active/{id}: true`), never titles, because anyone can read it; the host's Quiz row reads the titles from the quizzes themselves, which only an admin can.

**Hidden while off** (`src/app/useClosedGames.ts`)
- Off, or on with no active quiz, counts as closed. A switch that has not loaded yet counts as closed.
- Closed, for everyone but admins: no tile or row in the game picker, no How to play entry or page, no Solo play entry, no leaderboard filter.
- Closed, for everyone including admins: no row in tonight's lobby vote or on the TV lobby, so every phone in a room agrees. An admin still sees the picker tile, but its page says Class Not In Session until the switch is on.
- "Class Not In Session" shows on the page opened directly, in a waiting room after the switch goes off (so also after Play again), and on the TV in that room.
- Past results stay on the leaderboard's All games list and in Profile, Stats.

**The host**
- Never in `players`. The waiting room leaves the host out of the count, the minimum of 2 and the practice limit, and says "You're hosting. You won't play this one."
- More than 10 players in the room: the host can't start, and is told why.
- Leave room on this page offers the host only "Close the room for everyone". Section 6's rule for a hand-off mid-game does not apply, because there is no hand-off.
- While the quiz is open the host's phone has End quiz now instead of Next. End game is in the menu.
- End game early (the menu): places as they stand, with every answer sent so far counted.

**Phases** (`rules.ts`): `title`, `quiz`, `review`, `tiebreak`, `over`. The host's Next moves on from every phase but `quiz`.

**What each screen is given** (`roomViews.ts`)
- The room and the TV: on the title card, only the quiz's title and length. Once the quiz opens, every question with its four options and the tiebreaker prompts (everyone playing has them anyway), how many each player has answered and who has submitted. An answer, its reveal line and the picks arrive only when the host shows that question; a tiebreaker's answer and guesses only when the host shows that tiebreaker. Never a source or host note.
- Each player: their own order, picks, guesses and whether they submitted.
- The host: the host note for the question or tiebreaker they are showing, and nothing else in private. The answer reaches the host's screen when they show it, with everyone else's.
- An answer page on a phone is the question and its four choices laid out as they were asked: the right one filled in and marked, this player's own pick marked Yours (dashed if wrong), and under each choice the names of who picked it. One line under them has the reveal line and who gave no answer. It fits without scrolling down to 390x664. Points and running totals are on the TV, not the phone.
- A tiebreaker page on a phone is trimmed the same way: the question, the answer in one filled row, the tied players' guesses closest first, and one line with what it settled and the fact.

**The quiz check** (`checkQuiz.ts`)
- As in section 5, plus: unknown fields are refused (a misspelled `answerIndex` would otherwise slip through), and text has length limits the screens are laid out for (prompt 240, option 60).
- The order warning reads numbers with `$`, `%`, commas and words like "million", and ignores a leading The, A or An.
- A tiebreaker with an empty `unit` is written without commas (a year).

**The admin tab**
- Choose a file or paste it, then Check. Each quiz found gets its own Save button, so one quiz can be saved from a file of three.
- The tab shows titles, ids and counts, and problems in plain English. It never shows questions or answers.

**Solo practice** (`Playtest.tsx`, `#/playtest/pop-quiz`)
- The made-up sample quiz against bots on one phone, with the real clock. No room, nothing saved, and the real quiz is never used.
- Play as **a player** (you and three bots; a Dev box stands in for the host: ending the quiz, then each Next) or as **the host** (four bots take the quiz; you watch, can end it, then show the answers). The role is picked at the start, not switched mid-game.
- Each bot takes 3 to 7 seconds a step, so they finish in about half a minute.
- Two bots never miss, so hosting always ends in a tiebreaker, and so does playing with every answer right.
- While the game is off it is for admins only, like everything else; a playtester sees Class Not In Session.
- The practice quiz is in the Admin list of quizzes with its own Active toggle, for a rehearsal in a room.

**Not built**
- A hand-off of the host role mid-game.
