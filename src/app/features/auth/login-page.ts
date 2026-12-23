import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Session, isPartner } from '@core/auth/session';
import { elsewhere } from '@core/auth/guards';
import { errorKey } from '@shared/utils/errors';
import { environment } from '@env/environment';

@Component({
  selector: 'app-login-page',
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen items-center justify-center px-4 py-10">
      <div class="w-full max-w-sm">
        <div class="mb-6 text-center">
          <img src="pics/LOGOPRINCIPALE.png" alt="MarocSphere" class="mx-auto h-14 w-14 object-contain" />
          <h1 class="mt-3 text-2xl font-bold">{{ 'LOGIN.TITLE' | translate }}</h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ 'LOGIN.SUBTITLE' | translate }}</p>
        </div>
        <form class="card space-y-4" (ngSubmit)="submit()">
          <div>
            <label class="label" for="email">{{ 'LOGIN.EMAIL' | translate }}</label>
            <input id="email" name="email" type="email" class="input" autocomplete="username" required [(ngModel)]="email" />
          </div>
          <div>
            <label class="label" for="password">{{ 'LOGIN.PASSWORD' | translate }}</label>
            <input id="password" name="password" type="password" class="input" autocomplete="current-password" required [(ngModel)]="password" />
          </div>
          @if (error()) {
            <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | translate }}</p>
          }
          <button type="submit" class="btn-primary w-full" [disabled]="busy() || !email().trim() || !password()">
            {{ (busy() ? 'LOGIN.SIGNING_IN' : 'LOGIN.SUBMIT') | translate }}
          </button>
        </form>
        <p class="mt-4 text-center text-sm text-muted-foreground">
          {{ 'LOGIN.NO_ACCOUNT' | translate }}
          <a class="font-semibold text-primary hover:underline" [href]="signUpUrl">{{ 'LOGIN.SIGN_UP' | translate }}</a>
        </p>
      </div>
    </div>
  `,
})
export class LoginPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  /** Where to go after signing in (`?next=`), set by the guard. */
  readonly next = input<string>();

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly signUpUrl = `${environment.siteUrl}/sign-up`;

  protected submit(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.session.login(this.email().trim(), this.password()).subscribe({
      next: (user) => {
        if (!isPartner(user.role)) {
          window.location.assign(elsewhere(user.role));
          return;
        }
        const next = this.next();
        // Only a path of this app: never an address someone put in the link.
        this.router.navigateByUrl(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.error.set(
          errorKey(e, {
            AUTH_INVALID_CREDENTIALS: 'LOGIN.ERROR_CREDENTIALS',
            AUTH_ACCOUNT_SUSPENDED: 'LOGIN.ERROR_SUSPENDED',
            VALIDATION_ERROR: 'LOGIN.ERROR_CREDENTIALS',
          }),
        );
      },
    });
  }
}
