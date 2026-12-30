import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Departure } from '@core/models/departure';
import { DeparturesService } from '@core/services/departures.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { DayPipe, MadPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { PagedList } from '@shared/utils/paged-list';
import { departureStatusClasses } from '@shared/utils/status-styles';

/** My departures, the last to leave first. */
@Component({
  selector: 'app-departures-page',
  imports: [RouterLink, TranslatePipe, DayPipe, Icon, MadPipe, Pager, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="max-w-2xl">
        <h1 class="page-title">{{ 'DEPARTURES.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'DEPARTURES.SUBTITLE' | translate }}</p>
      </div>
      <a routerLink="/departures/new" class="btn-primary"><app-icon name="plus" [size]="16" /> {{ 'DEPARTURES.NEW' | translate }}</a>
    </div>
    <div class="mt-5">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="DEPARTURES.EMPTY" />
      } @else {
        <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          @for (d of list.items(); track d.id) {
            <li class="min-w-0">
              <a [routerLink]="['/departures', d.id]" class="card flex h-full flex-col gap-2 hover:border-primary">
                <div class="flex items-start justify-between gap-2">
                  <p dir="auto" class="min-w-0 break-words font-semibold">{{ d.title }}</p>
                  <app-badge [tone]="statusClasses(d.past ? '' : d.status)">{{ 'DEPARTURE_STATUS.' + (d.past && d.status !== 'CANCELLED' ? 'OVER' : d.status) | translate }}</app-badge>
                </div>
                <p class="text-sm">{{ d.startDate | day }}@if (d.endDate !== d.startDate) { – {{ d.endDate | day }} } · <bdi>{{ d.city }}</bdi></p>
                <p class="mt-auto text-sm">{{ 'DEPARTURES.PEOPLE' | translate: { count: d.peopleCount, min: d.minPeople, max: d.maxPeople } }}</p>
                <p class="text-sm text-muted-foreground">{{ d.pricePerPerson | mad }} {{ 'DEPARTURES.PER_PERSON' | translate }}</p>
              </a>
            </li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class DeparturesPage implements OnInit {
  private readonly departures = inject(DeparturesService);
  protected readonly statusClasses = departureStatusClasses;
  protected readonly list = new PagedList<Departure>((q) => this.departures.list(q), undefined, 12);

  ngOnInit(): void {
    this.list.load();
  }
}
