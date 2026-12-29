import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '@core/auth/session';
import { BOOKING_STATUSES, ProviderReservation } from '@core/models/partner';
import { ProviderService } from '@core/services/provider.service';
import { Pager } from '@shared/ui/pager';
import { LeftPipe, MadPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { fullName } from '@shared/utils/format';
import { PagedList } from '@shared/utils/paged-list';
import { bookingStatusClasses } from '@shared/utils/status-styles';

/** The bookings of my workshops, experiences and private tour, with filters kept in the URL. */
@Component({
  selector: 'app-reservations-page',
  imports: [RouterLink, TranslatePipe, Pager, LeftPipe, MadPipe, WhenPipe, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reservations-page.html',
})
export class ReservationsPage implements OnInit {
  private readonly provider = inject(ProviderService);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);

  readonly status = input<string>();
  readonly type = input<string>();
  readonly sort = input<string>();

  protected readonly statusFilter = linkedSignal(() => this.status() ?? '');
  protected readonly typeFilter = linkedSignal(() => this.type() ?? '');
  protected readonly sortOrder = linkedSignal(() => this.sort() ?? (this.status() === 'CONFIRMED' || this.status() === 'AWAITING_CONFIRMATION' ? 'start_asc' : 'newest'));

  protected readonly statuses = BOOKING_STATUSES;
  protected readonly isGuide = computed(() => this.session.role() === 'GUIDE');
  protected readonly statusClasses = bookingStatusClasses;
  protected readonly fullName = fullName;

  protected readonly list = new PagedList<ProviderReservation>(
    (q) => this.provider.reservations(q),
    () => ({ status: this.statusFilter(), offeringType: this.typeFilter(), sort: this.sortOrder() }),
  );

  ngOnInit(): void {
    this.list.load();
  }

  protected setFilter(which: 'status' | 'type' | 'sort', value: string): void {
    if (which === 'status') this.statusFilter.set(value);
    if (which === 'type') this.typeFilter.set(value);
    if (which === 'sort') this.sortOrder.set(value);
    void this.router.navigate([], {
      queryParams: { status: this.statusFilter() || null, type: this.typeFilter() || null, sort: this.sortOrder() === 'newest' ? null : this.sortOrder() },
      replaceUrl: true,
    });
    this.list.load();
  }
}
