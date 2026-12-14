import { handleEventsGet, handleEventsPost } from '../../../lib/http';
import { runtime as parity, webhookSecret } from '../../../lib/runtime';

// Person 2 webhook: teammates POST run.requested / repair.claimed / preview.ready / decision.recorded here.
export const runtime = 'nodejs';
export const maxDuration = 300; // two shopper attempts per cohort, both paths

export const POST = (req: Request) => handleEventsPost(req, parity().service, webhookSecret());
export const GET = (req: Request) => handleEventsGet(req, parity().ledger, webhookSecret());
