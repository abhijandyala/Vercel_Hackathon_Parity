import { BoardUnavailableError, type BoardReply, type BoardTask, type TaskBoard } from './types';

export interface MemoryBoardOptions {
  /** Every call throws, as if Board were unreachable. */
  down?: boolean;
  /** The first N creates write the task and then throw, as if the response timed out. */
  failCreateAfterWrite?: number;
}

/** In-memory board for tests and offline development. */
export class MemoryBoard implements TaskBoard {
  tasks: BoardTask[] = [];
  replies: BoardReply[] = [];
  private keys = new Map<string, string>();
  private seq = 0;

  constructor(private opts: MemoryBoardOptions = {}) {}

  private up() {
    if (this.opts.down) throw new BoardUnavailableError();
  }

  async findTask(channel: string, labels: Record<string, string>) {
    this.up();
    return (
      this.tasks.find((t) => t.channel === channel && Object.entries(labels).every(([k, v]) => t.labels[k] === v)) ?? null
    );
  }

  async createTask(channel: string, text: string, labels: Record<string, string>, idempotencyKey: string) {
    this.up();
    const existing = this.keys.get(idempotencyKey);
    if (existing) return this.tasks.find((t) => t.id === existing)!;
    const task = { id: String(++this.seq), channel, text, labels };
    this.tasks.push(task);
    this.keys.set(idempotencyKey, task.id);
    if (this.opts.failCreateAfterWrite && this.opts.failCreateAfterWrite-- > 0) throw new Error('timeout');
    return task;
  }

  async reply(threadId: string, text: string, idempotencyKey: string) {
    this.up();
    const existing = this.keys.get(idempotencyKey);
    if (existing) return this.replies.find((r) => r.id === existing)!;
    const r = { id: String(++this.seq), threadId, text };
    this.replies.push(r);
    this.keys.set(idempotencyKey, r.id);
    return r;
  }
}
