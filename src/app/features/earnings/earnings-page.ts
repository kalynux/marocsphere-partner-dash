import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Earning, Payout } from '@core/models/partner';
import { ProviderService } from '@core/services/provider.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { DayPipe, MadPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { PagedList } from '@shared/utils/paged-list';
import { valueOf } from '@shared/utils/resource';
import { earningStatusClasses } from '@shared/utils/status-styles';

type Tab = 'earnings' | 'payouts';

/**
 * What MarocSphere owes me and has paid me. An earning is held a few days after the session or the
 * delivery, then released; payouts go out on the 1st and the 15th, by bank transfer.
 */
@Component({
  selector: 'app-earnings-page',
  imports: [RouterLink, TranslatePipe, Icon, Pager, DayPipe, MadPipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './earnings-page.html',
})
export class EarningsPage implements OnInit {
  private readonly provider = inject(ProviderService);
  private readonly router = inject(Router);

  readonly tab = input<string>();
  protected readonly active = linkedSignal<Tab>(() => (this.tab() === 'payouts' ? 'payouts' : 'earnings'));

  private readonly summaryRes = rxResource({ stream: () => this.provider.summary() });
  private readonly accountRes = rxResource({ stream: () => this.provider.payoutAccount() });
  protected readonly mad = computed(() => valueOf(this.summaryRes)?.find((s) => s.currency === 'MAD') ?? null);
  protected readonly account = computed(() => valueOf(this.accountRes));
  protected readonly accountKnown = computed(() => this.accountRes.hasValue());

  protected readonly earnings = new PagedList<Earning>((q) => this.provider.earnings(q));
  protected readonly payouts = new PagedList<Payout>((q) => this.provider.payouts(q));
  protected readonly statusClasses = earningStatusClasses;

  ngOnInit(): void {
    (this.active() === 'payouts' ? this.payouts : this.earnings).load();
  }

  protected setTab(t: Tab): void {
    this.active.set(t);
    void this.router.navigate([], { queryParams: { tab: t === 'earnings' ? null : t }, replaceUrl: true });
    const list = t === 'payouts' ? this.payouts : this.earnings;
    if (!list.meta()) list.load();
  }

  /** Where an earning came from: the booking, the order, or the earning it corrects. */
  protected source(e: Earning): string[] | null {
    if (e.reservationId) return ['/reservations', e.reservationId];
    if (e.orderId) return ['/orders', e.orderId];
    return null;
  }
}
