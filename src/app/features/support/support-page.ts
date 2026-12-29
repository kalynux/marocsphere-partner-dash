import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, throwError } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Conversation } from '@core/models/partner';
import { SupportService } from '@core/services/support.service';
import { ChatView } from '@shared/ui/chat-view';
import { StateView } from '@shared/ui/state';
import { ChatThread } from '@shared/utils/chat-thread';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { Toasts } from '@shared/ui/toast';

const POLL_MS = 10_000;

/** The conversation with the MarocSphere team: at most one open; once closed, the next message starts a new one. */
@Component({
  selector: 'app-support-page',
  imports: [TranslatePipe, ChatView, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'SUPPORT.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'SUPPORT.SUBTITLE' | translate }}</p>

    @if (state() === 'loading') {
      <app-state kind="loading" />
    } @else if (state() === 'error') {
      <app-state kind="error" [message]="failure()" (retry)="start()" />
    } @else {
      <div class="card mt-5 flex h-[65vh] min-h-[400px] flex-col overflow-hidden p-0">
        <header class="border-b border-border px-4 py-3 text-sm">
          @if (closed()) {
            {{ 'SUPPORT.CLOSED' | translate }}
          } @else if (conversation()?.with?.name; as agent) {
            {{ 'SUPPORT.WITH_AGENT' | translate: { name: agent } }}
          } @else {
            {{ 'SUPPORT.WAITING' | translate }}
          }
        </header>
        <app-chat-view [thread]="thread" empty="SUPPORT.EMPTY" [closed]="closed() ? (thread.draft().trim() ? 'SUPPORT.CLOSED_DRAFT' : 'SUPPORT.CLOSED_TEXT') : ''" />
        @if (closed()) {
          <div class="border-t border-border p-3 text-center">
            <button type="button" class="btn-primary" [disabled]="opening()" (click)="start()">{{ 'SUPPORT.NEW' | translate }}</button>
          </div>
        }
      </div>
    }
  `,
})
export class SupportPage implements OnInit {
  private readonly support = inject(SupportService);
  private readonly toasts = inject(Toasts);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly conversation = signal<Conversation | null>(null);
  protected readonly closed = computed(() => this.conversation()?.open === false || this.thread.refusal() === 'SUPPORT_CONVERSATION_CLOSED');
  protected readonly opening = signal(false);
  protected readonly failure = signal<Message>('');
  protected readonly thread = new ChatThread(
    (id, q) => this.support.messages(id, q),
    (id, body) => this.support.send(id, body),
  );

  constructor() {
    const timer = setInterval(() => {
      const c = this.conversation();
      if (document.visibilityState !== 'visible' || !c || this.closed()) return;
      this.thread.poll();
      // An agent may have taken it, or closed it.
      this.support.conversation(c.id).subscribe({ next: (fresh) => this.conversation.set(fresh), error: () => undefined });
    }, POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    this.start();
  }

  /** My open conversation, or a new one: what I was writing when the last one closed goes on in it. */
  protected start(): void {
    if (this.opening()) return;
    this.opening.set(true);
    if (!this.conversation()) this.state.set('loading');
    this.support
      .open()
      // Two tabs opened one at the same moment: asked again, the API gives the one that won.
      .pipe(catchError((e: unknown) => (ApiError.from(e).code === 'CONFLICT' ? this.support.open() : throwError(() => e))))
      .subscribe({
        next: (c) => {
          this.opening.set(false);
          this.conversation.set(c);
          this.thread.open(c.id, true);
          this.state.set('ready');
        },
        error: (e: unknown) => {
          this.opening.set(false);
          if (this.conversation()) return this.toasts.error(errorKey(e));
          this.failure.set(errorKey(e));
          this.state.set('error');
        },
      });
  }
}
