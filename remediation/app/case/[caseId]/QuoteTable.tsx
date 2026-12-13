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

function QuoteRow({
  label,
  quote,
  highlighted,
}: {
  label: string
  quote: Json | undefined
  highlighted: boolean
}) {
  return (
    <tr className={highlighted ? 'discrepancy' : undefined}>
      <th scope="row">
        {label}
        {highlighted ? <span className="cents-src">Observed failure</span> : null}
      </th>
      {quote ? (
        <>
          <td className="num">
            <Money cents={quote.line_cents} field="line_cents" />
          </td>
          <td className="num">
            <Money cents={quote.discount_cents} field="discount_cents" />
          </td>
          <td className="num">
            <Money cents={quote.shipping_cents} field="shipping_cents" />
          </td>
          <td>
            <code>{typeof quote.revision === 'string' ? quote.revision : '—'}</code>
          </td>
        </>
      ) : (
        <td colSpan={4}>
          <StatusPill status="notReached" />
        </td>
      )}
    </tr>
  )
}

/**
 * Per-shopper quotes as recorded by the writer (Person 2's run/retest, or the repair preflight).
 * Every amount comes from a *_cents field and shows that field; nothing is recomputed.
 */
export function QuoteTable({
  caption,
  observed,
  expected,
  highlight,
}: {
  caption: string
  observed: Json | undefined
  expected?: Json
  highlight?: { cohort: string; path: string }
}) {
  const cohorts = Object.keys(observed ?? {})
  if (!observed || cohorts.length === 0) {
    return (
      <p className="small">
        <StatusPill status="unavailable" /> No quotes were recorded.
      </p>
    )
  }
  return (
    <div className="table-wrap">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Path</th>
            <th scope="col" className="num">
              Line total
            </th>
            <th scope="col" className="num">
              Discount
            </th>
            <th scope="col" className="num">
              Shipping
            </th>
            <th scope="col">Revision seen</th>
          </tr>
        </thead>
        {cohorts.map((cohort) => {
          const o = obj(observed[cohort])
          const reported = o?.agent_reported_line_cents
          return (
            <tbody key={cohort}>
              <tr>
                <th scope="colgroup" colSpan={5}>
                  {COHORT_LABEL[cohort] ?? cohort}
                </th>
              </tr>
              {expected ? (
                <QuoteRow label={PATH_LABEL.expected} quote={obj(expected[cohort])} highlighted={false} />
              ) : null}
              {(['browser', 'agent_tool'] as const).map((p) => (
                <QuoteRow
                  key={p}
                  label={PATH_LABEL[p]}
                  quote={obj(o?.[p])}
                  highlighted={highlight?.cohort === cohort && highlight.path === p}
                />
              ))}
              {typeof reported === 'number' ? (
                <tr>
                  <th scope="row">Agent&rsquo;s reply to the shopper</th>
                  <td className="num">
                    <Money cents={reported} field="agent_reported_line_cents" />
                  </td>
                  <td colSpan={3} className="muted xs">
                    What the agent told the shopper in its own words
                  </td>
                </tr>
              ) : null}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}
