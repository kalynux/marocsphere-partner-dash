import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { BADGES } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { StateView } from '@shared/ui/state';
import { valueOf } from '@shared/utils/resource';

/** My sustainability totals over every assessed product, drafts included (computed on each call). */
@Component({
  selector: 'app-sustainability-page',
  imports: [RouterLink, TranslatePipe, DecimalPipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'SUSTAINABILITY.PAGE_TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'SUSTAINABILITY.PAGE_SUBTITLE' | translate }}</p>

    @if (d(); as d) {
      @if (d.summary.productsAssessed === 0) {
        <div class="card mt-6 text-center text-sm text-muted-foreground">
          {{ 'SUSTAINABILITY.NONE_ASSESSED' | translate: { total: d.totalProducts } }}
          <div class="mt-3"><a routerLink="/products" class="btn-primary">{{ 'NAV.PRODUCTS' | translate }}</a></div>
        </div>
      } @else {
        <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="card">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{{ 'SUSTAINABILITY.AVERAGE' | translate }}</p>
            <p class="mt-2 text-3xl font-bold text-secondary">{{ d.summary.averageScore | number: '1.0-1' }}<span class="text-base text-muted-foreground">/100</span></p>
            <p class="mt-1 text-sm">{{ 'BADGE.' + d.summary.overallBadge | translate }}</p>
          </div>
          <div class="card">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{{ 'SUSTAINABILITY.ASSESSED' | translate }}</p>
            <p class="mt-2 text-3xl font-bold">{{ d.summary.productsAssessed }}<span class="text-base text-muted-foreground">/{{ d.totalProducts }}</span></p>
            <p class="mt-1 text-sm">{{ 'SUSTAINABILITY.ECO_FRIENDLY' | translate: { count: d.summary.ecoFriendlyProducts } }}</p>
          </div>
          <div class="card">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{{ 'SUSTAINABILITY.CARBON_SAVED' | translate }}</p>
            <p class="mt-2 text-3xl font-bold">{{ d.summary.totalCarbonSavedKg | number: '1.0-1' }} <span class="text-base">kg</span></p>
            <p class="mt-1 text-sm">{{ 'SUSTAINABILITY.AVG_CO2' | translate: { kg: (d.summary.avgCo2PerProduct | number: '1.0-1') } }}</p>
          </div>
          <div class="card">
            <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{{ 'SUSTAINABILITY.WATER_SAVED' | translate }}</p>
            <p class="mt-2 text-3xl font-bold">{{ d.summary.totalWaterSavedLiters | number: '1.0-0' }} <span class="text-base">L</span></p>
          </div>
        </div>

        <div class="mt-6 grid gap-6 lg:grid-cols-2">
          <section class="card">
            <h2 class="section-title">{{ 'SUSTAINABILITY.PRACTICES' | translate }}</h2>
            <dl class="mt-4 space-y-3 text-sm">
              @for (row of practices(); track row.key) {
                <div>
                  <div class="flex justify-between"><dt>{{ row.key | translate }}</dt><dd class="font-semibold">{{ row.value }} %</dd></div>
                  <div class="mt-1 h-2 rounded-full bg-muted"><div class="h-2 rounded-full bg-secondary" [style.width.%]="row.value"></div></div>
                </div>
              }
              <div class="flex justify-between border-t border-border pt-3"><dt>{{ 'SUSTAINABILITY.ECO_INNOVATION' | translate }}</dt><dd class="font-semibold">{{ d.summary.ecoInnovationCount }}</dd></div>
            </dl>
          </section>
          <section class="card">
            <h2 class="section-title">{{ 'SUSTAINABILITY.BY_BADGE' | translate }}</h2>
            <ul class="mt-4 space-y-2 text-sm">
              @for (b of badges; track b) {
                <li class="flex justify-between"><span>{{ 'BADGE.' + b | translate }}</span><span class="font-semibold">{{ d.badgeCounts[b] ?? 0 }}</span></li>
              }
            </ul>
            <p class="hint mt-4">{{ 'SUSTAINABILITY.BASELINE' | translate }}</p>
          </section>
        </div>
      }
    } @else if (res.error()) {
      <app-state kind="error" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class SustainabilityPage {
  private readonly artisans = inject(ArtisanService);
  protected readonly res = rxResource({ stream: () => this.artisans.dashboard() });
  protected readonly d = computed(() => valueOf(this.res) ?? null);
  protected readonly badges = BADGES;
  protected readonly practices = computed(() => {
    const s = this.d()?.summary;
    if (!s) return [];
    return [
      { key: 'SUSTAINABILITY.LOCAL_MATERIAL', value: s.localMaterialPercent },
      { key: 'SUSTAINABILITY.RECYCLED_MATERIAL', value: s.recycledMaterialPercent },
      { key: 'SUSTAINABILITY.RENEWABLE_ENERGY', value: s.renewableEnergyPercent },
    ];
  });
}
