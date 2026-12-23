import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, tap } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Conversation, Message } from '@core/models/partner';
import { SupportService } from '@core/services/support.service';
import { ChatView } from '@shared/ui/chat-view';
import { StateView } from '@shared/ui/state';
import { ChatThread } from '@shared/utils/chat-thread';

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
      <app-state kind="error" (retry)="start()" />
    } @else {
      <div class="card mt-5 flex h-[65vh] min-h-[400px] flex-col overflow-hidden p-0">
        <header class="border-b border-border px-4 py-3 text-sm">
          @if (conversation()?.with?.name; as agent) {
            {{ 'SUPPORT.WITH_AGENT' | translate: { name: agent } }}
          } @else {
            {{ 'SUPPORT.WAITING' | translate }}
          }
        </header>
        <app-chat-view [thread]="thread" empty="SUPPORT.EMPTY" [closed]="closed() ? 'SUPPORT.CLOSED' : ''" />
        @if (closed()) {
          <div class="border-t border-border p-3 text-center">
            <button type="button" class="btn-primary" (click)="start()">{{ 'SUPPORT.NEW' | translate }}</button>
          </div>
        }
      </div>
    }
  `,
})
export class SupportPage implements OnInit {
  private readonly support = inject(SupportService);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly conversation = signal<Conversation | null>(null);
  protected readonly closed = signal(false);
  protected readonly thread = new ChatThread(
    (id, q) => this.support.messages(id, q),
    (id, body) => this.sendTo(id, body),
  );

  constructor() {
    const timer = setInterval(() => {
      const c = this.conversation();
      if (document.visibilityState !== 'visible' || !c || this.closed()) return;
      this.thread.poll();
      // An agent may have taken it, or closed it.
      this.support.conversation(c.id).subscribe({ next: (fresh) => this.apply(fresh), error: () => undefined });
    }, POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    this.start();
  }

  /** My open conversation, or a new one. */
  protected start(): void {
    this.state.set('loading');
    this.support.open().subscribe({
      next: (c) => {
        this.apply(c);
        this.thread.open(c.id);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  private apply(c: Conversation): void {
    this.conversation.set(c);
    this.closed.set(!c.open);
  }

  private sendTo(id: string, body: string): Observable<Message> {
    return this.support.send(id, body).pipe(
      tap({
        error: (e: unknown) => {
          if (ApiError.from(e).code === 'SUPPORT_CONVERSATION_CLOSED') this.closed.set(true);
        },
      }),
    );
  }
}
