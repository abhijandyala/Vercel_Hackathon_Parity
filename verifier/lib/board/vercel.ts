import type { board as makeBoard } from '@vercel/board';
import type { BoardReply, BoardTask, TaskBoard } from './types';

// Vercel Board adapter. On Vercel, board() acts as the project with its OIDC token
// (once the team grants the project the board); locally it acts as your `vercel login`.

type Handle = ReturnType<typeof makeBoard>;

// A `|` in a Board label filter always means "or", so a value holding one can't be filtered on.
// The PRD fingerprint uses `|`, so values are stored with it encoded and decoded on read.
const PIPE = '¦';
const encode = (labels: Record<string, string>) => Object.fromEntries(Object.entries(labels).map(([k, v]) => [k, v.replaceAll('|', PIPE)]));
const decode = (labels: Record<string, string>) => Object.fromEntries(Object.entries(labels).map(([k, v]) => [k, v.replaceAll(PIPE, '|')]));

const toTask = (m: { id: string; channel?: string; text?: string; labels?: Record<string, string> }, channel: string): BoardTask => ({
  id: m.id,
  channel: m.channel ?? channel,
  text: m.text ?? '',
  labels: decode(m.labels ?? {}),
});

export class VercelTaskBoard implements TaskBoard {
  constructor(private team: Handle) {}

  async findTask(channel: string, labels: Record<string, string>): Promise<BoardTask | null> {
    // 'all': a regression after a completed repair belongs in the same thread.
    const { tasks } = await this.team.tasks.list({ channel, label: encode(labels), state: 'all', limit: 1 });
    return tasks[0] ? toTask(tasks[0].message as any, channel) : null;
  }

  async createTask(channel: string, text: string, labels: Record<string, string>, idempotencyKey: string): Promise<BoardTask> {
    const { task } = await this.team.tasks.create(channel, { text, labels: encode(labels), id: idempotencyKey });
    return toTask(task as any, channel);
  }

  async reply(threadId: string, text: string, idempotencyKey: string): Promise<BoardReply> {
    const m = await this.team.reply(threadId, { text, id: idempotencyKey });
    return { id: m.id, threadId, text };
  }
}
