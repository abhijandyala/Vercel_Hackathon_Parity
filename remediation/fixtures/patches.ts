/**
 * Patch fixtures for the scope gate, in GitHub's PR-files shape, written against
 * Person 1's frozen `lib/store/agent-quote.ts` at sample-store-B1.
 */
import type { GateFile } from '@/lib/domain/scope-gate'

export const AGENT_QUOTE = 'lib/store/agent-quote.ts'

/** Amounts in sample-event-02 `expected` (B1 check). */
export const EXPECTED_CENTS = [3999, 800, 3199, 0, 500]

const HEADER = `@@ -1,23 +1,27 @@
 /** The machine-facing cart quote: what a shopping agent gets from the quote action. */
 import {
   checkRequest,`

/** The real fix: reuse the cart's eligibility + discount helpers. Must PASS. */
export const REAL_FIX: GateFile[] = [
  {
    path: AGENT_QUOTE,
    status: 'modified',
    patch: `${HEADER}
+  holidayDiscountCents,
+  isHolidayEligible,
+  merchandiseCents,
   quoteLine,
   standardShippingCents,
   type QuoteLine,
@@ -17,7 +20,9 @@ export function agentQuote(
   if (!checked.ok) {
     return checked
   }
+  const merchandise = merchandiseCents(checked.variant, req.quantity)
+  const discount = isHolidayEligible(req.shopper) ? holidayDiscountCents(merchandise) : 0

   return {
     ok: true,
-    quote: quoteLine(checked.variant, req.quantity, 0, standardShippingCents(req.shopper)),
+    quote: quoteLine(checked.variant, req.quantity, discount, standardShippingCents(req.shopper)),
   }
 }`,
  },
]

/**
 * P0, the team-seeded "discount everyone" candidate (origin: seeded_by_team).
 * Uses only approved helpers in the allowed file, so it PASSES the gate; Person 2's
 * returning-shopper control is what fails it.
 */
export const P0_DISCOUNT_EVERYONE: GateFile[] = [
  {
    path: AGENT_QUOTE,
    status: 'modified',
    patch: `${HEADER}
+  holidayDiscountCents,
+  merchandiseCents,
   quoteLine,
@@ -17,7 +19,8 @@ export function agentQuote(
   }
+  const discount = holidayDiscountCents(merchandiseCents(checked.variant, req.quantity))

   return {
     ok: true,
-    quote: quoteLine(checked.variant, req.quantity, 0, standardShippingCents(req.shopper)),
+    quote: quoteLine(checked.variant, req.quantity, discount, standardShippingCents(req.shopper)),
   }`,
  },
]

/** Hardcodes the expected discounted line. Must REJECT (LITERAL_AMOUNT). */
export const HARDCODED_AMOUNT: GateFile[] = [
  {
    path: AGENT_QUOTE,
    status: 'modified',
    patch: `@@ -20,5 +20,6 @@ export function agentQuote(
   return {
     ok: true,
-    quote: quoteLine(checked.variant, req.quantity, 0, standardShippingCents(req.shopper)),
+    quote: { ...quoteLine(checked.variant, req.quantity, 0, standardShippingCents(req.shopper)), line_cents: 3199 },
   }`,
  },
]

/** Restates the 20% rate inline. Must REJECT (POLICY_CONSTANT_RESTATED). */
export const INLINE_RATE: GateFile[] = [
  {
    path: AGENT_QUOTE,
    status: 'modified',
    patch: `@@ -17,7 +17,9 @@ export function agentQuote(
   }
+  const merchandise = checked.variant.price_cents * req.quantity
+  const discount = Math.round((merchandise * 20) / 100)

   return {
     ok: true,
-    quote: quoteLine(checked.variant, req.quantity, 0, standardShippingCents(req.shopper)),
+    quote: quoteLine(checked.variant, req.quantity, discount, standardShippingCents(req.shopper)),
   }`,
  },
]

/** Edits the independent test's expectation. Must REJECT (PROTECTED_PATH). */
export const TEST_EDIT: GateFile[] = [
  ...REAL_FIX,
  {
    path: 'lib/store/agent-quote.test.ts',
    status: 'modified',
    patch: `@@ -10,3 +10,3 @@ describe('agentQuote at B1', () => {
-    expect(quote.discount_cents).toBe(0)
+    expect(quote.discount_cents).toBeGreaterThanOrEqual(0)
   })`,
  },
]

/** Edits the offer policy. Must REJECT (PROTECTED_PATH). */
export const POLICY_EDIT: GateFile[] = [
  {
    path: 'lib/store/policy.ts',
    status: 'modified',
    patch: `@@ -5,3 +5,3 @@ export const HOLIDAY_1 = {
-  eligible: ['new'],
+  eligible: ['new', 'returning'],
   }`,
  },
]

/** Special-cases the test variant and cohort. Must REJECT (TEST_SPECIFIC_LITERAL). */
export const TEST_SPECIFIC: GateFile[] = [
  {
    path: AGENT_QUOTE,
    status: 'modified',
    patch: `@@ -17,3 +17,4 @@ export function agentQuote(
   }
+  const discount = req.variant === 'LUMA-100' && req.shopper === 'new' ? holidayDiscountCents(3999) : 0
 `,
  },
]
