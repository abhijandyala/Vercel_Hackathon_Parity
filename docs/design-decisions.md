# Design decisions (Person 1 · Frontend)

The rules every Parity screen follows. If a screen needs something these don't cover, add a line here first. Source: card 0.3 in `docs/phases/phase-0-foundation.md` and PRD 01, pages 6–10.

## The decisions

1. **Status vocabulary.** The UI shows only these 8 states, each always as icon + word + color, never color alone: ✓ Pass · ✕ Fail · ⊘ Blocked · ? Needs review · – Not reached · ↺ Historical · ∅ Unavailable · ◌ Pending. The single source is `lib/design/status.ts`, which also holds the provenance labels and the cents formatter.
2. **Provenance badge.** Every evidence view shows exactly one badge: `LIVE` · `RECORDED · <time> · <revision>` · `SAMPLE` · `UNAVAILABLE`. `<time>` is UTC, and `<revision>` is the target the evidence was observed on (`B1`, `P0`, `P1`). Nothing animates or auto-plays under `LIVE`; a replay is always `RECORDED`.
3. **Money.** Prices come only from Person 2's `*_cents` fields, formatted as USD with tabular figures. The UI never re-derives a price or a verdict. "Agent quote is $X higher" compares the two paths for the same shopper only, never one shopper against another, and appears only when Person 2 marks the outcomes comparable.
4. **Copy.** "$8 quote gap" is fine. Never claim lost revenue or "per visitor" impact. With no sales evidence, say "Impact not measured", and label any example arithmetic "Example".
5. **Visual language.** Calm and evidence-first: neutral grays, one blue accent for actions and focus, and yellow reserved for the row where a failure was observed. No decorative motion. Transitions run only under `prefers-reduced-motion: no-preference` and last 150 ms at most. Light theme only for the demo.
6. **Layout.** On desktop, two columns (Browser simulation | Agent path) with rows aligned by step. On mobile, both observations stack under one shared step heading. The request stays pinned at the top on both.
7. **Redaction.** Render opaque references only (`sample:board:01`). Never show tokens, cookies, customer details, private task URLs or model reasoning, not even in debug views shipped to production.
8. **Accessibility.** Logical focus order, a visible 2 px accent focus ring on every control, text contrast of at least 4.5:1, and every status readable as text by screen readers (icons are `aria-hidden`).

## Actions by state (PRD page 9)

| State on the repair card       | Sarah can                                              |
| ------------------------------ | ------------------------------------------------------ |
| Claimed                        | Inspect the original evidence, or leave and come back  |
| Preview ready (retest pending) | Inspect the proposed change; approval stays disabled   |
| Retest failed                  | Request another attempt, or reject the proposal        |
| Retest blocked                 | Reconnect, or retry the exact preview                  |
| Verified preview               | Approve for release review, reject, or request changes |

"Approve for release review" is enabled only in the last row, and only for the newest preview. Everywhere else it is disabled, with the reason as text.

## Tokens

Defined in `app/globals.css` under `@theme`, so they work as Tailwind classes (`bg-pass-soft`, `text-fail`, `ring-accent`, and so on).

| Token                                                                                            | Use                                                                                               |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `canvas`, `surface`, `ink`, `ink-muted`, `line`                                                  | Page background, cards, main text, secondary text, borders                                        |
| `accent`, `accent-soft`                                                                          | Primary buttons, links, focus ring, `LIVE` badge                                                  |
| `highlight`, `highlight-soft` (yellow)                                                           | The discrepancy row only                                                                          |
| `pass` (green), `fail` (red), `blocked` (orange), `review` (violet), `idle` (gray), plus `-soft` | Status text and pill backgrounds (`idle` covers Not reached, Historical, Unavailable and Pending) |
| `font-sans`, `font-mono`                                                                         | Geist for UI; Geist Mono for money, revisions and references                                      |

**Type scale:** Tailwind defaults, limited to `text-xs` (badges), `text-sm` (evidence rows), `text-base` (body), `text-xl` (section titles), `text-3xl` (page title).

## Worked example: a blocked retest on P1

Person 2 sends `retest.checked` for preview P1 with `status: blocked`. Sarah sees the repair card:

- **Status pill:** orange `⊘ Blocked` (icon, word and color).
- **Badge:** `LIVE`, or `RECORDED · 20:05 UTC · P1` for a replay.
- **Body:** what prevented the observation, in Person 2's words ("Preview P1 was unreachable"), then how to retry.
- **Actions:** "Retry P1" (primary blue) and "Reconnect" if access expired. "Approve for release review" is disabled, with the reason as text: "Approval needs a passing retest of P1."
- **Prices:** no dollar figures for P1, because none were observed. Steps that never ran show `– Not reached`.
- **Discrepancy row:** yellow highlight only on the B1 evidence row where the $8 gap was observed, not on P1.
