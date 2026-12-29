import { ChangeDetectionStrategy, Component, OnInit, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ArtisanOrder } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { Pager } from '@shared/ui/pager';
import { LeftPipe, MadPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { fullName } from '@shared/utils/format';
import { PagedList } from '@shared/utils/paged-list';
import { orderStatusClasses } from '@shared/utils/status-styles';

/** My paid orders. "To ship" lists the nearest deadline first. */
@Component({
  selector: 'app-orders-page',
  imports: [RouterLink, TranslatePipe, Pager, LeftPipe, MadPipe, WhenPipe, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'ORDERS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'ORDERS.SUBTITLE' | translate }}</p>

    <div class="mt-5 flex flex-wrap gap-2">
      @for (s of filters; track s) {
        <button type="button" class="chip" [class.chip-active]="filter() === s" (click)="setFilter(s)">{{ (s ? 'ORDER_STATUS.' + s : 'ORDERS.ALL') | translate }}</button>
      }
    </div>

    <div class="mt-5">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="ORDERS.EMPTY" />
      } @else {
        <div class="table-card">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'ORDERS.COL_REFERENCE' | translate }}</th>
                <th>{{ 'ORDERS.COL_CLIENT' | translate }}</th>
                <th>{{ 'ORDERS.COL_ITEMS' | translate }}</th>
                <th>{{ 'ORDERS.COL_DEADLINE' | translate }}</th>
                <th>{{ 'ORDERS.COL_STATUS' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (o of list.items(); track o.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/orders', o.id]">
                  <td class="cell-title">
                    <a [routerLink]="['/orders', o.id]" class="font-semibold hover:text-primary">{{ o.reference }}</a>
                    <p class="text-xs text-muted-foreground">{{ o.paidAt | when }}</p>
                  </td>
                  <td [attr.data-label]="'ORDERS.COL_CLIENT' | translate">{{ fullName(o.client?.firstName, o.client?.lastName) || ('COMMON.CLOSED_ACCOUNT' | translate) }}</td>
                  <td [attr.data-label]="'ORDERS.COL_ITEMS' | translate">
                    {{ 'ORDERS.ITEM_COUNT' | translate: { count: o.items.length } }}
                    <p class="text-xs text-muted-foreground">{{ o.itemsSubtotal | mad }}</p>
                  </td>
                  <td class="whitespace-nowrap" [attr.data-label]="'ORDERS.COL_DEADLINE' | translate">
                    @if (o.status === 'TO_SHIP') {
                      {{ o.shipBy | when }}
                      <p class="text-xs font-semibold text-amber-700">{{ o.shipBy | left }}</p>
                    }
                  </td>
                  <td class="cell-status"><app-badge [tone]="statusClasses(o.status)">{{ 'ORDER_STATUS.' + o.status | translate }}</app-badge></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class OrdersPage implements OnInit {
  private readonly artisans = inject(ArtisanService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  protected readonly filter = linkedSignal(() => this.status() ?? '');
  protected readonly filters = ['', 'TO_SHIP', 'SHIPPED', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED', 'CANCELLED'];
  protected readonly statusClasses = orderStatusClasses;
  protected readonly fullName = fullName;
  protected readonly list = new PagedList<ArtisanOrder>((q) => this.artisans.orders(q), () => ({ status: this.filter() }));

  ngOnInit(): void {
    this.list.load();
  }

  protected setFilter(s: string): void {
    this.filter.set(s);
    void this.router.navigate([], { queryParams: { status: s || null }, replaceUrl: true });
    this.list.load();
  }
}
