import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Conversation } from '@core/models/partner';
import { ProviderService } from '@core/services/provider.service';
import { ChatView } from '@shared/ui/chat-view';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { ChatThread } from '@shared/utils/chat-thread';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { PagedList } from '@shared/utils/paged-list';

const POLL_MS = 10_000;

/**
 * Conversations with clients. A client may write first; I may write first to a client who booked
 * me (or ordered from me), from the booking or the order. No push: the open one is polled.
 */
@Component({
  selector: 'app-messages-page',
  imports: [TranslatePipe, ChatView, Icon, Pager, WhenPipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'MESSAGES.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'MESSAGES.SUBTITLE' | translate }}</p>

    <div class="card mt-5 flex h-[70vh] min-h-[420px] overflow-hidden p-0">
      <aside class="w-full shrink-0 overflow-y-auto border-e border-border md:block md:w-80" [class.hidden]="!!openId()">
        @if (list.loading() && !list.items().length) {
          <app-state kind="loading" />
        } @else if (list.error()) {
          <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
        } @else if (!list.items().length) {
          <p class="p-6 text-center text-sm text-muted-foreground">{{ 'MESSAGES.EMPTY' | translate }}</p>
        } @else {
          <ul class="divide-y divide-border">
            @for (c of list.items(); track c.id) {
              <li>
                <button type="button" class="flex w-full items-start gap-3 p-4 text-start hover:bg-muted" [class.bg-muted]="c.id === openId()" (click)="select(c.id)">
                  <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-white">{{ (c.with.name || '?').charAt(0) }}</span>
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center justify-between gap-2">
                      <span class="truncate text-sm font-semibold">{{ c.with.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</span>
                      @if (c.unread) {
                        <span class="rounded-full bg-primary px-1.5 text-[11px] font-bold leading-5 text-white">{{ c.unread }}</span>
                      }
                    </span>
                    <span class="block truncate text-xs text-muted-foreground">
                      @if (c.lastMessageMine) { {{ 'MESSAGES.YOU' | translate }} }{{ c.lastMessagePreview || ('MESSAGES.NO_MESSAGE' | translate) }}
                    </span>
                    @if (c.lastMessageAt) {
                      <span class="block text-[11px] text-muted-foreground">{{ c.lastMessageAt | when }}</span>
                    }
                  </span>
                </button>
              </li>
            }
          </ul>
          <div class="px-3 pb-3"><app-pager [meta]="list.meta()" (go)="list.load($event)" /></div>
        }
      </aside>

      <section class="min-w-0 flex-1 flex-col md:flex" [class.hidden]="!openId()" [class.flex]="!!openId()">
        @if (open(); as c) {
          <header class="flex items-center gap-3 border-b border-border px-4 py-3">
            <button type="button" class="rounded p-1 hover:bg-muted md:hidden" (click)="select(null)" [attr.aria-label]="'COMMON.BACK' | translate">
              <app-icon name="arrowLeft" [size]="18" class="rtl:rotate-180" />
            </button>
            <p class="font-semibold">{{ c.with.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</p>
          </header>
          <app-chat-view [thread]="thread" [reportable]="true" [closed]="clientGone() ? 'MESSAGES.CLIENT_CLOSED' : ''" />
        } @else if (openId() && failure()) {
          <div class="m-auto p-4"><app-state kind="error" [message]="failure()" (retry)="show(openId())" /></div>
        } @else if (openId()) {
          <div class="m-auto"><app-state kind="loading" /></div>
        } @else {
          <p class="m-auto p-6 text-sm text-muted-foreground">{{ 'MESSAGES.PICK' | translate }}</p>
        }
      </section>
    </div>
  `,
})
export class MessagesPage implements OnInit {
  private readonly provider = inject(ProviderService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly conversation = input<string>();

  protected readonly openId = signal<string | null>(null);
  protected readonly list = new PagedList<Conversation>((q) => this.provider.conversations(q), () => ({}), 50);
  /** The open conversation: from the list, or fetched when it is not on its first page. */
  private readonly fetched = signal<Conversation | null>(null);
  protected readonly open = computed(() => {
    const id = this.openId();
    return this.list.items().find((c) => c.id === id) ?? (this.fetched()?.id === id ? this.fetched() : null);
  });
  /** Why the open conversation, when it is not in the list, could not be read. */
  protected readonly failure = signal<Message>('');
  /** Their account is closed: nobody reads an answer any more. */
  protected readonly clientGone = computed(() => this.open()?.with.name === null || this.thread.refusal() === 'ACCOUNT_CLOSED');
  protected readonly thread = new ChatThread(
    (id, q) => this.provider.messages(id, q),
    (id, body) => this.provider.send(id, body),
  );

  constructor() {
    effect(() => {
      const id = this.conversation() ?? null;
      untracked(() => id !== this.openId() && this.show(id));
    });
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      this.thread.poll();
      this.list.refresh();
    }, POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    this.list.load();
  }

  protected select(id: string | null): void {
    void this.router.navigate([], { queryParams: { conversation: id }, replaceUrl: true });
  }

  protected show(id: string | null): void {
    this.openId.set(id);
    this.failure.set('');
    if (!id) {
      this.thread.close();
      return;
    }
    this.thread.open(id);
    if (!this.list.items().some((c) => c.id === id)) {
      this.provider.conversation(id).subscribe({
        next: (c) => this.fetched.set(c),
        error: (e: unknown) => {
          if (id !== this.openId()) return;
          if (ApiError.from(e).status !== 404) return this.failure.set(errorKey(e));
          this.toasts.error('MESSAGES.NOT_FOUND');
          this.select(null);
        },
      });
    }
    // Reading marks it read: show the new count.
    setTimeout(() => this.list.refresh(), 1000);
  }
}
