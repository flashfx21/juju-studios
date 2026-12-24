# Zero In packs

- `questions.json`: the question pack. Each question has one whole-number `answer` and these fields:
  - `id`: `zi-` and a number; never reuse one.
  - `lane`: `price` (a dated past price), `year`, or `number` (a count or measurement).
  - `topic`: one of the topics in `docs/games/03-zero-in.md`. `local: true` marks Philly & Local questions.
  - `prompt`: the question as players read it.
  - `unit` and `unitPosition`: what sits in the entry box, before the number (`$`) or after it (`cents`, `feet`, `keys`). Years have no unit.
  - `asOf`: the year a price or a changing count belongs to, when it matters.
  - `source`: where to check the answer. `fact` (optional) is a line shown under the answer.
- Writing rules: one unambiguous number; prices in dollars or cents, never both, rounded to the nearest dollar; no current prices; answers under 10 kept rare. Price questions with an answer of 10 or more can be the final round.
- 87 questions on Nov 21, 2026 (27 price, 30 year, 30 number). Every answer was checked against a web source on Nov 21; Julian has not reviewed them yet. Ids zi-050 to zi-052 are unused. Science & Nature is thin (2).
- **104 questions (Dec 24, 2026): 27 price, 43 year, 34 number.** Dec 24, after a fun check, 15 were removed: 11 that were too well known or too narrow to be a fun guess (zi-016, 017, 022, 023, 029, 030, 032, 074, 091, 118, 120) and four of the eight city-to-city distances (zi-108, 111, 113, 114), since eight of one kind repeats. Removed ids are not reused. Before that, 119 (Dec 23). zi-091 to zi-122 add 16 years and 16 distances, from Julian's Dec 23 notes (more dates, more distances). Each answer was checked against a web source that day, except the eight city-to-city distances, which are computed: great-circle miles between city centers, rounded to the nearest 10. A second, independent web check on Dec 24 agreed on all 24 looked-up answers. Julian plays, so he does not review answers. Price is the thin lane (27), and it feeds the final round.
- Nine years in the Dec 23 draft were left out: seven were already in the pack (Pac-Man, Philadelphia Zoo, YouTube, Thriller, Jackie Robinson, Hubble, Dolly), and two (Disneyland opens, Barbie introduced) are given away by price questions that name the year (zi-053, zi-046). Nine others took their place (zi-098 to zi-106), four of them in Science & Nature and Space.
- Wording that keeps the Dec 23 answers safe: the Panama Canal opened "to ship traffic" (a later proclamation declared it formally open, so "formally" has a second defensible year), Rocky was "first released" (wide release was 1977), King Tut's tomb was "discovered" (the burial chamber was opened in 1923), the 19th Amendment was "ratified" (Congress passed it in 1919), and the free throw is measured to the backboard, not the rim.
- Changed in that check: the Model T question names the touring car ($850; the runabout was $825), and the stamp question asks about 1972 (the rate changed in May 1971). The Eagles question stands: the game was played in 2018 for the 2017 season, and the prompt asks for the year it was played.
- Weaker sources, worth a second look: Live Aid ticket ($35), Mr. Potato Head (98 cents), Tickle Me Elmo ($28.99 on the tag, some say $30), Furby ($35, some say $30), City Hall's height (548 feet, no city source found), the PlayStation 2 (some coverage prints $299.99) and the Art Museum steps (72, not found on the museum's own site).
- Prices tagged .99 or .95 are rounded to the nearest dollar, with the tag price in `fact`.
