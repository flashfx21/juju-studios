# Pop Quiz packs

- `sample.json`: a made-up quiz (6 questions, 3 tiebreakers) for tests and the Screens page. Safe to commit. It is never played in a room.
- `private/`: the real quizzes, with answers. **This folder is in `.gitignore` and must never be committed**, and its answers must never be quoted in docs, tests, samples or commit messages. The repo is public.
- Real quizzes are not shipped with the site. An admin saves them to the database on the Admin page, Pop Quiz tab (choose the file, Check, Save), and only admins can read them there.
- The quiz format and the check every quiz must pass: `src/games/pop-quiz/checkQuiz.ts` and `docs/games/15-pop-quiz.md`, section 5 and section 19.
- Options are shown in the order written, so write them in alphabetical or number order. The check warns when they are not.
