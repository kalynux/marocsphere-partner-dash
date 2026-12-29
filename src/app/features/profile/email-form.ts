import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Session } from '@core/auth/session';
import { EmailChange } from '@core/models/account';
import { AccountService } from '@core/services/account.service';
import { ProviderService } from '@core/services/provider.service';
import { SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ResendVerification } from '@shared/ui/resend-verification';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { EmailPreferencesForm } from './email-preferences-form';

/**
 * The address of the account: whether it is confirmed, and changing it with a link sent to the new
 * one. Until that link is used the old address stays, and one change waits at a time.
 */
@Component({
  selector: 'app-email-form',
  imports: [FormsModule, TranslatePipe, SayPipe, WhenPipe, StatusBadge, ResendVerification, EmailPreferencesForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="max-w-2xl space-y-6">
      <section class="card space-y-4">
        <h2 class="section-title">{{ 'EMAIL_CHANGE.CURRENT' | translate }}</h2>
        <div class="flex flex-wrap items-center gap-3">
          <p class="break-all font-medium" dir="ltr">{{ session.user()?.email }}</p>
          <app-badge [tone]="confirmed() ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">
            {{ (confirmed() ? 'EMAIL_VERIFICATION.STATUS_CONFIRMED' : 'EMAIL_VERIFICATION.STATUS_WAITING') | translate }}
          </app-badge>
        </div>
        @if (undeliverable()) {
          <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ 'EMAIL_CHANGE.UNDELIVERABLE' | translate }}</p>
        }
        @if (!confirmed()) { <app-resend-verification /> }
      </section>

      <form class="card space-y-4" (ngSubmit)="ask()">
        <h2 class="section-title">{{ 'EMAIL_CHANGE.TITLE' | translate }}</h2>
        @if (waiting(); as w) {
          <div class="space-y-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-950" role="status">
            <p class="font-semibold">{{ 'EMAIL_CHANGE.WAITING' | translate: { email: w.newEmail } }}</p>
            <p>{{ 'EMAIL_CHANGE.WAITING_TEXT' | translate: { until: w.expiresAt | when } }}</p>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="btn-ghost" [disabled]="busy()" (click)="again(w)">{{ 'EMAIL_VERIFICATION.SEND_AGAIN' | translate }}</button>
              <button type="button" class="btn-ghost" [disabled]="busy()" (click)="cancel()">{{ 'EMAIL_CHANGE.CANCEL' | translate }}</button>
            </div>
          </div>
        }
        <p class="text-sm text-muted-foreground">{{ 'EMAIL_CHANGE.HINT' | translate }}</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label" for="new-email">{{ 'EMAIL_CHANGE.NEW' | translate }}</label>
            <input id="new-email" name="newEmail" type="email" class="input" autocomplete="email" maxlength="254" [(ngModel)]="newEmail" />
            @if (addressError()) { <p class="field-error" role="alert">{{ addressError() | say }}</p> }
          </div>
          <div>
            <label class="label" for="email-password">{{ 'PASSWORD.CURRENT' | translate }}</label>
            <input #password id="email-password" name="currentPassword" type="password" class="input" autocomplete="current-password" maxlength="200" [(ngModel)]="currentPassword" />
            @if (wrongPassword()) { <p class="field-error" role="alert">{{ 'ERRORS.WRONG_PASSWORD' | translate }}</p> }
          </div>
        </div>
        @if (error()) {
          <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | say }}</p>
        }
        <div class="flex justify-end">
          <button type="submit" class="btn-primary" [disabled]="busy() || cooldown.active() || !newEmail().trim() || !currentPassword()">
            {{ (busy() ? 'EMAIL_VERIFICATION.SENDING' : 'PASSWORD_RESET.SEND') | translate }}
          </button>
        </div>
      </form>

      <app-email-preferences-form />
    </div>
  `,
})
export class EmailForm implements OnInit {
  protected readonly session = inject(Session);
  private readonly account = inject(AccountService);
  private readonly provider = inject(ProviderService);
  private readonly toasts = inject(Toasts);

  protected readonly confirmed = computed(() => !!this.session.user()?.emailVerifiedAt);
  /** The mail server said that this address does not exist: nothing is sent to it any more. */
  protected readonly undeliverable = signal(false);
  protected readonly waiting = signal<EmailChange | null>(null);
  protected readonly newEmail = signal('');
  protected readonly currentPassword = signal('');
  protected readonly busy = signal(false);
  protected readonly wrongPassword = signal(false);
  protected readonly addressError = signal<Message>('');
  protected readonly error = signal<Message>('');
  protected readonly cooldown = new Cooldown();
  private readonly passwordField = viewChild<ElementRef<HTMLInputElement>>('password');

  ngOnInit(): void {
    this.account.emailChange().subscribe({ next: (c) => this.keep(c), error: (e: unknown) => this.error.set(errorKey(e)) });
    this.provider.account().subscribe({ next: (a) => this.undeliverable.set(!!a.emailUndeliverableAt), error: () => undefined });
  }

  protected ask(): void {
    if (this.busy() || !this.newEmail().trim() || !this.currentPassword()) return;
    this.start();
    this.account.changeEmail(this.newEmail().trim(), this.currentPassword()).subscribe({
      next: (change) => {
        this.busy.set(false);
        this.keep(change);
        this.newEmail.set('');
        this.currentPassword.set('');
        this.toasts.success({ key: 'EMAIL_CHANGE.SENT', params: { email: change.newEmail } });
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.cooldown.startIfLimited(e);
        const { code, fields } = ApiError.from(e);
        if (code === 'AUTH_WRONG_PASSWORD' || (fields['currentPassword'] && !fields['newEmail'])) {
          this.currentPassword.set('');
          this.wrongPassword.set(true);
          return;
        }
        const about: Record<string, string> = {
          VALIDATION_ERROR: 'EMAIL_CHANGE.ERROR_ADDRESS',
          EMAIL_UNCHANGED: 'EMAIL_CHANGE.ERROR_UNCHANGED',
          AUTH_EMAIL_TAKEN: 'EMAIL_CHANGE.ERROR_TAKEN',
        };
        (about[code] ? this.addressError : this.error).set(errorKey(e, about));
      },
    });
  }

  /** The API asks for the password again: the form is ready for it. */
  protected again(change: EmailChange): void {
    this.newEmail.set(change.newEmail ?? '');
    this.passwordField()?.nativeElement.focus();
  }

  protected cancel(): void {
    if (this.busy()) return;
    this.start();
    this.account.cancelEmailChange().subscribe({
      next: () => {
        this.busy.set(false);
        this.waiting.set(null);
        this.toasts.success('EMAIL_CHANGE.CANCELLED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.error.set(errorKey(e));
      },
    });
  }

  private start(): void {
    this.busy.set(true);
    this.wrongPassword.set(false);
    this.addressError.set('');
    this.error.set('');
  }

  private keep(change: EmailChange): void {
    this.waiting.set(change.newEmail ? change : null);
  }
}
