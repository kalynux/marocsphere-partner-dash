import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Session } from '@core/auth/session';
import { AccountService } from '@core/services/account.service';
import { SayPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { AuthFrame } from './auth-frame';
import { linkToken } from './link-token';
import { SignInForm } from './sign-in-form';

/**
 * `/change-email#token=…`, the page the mail to a new address opens. The change needs the click and
 * the session of the account that asked: someone signed out signs in here, with the old address,
 * while the token waits in this page's memory.
 */
@Component({
  selector: 'app-change-email-page',
  imports: [RouterLink, TranslatePipe, SayPipe, StateView, AuthFrame, SignInForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-frame title="EMAIL_CHANGE.PAGE_TITLE">
      @if (state() === 'changed') {
        <div class="card space-y-4 text-center">
          <p class="text-sm" role="status">{{ 'EMAIL_CHANGE.CHANGED' | translate: { email: session.user()?.email } }}</p>
          <a routerLink="/" class="btn-primary w-full">{{ 'EMAIL_VERIFICATION.CONTINUE' | translate }}</a>
        </div>
      } @else if (state() === 'invalid' || state() === 'taken' || !token()) {
        <div class="card space-y-4 text-center">
          <p class="text-sm" role="alert">{{ (state() === 'taken' ? 'EMAIL_CHANGE.ERROR_TAKEN_SINCE' : 'EMAIL_CHANGE.LINK_INVALID') | translate }}</p>
          <a routerLink="/profile" [queryParams]="{ tab: 'email' }" class="btn-primary w-full">{{ 'EMAIL_CHANGE.TO_PROFILE' | translate }}</a>
        </div>
      } @else if (session.status() === 'unknown') {
        <app-state kind="loading" />
      } @else if (!signedIn()) {
        <p class="mb-4 text-center text-sm">{{ 'EMAIL_CHANGE.SIGN_IN_FIRST' | translate }}</p>
        <app-sign-in-form />
      } @else {
        <div class="card space-y-4 text-center">
          <p class="text-sm">{{ 'EMAIL_CHANGE.READY' | translate: { email: session.user()?.email } }}</p>
          @if (error()) {
            <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | say }}</p>
          }
          <button type="button" class="btn-primary w-full" [disabled]="busy() || cooldown.active()" (click)="confirm()">
            {{ (busy() ? 'EMAIL_VERIFICATION.CONFIRMING' : 'EMAIL_CHANGE.CONFIRM') | translate }}
          </button>
        </div>
      }
    </app-auth-frame>
  `,
})
export class ChangeEmailPage {
  private readonly account = inject(AccountService);
  protected readonly session = inject(Session);

  protected readonly state = signal<'ready' | 'changed' | 'invalid' | 'taken'>('ready');
  protected readonly token = linkToken(() => this.state.set('ready'));
  protected readonly busy = signal(false);
  protected readonly error = signal<Message>('');
  protected readonly cooldown = new Cooldown();
  protected readonly signedIn = computed(() => this.session.status() === 'signed-in');

  constructor() {
    void this.session.ready();
  }

  protected confirm(): void {
    if (this.busy()) return;
    const before = this.session.user()?.email;
    this.busy.set(true);
    this.error.set('');
    this.account.confirmEmailChange(this.token()).subscribe({
      next: () => {
        this.busy.set(false);
        this.state.set('changed');
      },
      error: (e: unknown) => {
        const code = ApiError.from(e).code;
        if (code === 'AUTH_EMAIL_LINK_INVALID' || code === 'VALIDATION_ERROR') {
          // The link may have worked already, in another tab: the account then has a new address.
          this.session.refresh(() => {
            this.busy.set(false);
            const now = this.session.user()?.email;
            this.state.set(now && now !== before ? 'changed' : 'invalid');
          });
          return;
        }
        this.busy.set(false);
        if (code === 'AUTH_EMAIL_TAKEN') {
          this.state.set('taken');
          return;
        }
        this.cooldown.startIfLimited(e);
        // Signed out meanwhile: the sign-in form takes the button's place, and the link still works.
        if (!ApiError.from(e).isUnauthorized) this.error.set(errorKey(e));
      },
    });
  }
}
