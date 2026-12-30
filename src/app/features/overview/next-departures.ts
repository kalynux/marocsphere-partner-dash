import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { DeparturesService } from '@core/services/departures.service';
import { Icon } from '@shared/ui/icon';
import { DayPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { valueOf } from '@shared/utils/resource';
import { departureStatusClasses } from '@shared/utils/status-styles';
import { environment } from '@env/environment';

const SHOWN = 5;

/** The group departures to come: a guide's own, or those an artisan receives in their workshop (nothing without one). */
@Component({
  selector: 'app-next-departures',
  imports: [RouterLink, TranslatePipe, DayPipe, Icon, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @if (res.error()) { <app-state kind="error" message="OVERVIEW.ERROR" (retry)="res.reload()" /> }
    @else if (coming(); as list) {
      @if (list.length || !receives()) {
        <section class="card" aria-labelledby="next-departures">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 id="next-departures" class="section-title">{{ (receives() ? 'OVERVIEW.RECEIVED_DEPARTURES' : 'OVERVIEW.NEXT_DEPARTURES') | translate }}</h2>
            @if (!receives()) { <a routerLink="/departures" class="text-sm font-semibold text-primary hover:underline">{{ 'COMMON.SEE_ALL' | translate }}</a> }
          </div>
          <ul class="mt-3 divide-y divide-border">
            @for (d of list.slice(0, shown); track d.id) {
              <li>
                <a [href]="siteUrl + '/departures/' + d.id" target="_blank" rel="noopener" (click)="open($event, d.id)" class="grid gap-2 py-3 hover:text-primary sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center sm:gap-5">
                  <span class="min-w-0">
                    <span dir="auto" class="block break-words text-sm font-semibold">{{ d.title }}</span>
                    <span class="block text-xs text-muted-foreground">{{ d.startDate | day }} · <bdi>{{ d.startTime }}</bdi> · <bdi>{{ receives() ? d.meetingPoint : d.city }}</bdi></span>
                    <span class="mt-1.5 flex flex-wrap gap-1.5">
                      <app-badge [tone]="statusClasses(d.status)">{{ 'DEPARTURE_STATUS.' + d.status | translate }}</app-badge>
                      @if (d.paused) { <app-badge tone="bg-red-50 text-red-800">{{ 'OVERVIEW.PAUSED' | translate }}</app-badge> }
                    </span>
                  </span>
                  <span class="text-xs text-foreground">
                    <span class="font-semibold">{{ 'DEPARTURES.PEOPLE' | translate: { count: d.peopleCount, min: d.minPeople, max: d.maxPeople } }}</span>
                    <span class="mt-1 block h-2 overflow-hidden rounded-full bg-muted"><span class="block h-full rounded-full" [class]="d.peopleCount >= d.minPeople ? 'bg-green-600' : 'bg-amber-500'" [style.width.%]="(100 * d.peopleCount) / d.maxPeople"></span></span>
                    @if (d.status === 'OPEN' && d.peopleCount < d.minPeople) { <span class="mt-1 block text-muted-foreground">{{ 'OVERVIEW.MISSING' | translate: { count: d.minPeople - d.peopleCount, date: (d.decideBy | day) } }}</span> }
                  </span>
                </a>
              </li>
            } @empty { <li class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-muted-foreground">{{ 'OVERVIEW.NO_DEPARTURE' | translate }} <a routerLink="/departures/new" class="btn-secondary"><app-icon name="plus" [size]="16" /> {{ 'DEPARTURES.NEW' | translate }}</a></li> }
          </ul>
        </section>
      }
    }
  `,
})
export class NextDepartures {
  /** An artisan's: they receive, they open none. */
  readonly receives = input.required<boolean>();
  private readonly router = inject(Router);
  private readonly departures = inject(DeparturesService);
  protected readonly siteUrl = environment.siteUrl;
  protected readonly shown = SHOWN;
  protected readonly statusClasses = departureStatusClasses;
  protected readonly res = rxResource({
    params: () => ({ receives: this.receives() }),
    stream: ({ params }) => (params.receives ? this.departures.received() : this.departures.list({ limit: 50 }).pipe(map((page) => page.items))),
  });
  /** A guide opens their own page of it; an artisan has none and reads that of the site. */
  protected open(event: Event, id: string): void {
    if (this.receives()) return;
    event.preventDefault();
    void this.router.navigate(['/departures', id]);
  }

  protected readonly coming = computed(() =>
    valueOf(this.res)?.filter((d) => !d.past && d.status !== 'CANCELLED').sort((a, b) => a.startDate.localeCompare(b.startDate)),
  );
}
