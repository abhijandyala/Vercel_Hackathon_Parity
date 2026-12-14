# Landing page spec (Phase 2)

The visual reference is a screen recording of metorial.com (home and /developers), broken down frame by
frame. We match its system (type, color, spacing, motion) and use our own words, icons and data. We never
copy its logos, customer names, quotes or product screenshots.

## System

| Token            | Value                                                                                           | Source              |
| ---------------- | ----------------------------------------------------------------------------------------------- | ------------------- |
| Font             | Poppins 400/500/600; JetBrains Mono for code, prices and IDs                                    | live CSS            |
| Page             | `#fbfbfb`, 12 px dot grid `radial-gradient(#ddd 1px, transparent 1px)`                          | live CSS and frames |
| Ink              | `#0f0f0f` headings, `#000` body; muted `#747474` (reference `#777`, nudged to pass 4.5:1)       | live CSS            |
| Lines            | `#ddd` (nav and grid), `#e1e1e1` (panels)                                                       | frames              |
| Brand blue       | `#0984e3` glow, borders, icons; `#0879cf` button fill and blue text (passes 4.5:1)              | live CSS, adjusted  |
| Hero blue        | `#1678c9` base; blob field `#126bbe` → `#7dccf0`                                                | live CSS and frames |
| Diagram states   | red `#d61f20`, green `#13983e`, blue `#1e57e7`                                                  | frames              |
| Container        | 1400 px, 20 px side padding below that width                                                    | frames              |
| Nav              | fixed, 69 px plus 1 px `#ddd` border, opaque white, no change on scroll                         | frames              |
| Pills            | 36 px (nav) / 44 px, radius 50, 16 px / 500, inset glow, `.15s`, hover scale 1.02               | live CSS and frames |
| Hero card        | radius 20, padding 70, shadow `0 10px 30px rgba(0,0,0,.1)`                                      | live CSS            |
| Panels           | square corners, 1 px `#e1e1e1`                                                                  | frames              |
| Display headings | 52 / 600 (hero), 52 / 500 (section), 64–80 / 500 at -0.04em (bands), scaled with viewport width | frames              |
| Eyebrow          | 11 px / 600 uppercase, 0.18em, `#777`                                                           | frames              |
| Band chip        | JetBrains Mono 12 px uppercase on `#f0f6fb`, 7 px `#126bbe` square                              | frames              |

**Pixel blob field:** soft blue blobs drawn at 1/7 resolution and scaled up with `image-rendering: pixelated`,
so the edges step in 7 px blocks. They drift at about 8 px/s. Used for the hero, the section bands and the CTA.
The motion stops when the user prefers reduced motion.

## Sections, mapped

| #   | Reference                                                                                | Parity                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Blue hero card, badges morph dot → pill, staggered fade-up                               | Same card. H1 (PRD wording) "Can a shopping assistant get the same holiday offer as your customer?". Buttons: Run the sample store, Check my store. |
| 2   | Blueprint grid: logo marquee at 20 px/s, testimonial row                                 | Marquee of the paths Parity checks (text chips, no logos). Sarah's illustrative quote, labeled fictional.                                           |
| 3   | "The problem": 3 auto-advancing tabs (6.5 s), node diagram with flowing dots             | Unchecked (red) → Compared by Parity (green) → Proven fix (blue), using LUMA-01 prices.                                                             |
| 4   | Band "THE PLATFORM", 80 px heading, dashboard plus scripted terminal inserting rows      | Band "01 Compare". The terminal is the agent shopper calling the sample store; each call adds a row to the case table.                              |
| 5   | Govern pipeline: call pill hops one node every 1.25 s, path turns green, second scenario | Band "02 Verify". The seven message kinds as nodes. P1 run ends green; P0 run fails at the control and ends red.                                    |
| 6   | Cost dashboard: 7 s gray tab progress, bars grow on entry                                | "See the exact cents": B1 / P0 / P1 tabs, bars from the fixture's observed cents.                                                                   |
| 7   | Use-case cards, hover cross-fades to a colored pixel fill                                | Band "03 Start". The four entry options with their limits (PRD page 9).                                                                             |
| 8   | Blue CTA band 1400 × 602, radius 20                                                      | "Ready to check your holiday offer?"                                                                                                                |
| 9   | FAQ 550 / 850, single-open, 61 px rows, 160 ms                                           | Parity FAQ.                                                                                                                                         |
| 10  | Footer, 5 columns                                                                        | Product, Demo, Team, Hackathon, Docs columns.                                                                                                       |

## Motion rules

- No scroll-reveal fades; sections are already painted when they scroll in (as in the reference).
- Timers start when a widget enters the viewport and pause when it leaves.
- A click on a tab stops its autoplay and fills its bar.
- Everything loops quietly; `prefers-reduced-motion` freezes loops and shows the final state.
