// ABOUTME: The words on Pop Quiz's How to play page: what you need, the steps, scoring and the host's settings.
// ABOUTME: Keep in step with docs/games/15-pop-quiz.md and the room's settings in Together.tsx.
import { paceHowToPlay } from '../../engine/pace'
import type { HowToPlay } from '../types'
import { PACE_SECONDS } from './paceSeconds'

export const howToPlay: HowToPlay = {
  intro: 'Everyone takes the same quiz on their own phone, each with the questions in a different order. Most right answers wins.',
  needs: [
    'Your phone has the whole quiz. The TV shows the clock, then the answers.',
    'The host runs the quiz from their phone and shows the answers. The host does not play.',
  ],
  steps: [
    'The host starts the quiz. One clock runs for the whole quiz.',
    'Tap A, B, C or D for each question. Use Previous and Next to move around and change answers.',
    'The last step is a tiebreaker: type your closest guess at a number.',
    'Tap Submit quiz when you are done. After that your answers are locked.',
    'When everyone has submitted, or time runs out, the host shows each answer with who picked what.',
    'After the final standings, you can page through all the answers on your own phone.',
  ],
  scoring: [
    'Every right answer is 1 point. A wrong answer or no answer is 0.',
    'Most points wins. Players level on points share a place, except for first.',
    'A tie for first goes to the tiebreaker. Closest guess wins, over or under. No guess loses to any guess.',
    'Still level? Whoever submitted first takes first place. The others who were tied for first share second place.',
    'Every game is worth 100 leaderboard points, shared out by finishing place.',
  ],
  goodToKnow: [
    'No looking it up, and no peeking: your neighbor has the questions in a different order.',
    'Out of time? Every answer you tapped still counts.',
    'The answers never move: they are always in alphabetical or number order.',
  ],
  hostPicks: [paceHowToPlay(PACE_SECONDS, 'for the whole quiz')],
}
