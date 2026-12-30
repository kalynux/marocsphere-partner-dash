import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Session } from '@core/auth/session';
import { ProviderReservation } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { GuideService } from '@core/services/guide.service';
import { ProviderService } from '@core/services/provider.service';
import { Icon } from '@shared/ui/icon';
import { MadPipe, NumPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { valueOf } from '@shared/utils/resource';
import { bookingStatusClasses } from '@shared/utils/status-styles';
import { fullName } from '@shared/utils/format';
import { NextDepartures } from './next-departures';

/**
 * The first page: what needs doing now (bookings to answer, orders to ship), the departures and what else is coming,
 * and the money. Every figure comes from the API; there is no chart of made-up numbers.
 */
@Component({
  selector: 'app-overview-page',
  imports: [RouterLink, TranslatePipe, Icon, MadPipe, NumPipe, WhenPipe, NextDepartures, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './overview-page.html',
})
export class OverviewPage {
  protected readonly session = inject(Session);
  private readonly provider = inject(ProviderService);
  private readonly artisans = inject(ArtisanService);
  private readonly guides = inject(GuideService);

  protected readonly isArtisan = computed(() => this.session.role() === 'ARTISAN');
  protected readonly statusClasses = bookingStatusClasses;
  protected readonly fullName = fullName;

  private readonly toAnswerRes = rxResource({
    stream: () => this.provider.reservations({ status: 'AWAITING_CONFIRMATION', sort: 'start_asc', limit: 5 }),
  });
  private readonly upcomingRes = rxResource({
    stream: () => this.provider.reservations({ status: 'CONFIRMED', sort: 'start_asc', limit: 5 }),
  });
  private readonly summaryRes = rxResource({ stream: () => this.provider.summary() });
  private readonly accountRes = rxResource({ stream: () => this.provider.payoutAccount() });
  private readonly toShipRes = rxResource({
    params: () => this.isArtisan(),
    stream: ({ params }) => (params ? this.artisans.orders({ status: 'TO_SHIP', limit: 5 }) : of(null)),
  });
  private readonly artisanRes = rxResource({
    params: () => this.isArtisan(),
    stream: ({ params }) => (params ? this.artisans.me() : of(null)),
  });
  private readonly guideRes = rxResource({
    params: () => !this.isArtisan(),
    stream: ({ params }) => (params ? this.guides.me() : of(null)),
  });

  private readonly all = [this.toAnswerRes, this.upcomingRes, this.summaryRes, this.accountRes, this.toShipRes, this.artisanRes, this.guideRes];
  /** Something could not be read: said once, with one retry for all that failed. */
  protected readonly failed = computed(() => this.all.some((r) => r.error()));
  protected readonly toAnswer = computed(() => valueOf(this.toAnswerRes));
  protected readonly upcoming = computed(() => valueOf(this.upcomingRes));
  protected readonly toShip = computed(() => valueOf(this.toShipRes) ?? null);
  protected readonly mad = computed(() => valueOf(this.summaryRes)?.find((s) => s.currency === 'MAD') ?? null);
  protected readonly artisan = computed(() => valueOf(this.artisanRes) ?? null);
  protected readonly guide = computed(() => valueOf(this.guideRes) ?? null);
  protected readonly rating = computed(() => {
    const p = this.artisan() ?? this.guide();
    return p ? { average: p.ratingAverage, count: p.ratingCount } : null;
  });

  protected retry(): void {
    for (const r of this.all) if (r.error()) r.reload();
  }

  /** Confirmed and over: I still have to say whether it took place. */
  protected over(r: ProviderReservation): boolean {
    return new Date(r.endAt).getTime() <= Date.now();
  }

  /** Things to set up before partners can work: shown at the top until done. */
  protected readonly setup = computed(() => {
    const tasks: { key: string; link: string }[] = [];
    const g = this.guide();
    if (g && g.certificationStatus === 'PENDING') tasks.push({ key: 'OVERVIEW.SETUP_CERTIFICATION_PENDING', link: '/profile' });
    if (g && g.certificationStatus === 'REJECTED') tasks.push({ key: 'OVERVIEW.SETUP_CERTIFICATION_REJECTED', link: '/profile' });
    if (g && g.certificationStatus === 'CERTIFIED' && !g.available) tasks.push({ key: 'OVERVIEW.SETUP_AVAILABLE', link: '/profile' });
    const a = this.artisan();
    if (a && !a.pickupAddress) tasks.push({ key: 'OVERVIEW.SETUP_PICKUP', link: '/profile' });
    if (this.accountRes.hasValue() && this.accountRes.value() === null) tasks.push({ key: 'OVERVIEW.SETUP_PAYOUT_ACCOUNT', link: '/payout-account' });
    return tasks;
  });
}
