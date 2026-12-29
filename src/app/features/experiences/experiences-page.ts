import { ChangeDetectionStrategy, Component, OnInit, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Experience } from '@core/models/partner';
import { GuideService } from '@core/services/guide.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { Photo } from '@shared/ui/photo';
import { DurationPipe, MadPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { PagedList } from '@shared/utils/paged-list';
import { publishStatusClasses } from '@shared/utils/status-styles';

/** My experiences, drafts included, newest first. */
@Component({
  selector: 'app-experiences-page',
  imports: [RouterLink, TranslatePipe, Icon, Pager, Photo, DurationPipe, MadPipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="page-title">{{ 'EXPERIENCES.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'EXPERIENCES.SUBTITLE' | translate }}</p>
      </div>
      <a routerLink="/experiences/new" class="btn-primary"><app-icon name="plus" [size]="16" /> {{ 'EXPERIENCES.NEW' | translate }}</a>
    </div>

    <div class="mt-5 flex flex-wrap gap-2">
      @for (s of filters; track s) {
        <button type="button" class="chip" [class.chip-active]="filter() === s" (click)="setFilter(s)">{{ 'PUBLISH_FILTER.' + (s || 'ALL') | translate }}</button>
      }
    </div>

    <div class="mt-5">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="EXPERIENCES.EMPTY" />
      } @else {
        <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          @for (e of list.items(); track e.id) {
            <li>
              <a [routerLink]="['/experiences', e.id]" class="card flex h-full flex-col p-0 hover:border-primary">
                <div class="aspect-[4/3] overflow-hidden rounded-t-xl">
                  <app-photo [url]="e.coverUrl" [sizes]="e.coverSizes" at="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw" [first]="$first" [icon]="32" />
                </div>
                <div class="flex flex-1 flex-col gap-2 p-4">
                  <div class="flex items-start justify-between gap-2">
                    <p class="font-semibold">{{ e.title }}</p>
                    <app-badge [tone]="statusClasses(e.status)">{{ 'PUBLISH_STATUS.' + e.status | translate }}</app-badge>
                  </div>
                  <p class="text-xs text-muted-foreground">{{ 'EXPERIENCE_CATEGORY.' + e.category | translate }}@if (e.city) { · {{ e.city }} }</p>
                  <p class="mt-auto text-sm">
                    @if (e.pricePerPerson) { {{ e.pricePerPerson | mad }} · }
                    {{ e.durationMinutes | duration }}
                  </p>
                  @if (e.hiddenAt) {
                    <p class="text-xs font-semibold text-red-700">{{ 'LISTING.HIDDEN' | translate }}</p>
                  } @else if (e.publishProblems.length) {
                    <p class="text-xs text-amber-700">{{ 'PRODUCTS.NOT_READY' | translate }}</p>
                  } @else if (e.status === 'PUBLISHED' && !e.onMarketplace) {
                    <p class="text-xs text-amber-700">{{ 'EXPERIENCES.NOT_VISIBLE' | translate }}</p>
                  }
                </div>
              </a>
            </li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class ExperiencesPage implements OnInit {
  private readonly guides = inject(GuideService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  protected readonly filter = linkedSignal(() => this.status() ?? '');
  protected readonly filters = ['', 'DRAFT', 'PUBLISHED', 'UNPUBLISHED'];
  protected readonly statusClasses = publishStatusClasses;
  protected readonly list = new PagedList<Experience>((q) => this.guides.experiences(q), () => ({ status: this.filter() }), 12);

  ngOnInit(): void {
    this.list.load();
  }

  protected setFilter(s: string): void {
    this.filter.set(s);
    void this.router.navigate([], { queryParams: { status: s || null }, replaceUrl: true });
    this.list.load();
  }
}
