import { describe, expect, it } from 'vitest';
import events from '../../fixtures/luma-01.events.json';
import { expectedQuote, HOLIDAY_1, roundHalfUp } from './policy';

const fixtureExpected = (events[1].data as any).expected;
const item = { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999 };

describe('HOLIDAY-1 policy', () => {
  it('gives an eligible new US shopper 20% off and free standard shipping', () => {
    expect(expectedQuote(HOLIDAY_1, item, 'new')).toEqual(fixtureExpected.new);
  });

  it('gives the returning control no discount and 500 cents shipping', () => {
    expect(expectedQuote(HOLIDAY_1, item, 'returning')).toEqual(fixtureExpected.returning);
  });

  it('rounds the 799.8-cent discount to 800 under the sample rule', () => {
    expect(roundHalfUp(799.8)).toBe(800);
    expect(roundHalfUp(799.5)).toBe(800);
    expect(roundHalfUp(799.4)).toBe(799);
  });

  it('prices the merchandise total and takes 20% of it, as the store does (base_cents = unit × quantity)', () => {
    const q = expectedQuote(HOLIDAY_1, { ...item, quantity: 2 }, 'new');
    expect(q.base_cents).toBe(7998);
    expect(q.discount_cents).toBe(1600); // 1599.6 rounds to 1600
    expect(q.line_cents).toBe(3999 * 2 - 1600);
  });
});
