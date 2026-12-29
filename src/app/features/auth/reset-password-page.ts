import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Session } from '@core/auth/session';
import { AccountService } from '@core/services/account.service';
import { NewPasswordFields } from '@shared/ui/new-password-fields';
import { SayPipe } from '@shared/ui/pipes';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { AuthFrame } from './auth-frame';
import { linkToken } from './link-token';

/** `/reset-password#token=…`, the page the mail opens. The link works once, for one hour. */
@Component({
  selector: 'app-reset-password-page',
  imports: [FormsModule, RouterLink, TranslatePipe, SayPipe, AuthFrame, NewPasswordFields],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-auth-frame title="PASSWORD_RESET.CHOOSE_TITLE">
      @if (state() === 'done') {
        <div class="card space-y-4 text-center" role="status">
          <p class="text-sm">{{ 'PASSWORD_RESET.DONE' | translate }}</p>
          <a routerLink="/login" class="btn-primary w-full">{{ 'LOGIN.SUBMIT' | translate }}</a>
        </div>
      } @else if (state() === 'invalid' || !token()) {
        <div class="card space-y-4 text-center">
          <p class="text-sm" role="alert">{{ 'PASSWORD_RESET.LINK_INVALID' | translate }}</p>
          <a routerLink="/forgot-password" class="btn-primary w-full">{{ 'PASSWORD_RESET.ASK_NEW_LINK' | translate }}</a>
        </div>
      } @else {
        <form class="card space-y-4" (ngSubmit)="submit()">
          <app-new-password-fields [refused]="refused()" />
          @if (error()) {
            <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | say }}</p>
          }
          <button type="submit" class="btn-primary w-full" [disabled]="busy() || cooldown.active() || !fields()?.valid()">
            {{ (busy() ? 'COMMON.SAVING' : 'PASSWORD.SUBMIT') | translate }}
          </button>
        </form>
      }
    </app-auth-frame>
  `,
})
export class ResetPasswordPage {
  private readonly account = inject(AccountService);
  private readonly session = inject(Session);

  protected readonly state = signal<'form' | 'invalid' | 'done'>('form');
  protected readonly token = linkToken(() => this.state.set('form'));
  protected readonly busy = signal(false);
  protected readonly refused = signal(false);
  protected readonly error = signal<Message>('');
  protected readonly cooldown = new Cooldown();
  protected readonly fields = viewChild(NewPasswordFields);

  protected submit(): void {
    const fields = this.fields();
    if (this.busy() || !fields?.valid()) return;
    this.busy.set(true);
    this.error.set('');
    this.refused.set(false);
    this.account.resetPassword(this.token(), fields.value()).subscribe({
      next: () => {
        // The reset signs nobody in, and ends this account's sessions. This browser may still be
        // signed in to another account: end that one too, or the sign-in page would open it.
        this.session.logout().subscribe({ next: () => this.done(), error: () => this.done() });
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const error = ApiError.from(e);
        if (error.code === 'AUTH_RESET_LINK_INVALID' || error.fields['token']) {
          this.state.set('invalid');
          return;
        }
        this.refused.set(!!error.fields['newPassword']);
        this.cooldown.startIfLimited(e);
        if (!this.refused()) this.error.set(errorKey(e));
      },
    });
  }

  private done(): void {
    this.busy.set(false);
    this.state.set('done');
  }
}
