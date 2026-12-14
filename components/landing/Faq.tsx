'use client'

import { ChevronDown } from 'lucide-react'
import { useState } from 'react'

const QA = [
  {
    q: 'Does Parity change my store?',
    a: 'No. Parity runs checks and shows evidence. A repair happens in an isolated preview, and approving it only sends that exact revision to release review. Production is never changed from here.',
  },
  {
    q: 'What is the sample store?',
    a: 'Luma Botanics is a fictional store our team built and froze as baseline B1. Its agent quote deliberately leaves out the holiday discount, so the whole loop can be shown end to end.',
  },
  {
    q: 'Why is there a returning shopper in every test?',
    a: 'They are the control. A returning customer should not get the new-customer deal, so if a fix hands them the discount too, it fails, even if the main case now looks right.',
  },
  {
    q: 'Who decides pass or fail?',
    a: 'An independent verifier, never the repair worker and never this screen. Parity shows the verdict and the cents exactly as they were reported.',
  },
  {
    q: 'Does a pass mean more sales?',
    a: 'No. A pass proves the quotes now match for the tested scenario. Measuring sales impact needs real order data, so until then Parity says impact is not measured.',
  },
]

/** The reference's FAQ: 550 / 850 columns, single-open rows of 61 px, ~160 ms, chevron rotates 180°. */
export function Faq() {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <div className="grid gap-10 lg:grid-cols-[550px_1fr]">
      <h2
        id="faq"
        className="text-[clamp(32px,2.6vw,44px)] leading-none font-medium tracking-[-0.04em] text-ink"
      >
        Frequently asked questions
      </h2>
      <ul className="border-t border-[#e1e1e1]">
        {QA.map((item, i) => {
          const isOpen = open === i

          return (
            <li key={item.q} className="border-b border-[#e1e1e1]">
              <h3>
                <button
                  aria-expanded={isOpen}
                  aria-controls={`faq-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className={`flex min-h-[61px] w-full items-center justify-between gap-6 py-3 text-left text-[clamp(17px,1.2vw,20px)] transition-colors duration-150 ${
                    isOpen ? 'font-medium text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.q}
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </h3>
              <div
                id={`faq-${i}`}
                role="region"
                className="grid transition-[grid-template-rows,opacity] duration-150 ease-out"
                style={{ gridTemplateRows: isOpen ? '1fr' : '0fr', opacity: isOpen ? 1 : 0 }}
              >
                <p className="overflow-hidden pr-10 text-[15px] leading-[22px] text-[#666]">
                  <span className="block pb-5">{item.a}</span>
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
