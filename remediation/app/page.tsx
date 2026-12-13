import Link from 'next/link'
import { missionReady } from '@/app/case/mission/ready'
import { Shell } from '@/app/components/Shell'

export default function Home() {
  return (
    <Shell current="home">
      <h1 className="page-title">Parity repair service</h1>
      <div className="lede prose">
        <p>
          When an independent verifier finds that an AI shopping agent is quoted a different price than a shopper
          sees in the browser, it opens one Board task, and this service claims it.
        </p>
        <p>
          A Factory Droid writes a narrow fix in an isolated public fork; the service rejects any patch outside the
          allowed scope and has Vercel build an immutable preview, so the live storefront is never touched.
        </p>
        <p>
          The verifier then retests that exact preview through both paths, and only a verified preview can go to the
          merchant for release review.
        </p>
      </div>

      <nav className="link-cards" aria-label="Cases">
        <Link className="link-card" href="/case/LUMA-01">
          <span className="link-card__title">Case LUMA-01 · Repair trace →</span>
          <span className="small muted">
            Follow one pricing finding to the Factory pull request, its diff, its preview, the independent retest and
            proof that production stayed unchanged.
          </span>
        </Link>
        {missionReady ? (
          <Link className="link-card" href="/case/mission">
            <span className="link-card__title">Case 2 (Driftwell, 3 bugs) →</span>
            <span className="small muted">
              A second store fixed by a Factory Workstream run: each bug, its validation checks and the pull request.
            </span>
          </Link>
        ) : null}
      </nav>

      <p className="small muted section">
        Everything here is read-only and public. Impact not measured: no sales data is used.
      </p>
    </Shell>
  )
}
