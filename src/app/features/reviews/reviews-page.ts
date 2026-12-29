import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { Session } from '@core/auth/session';
import { ProviderReview } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { GuideService } from '@core/services/guide.service';
import { ProviderService } from '@core/services/provider.service';
import { Pager } from '@shared/ui/pager';
import { DayPipe, NumPipe } from '@shared/ui/pipes';
import { ReportDialog } from '@shared/ui/report-dialog';
import { StateView } from '@shared/ui/state';
import { PagedList } from '@shared/utils/paged-list';
import { valueOf } from '@shared/utils/resource';

/** What clients wrote about me after a completed booking or a delivered order (visible ones only). */
@Component({
  selector: 'app-reviews-page',
  imports: [TranslatePipe, Pager, DayPipe, NumPipe, StateView, ReportDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'REVIEWS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'REVIEWS.SUBTITLE' | translate }}</p>

    @if (rating(); as r) {
      <div class="card mt-5 flex items-center gap-4">
        <p class="text-4xl font-bold">{{ r.count ? (r.average | num: 1) : '–' }}</p>
        <div>
          <p class="text-lg tracking-wider text-accent" aria-hidden="true">{{ stars(r.average) }}</p>
          <p class="text-sm text-muted-foreground">{{ 'OVERVIEW.REVIEW_COUNT' | translate: { count: r.count } }}</p>
        </div>
      </div>
    }

    <div class="mt-5 flex flex-wrap gap-2">
      @for (s of sorts; track s) {
        <button type="button" class="chip" [class.chip-active]="sort() === s" (click)="setSort(s)">{{ 'REVIEWS.SORT_' + s.toUpperCase() | translate }}</button>
      }
    </div>

    <div class="mt-5">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="REVIEWS.EMPTY" />
      } @else {
        <ul class="space-y-3">
          @for (r of list.items(); track r.id) {
            <li class="card">
              <div class="flex items-center justify-between gap-3">
                <p class="text-sm font-semibold">{{ r.authorName || ('REVIEWS.FORMER_CLIENT' | translate) }}</p>
                <p class="text-xs text-muted-foreground">{{ r.createdAt | day }}</p>
              </div>
              <p class="mt-1 tracking-wider text-accent" [attr.aria-label]="'REVIEWS.RATING' | translate: { rating: r.rating }">{{ stars(r.rating) }}</p>
              @if (r.comment) {
                <p class="mt-2 whitespace-pre-line text-sm">{{ r.comment }}</p>
              }
              <div class="mt-2 text-end">
                <button type="button" class="text-xs text-muted-foreground underline hover:text-foreground" (click)="reporting.set(r.id)">{{ 'REPORT.ACTION' | translate }}</button>
              </div>
            </li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
    @if (reporting(); as id) {
      <app-report-dialog itemType="REVIEW" [itemId]="id" (closed)="reporting.set(null)" />
    }
  `,
})
export class ReviewsPage implements OnInit {
  private readonly provider = inject(ProviderService);
  private readonly session = inject(Session);
  private readonly artisans = inject(ArtisanService);
  private readonly guides = inject(GuideService);

  protected readonly sorts = ['newest', 'rating_desc', 'rating_asc'];
  protected readonly sort = signal('newest');
  protected readonly reporting = signal<string | null>(null);
  protected readonly list = new PagedList<ProviderReview>((q) => this.provider.reviews(q), () => ({ sort: this.sort() }));

  private readonly profile = rxResource({
    stream: (): Observable<{ ratingAverage: number; ratingCount: number } | null> =>
      this.session.role() === 'GUIDE' ? this.guides.me() : this.session.role() === 'ARTISAN' ? this.artisans.me() : of(null),
  });
  protected readonly rating = computed(() => {
    const p = valueOf(this.profile);
    return p ? { average: p.ratingAverage, count: p.ratingCount } : null;
  });

  ngOnInit(): void {
    this.list.load();
  }

  protected setSort(s: string): void {
    this.sort.set(s);
    this.list.load();
  }

  protected stars(rating: number): string {
    const full = Math.round(rating);
    return '★'.repeat(full) + '☆'.repeat(Math.max(0, 5 - full));
  }
}
