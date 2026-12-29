import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Earning, EarningStatus, Payout, PayoutStatus } from '@core/models/partner';
import { ProviderService } from '@core/services/provider.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { DayPipe, MadPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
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
  imports: [RouterLink, TranslatePipe, Icon, Pager, DayPipe, MadPipe, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './earnings-page.html',
})
export class EarningsPage implements OnInit {
  private readonly provider = inject(ProviderService);
  private readonly router = inject(Router);

  readonly tab = input<string>();
  protected readonly active = linkedSignal<Tab>(() => (this.tab() === 'payouts' ? 'payouts' : 'earnings'));

  protected readonly summaryRes = rxResource({ stream: () => this.provider.summary() });
  private readonly accountRes = rxResource({ stream: () => this.provider.payoutAccount() });
  protected readonly mad = computed(() => valueOf(this.summaryRes)?.find((s) => s.currency === 'MAD') ?? null);
  protected readonly account = computed(() => valueOf(this.accountRes));
  protected readonly accountKnown = computed(() => this.accountRes.hasValue());

  protected readonly earningFilters: ('' | EarningStatus)[] = ['', 'HELD', 'RELEASED', 'PAID', 'REVERSED'];
  protected readonly payoutFilters: ('' | PayoutStatus)[] = ['', 'PENDING', 'PAID', 'FAILED'];
  /** The status shown in the open list. */
  protected readonly filter = signal('');
  private readonly query = () => ({ status: this.filter() });
  protected readonly earnings = new PagedList<Earning>((q) => this.provider.earnings(q), this.query);
  protected readonly payouts = new PagedList<Payout>((q) => this.provider.payouts(q), this.query);
  protected readonly statusClasses = earningStatusClasses;

  ngOnInit(): void {
    this.load();
  }

  protected setTab(t: Tab): void {
    this.active.set(t);
    void this.router.navigate([], { queryParams: { tab: t === 'earnings' ? null : t }, replaceUrl: true });
    this.setFilter('');
  }

  protected setFilter(status: string): void {
    this.filter.set(status);
    this.load();
  }

  private load(): void {
    (this.active() === 'payouts' ? this.payouts : this.earnings).load();
  }

  /** Where an earning came from: the booking, the order, or the earning it corrects. */
  protected source(e: Earning): string[] | null {
    if (e.reservationId) return ['/reservations', e.reservationId];
    if (e.orderId) return ['/orders', e.orderId];
    return null;
  }
}
