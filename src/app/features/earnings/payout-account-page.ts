import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { PayoutAccount } from '@core/models/partner';
import { ProviderService } from '@core/services/provider.service';
import { Icon } from '@shared/ui/icon';
import { SayPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { ribDigits } from '@shared/utils/format';
import { Message } from '@shared/utils/message';

/**
 * The bank account payouts are sent to. Saving it needs my password, so a stolen session cannot
 * send the money elsewhere; the API only ever shows it back masked.
 */
@Component({
  selector: 'app-payout-account-page',
  imports: [FormsModule, RouterLink, TranslatePipe, SayPipe, Icon, WhenPipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/earnings" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <app-icon name="arrowLeft" [size]="16" class="rtl:rotate-180" /> {{ 'EARNINGS.TITLE' | translate }}
    </a>
    <h1 class="page-title mt-3">{{ 'PAYOUT_ACCOUNT.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'PAYOUT_ACCOUNT.SUBTITLE' | translate }}</p>

    @if (state() === 'loading') {
      <app-state kind="loading" />
    } @else if (state() === 'error') {
      <app-state kind="error" (retry)="load()" />
    } @else {
      @if (current(); as a) {
        <section class="card mt-6 max-w-xl">
          <h2 class="section-title">{{ 'PAYOUT_ACCOUNT.CURRENT' | translate }}</h2>
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUT_ACCOUNT.HOLDER' | translate }}</dt><dd>{{ a.holderName }}</dd></div>
            <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUT_ACCOUNT.BANK' | translate }}</dt><dd>{{ a.bankName }}</dd></div>
            <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUT_ACCOUNT.RIB' | translate }}</dt><dd class="font-mono">•••• {{ a.ribLast4 }}</dd></div>
            @if (a.updatedAt) {
              <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUT_ACCOUNT.UPDATED' | translate }}</dt><dd>{{ a.updatedAt | when }}</dd></div>
            }
          </dl>
        </section>
      }

      <form class="card mt-6 max-w-xl space-y-4" (ngSubmit)="save()">
        <h2 class="section-title">{{ (current() ? 'PAYOUT_ACCOUNT.CHANGE' : 'PAYOUT_ACCOUNT.ADD') | translate }}</h2>
        <div>
          <label class="label" for="holder">{{ 'PAYOUT_ACCOUNT.HOLDER' | translate }}</label>
          <input id="holder" name="holder" class="input" maxlength="100" autocomplete="name" [(ngModel)]="form.holderName" />
          @if (err('holderName')) { <p class="field-error">{{ err('holderName') | say }}</p> }
        </div>
        <div>
          <label class="label" for="bank">{{ 'PAYOUT_ACCOUNT.BANK' | translate }}</label>
          <input id="bank" name="bank" class="input" maxlength="100" [(ngModel)]="form.bankName" />
          @if (err('bankName')) { <p class="field-error">{{ err('bankName') | say }}</p> }
        </div>
        <div>
          <label class="label" for="rib">{{ 'PAYOUT_ACCOUNT.RIB' | translate }}</label>
          <input id="rib" name="rib" class="input font-mono" inputmode="numeric" autocomplete="off" maxlength="40" [(ngModel)]="form.rib" />
          <p class="hint">{{ 'PAYOUT_ACCOUNT.RIB_HINT' | translate: { count: digits() } }}</p>
          @if (err('rib')) { <p class="field-error">{{ err('rib') | say }}</p> }
        </div>
        <div>
          <label class="label" for="password">{{ 'PAYOUT_ACCOUNT.PASSWORD' | translate }}</label>
          <input id="password" name="password" type="password" class="input" autocomplete="current-password" [(ngModel)]="form.currentPassword" />
          <p class="hint">{{ 'PAYOUT_ACCOUNT.PASSWORD_HINT' | translate }}</p>
          @if (err('currentPassword')) { <p class="field-error">{{ err('currentPassword') | say }}</p> }
        </div>
        <div class="flex justify-end">
          <button type="submit" class="btn-primary" [disabled]="saving() || !form.holderName.trim() || !form.bankName.trim() || digits() !== 24 || !form.currentPassword">
            {{ (saving() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}
          </button>
        </div>
      </form>
    }
  `,
})
export class PayoutAccountPage implements OnInit {
  private readonly provider = inject(ProviderService);
  private readonly toasts = inject(Toasts);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly current = signal<PayoutAccount | null>(null);
  protected readonly saving = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});
  protected form = { holderName: '', bankName: '', rib: '', currentPassword: '' };

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.provider.payoutAccount().subscribe({
      next: (a) => {
        this.current.set(a);
        this.form = { holderName: a?.holderName ?? '', bankName: a?.bankName ?? '', rib: '', currentPassword: '' };
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected digits(): number {
    return ribDigits(this.form.rib).length;
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.errors.set({});
    this.provider
      .savePayoutAccount({
        holderName: this.form.holderName.trim(),
        bankName: this.form.bankName.trim(),
        rib: ribDigits(this.form.rib),
        currentPassword: this.form.currentPassword,
      })
      .subscribe({
        next: (a) => {
          this.saving.set(false);
          this.current.set(a);
          this.form = { holderName: a.holderName, bankName: a.bankName, rib: '', currentPassword: '' };
          this.toasts.success('PAYOUT_ACCOUNT.SAVED');
        },
        error: (e: unknown) => {
          this.saving.set(false);
          this.form.currentPassword = '';
          const code = ApiError.from(e).code;
          if (code === 'AUTH_WRONG_PASSWORD') this.errors.set({ currentPassword: errorKey(e) });
          else if (code === 'PAYOUT_ACCOUNT_RIB_INVALID') this.errors.set({ rib: 'PAYOUT_ACCOUNT.ERROR_RIB' });
          else {
            this.errors.set(fieldErrors(e));
            this.toasts.error(errorKey(e));
          }
        },
      });
  }
}
