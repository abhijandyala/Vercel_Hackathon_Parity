# Product flow plan (Person 1 · Frontend), Phases 3–9

Sources: `docs/prd/Parity-01-Frontend.pdf` (pages 5–12), `Parity-02-…` (pages 6–8), `Parity-03-…` (pages 6–11).
Revised Sun Dec 13 2026, 2:35 PM PT. Submission is due 5:45 PM PT, so every phase has a timebox.

## The flow, in the order a merchant meets it

```
Landing ─▶ 1 Account ─▶ 2 Connect a platform ─▶ 3 Connecting ─▶ 4 Setup ─▶ 5 Dashboard
           sign up        Shopify · Wix ·         authorize,        products,    overview, checks,
           or sign in     Squarespace · GitHub ·  verify access,    offers,      fixes, AI visibility,
                          public URL              read catalog      customers    documented cases
```

Steps 1–4 are a **linear onboarding** with a stepper (one decision per screen, Back always works,
progress is kept if the merchant leaves). Step 5 is the **dashboard**, with a short left nav. A
returning merchant goes straight to the dashboard; onboarding only reappears to add a connection.

Same look as the landing page throughout: two-tone headlines, pixel bands, pills, dot backgrounds,
the four-card "ways in" grid, card depth, the chart palette, Lenis.

## Decision (2:35 PM): platform connections are UI only today

Shopify, Wix, Squarespace and GitHub connections are **links with no real connection behind
them**. We build Parity's full connection UI (choose, permissions, connecting, connected, error,
reconnect) so the flow looks and feels complete, and Person 3 can later point each link at a real
OAuth URL without UI changes.

Two limits keep this honest:

- Every connection screen carries a small **"Demo connection"** label, and the dashboard's results
  stay "Live checks aren't connected" until real events arrive (PRD: a simulated store does not
  prove live Shopify or Wix support).
- We replicate **Parity's** side of the flow only. We never build a page that imitates Shopify's,
  Wix's, Squarespace's or GitHub's own sign-in or consent screen; the hand-off step is a Parity
  screen that says where the merchant would go.

## Ground rules from the PRDs (every phase follows these)

1. **Credentials stay with Person 3.** Never ask the merchant to paste a token or API key.
2. **Label what is not real** (see the decision above).
3. **Render, never recompute.** Every result comes from Persons 2 and 3's events, read through
   `lib/case` and `lib/dashboard` selectors. That is what keeps the dashboard generic.
4. **No unsupported sales claims.** "$8 quote gap" is a finding; "$8 lost per visitor" is not.
   Without order data the impact panel says "Impact not measured".
5. **Judges must be able to try it signed out** (PRD page 1): keep "Try without an account".
6. **Discovery (AI visibility) is separate from price.**

## Phases

| Phase | Name                                  | Timebox | Status |
| ----- | ------------------------------------- | ------- | ------ |
| 3     | Dashboard shell and data hooks        | 30 min  | Done   |
| 4     | Account: sign up and sign in          | 25 min  | Next   |
| 5     | Connect: choose a platform            | 25 min  |        |
| 6     | Connecting: authorize and verify (UI) | 20 min  |        |
| 7     | Setup: what to check                  | 30 min  |        |
| 8     | Dashboard: overview, graph, fixes     | 50 min  |        |
| 9     | Wire live events, polish, rehearse    | 25 min  |        |

About 2 h 55 min of work from 2:35 PM, with almost no slack before 5:45. Cut in this order if
needed: Squarespace detail, AI visibility detail, impact panel, connecting animation. Never cut:
the account → connect → setup → dashboard path, the honest labels, the decision bar.

---

### Phase 3 · Dashboard shell and data hooks (done)

`/dashboard` with nav, top bar, live gate (never sample data under a live label), five documented
public cases with sources, and tested selectors (`lib/dashboard`). LUMA-01 stays only in
`fixtures/` for the contract tests.

### Phase 4 · Account: sign up and sign in (25 min)

- `/signup` and `/signin`: two-tone headline, one card. Name, work email, store name; "Create
  account". Short promise under the form: what Parity reads, what it never does (no purchases, no
  live store changes).
- A demo account kept in the browser (no passwords stored, labeled "Demo account"), unless the
  team provides real sign-in.
- "Try without an account" opens the same flow as a guest.
- Signed-in header: avatar menu (workspace, connections, sign out). Landing CTAs point to sign up.
- **Done when:** sign up → step 2; returning user → dashboard.

### Phase 5 · Connect: choose a platform (25 min)

- Stepper: Account ✓ · **Connect** · Setup · Dashboard.
- Cards in the landing page's "ways in" style, each with what Parity would read, what it can't, and
  a "Connect" link:
  - **Shopify**: products, prices, discounts and the cart quote.
  - **Wix**: products, prices and coupons.
  - **Squarespace**: products and prices.
  - **GitHub**: the storefront's code, so a fix can be proposed on a preview. Never store access.
  - **Public URL**: read-only, no account; can't check carts.
- Pick a store platform, optionally add GitHub.
- **Done when:** every card shows the "Demo connection" label and its limits.

### Phase 6 · Connecting: authorize and verify, UI only (20 min)

- Parity hand-off screen ("You'd approve read access on Shopify"), then a return screen with a
  checklist that fills in: Authorized → Access checked → Catalog read.
- Permission summary: store name, reads allowed, writes none, expiry.
- States: cancelled, failed, expired ("Reconnect"), connected.
- `lib/connections.ts`: one place where each platform's connect URL lives, empty today, so Person 3
  can drop in the real OAuth URL later.

### Phase 7 · Setup: what to check (30 min)

1. **Products** to check (demo catalog labeled as such until a real one is read).
2. **Offers** in plain language ("20% off first orders, free shipping"): the "should be" line.
3. **Customers and markets:** new vs returning, country, currency; schedule (manual or daily).
4. Review and "Start first check": creates one `run.requested`, then the dashboard.

### Phase 8 · Dashboard: overview, graph, fixes (50 min)

| Nav item          | What it shows                                                                 |
| ----------------- | ----------------------------------------------------------------------------- |
| **Overview**      | One-sentence status, four tiles, the price-over-time **line graph**, activity |
| **Checks**        | Every check as a row; open one for the website vs agent replay                |
| **Fixes**         | Board task → Factory change → preview → retest, **before / after**, decision  |
| **AI visibility** | Can an agent find and describe each product; which sources it cites           |
| **Cases**         | The five documented public cases                                              |
| **Settings**      | Connections, setup, account                                                   |

### Phase 9 · Wire live events, polish, rehearse (25 min)

Live feed in place of the stub, mobile and keyboard pass, signed-out walkthrough, video rehearsal.

## Questions for the team

- **Person 3:** when a real connection exists, what URL starts it and what does it return?
- **Person 2:** does setup's `run.requested` match what you need to start a check?
