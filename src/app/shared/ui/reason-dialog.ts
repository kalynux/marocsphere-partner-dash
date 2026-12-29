import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Message } from '../utils/message';
import { Dialog } from './dialog';
import { SayPipe } from './pipes';

/**
 * Asks for confirmation, and for a reason when the action needs one (rejecting or cancelling a
 * booking, cancelling an order): the client reads it.
 */
@Component({
  selector: 'app-reason-dialog',
  imports: [FormsModule, TranslatePipe, Dialog, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog [title]="title()" (dismissed)="cancel.emit()">
        @if (text()) {
          <p class="mt-2 text-sm text-muted-foreground">{{ text() | translate: params() }}</p>
        }
        @if (needsReason()) {
          <label class="label mt-4" for="reason">{{ 'COMMON.REASON' | translate }}</label>
          <textarea id="reason" class="input min-h-24" maxlength="500" [(ngModel)]="reason" [placeholder]="'COMMON.REASON_HINT' | translate"></textarea>
        }
        @if (error()) {
          <p class="field-error mt-3" role="alert">{{ error() | say }}</p>
        }
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" class="btn-ghost" (click)="cancel.emit()">{{ 'COMMON.BACK' | translate }}</button>
          <button
            type="button"
            [class]="danger() ? 'btn-danger' : 'btn-primary'"
            [disabled]="busy() || (needsReason() && !reason().trim())"
            (click)="confirm.emit(reason().trim())"
          >
            {{ action() | translate }}
          </button>
        </div>
    </app-dialog>
  `,
})
export class ReasonDialog {
  readonly title = input.required<string>();
  readonly text = input('');
  readonly params = input<Record<string, unknown>>({});
  readonly action = input.required<string>();
  readonly needsReason = input(false);
  readonly danger = input(false);
  readonly busy = input(false);
  /** Why the last try failed, when it is worth another one: what was typed stays. */
  readonly error = input<Message>('');
  readonly confirm = output<string>();
  readonly cancel = output<void>();
  protected readonly reason = signal('');
}
