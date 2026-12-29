import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { ProviderService } from '@core/services/provider.service';
import { Icon } from '@shared/ui/icon';
import { MadPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { valueOf } from '@shared/utils/resource';
import { earningStatusClasses } from '@shared/utils/status-styles';

/** One transfer MarocSphere made (or is making) to me. */
@Component({
  selector: 'app-payout-page',
  imports: [RouterLink, TranslatePipe, Icon, MadPipe, WhenPipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/earnings" [queryParams]="{ tab: 'payouts' }" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <app-icon name="arrowLeft" [size]="16" class="rtl:rotate-180" /> {{ 'PAYOUTS.BACK' | translate }}
    </a>
    @if (p(); as p) {
      <div class="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="page-title">{{ p.reference }}</h1>
          <p class="mt-1 text-sm text-muted-foreground">{{ 'PAYOUTS.CREATED' | translate: { date: (p.createdAt | when) } }}</p>
        </div>
        <app-badge [tone]="statusClasses(p.status)">{{ 'PAYOUT_STATUS.' + p.status | translate }}</app-badge>
      </div>
      <section class="card mt-6 max-w-xl">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUTS.COL_AMOUNT' | translate }}</dt><dd class="text-lg font-bold">{{ p.amount | mad }}</dd></div>
          <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUTS.EARNINGS' | translate }}</dt><dd>{{ p.earningIds.length }}</dd></div>
          @if (p.account; as a) {
            <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUTS.TO_ACCOUNT' | translate }}</dt><dd>{{ a.bankName }} · •••• {{ a.ribLast4 }}</dd></div>
          }
          @if (p.paidAt) {
            <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUTS.PAID_ON' | translate }}</dt><dd>{{ p.paidAt | when }}</dd></div>
          }
          @if (p.bankReference) {
            <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUTS.BANK_REFERENCE' | translate }}</dt><dd class="font-mono">{{ p.bankReference }}</dd></div>
          }
          @if (p.failedAt) {
            <div class="flex justify-between"><dt class="text-muted-foreground">{{ 'PAYOUTS.FAILED_ON' | translate }}</dt><dd>{{ p.failedAt | when }}</dd></div>
          }
          @if (p.failureReason) {
            <div><dt class="text-muted-foreground">{{ 'PAYOUTS.FAILURE' | translate }}</dt><dd class="mt-1 whitespace-pre-line" dir="auto">{{ p.failureReason }}</dd></div>
          }
        </dl>
        @if (p.status === 'PENDING') {
          <p class="hint mt-4">{{ 'PAYOUTS.PENDING_HINT' | translate }}</p>
        }
        @if (p.status === 'FAILED') {
          <p class="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {{ 'PAYOUTS.FAILED_HINT' | translate }} <a routerLink="/payout-account" class="font-semibold underline">{{ 'EARNINGS.BANK_ACCOUNT' | translate }}</a>
          </p>
        }
      </section>
    } @else if (missing()) {
      <app-state kind="empty" message="PAYOUTS.NOT_FOUND" />
    } @else if (res.error()) {
      <app-state kind="error" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class PayoutPage {
  private readonly provider = inject(ProviderService);
  readonly id = input.required<string>();
  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.provider.payout(params) });
  protected readonly p = computed(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly statusClasses = earningStatusClasses;
}
