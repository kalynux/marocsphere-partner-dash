import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Session } from '@core/auth/session';
import { AccountService } from '@core/services/account.service';
import { Cooldown } from '../utils/cooldown';
import { errorKey } from '../utils/errors';
import { Message } from '../utils/message';
import { SayPipe } from './pipes';

/** "Send again" for the link that confirms the address of the signed-in account, and what came of it. */
@Component({
  selector: 'app-resend-verification',
  imports: [RouterLink, TranslatePipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-2' },
  template: `
    @if (result()) {
      <p class="text-sm" role="status">{{ result() | say }}</p>
    }
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" class="btn-ghost" [disabled]="busy() || cooldown.active()" (click)="send()">
        {{ (busy() ? 'EMAIL_VERIFICATION.SENDING' : 'EMAIL_VERIFICATION.SEND_AGAIN') | translate }}
      </button>
      <a class="text-sm font-semibold underline" routerLink="/profile" [queryParams]="{ tab: 'email' }">{{ 'EMAIL_VERIFICATION.WRONG_ADDRESS' | translate }}</a>
      @if (undeliverable()) {
        <a class="text-sm font-semibold underline" routerLink="/support">{{ 'EMAIL_VERIFICATION.WRITE_SUPPORT' | translate }}</a>
      }
    </div>
  `,
})
export class ResendVerification {
  private readonly account = inject(AccountService);
  private readonly session = inject(Session);

  protected readonly busy = signal(false);
  protected readonly result = signal<Message>('');
  protected readonly undeliverable = signal(false);
  protected readonly cooldown = new Cooldown();

  protected send(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.result.set('');
    this.undeliverable.set(false);
    this.account.resendVerification().subscribe({
      next: ({ emailVerifiedAt }) => {
        this.busy.set(false);
        // Confirmed meanwhile, in another tab or on a phone: no mail left.
        if (emailVerifiedAt) this.session.refresh();
        else this.result.set('EMAIL_VERIFICATION.SENT');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.cooldown.startIfLimited(e);
        this.undeliverable.set(ApiError.from(e).code === 'EMAIL_UNDELIVERABLE');
        this.result.set(errorKey(e, { EMAIL_UNDELIVERABLE: 'EMAIL_VERIFICATION.ERROR_UNDELIVERABLE', RATE_LIMITED: 'EMAIL_VERIFICATION.ERROR_RATE_LIMITED' }));
      },
    });
  }
}
