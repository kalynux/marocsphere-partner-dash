import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '@core/auth/session';
import { Account } from '@core/models/account';
import { SayPipe } from '@shared/ui/pipes';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';

/** Email and password. After too many wrong ones the API makes this email wait: the button waits too. */
@Component({
  selector: 'app-sign-in-form',
  imports: [FormsModule, RouterLink, TranslatePipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card space-y-4" (ngSubmit)="submit()">
      <div>
        <label class="label" for="email">{{ 'LOGIN.EMAIL' | translate }}</label>
        <input id="email" name="email" type="email" class="input" autocomplete="username" maxlength="254" required [(ngModel)]="email" />
      </div>
      <div>
        <label class="label" for="password">{{ 'LOGIN.PASSWORD' | translate }}</label>
        <input id="password" name="password" type="password" class="input" autocomplete="current-password" maxlength="200" required [(ngModel)]="password" />
      </div>
      @if (error()) {
        <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | say }}</p>
      }
      <button type="submit" class="btn-primary w-full" [disabled]="busy() || waiting() || !email().trim() || !password()">
        {{ (busy() ? 'LOGIN.SIGNING_IN' : 'LOGIN.SUBMIT') | translate }}
      </button>
      <p class="text-center text-sm">
        <a class="font-medium text-primary hover:underline" routerLink="/forgot-password">{{ 'LOGIN.FORGOT' | translate }}</a>
      </p>
    </form>
  `,
})
export class SignInForm {
  private readonly session = inject(Session);

  readonly signedIn = output<Account>();

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<Message>('');
  private readonly cooldown = new Cooldown();
  private readonly refused = signal('');
  /** The wait is the email's: another one may be tried at once. */
  protected readonly waiting = computed(() => this.cooldown.active() && this.email().trim() === this.refused());

  protected submit(): void {
    if (this.busy() || this.waiting()) return;
    const email = this.email().trim();
    this.busy.set(true);
    this.error.set('');
    this.session.login(email, this.password()).subscribe({
      next: (user) => {
        this.busy.set(false);
        this.signedIn.emit(user);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.refused.set(email);
        this.cooldown.startIfLimited(e);
        this.error.set(
          errorKey(e, {
            AUTH_INVALID_CREDENTIALS: 'LOGIN.ERROR_CREDENTIALS',
            AUTH_ACCOUNT_SUSPENDED: 'LOGIN.ERROR_SUSPENDED',
            AUTH_ROLE_NO_DASHBOARD: 'LOGIN.ERROR_NO_DASHBOARD',
            VALIDATION_ERROR: 'LOGIN.ERROR_CREDENTIALS',
          }),
        );
      },
    });
  }
}
