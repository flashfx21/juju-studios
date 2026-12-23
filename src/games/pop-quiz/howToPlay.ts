// ABOUTME: The words on Pop Quiz's How to play page: what you need, the steps, scoring and the host's settings.
// ABOUTME: Keep in step with docs/games/15-pop-quiz.md and the room's settings in Together.tsx.
import { paceHowToPlay } from '../../engine/pace'
import type { HowToPlay } from '../types'
import { PACE_SECONDS } from './paceSeconds'

export const howToPlay: HowToPlay = {
  intro: 'The host reads a question, you pick one of four answers on your phone. Most right answers wins.',
  needs: [
    'The TV shows each question and the answer. Your phone has the four answer buttons.',
    'The host reads the questions out and runs the quiz from their phone. The host does not play.',
  ],
  steps: [
    'The host reads the question out loud. It is on the TV and on your phone too.',
    'Tap A, B, C or D on your phone. Changed your mind? Tap another while the clock is running.',
    'When everyone has answered, or time runs out, the right answer is shown with who picked what.',
    'The host taps Next for the next question.',
    'After the last question, a tie for first place goes to a tiebreaker: the tied players each type a number, and the closest guess wins.',
  ],
  scoring: [
    'Every right answer is 1 point. A wrong answer or no answer is 0.',
    'Most points wins. Players level on points share a place, except for first.',
    'A tie for first goes to a tiebreaker. Closest guess wins, over or under. No guess loses to any guess.',
    'Still level? Those players get another tiebreaker. The others who were tied for first share second place.',
    'Every game is worth 100 leaderboard points, shared out by finishing place.',
  ],
  goodToKnow: ['No looking it up. The clock is short for a reason.', 'The answers never move: they are always in alphabetical or number order.'],
  hostPicks: [paceHowToPlay(PACE_SECONDS.normal, 'to answer; a long question gets more')],
}
