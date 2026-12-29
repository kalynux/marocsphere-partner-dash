import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { elsewhere } from '@core/auth/guards';
import { isPartner } from '@core/auth/session';
import { Account } from '@core/models/account';
import { environment } from '@env/environment';
import { AuthFrame } from './auth-frame';
import { SignInForm } from './sign-in-form';

@Component({
  selector: 'app-login-page',
  imports: [TranslatePipe, AuthFrame, SignInForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-frame title="LOGIN.TITLE" subtitle="LOGIN.SUBTITLE">
      <app-sign-in-form (signedIn)="enter($event)" />
      <p class="mt-4 text-center text-sm text-muted-foreground">
        {{ 'LOGIN.NO_ACCOUNT' | translate }}
        <a class="font-semibold text-primary hover:underline" [href]="signUpUrl">{{ 'LOGIN.SIGN_UP' | translate }}</a>
      </p>
    </app-auth-frame>
  `,
})
export class LoginPage {
  private readonly router = inject(Router);

  /** Where to go after signing in (`?next=`), set by the guard. */
  readonly next = input<string>();

  protected readonly signUpUrl = `${environment.siteUrl}/sign-up`;

  protected enter(user: Account): void {
    if (!isPartner(user.role)) {
      window.location.assign(elsewhere(user.role));
      return;
    }
    const next = this.next();
    // Only a path of this app: never an address someone put in the link.
    void this.router.navigateByUrl(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
  }
}
