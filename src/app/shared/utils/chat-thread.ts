import { signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Message } from '@core/models/partner';
import { Query } from '@core/api/api';
import { ApiError } from '@core/api/api-error';
import { errorKey } from './errors';
import { Message as Said } from './message';

const PAGE = 50;

/**
 * One conversation's messages, oldest first, as the API pages them: the newest page first,
 * `after=<last id>` to poll for new ones, `before=<first id>` to scroll back.
 */
export class ChatThread {
  readonly messages = signal<Message[]>([]);
  readonly loading = signal(false);
  readonly sending = signal(false);
  readonly hasOlder = signal(false);
  readonly error = signal<Said>('');
  /** Its messages could not be read. */
  readonly unread = signal(false);
  /** The code of the last refusal, for what the page does about it. */
  readonly refusal = signal('');
  /** What is being written, kept until it is sent; each conversation has its own. */
  readonly draft = signal('');
  private readonly drafts = new Map<string, string>();
  private id: string | null = null;
  private polling = false;

  constructor(
    private readonly fetch: (id: string, query: Query) => Observable<Message[]>,
    private readonly post: (id: string, body: string) => Observable<Message>,
  ) {}

  /** `keepDraft`: what is being written goes on in this conversation. */
  open(id: string, keepDraft = false): void {
    if (!keepDraft) this.swapDraft(id);
    this.id = id;
    this.messages.set([]);
    this.hasOlder.set(false);
    this.error.set('');
    this.refusal.set('');
    this.unread.set(false);
    this.loading.set(true);
    this.fetch(id, { limit: PAGE }).subscribe({
      next: (list) => {
        if (id !== this.id) return;
        this.messages.set(list);
        this.hasOlder.set(list.length === PAGE);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        if (id !== this.id) return;
        this.loading.set(false);
        this.unread.set(true);
        this.refusal.set(ApiError.from(e).code);
        this.error.set(errorKey(e));
      },
    });
  }

  close(): void {
    this.swapDraft(null);
    this.id = null;
    this.messages.set([]);
    this.error.set('');
    this.refusal.set('');
  }

  /** Reads the open conversation again from its end, after a failure. */
  retry(): void {
    if (this.id) this.open(this.id, true);
  }

  private swapDraft(next: string | null): void {
    if (next === this.id) return;
    if (this.id) this.drafts.set(this.id, this.draft());
    this.draft.set((next && this.drafts.get(next)) || '');
  }

  /** New messages since the last one shown; quiet on failure (the next poll tries again). */
  poll(): void {
    const id = this.id;
    const last = this.messages().at(-1);
    if (!id || this.loading() || this.polling) return;
    this.polling = true;
    this.fetch(id, last ? { after: last.id, limit: PAGE } : { limit: PAGE }).subscribe({
      next: (list) => {
        this.polling = false;
        if (id !== this.id || list.length === 0) return;
        this.messages.update((current) => merge(current, list));
      },
      error: (e: unknown) => {
        this.polling = false;
        // The last message shown is no longer one of this conversation: start again from its end.
        if (id === this.id && ApiError.from(e).code === 'VALIDATION_ERROR') this.retry();
      },
    });
  }

  older(): void {
    const id = this.id;
    const first = this.messages()[0];
    if (!id || !first) return;
    this.fetch(id, { before: first.id, limit: PAGE }).subscribe({
      next: (list) => {
        if (id !== this.id) return;
        this.messages.update((current) => merge(list, current));
        this.hasOlder.set(list.length === PAGE);
      },
      error: (e: unknown) => id === this.id && this.error.set(errorKey(e)),
    });
  }

  /** Sends what is written. The box is emptied once the server has it, and only then. */
  send(): void {
    const id = this.id;
    const written = this.draft();
    const body = written.trim();
    if (!id || !body || this.sending()) return;
    this.sending.set(true);
    this.error.set('');
    this.refusal.set('');
    this.post(id, body).subscribe({
      next: (message) => {
        this.sending.set(false);
        if (id !== this.id) {
          this.drafts.delete(id);
          return;
        }
        if (this.draft() === written) this.draft.set('');
        this.messages.update((current) => merge(current, [message]));
      },
      error: (e: unknown) => {
        this.sending.set(false);
        if (id !== this.id) return;
        const { code, retryAfterSeconds } = ApiError.from(e);
        this.refusal.set(code);
        // Nobody can write here any more: the page says so in place of the box.
        if (code === 'ACCOUNT_CLOSED' || code === 'SUPPORT_CONVERSATION_CLOSED') return;
        this.error.set(retryAfterSeconds === null ? 'CHAT.ERROR_SEND' : errorKey(e, { RATE_LIMITED: 'CHAT.ERROR_TOO_FAST' }));
      },
    });
  }
}

function merge(a: Message[], b: Message[]): Message[] {
  const seen = new Set(a.map((m) => m.id));
  return [...a, ...b.filter((m) => !seen.has(m.id))];
}
