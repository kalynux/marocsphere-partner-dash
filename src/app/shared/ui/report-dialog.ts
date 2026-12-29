import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { REPORT_REASONS, ReportReason } from '@core/models/partner';
import { AccountService } from '@core/services/account.service';
import { errorKey, fieldErrors } from '../utils/errors';
import { Message } from '../utils/message';
import { Dialog } from './dialog';
import { SayPipe } from './pipes';
import { Toasts } from './toast';

/** Tells MarocSphere that a review or a message received is wrong. It never says the item will be removed. */
@Component({
  selector: 'app-report-dialog',
  imports: [FormsModule, TranslatePipe, Dialog, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [title]="itemType() === 'MESSAGE' ? 'REPORT.TITLE_MESSAGE' : 'REPORT.TITLE_REVIEW'" (dismissed)="closed.emit()">
      @if (known()) {
        <p class="mt-3 text-sm" role="status">{{ known() | translate }}</p>
        <div class="mt-5 flex justify-end">
          <button type="button" class="btn-primary" (click)="closed.emit()">{{ 'COMMON.CLOSE' | translate }}</button>
        </div>
      } @else {
        <p class="mt-2 text-sm text-muted-foreground">{{ 'REPORT.TEXT' | translate }}</p>
        @if (itemType() === 'MESSAGE') {
          <p class="mt-2 text-sm text-muted-foreground">{{ 'REPORT.CONVERSATION_READ' | translate }}</p>
        }
        <form class="mt-4 space-y-4" (ngSubmit)="send()">
          <fieldset>
            <legend class="label">{{ 'REPORT.REASON_LABEL' | translate }}</legend>
            <div class="space-y-1.5 text-sm">
              @for (r of reasons; track r) {
                <label class="flex items-start gap-2">
                  <input type="radio" name="reason" class="mt-0.5 accent-primary" [value]="r" [checked]="reason() === r" (change)="reason.set(r)" />
                  {{ 'REPORT.REASON.' + r | translate }}
                </label>
              }
            </div>
            @if (errors()['reason']; as e) { <p class="field-error">{{ e | say }}</p> }
          </fieldset>
          <div>
            <label class="label" for="report-note">{{ (reason() === 'OTHER' ? 'REPORT.NOTE_REQUIRED' : 'REPORT.NOTE') | translate }}</label>
            <textarea id="report-note" name="note" class="input min-h-20" maxlength="1000" [ngModel]="note()" (ngModelChange)="note.set($event)"></textarea>
            @if (errors()['note']; as e) { <p class="field-error">{{ e | say }}</p> }
          </div>
          @if (error()) { <p class="field-error" role="alert">{{ error() | say }}</p> }
          <div class="flex justify-end gap-2">
            <button type="button" class="btn-ghost" (click)="closed.emit()">{{ 'COMMON.BACK' | translate }}</button>
            <button type="submit" class="btn-primary" [disabled]="sending() || !reason() || (reason() === 'OTHER' && !note().trim())">
              {{ (sending() ? 'REPORT.SENDING' : 'REPORT.SEND') | translate }}
            </button>
          </div>
        </form>
      }
    </app-dialog>
  `,
})
export class ReportDialog {
  private readonly account = inject(AccountService);
  private readonly toasts = inject(Toasts);

  readonly itemType = input.required<'REVIEW' | 'MESSAGE'>();
  readonly itemId = input.required<string>();
  readonly closed = output<void>();

  protected readonly reasons = REPORT_REASONS;
  protected readonly reason = signal<ReportReason | null>(null);
  protected readonly note = signal('');
  protected readonly sending = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly error = signal<Message>('');
  /** Nothing to send: MarocSphere has it already, or it is mine. */
  protected readonly known = signal('');

  protected send(): void {
    const reason = this.reason();
    if (!reason || this.sending()) return;
    this.sending.set(true);
    this.errors.set({});
    this.error.set('');
    this.account.report({ itemType: this.itemType(), itemId: this.itemId(), reason, note: this.note().trim() || null }).subscribe({
      next: () => {
        this.toasts.success('REPORT.SENT');
        this.closed.emit();
      },
      error: (e: unknown) => {
        this.sending.set(false);
        switch (ApiError.from(e).code) {
          case 'REPORT_ALREADY_OPEN':
            return this.known.set('REPORT.ERROR_ALREADY_OPEN');
          case 'REPORT_LIMIT_REACHED':
            return this.known.set('REPORT.ERROR_LIMIT_REACHED');
          case 'REPORT_NOT_ALLOWED':
            return this.known.set('REPORT.ERROR_NOT_ALLOWED');
          case 'NOT_FOUND':
            this.toasts.error('REPORT.ERROR_GONE');
            return this.closed.emit();
          default:
            this.errors.set(fieldErrors(e));
            this.error.set(errorKey(e, { CONFLICT: 'REPORT.ERROR_CONFLICT', RATE_LIMITED: 'REPORT.ERROR_TOO_MANY' }));
        }
      },
    });
  }
}
