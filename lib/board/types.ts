// The slice of Vercel Board that Person 2 uses. Mirrors @vercel/board's tasks/reply API
// so the real adapter is a thin wrapper and tests can use MemoryBoard.

export interface BoardTask {
  id: string;
  channel: string;
  text: string;
  labels: Record<string, string>;
}

export interface BoardReply {
  id: string;
  threadId: string;
  text: string;
}

export interface TaskBoard {
  /** Open task in channel whose labels include every given label, or null. */
  findTask(channel: string, labels: Record<string, string>): Promise<BoardTask | null>;
  /** idempotencyKey makes a retried create land once. */
  createTask(channel: string, text: string, labels: Record<string, string>, idempotencyKey: string): Promise<BoardTask>;
  reply(threadId: string, text: string, idempotencyKey: string): Promise<BoardReply>;
}

export class BoardUnavailableError extends Error {
  constructor(message = 'Board unavailable') {
    super(message);
    this.name = 'BoardUnavailableError';
  }
}
