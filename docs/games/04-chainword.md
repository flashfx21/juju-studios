# Chainword (working name)

**Game ID:** `chainword`  
**Status:** Development. Launch phase 1 (first cartridge). Rules and phone screen done; chain-code playtest live; rooms on phones live (Nov 14): same chain on every phone from a chain code, live standings, host End game, bots. TV screen for rooms shown at `#/tv` and Instructions on the TV before the game built Nov 17: during play the clock and which word each player is on (no letters, marks, places or guess counts), then the final standings with each word's cost and the chain's words  
**Players:** 2 to 10 (placeholder)  
**Length:** 10 min (placeholder)  
**Modes:** Individual race

## Pitch
Race through a chain of hidden words. Fewest guesses wins.

## Decided
- Win condition: fewest total guesses; ties go to the faster total time (start of the game to finishing the chain)
- A chain of words, the same chain for everyone. Host settings: letters per word 4, 5, 6 or 7 (default 5), and 3 or 5 words in the chain (default 3)
- Normal rules by default: any word in the list is a valid guess. Hard mode is a setting chosen before the chain starts (default off; Julian, Nov 11, after playtests found forced hard mode less fun). In hard mode green letters stay in place, and every revealed letter (green or yellow) is used again, as many times as it was revealed. Hints apply only within the same word
- 6 guesses per word. A missed word counts as 7 and the player moves on to the next word
- Every word is open from the start (Dec 26, from the Dec 26 game night: people stuck on word 1 ran out of time before trying word 3). Tapping a word in the chain bar switches to it, with its guesses kept; Next word goes to the next open word, going round the chain. The chain bar has its own full-width row so each word is easy to tap. The chain is done when every word is solved or out of guesses. The TV and standings count words done ("1 of 3 words done"), in any order
- Guesses must be in the word list. A refused guess (not a word, wrong length, or breaks hard mode when it is on) doesn't count, and the phone says why
- Everyone guesses on their own phone; the TV shows each player's colored squares and counts, never letters
- Phone play screen (Julian, Nov 11): letters go straight into the boxes from an on-screen keyboard (keys take each letter's best color for the current word; a physical keyboard also works), a progress bar shows the chain with each word's guess count (green solved, gray missed at 7) and a running total, and the screen never scrolls. After a word's last guess the phone shows how it went ("Solved in 3 guesses!" or the missed word) before moving on
- The host can end the game early. Anyone still playing has every word not solved count as 7
- In a room the chain has a clock (Julian, Nov 13, after the first playtest): 100 seconds a word, so 5 minutes for 3 words. When it runs out it works like End game. Phones show the clock, your place and how many have finished
- In a room, once you've finished a word you can see everyone's guesses on it (Julian, Nov 13): each phone shares its guesses on a word when that word is done, never on the word in progress. Tapping a finished word in the chain bar opens it again, while playing or from the final total
- Playtest without a server (`#/playtest/chainword`, in Solo play for signed-in players): a chain code such as `KPDT53` (4 letters, then letters per word and words in the chain, then `H` if hard mode is on, e.g. `KPDT53H`) deals the same chain on every phone; players compare totals out loud

## Open questions
- Name: Chainword is the strongest so far; keep looking
- Player count and length are still placeholders

## Engine pieces it needs
- Private text input, per-player progress on TV

## Content pack
Hidden words: curated by hand, by length (`packs/chainword/answers.json`, about 290 to 620 per length). Accepted guesses: the ENABLE word list (public domain, made for word games) plus every answer (`packs/chainword/guesses.json`). See `packs/chainword/README.md`.

## Scoring
Reports a finishing order only. The engine applies the suite rules: 100 points per game; top 50% score on a countdown split; 2 teams 80/20; 3+ teams top 2 score (67/33); team points split evenly.

## Naming and IP
Inspired by Wordle. Avoid '-dle' names and the original word list.
