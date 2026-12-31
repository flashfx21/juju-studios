# Don't Jinx It

**Game ID:** `dont-jinx-it`  
**Status:** Development. Launch phase 1 (individual mode; team mode follows teams in phase 2). Rules, phone, TV and Instructions done; solo playtest live; rooms on phones live (Nov 14): each phone gets only its own view, bots write clues from a list and guess, host Next turn. TV screens in rooms at `#/tv` in all three styles and Instructions on the TV before the game built Nov 17. Phone screens checked in arcade and rec room Nov 21 (rec room text colors, the arcade clock beside the word, and survivor cards and final standings that fit short phones)  
**Players:** 3 to 10 (placeholder)  
**Length:** 15 min (placeholder)  
**Modes:** Individual and Team (defense)

## Pitch
One player guesses a mystery word; everyone else gives a one-word clue; matching clues cancel out before the guesser sees them.

## Decided
- Name: Don't Jinx It (Julian, Nov 11)
- Individual mode: clue givers write clues privately; duplicates are removed; the guesser sees what's left
- Team mode: one team guesses, the other plays defense. Teammates write 2 clues each (3 when the team is small); each defender writes 1 jinx, a guess at one of the clues. Teams take turns; an inning is each team guessing once
- Any word written more than once is jinxed. A word jinxed by both teammates and the defense counts as jinxed by the defense
- Settings: Mode (Team / Individual), Pace (Quick 45 s write / 30 s guess, Normal 60 / 45 default, Relaxed 90 / 60), Long game ("Everyone guesses twice")
- One guess per turn, or pass. Team mode: correct gives the guessing team +1; a miss or pass gives the defense +1
- Individual mode (phase 1): everyone except the guesser writes 1 clue (2 each with 3 players). Correct guess: guesser +2 and each player whose clue survived +1. Finishing order by points. Turns = players, doubled for a long game; the guesser rotates
- Clue checks, in order: empty, letters only, the mystery word, part of the mystery word (3+ letters), your two clues match, then "Is this a name?" (Use it / Edit) for words not in the dictionary
- Dictionary: the full ENABLE word list (public domain), shared so other games can use it: `packs/shared/`, loaded on demand through `src/engine/dictionary.ts` (Julian, Nov 11)
- Close calls (soft matches such as towel / towels, run / ran, bird / birdhouse): team mode, the defense votes Same / Different (10 s, no vote counts as Different). Individual mode: no vote, every soft match is jinxed automatically (Julian, Nov 11)
- Skip word: once per turn, usable in the first 15 s
- Scoring stays 2 for a right guess and 1 for each player whose clue survived it (Julian, Dec 30); the screens show where the points went
- Clue givers' phones name the guesser on every screen. After each turn every phone shows one table: each player, what they wrote or guessed, how it fared, the turn's points and the total; the TV lists everyone's total with the turn's points and marks each surviving clue's point. Final standings, on phones and the TV, list right guesses, clues that scored and the total (Dec 30)
- The guesser's phone never gets the word, the pile or clue authors; the TV never shows the word or a jinxed clue's text before the full reveal. Survivors reach every screen at the same moment, without authors
- Screens: `docs/handoffs/design_handoff_dont_jinx_it/` (game-show style designed; arcade and rec room to extrapolate)
- First playtest (Julian, Nov 11): you plus bots, like Dial It In, at `#/playtest/dont-jinx-it`

## Open questions
- Team names and colors (proposed: Clovers / Horseshoes, solid ● and outlined ◆ badges)
- Tiebreaker format
- Near guess (beaches for beach): team mode, does a defense vote with no answers count as Yes or No? Individual mode: proposed that plural and simple forms count automatically, no vote
- Skip word in individual mode: proposed any clue writer can use it, which deals a new word for everyone

## Engine pieces it needs
- Private text input, duplicate matching, private per-player data (the word is hidden from the guesser), teams

## Content pack
- `packs/dont-jinx-it/words.json`: 214 mystery words, chosen by hand (common, family-friendly, easy to clue in one word)
- `packs/shared/word-forms.json`: irregular forms (run / ran, mouse / mice) for close calls and near guesses
- Close calls also catch regular forms by spelling (towel / towels, bake / baking, baby / babies) and compounds (bird / birdhouse: the shorter word 4+ letters, 3+ letters left over). This is a rule of thumb; it will sometimes jinx clues people see as different, and a few will slip through
- Dictionary for "Is this a name?": `packs/shared/english-words.txt`

## Scoring
Reports a finishing order only. The engine applies the suite rules: 100 points per game; top 50% score on a countdown split; 2 teams 80/20; 3+ teams top 2 score (67/33); team points split evenly.

## Naming and IP
Inspired by Just One. Original name and word list before anything goes public.
