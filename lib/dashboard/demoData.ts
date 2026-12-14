/**
 * Sample data for the "Use demo store" button: the shared synthetic handoff fixture, renamed for
 * the demo store (Northwind Goods). It exists only so a judge can see every dashboard screen
 * filled in. It is never shown unless the merchant turns demo data on, and every screen that
 * shows it carries a "Sample data" label (feed provenance "sample").
 */
import handoffs from '@/fixtures/luma-01.json'

export const DEMO_CASE_ID = 'DEMO-01'
export const DEMO_STORE = { name: 'northwind-goods.myshopify.com', ref: 'sample:northwind' }

const renamed = JSON.stringify(handoffs.events)
  .replaceAll('LUMA-01', DEMO_CASE_ID)
  .replaceAll('LUMA-100', 'NW-100')
  .replaceAll('sample:luma', DEMO_STORE.ref)
  .replaceAll('"luma|', '"northwind|')

export const DEMO_EVENTS: readonly Record<string, unknown>[] = JSON.parse(renamed)
