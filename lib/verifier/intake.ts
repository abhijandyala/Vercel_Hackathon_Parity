import type { Check, Envelope, IssueOpenedData } from '../contract/types';
import { BoardUnavailableError, type TaskBoard } from '../board/types';
import type { EvaluateResult } from './evaluate';

// Comparison → Vercel Board intake (PRD p.9).
// A reproducible deterministic failure opens one task per stable fingerprint; repeats update it.

export interface IntakeContext {
  case_id: string;
  run_id: string;
  merchant: string; // "luma"
  scenarioKind: string; // "offer"
  ruleKey: string; // "holiday"
  policyId: string; // "HOLIDAY-1"
  market: string;
  variant: string;
  variantLabel?: string; // "100 ml"
  revision: string; // source revision the failure was observed on
  channel: string; // Board channel
  now: () => string;
}

export type IntakeAction =
  | 'none' // nothing failed
  | 'needs_reproduction' // one failing attempt; run a fresh session first
  | 'investigation' // attempts disagree; no repair task
  | 'review' // assistant misreported a correct tool quote; not a merchant-surface defect
  | 'created'
  | 'updated'
  | 'delivery_failed'; // finding persisted, Board write failed

export interface Finding {
  fingerprint: string;
  failed_check: string;
  title: string;
  body: string;
  evidence_refs: string[];
  allowed_scope: string;
}

export interface IntakeOutcome {
  action: IntakeAction;
  finding?: Finding;
  thread_ref?: string;
  event?: Envelope<'issue.opened', IssueOpenedData>;
  error?: string;
}

const SURFACE = { agent_tool: 'agent_quote', browser: 'storefront_cart', pair: 'pair' } as const;
const PATH_LABEL = { agent_tool: 'agent path', browser: 'storefront path', pair: 'both paths' } as const;

export function fingerprintFor(check: Check, ctx: IntakeContext): string {
  return [ctx.merchant, ctx.scenarioKind, ctx.variant, ctx.ruleKey, ctx.market, check.cohort, SURFACE[check.path]].join('|');
}

const dollars = (cents: number) => {
  const d = Math.abs(cents) / 100;
  return `$${Number.isInteger(d) ? d : d.toFixed(2)}`;
};

function titleFor(check: Check, ctx: IntakeContext): string {
  const field = check.id.split('.').pop();
  const label = ctx.variantLabel ?? ctx.variant;
  const path = PATH_LABEL[check.path];
  if (check.gate === 'rules' && (field === 'discount_cents' || field === 'line_cents')) {
    const diff = (check.observed as number) - (check.expected as number);
    const gap = dollars(diff);
    if (field === 'discount_cents' ? diff < 0 : diff > 0) {
      return `Eligible ${label} ${ctx.ruleKey} quote misses ${gap} discount on ${path}`;
    }
    return `Ineligible ${label} ${ctx.ruleKey} quote gets ${gap} discount on ${path}`;
  }
  return `${label} ${check.id} violates ${ctx.policyId} on ${path}`;
}

function scopeFor(check: Check): string {
  const field = check.id.split('.').pop();
  const surface = check.path === 'pair' ? 'storefront cart and agent quote' : check.path === 'browser' ? 'storefront cart' : 'agent quote';
  const area = field === 'shipping_cents' ? 'shipping' : check.gate === 'action' ? 'next action' : 'promotion';
  return `Isolated ${surface} ${area} calculation only`;
}

function failedIds(r: EvaluateResult) {
  return r.failed_checks
    .map((c) => c.id)
    .sort()
    .join(',');
}

function buildFinding(attempts: EvaluateResult[], check: Check, ctx: IntakeContext): Finding {
  const [first] = attempts;
  const exp = first.expected[check.cohort]!;
  const obs = first.observed[check.cohort]!;
  const evidence_refs = [...new Set(attempts.flatMap((a) => a.observed[check.cohort]?.evidence_refs ?? []))];
  const title = titleFor(check, ctx);
  const body = [
    title,
    '',
    `Expected: ${ctx.market} ${check.cohort} customer, ${exp.quantity} × ${exp.variant}, approved policy ${ctx.policyId}, ` +
      `${exp.currency} ${exp.line_cents} cents before tax, shipping ${exp.shipping_cents} cents, next action ${exp.next_action}.`,
    `Observed on ${ctx.revision}: browser ${obs.browser?.line_cents ?? 'blocked'}, agent tool ${obs.agent_tool?.line_cents ?? 'blocked'}. ` +
      `Failed: ${first.failed_checks.map((c) => c.explanation).join('; ')}.`,
    `Evidence: ${evidence_refs.join(', ')}. Reproduced in ${attempts.length} fresh sessions.`,
    `Reproduce: open isolated ${ctx.revision} sessions; run every cohort (${Object.keys(first.expected).join(', ')}) with separate eligibility.`,
    `Allowed change: ${scopeFor(check)}, in an isolated preview. Preserve base price and eligibility.`,
    `Success: ${Object.entries(first.expected)
      .map(([c, q]) => `${c} both paths ${q!.line_cents} + ${q!.shipping_cents} shipping`)
      .join('; ')}. No unrelated changes. Fresh evidence against the named preview revision is required; a self-reported pass is not accepted.`,
  ].join('\n');
  return {
    fingerprint: fingerprintFor(check, ctx),
    failed_check: check.id,
    title,
    body,
    evidence_refs,
    allowed_scope: scopeFor(check),
  };
}

export async function intake(board: TaskBoard, attempts: EvaluateResult[], ctx: IntakeContext): Promise<IntakeOutcome> {
  if (!attempts.some((a) => a.status === 'fail')) return { action: 'none' };
  if (attempts.length < 2) return { action: 'needs_reproduction' };
  const signature = failedIds(attempts[0]);
  if (!attempts.every((a) => a.status === 'fail' && failedIds(a) === signature)) return { action: 'investigation' };

  const first = attempts[0].failed_checks.find((c) => c.gate !== 'faithfulness');
  if (!first) return { action: 'review' };
  // Same assertion failing on both paths ("equal and wrong") is one defect on both surfaces, not a path gap.
  const field = first.id.split('.').pop();
  const otherPath = first.path === 'browser' ? 'agent_tool' : 'browser';
  const both = attempts[0].failed_checks.some((c) => c.cohort === first.cohort && c.id === `${first.cohort}.${otherPath}.${field}`);
  const merchantDefect: Check = both ? { ...first, path: 'pair', id: `${first.cohort}.pair.${field}` } : first;

  const finding = buildFinding(attempts, merchantDefect, ctx);
  const labels = { fingerprint: finding.fingerprint };
  const failed = (e: unknown): IntakeOutcome => ({
    action: 'delivery_failed',
    finding,
    error: e instanceof Error ? e.message : String(e),
  });

  let threadId: string;
  let action: 'created' | 'updated';
  try {
    const existing = await board.findTask(ctx.channel, labels);
    if (existing) {
      await board.reply(existing.id, `Reproduced again (${ctx.run_id} on ${ctx.revision}).\n\n${finding.body}`, `${ctx.channel}|${ctx.case_id}|${finding.fingerprint}|${ctx.run_id}`);
      threadId = existing.id;
      action = 'updated';
    } else {
      try {
        threadId = (await board.createTask(ctx.channel, finding.body, labels, `${ctx.channel}|${finding.fingerprint}|${ctx.revision}`)).id;
      } catch (e) {
        if (e instanceof BoardUnavailableError) throw e;
        // The create may have landed before the connection failed: look before retrying.
        const landed = await board.findTask(ctx.channel, labels);
        if (!landed) throw e;
        threadId = landed.id;
      }
      action = 'created';
    }
  } catch (e) {
    return failed(e);
  }

  return {
    action,
    finding,
    thread_ref: threadId,
    // Sent for a new task and for a known one: a new case that reproduces a known fingerprint must reach the
    // repair owner with the existing thread_ref. The service sends it once per case.
    event:
      action === 'created' || action === 'updated'
        ? {
            version: '1.0',
            event_id: `${ctx.case_id}:${ctx.run_id}:issue.opened`,
            case_id: ctx.case_id,
            run_id: ctx.run_id,
            kind: 'issue.opened',
            owner: 2,
            at: ctx.now(),
            data: {
              thread_ref: threadId,
              fingerprint: finding.fingerprint,
              failed_check: finding.failed_check,
              evidence_refs: finding.evidence_refs,
              expected_rule: ctx.policyId,
              allowed_scope: finding.allowed_scope,
            },
          }
        : undefined,
  };
}
