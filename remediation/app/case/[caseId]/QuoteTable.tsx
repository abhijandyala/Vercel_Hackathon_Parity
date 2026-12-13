import { Money, StatusPill } from '@/app/components/status'
import { obj, type Json } from '../_lib/trace'

const COHORT_LABEL: Record<string, string> = {
  new: 'New shopper',
  returning: 'Returning shopper (control)',
}

const PATH_LABEL: Record<string, string> = {
  expected: 'Expected (policy)',
  browser: 'Browser path',
  agent_tool: 'Agent tool path',
}

const COMPARED = ['discount_cents', 'line_cents', 'shipping_cents'] as const

/** Display-only: a path row differs from the policy expectation on any recorded amount. */
function differs(quote: Json | undefined, expected: Json | undefined): boolean {
  if (!quote || !expected) return false
  return COMPARED.some(
    (k) => typeof quote[k] === 'number' && typeof expected[k] === 'number' && quote[k] !== expected[k],
  )
}

function QuoteRow({
  label,
  quote,
  highlighted,
  showRevision,
}: {
  label: string
  quote: Json | undefined
  highlighted: boolean
  showRevision: boolean
}) {
  return (
    <tr className={highlighted ? 'discrepancy' : undefined}>
      <th scope="row">
        {label}
        {highlighted ? <span className="cents-src">Differs from policy</span> : null}
      </th>
      {quote ? (
        <>
          <td className="num">
            <Money cents={quote.discount_cents} field="discount_cents" />
          </td>
          <td className="num">
            <Money cents={quote.line_cents} field="line_cents" />
          </td>
          <td className="num">
            <Money cents={quote.shipping_cents} field="shipping_cents" />
          </td>
          {showRevision ? (
            <td>
              <code>{typeof quote.revision === 'string' ? quote.revision : '—'}</code>
            </td>
          ) : null}
        </>
      ) : (
        <td colSpan={showRevision ? 4 : 3}>
          <StatusPill status="notReached" />
        </td>
      )}
    </tr>
  )
}

/**
 * Per-shopper quotes as recorded by the writer (the independent verifier's run/retest, or the
 * repair preflight). Every amount comes from a *_cents field; nothing is recomputed.
 * `highlight` marks one observed-failure row; `compareToExpected` marks every row that differs
 * from the policy expectation (display only, never a verdict).
 */
export function QuoteTable({
  caption,
  observed,
  expected,
  highlight,
  compareToExpected = false,
  recordedPathsOnly = false,
}: {
  caption: string
  observed: Json | undefined
  expected?: Json
  highlight?: { cohort: string; path: string }
  compareToExpected?: boolean
  /** Hide path rows the writer never probed (preflight checks only the agent tool path). */
  recordedPathsOnly?: boolean
}) {
  const cohorts = Object.keys(observed ?? {})
  if (!observed || cohorts.length === 0) {
    return (
      <p className="small">
        <StatusPill status="unavailable" /> No quotes were recorded.
      </p>
    )
  }
  const showRevision = cohorts.some((c) => {
    const o = obj(observed[c])
    return (['browser', 'agent_tool'] as const).some((p) => typeof obj(o?.[p])?.revision === 'string')
  })
  const cols = showRevision ? 5 : 4
  return (
    <div className="table-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption>
          {caption}. Amounts are the recorded <code>*_cents</code> fields; hover an amount for its source.
        </caption>
        <thead>
          <tr>
            <th scope="col">Path</th>
            <th scope="col" className="num">
              Discount
            </th>
            <th scope="col" className="num">
              Line total
            </th>
            <th scope="col" className="num">
              Shipping
            </th>
            {showRevision ? <th scope="col">Revision seen</th> : null}
          </tr>
        </thead>
        {cohorts.map((cohort) => {
          const o = obj(observed[cohort])
          const exp = obj(expected?.[cohort])
          const reported = o?.agent_reported_line_cents
          return (
            <tbody key={cohort}>
              <tr>
                <th scope="colgroup" colSpan={cols}>
                  {COHORT_LABEL[cohort] ?? cohort}
                </th>
              </tr>
              {expected ? (
                <QuoteRow label={PATH_LABEL.expected} quote={exp} highlighted={false} showRevision={showRevision} />
              ) : null}
              {(['browser', 'agent_tool'] as const).map((p) => {
                const quote = obj(o?.[p])
                if (recordedPathsOnly && !quote) return null
                const marked = highlight
                  ? highlight.cohort === cohort && highlight.path === p
                  : compareToExpected && differs(quote, exp)
                return (
                  <QuoteRow
                    key={p}
                    label={PATH_LABEL[p]}
                    quote={quote}
                    highlighted={marked}
                    showRevision={showRevision}
                  />
                )
              })}
              {typeof reported === 'number' ? (
                <tr>
                  <th scope="row">Agent&rsquo;s reply to the shopper</th>
                  <td className="num muted xs">in its own words</td>
                  <td className="num">
                    <Money cents={reported} field="agent_reported_line_cents" />
                  </td>
                  <td colSpan={cols - 3} />
                </tr>
              ) : null}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}
