import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AccountService } from '@core/services/account.service';
import { SayPipe } from '@shared/ui/pipes';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { AuthFrame } from './auth-frame';

/** Asks for a link by email. The answer is the same with or without an account: never say which. */
@Component({
  selector: 'app-forgot-password-page',
  imports: [FormsModule, RouterLink, TranslatePipe, SayPipe, AuthFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-frame title="PASSWORD_RESET.ASK_TITLE" subtitle="PASSWORD_RESET.ASK_TEXT">
      @if (sent()) {
        <div class="card space-y-4 text-center" role="status">
          <p class="text-sm">{{ 'PASSWORD_RESET.SENT' | translate: { email: sent() } }}</p>
          <p class="text-sm text-muted-foreground">{{ 'EMAIL_VERIFICATION.SPAM' | translate }}</p>
          <button type="button" class="btn-ghost w-full" (click)="sent.set('')">{{ 'PASSWORD_RESET.ASK_AGAIN' | translate }}</button>
        </div>
      } @else {
        <form class="card space-y-4" (ngSubmit)="submit()">
          <div>
            <label class="label" for="email">{{ 'LOGIN.EMAIL' | translate }}</label>
            <input id="email" name="email" type="email" class="input" autocomplete="username" maxlength="254" required [(ngModel)]="email" />
          </div>
          @if (error()) {
            <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | say }}</p>
          }
          <button type="submit" class="btn-primary w-full" [disabled]="busy() || cooldown.active() || !email().trim()">
            {{ (busy() ? 'EMAIL_VERIFICATION.SENDING' : 'PASSWORD_RESET.SEND') | translate }}
          </button>
        </form>
      }
      <p class="mt-4 text-center text-sm">
        <a class="font-semibold text-primary hover:underline" routerLink="/login">{{ 'PASSWORD_RESET.BACK_TO_LOGIN' | translate }}</a>
      </p>
    </app-auth-frame>
  `,
})
export class ForgotPasswordPage {
  private readonly account = inject(AccountService);

  protected readonly email = signal('');
  protected readonly busy = signal(false);
  /** The address the API answered for; empty while the form is shown. */
  protected readonly sent = signal('');
  protected readonly error = signal<Message>('');
  protected readonly cooldown = new Cooldown();

  protected submit(): void {
    const email = this.email().trim();
    if (this.busy() || !email) return;
    this.busy.set(true);
    this.error.set('');
    this.account.askPasswordReset(email).subscribe({
      next: () => {
        this.busy.set(false);
        this.sent.set(email);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.cooldown.startIfLimited(e);
        this.error.set(errorKey(e, { VALIDATION_ERROR: 'EMAIL_CHANGE.ERROR_ADDRESS', RATE_LIMITED: 'EMAIL_VERIFICATION.ERROR_RATE_LIMITED' }));
      },
    });
  }
}
