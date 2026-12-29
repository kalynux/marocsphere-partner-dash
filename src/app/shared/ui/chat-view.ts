import { AfterViewChecked, ChangeDetectionStrategy, Component, ElementRef, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ChatThread } from '../utils/chat-thread';
import { SayPipe, WhenPipe } from './pipes';
import { ReportDialog } from './report-dialog';

/** One conversation's messages and the box to write in. Sticks to the bottom as messages arrive. */
@Component({
  selector: 'app-chat-view',
  imports: [FormsModule, TranslatePipe, ReportDialog, SayPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #scroller class="flex-1 space-y-3 overflow-y-auto p-4">
      @if (thread().hasOlder()) {
        <div class="text-center"><button type="button" class="btn-ghost" (click)="thread().older()">{{ 'CHAT.OLDER' | translate }}</button></div>
      }
      @if (thread().loading()) {
        <p class="py-8 text-center text-sm text-muted-foreground">{{ 'COMMON.LOADING' | translate }}</p>
      }
      @for (m of thread().messages(); track m.id) {
        <div class="flex" [class.justify-end]="m.mine">
          <div class="max-w-[80%] rounded-2xl px-3 py-2 text-sm" [class]="m.mine ? 'bg-primary text-white' : 'bg-muted'">
            @if (!m.mine) {
              <p class="text-xs font-semibold opacity-80">{{ m.senderName || (m.senderRole === 'SUPPORT' ? ('CHAT.SUPPORT_NAME' | translate) : ('COMMON.CLOSED_ACCOUNT' | translate)) }}</p>
            }
            <p class="whitespace-pre-line break-words">{{ m.body }}</p>
            <p class="mt-1 flex justify-between gap-3 text-[11px]">
              <span class="opacity-70">{{ m.createdAt | when }}</span>
              @if (reportable() && !m.mine) {
                <button type="button" class="opacity-70 underline hover:opacity-100" (click)="reporting.set(m.id)">{{ 'REPORT.ACTION' | translate }}</button>
              }
            </p>
          </div>
        </div>
      } @empty {
        @if (!thread().loading() && !thread().unread()) {
          <p class="py-8 text-center text-sm text-muted-foreground">{{ empty() | translate }}</p>
        }
      }
    </div>
    @if (thread().error()) {
      <p class="px-4 pb-2 text-sm text-destructive" role="alert">
        {{ thread().error() | say }}
        @if (thread().unread()) { <button type="button" class="font-semibold underline" (click)="thread().retry()">{{ 'COMMON.RETRY' | translate }}</button> }
      </p>
    }
    @if (closed()) {
      <p class="border-t border-border p-4 text-center text-sm text-muted-foreground">{{ closed() | translate }}</p>
    } @else {
      <form class="flex items-end gap-2 border-t border-border p-3" (ngSubmit)="send()">
        <textarea
          name="body"
          class="input max-h-40 min-h-11 flex-1 resize-y"
          rows="1"
          maxlength="4000"
          [placeholder]="'CHAT.PLACEHOLDER' | translate"
          [attr.aria-label]="'CHAT.PLACEHOLDER' | translate"
          [ngModel]="thread().draft()"
          (ngModelChange)="thread().draft.set($event)"
          (keydown.enter)="enter($any($event))"
        ></textarea>
        <button type="submit" class="btn-primary" [disabled]="thread().sending() || !thread().draft().trim()">{{ 'CHAT.SEND' | translate }}</button>
      </form>
    }
    @if (reporting(); as id) {
      <app-report-dialog itemType="MESSAGE" [itemId]="id" (closed)="reporting.set(null)" />
    }
  `,
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class ChatView implements AfterViewChecked {
  readonly thread = input.required<ChatThread>();
  /** The text shown instead of the box when nobody can write any more. */
  readonly closed = input('');
  readonly empty = input('CHAT.EMPTY');
  /** Whether a message received may be reported: not in the chat with support. */
  readonly reportable = input(false);

  protected readonly reporting = signal<string | null>(null);
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private lastCount = 0;

  ngAfterViewChecked(): void {
    const count = this.thread().messages().length;
    const el = this.scroller()?.nativeElement;
    if (el && count !== this.lastCount) {
      // New messages at the end: follow them. Older ones loaded at the top: stay put.
      const appended = this.lastCount === 0 || this.thread().messages().length > this.lastCount;
      if (appended && el.scrollHeight - el.scrollTop - el.clientHeight < 400) el.scrollTop = el.scrollHeight;
      if (this.lastCount === 0) el.scrollTop = el.scrollHeight;
      this.lastCount = count;
    }
  }

  /** Enter sends, Shift+Enter starts a new line. */
  protected enter(event: KeyboardEvent): void {
    if (event.shiftKey) return;
    event.preventDefault();
    this.send();
  }

  protected send(): void {
    this.thread().send();
  }
}
