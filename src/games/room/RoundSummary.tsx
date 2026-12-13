// ABOUTME: What a round did for the player on this phone, laid out the same in every game: the right answer and their
// ABOUTME: own answer side by side, then the points they earned, large, beside their place and running total.
import './RoundSummary.css'

interface Fact {
  /** Names the fact, such as "Target" or "Your guess". */
  label: string
  value: string
  /** A smaller line under the value, such as "5 away". */
  note?: string
}

interface RoundSummaryProps {
  /** The right answer. Left out in games with no single right answer. */
  answer?: Fact
  /** What this player answered. Left out when they had no part in the round, such as giving the clue. */
  mine?: Fact
  /** What the round earned, as shown large: "+3", or a distance in a game scored by distance. */
  earned: string
  /** Names the large figure, such as "Round points". */
  earnedLabel: string
  /** How the round went for this player, such as "3rd closest". */
  detail?: string
  /** The running total, such as "Total 15 points". */
  total?: string
  testId: string
}

export function RoundSummary({ answer, mine, earned, earnedLabel, detail, total, testId }: RoundSummaryProps) {
  return (
    <div className="round-summary" role="status" data-testid={testId}>
      {(answer || mine) && (
        <dl className="round-summary__facts">
          {[answer, mine].map(
            (fact, i) =>
              fact && (
                <div key={fact.label} className="round-summary__fact" data-mine={i === 1 || undefined}>
                  <dt className="round-summary__label">{fact.label}</dt>
                  <dd className="round-summary__value">
                    {fact.value}
                    {fact.note && <span className="round-summary__note">{fact.note}</span>}
                  </dd>
                </div>
              ),
          )}
        </dl>
      )}
      <p className="round-summary__score">
        <span className="round-summary__earned" data-testid={`${testId}-earned`}>
          {earned}
        </span>
        <span className="round-summary__words">
          <span className="round-summary__label">{earnedLabel}</span>
          {detail && <span className="round-summary__detail">{detail}</span>}
          {total && <span className="round-summary__total">{total}</span>}
        </span>
      </p>
    </div>
  )
}
