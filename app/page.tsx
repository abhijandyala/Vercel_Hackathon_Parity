import Link from 'next/link'

import { CompareDemo } from '@/components/landing/CompareDemo'
import { EntryOptions } from '@/components/landing/EntryOptions'
import { EvidenceChart } from '@/components/landing/EvidenceChart'
import { Faq } from '@/components/landing/Faq'
import { Footer } from '@/components/landing/Footer'
import { Headline } from '@/components/landing/Headline'
import { Hero } from '@/components/landing/Hero'
import { PixelField } from '@/components/landing/PixelField'
import { ProblemDiagram } from '@/components/landing/ProblemDiagram'
import { SectionBand } from '@/components/landing/SectionBand'
import { TrustStrip } from '@/components/landing/TrustStrip'
import { VerifyPipeline } from '@/components/landing/VerifyPipeline'

/** Sourced facts only; each links to its publisher. */
const STATS = [
  {
    value: '693%',
    label:
      'more visits to US retail sites came from AI tools in the 2025 holiday season than in 2024.',
    source: 'Adobe Analytics, Jan 2026',
    href: 'https://news.adobe.com/news/2026/01/adobe-holiday-shopping-season',
  },
  {
    value: '31%',
    label:
      'higher conversion for shoppers referred by AI tools than for other traffic, same season.',
    source: 'Adobe AI Traffic Report, 2026',
    href: 'https://business.adobe.com/blog/ai-driven-traffic-surges-across-industries',
  },
  {
    value: '1 protocol',
    label: 'for agent checkout, built by Google with Shopify, Walmart, Target, Etsy and Wayfair.',
    source: 'Google, Universal Commerce Protocol, Jan 2026',
    href: 'https://blog.google/products/ads-commerce/agentic-commerce-ai-tools-protocol-retailers-platforms/',
  },
]

function Container({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return <div className={`mx-auto w-full max-w-[1400px] px-5 ${className}`}>{children}</div>
}

export default function Home() {
  return (
    <>
      <main>
        <Hero />
        <TrustStrip />

        {/* The problem */}
        <section aria-labelledby="problem" className="bg-white py-[100px]">
          <Container>
            <Headline
              id="problem"
              lead="AI agents now shop for your customers."
              rest="Every new way to buy is one more place your holiday price can quietly go missing."
            />
            <ul className="mt-12 grid gap-px overflow-hidden rounded-[6px] border border-[#e1e1e1] bg-[#e1e1e1] shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_30px_rgba(0,0,0,.06)] md:grid-cols-3">
              {STATS.map((st) => (
                <li key={st.value} className="flex flex-col bg-white p-6">
                  <span className="text-[clamp(32px,3vw,44px)] leading-none font-medium tracking-[-0.03em] text-ink">
                    {st.value}
                  </span>
                  <span className="mt-3 text-[15px] leading-[21px] text-ink-soft">{st.label}</span>
                  <a
                    href={st.href}
                    target="_blank"
                    rel="noreferrer"
                    className="link-dotted mt-auto pt-4 text-[12px] text-ink-muted"
                  >
                    {st.source}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-[52px]">
              <ProblemDiagram />
            </div>
          </Container>
        </section>

        {/* 01 Compare */}
        <section id="how-it-works" aria-labelledby="compare" className="bg-white">
          <SectionBand label="01 Compare" seed={5} />
          <Container className="pt-[150px] pb-[100px]">
            <Headline
              id="compare"
              lead="One customer, two ways in."
              rest="Parity shops your website and an AI agent side by side, and records every step."
            />
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/case/LUMA-01" className="pill pill-sm pill-primary">
                Open the sample case
              </Link>
              <Link href="/run" className="pill pill-sm pill-secondary">
                Run the sample
              </Link>
            </div>
            <div className="mt-16">
              <CompareDemo />
            </div>
          </Container>
        </section>

        {/* 02 Verify */}
        <section aria-labelledby="verify" className="bg-dots bg-[#f9f9f9]">
          <SectionBand label="02 Verify" seed={9} />
          <Container className="py-[100px]">
            <Headline
              id="verify"
              lead="Every fix is proven before it ships."
              rest="Seven steps, one owner each, and nobody grades their own work."
            />
            <div className="mt-12">
              <VerifyPipeline />
            </div>
          </Container>
        </section>

        {/* Evidence */}
        <section id="evidence" aria-labelledby="evidence-title" className="bg-white py-[150px]">
          <Container>
            <Headline
              id="evidence-title"
              lead="See the exact price, not a score."
              rest="What each customer paid, what they should have paid, and what a fix changed."
            />
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/case/LUMA-01" className="pill pill-sm pill-primary">
                Open case LUMA-01
              </Link>
              <Link href="/sample-store" className="pill pill-sm pill-secondary">
                Visit the sample store
              </Link>
            </div>
            <div className="mt-16">
              <EvidenceChart />
            </div>
          </Container>
        </section>

        {/* 03 Start */}
        <section id="start" aria-labelledby="start-title" className="bg-white">
          <SectionBand label="03 Start" seed={13} />
          <Container className="pt-[150px] pb-[100px]">
            <Headline
              id="start-title"
              lead="Start with the store you have."
              rest="Each way in says what it can check, and what it can't, before you begin."
            />
            <div className="mt-16">
              <EntryOptions />
            </div>
          </Container>
        </section>

        {/* Call to action */}
        <section aria-labelledby="cta" className="bg-dots px-5 py-[100px]">
          <div className="relative mx-auto flex min-h-[480px] max-w-[1400px] items-center overflow-hidden rounded-[20px] shadow-panel lg:min-h-[602px]">
            <PixelField seed={31} layoutKind="hero" />
            <div className="relative px-8 py-16 lg:pl-[300px]">
              <Headline
                id="cta"
                tone="dark"
                className="max-w-[760px]"
                lead="Ready to check your holiday offer?"
                rest="Run the sample in one click and follow it from the first mismatch to an approved fix."
              />
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/run" className="pill pill-secondary !text-[#333]">
                  Run the sample store
                </Link>
                <Link href="#start" className="pill pill-secondary !text-[#333]">
                  Check my store
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Questions" className="bg-white py-[100px]">
          <Container>
            <Faq />
          </Container>
        </section>
      </main>
      <Footer />
    </>
  )
}
