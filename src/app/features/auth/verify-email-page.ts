import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Session } from '@core/auth/session';
import { AccountService } from '@core/services/account.service';
import { SayPipe } from '@shared/ui/pipes';
import { ResendVerification } from '@shared/ui/resend-verification';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { AuthFrame } from './auth-frame';
import { linkToken } from './link-token';

/**
 * `/verify-email#token=…`, the page the mail of a new account opens. It confirms on a click only:
 * some mail programs open links by themselves. The link confirms the account it was sent to, which
 * may not be the one signed in here.
 */
@Component({
  selector: 'app-verify-email-page',
  imports: [RouterLink, TranslatePipe, SayPipe, AuthFrame, ResendVerification],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-frame title="EMAIL_VERIFICATION.TITLE">
      <div class="card space-y-4 text-center">
        @if (state() === 'confirmed') {
          <p class="text-sm" role="status">{{ 'EMAIL_VERIFICATION.CONFIRMED' | translate }}</p>
          <a [routerLink]="signedIn() ? '/' : '/login'" class="btn-primary w-full">{{ (signedIn() ? 'EMAIL_VERIFICATION.CONTINUE' : 'LOGIN.SUBMIT') | translate }}</a>
        } @else if (state() === 'ready' && token()) {
          <p class="text-sm">{{ 'EMAIL_VERIFICATION.READY' | translate }}</p>
          @if (error()) {
            <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | say }}</p>
          }
          <button type="button" class="btn-primary w-full" [disabled]="busy() || cooldown.active()" (click)="confirm()">
            {{ (busy() ? 'EMAIL_VERIFICATION.CONFIRMING' : 'EMAIL_VERIFICATION.CONFIRM') | translate }}
          </button>
        } @else {
          <p class="text-sm" role="alert">{{ 'EMAIL_VERIFICATION.LINK_INVALID' | translate }}</p>
          @if (waits()) {
            <app-resend-verification />
          } @else if (signedIn()) {
            <a routerLink="/" class="btn-primary w-full">{{ 'EMAIL_VERIFICATION.CONTINUE' | translate }}</a>
          } @else {
            <p class="text-sm text-muted-foreground">{{ 'EMAIL_VERIFICATION.SIGN_IN_FOR_LINK' | translate }}</p>
            <a routerLink="/login" class="btn-primary w-full">{{ 'LOGIN.SUBMIT' | translate }}</a>
          }
        }
      </div>
    </app-auth-frame>
  `,
})
export class VerifyEmailPage {
  private readonly account = inject(AccountService);
  private readonly session = inject(Session);

  protected readonly state = signal<'ready' | 'confirmed' | 'invalid'>('ready');
  protected readonly token = linkToken(() => this.state.set('ready'));
  protected readonly busy = signal(false);
  protected readonly error = signal<Message>('');
  protected readonly cooldown = new Cooldown();
  protected readonly signedIn = computed(() => this.session.status() === 'signed-in');
  /** The account signed in here still waits for its own confirmation. */
  protected readonly waits = computed(() => {
    const user = this.session.user();
    return !!user && !user.emailVerifiedAt;
  });

  constructor() {
    void this.session.ready();
  }

  protected confirm(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.account.confirmEmail(this.token()).subscribe({
      next: () => {
        this.session.refresh();
        this.busy.set(false);
        this.state.set('confirmed');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const code = ApiError.from(e).code;
        if (code === 'AUTH_EMAIL_LINK_INVALID' || code === 'VALIDATION_ERROR') {
          this.state.set('invalid');
          return;
        }
        this.cooldown.startIfLimited(e);
        this.error.set(errorKey(e));
      },
    });
  }
}
