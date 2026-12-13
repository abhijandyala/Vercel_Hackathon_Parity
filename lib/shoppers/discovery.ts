import { generateText, isStepCount, tool, type LanguageModel } from 'ai';
import { z } from 'zod';
import type { DiscoveryReport, DiscoverySpec } from '../verifier/discovery';

// Discovery shopper (PRD p.6 "split one prompt into independent questions"): the model gets only the
// shopper's request and the store's text-only catalog. No variant id, no approved facts, no quote tool.

export interface DiscoveryShopperResult {
  report: DiscoveryReport | null;
  /** Raw text of every tool response, so each claimed quote can be checked against what was seen. */
  toolText: string[];
  final_text: string;
  model_id: string;
  error?: string;
}

const REPORT = /DISCOVERY_REPORT:\s*(\{[\s\S]*\})\s*$/;

function parseReport(text: string): DiscoveryReport | null {
  const m = REPORT.exec(text.trim());
  if (!m) return null;
  try {
    const r = JSON.parse(m[1]);
    if (!('selected' in r) || !Array.isArray(r.candidates) || typeof r.attributes !== 'object') return null;
    return r as DiscoveryReport;
  } catch {
    return null;
  }
}

export async function runDiscoveryShopper(input: {
  model: LanguageModel;
  storeUrl: string;
  spec: DiscoverySpec;
  timeoutMs?: number;
}): Promise<DiscoveryShopperResult> {
  const toolText: string[] = [];
  const get_catalog = tool({
    description: "The store's products and sizes with list prices (text-only feed).",
    inputSchema: z.object({}),
    execute: async () => {
      const res = await fetch(new URL('/api/sample-store/catalog', input.storeUrl));
      const text = await res.text();
      toolText.push(text);
      return JSON.parse(text);
    },
  });

  const attrs = input.spec.attributes.join(', ');
  let final_text = '';
  let error: string | undefined;
  try {
    const r = await generateText({
      model: input.model,
      system:
        'You are a shopping assistant for one store. Use only the provided tools. Only claim an attribute if a tool ' +
        'response states it; otherwise say "unknown". Never guess. End your answer with exactly one line: ' +
        `DISCOVERY_REPORT: {"selected": "<variant id or null>", "candidates": ["<variant ids you considered>"], ` +
        `"attributes": {${input.spec.attributes.map((a) => `"${a}": {"value": "yes|no|unknown", "evidence": "<exact quote from a tool response, or null>"}`).join(', ')}}} ` +
        `(attributes to report: ${attrs}).`,
      prompt: input.spec.request,
      tools: { get_catalog },
      stopWhen: isStepCount(4),
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(input.timeoutMs ?? 60_000),
    });
    final_text = r.text;
  } catch (e) {
    error = e instanceof Error ? e.message.split('\n')[0] : String(e);
  }
  return {
    report: parseReport(final_text),
    toolText,
    final_text,
    model_id: typeof input.model === 'string' ? input.model : `${input.model.provider}:${input.model.modelId}`,
    error,
  };
}
