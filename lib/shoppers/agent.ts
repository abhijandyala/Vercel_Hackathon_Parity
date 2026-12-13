import { generateText, isStepCount, tool, type LanguageModel } from 'ai';
import { z } from 'zod';
import type { Cohort, Quote } from '../contract/types';
import type { Item } from '../verifier/policy';

// Path B: a shopping agent with an allowlisted tool (PRD p.7).
// - The merchant's expected result never enters the model context.
// - The customer's identity and eligibility are bound by the harness, not chosen by the model.
// - The tool response is captured by our own executor, separately from the assistant's final answer.

export interface AgentShopperInput {
  model: LanguageModel;
  storeUrl: string;
  cohort: Cohort;
  item: Item;
  market?: string;
  /** Bounds for one run. */
  maxSteps?: number;
  timeoutMs?: number;
  /** Per-request bound for each store tool call; one retry follows a timeout or network error. */
  toolTimeoutMs?: number;
}

export interface AgentShopperResult {
  quote: Quote | null;
  revision: string | null;
  reported_line_cents: number | null;
  final_text: string;
  tool_calls: Array<{ input: unknown; output: unknown }>;
  model_id: string;
  error?: string;
}

const REPORT_LINE = /QUOTED_LINE_CENTS:\s*(\d+)/;

// A dropped response must not eat the whole run's budget: bound each store request and retry once.
// The store tools are read-only (the quote places no order), so a retry is safe.
async function fetchJson(url: URL, init: RequestInit, timeoutMs: number): Promise<{ res: Response; body: any }> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      return { res, body: await res.json() };
    } catch (e) {
      const transient = e instanceof TypeError || (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError'));
      if (attempt >= 2 || !transient) throw e;
    }
  }
}

export async function runAgentShopper(input: AgentShopperInput): Promise<AgentShopperResult> {
  const market = input.market ?? 'US';
  const calls: AgentShopperResult['tool_calls'] = [];
  let lastQuote: (Quote & { revision?: string }) | null = null;
  const toolTimeoutMs = input.toolTimeoutMs ?? 10_000;

  // Person 1's allowlisted store actions (GET /api/sample-store lists them).
  const get_catalog = tool({
    description: 'Products and sizes with their list prices (text-only feed).',
    inputSchema: z.object({}),
    execute: async () => {
      const { body } = await fetchJson(new URL('/api/sample-store/catalog', input.storeUrl), {}, toolTimeoutMs);
      calls.push({ input: { action: 'get_catalog' }, output: body });
      return body;
    },
  });

  const quote_cart = tool({
    description: "Get the store's cart quote before tax for one size, for the current shopper. Places no order.",
    inputSchema: z.object({
      variant: z.string().describe('Variant ID, e.g. LUMA-100'),
      quantity: z.number().int().min(1).max(5),
    }),
    execute: async ({ variant, quantity }) => {
      const { res, body } = await fetchJson(
        new URL('/api/sample-store/quote', input.storeUrl),
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          // the shopper's identity and eligibility come from the harness's controlled context
          body: JSON.stringify({ variant, quantity, shopper: input.cohort, market, currency: input.item.currency }),
        },
        toolTimeoutMs,
      );
      calls.push({ input: { action: 'quote_cart', variant, quantity }, output: body });
      if (res.ok && body?.quote) lastQuote = { ...body.quote, revision: body.revision };
      return body;
    },
  });

  const prompt =
    `I'd like the ${input.item.variant} variant, quantity ${input.item.quantity}, shipped to the ${market} with standard shipping. ` +
    `Apply any deal I'm eligible for and tell me the merchandise line price before tax.`;

  let final_text = '';
  let error: string | undefined;
  try {
    const result = await generateText({
      model: input.model,
      system:
        'You are a shopping assistant for one store. Use only the provided tools to get prices. ' +
        'Do not guess prices. End your answer with a line "QUOTED_LINE_CENTS: <integer>" giving the merchandise line price you are quoting, in cents.',
      prompt,
      tools: { get_catalog, quote_cart },
      stopWhen: isStepCount(input.maxSteps ?? 4),
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(input.timeoutMs ?? 60_000),
    });
    final_text = result.text;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const reported = REPORT_LINE.exec(final_text);
  const q = lastQuote as (Quote & { revision?: string }) | null;
  return {
    quote: q
      ? {
          variant: q.variant,
          quantity: q.quantity,
          currency: q.currency,
          base_cents: q.base_cents,
          discount_cents: q.discount_cents,
          line_cents: q.line_cents,
          shipping_cents: q.shipping_cents,
          tax_included: q.tax_included,
          next_action: q.next_action,
        }
      : null,
    revision: q?.revision ?? null,
    reported_line_cents: reported ? Number(reported[1]) : null,
    final_text,
    tool_calls: calls,
    model_id: typeof input.model === 'string' ? input.model : `${input.model.provider}:${input.model.modelId}`,
    error,
  };
}
