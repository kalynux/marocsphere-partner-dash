import { ChangeDetectionStrategy, Component, OnInit, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Product } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { Photo } from '@shared/ui/photo';
import { MadPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { PagedList } from '@shared/utils/paged-list';
import { publishStatusClasses } from '@shared/utils/status-styles';

/** My products, drafts included, newest first. */
@Component({
  selector: 'app-products-page',
  imports: [RouterLink, TranslatePipe, Icon, Pager, Photo, MadPipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="page-title">{{ 'PRODUCTS.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'PRODUCTS.SUBTITLE' | translate }}</p>
      </div>
      <a routerLink="/products/new" class="btn-primary"><app-icon name="plus" [size]="16" /> {{ 'PRODUCTS.NEW' | translate }}</a>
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
        <app-state kind="empty" message="PRODUCTS.EMPTY" />
      } @else {
        <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          @for (p of list.items(); track p.id) {
            <li>
              <a [routerLink]="['/products', p.id]" class="card flex h-full flex-col p-0 hover:border-primary">
                <div class="aspect-[4/3] overflow-hidden rounded-t-xl">
                  <app-photo [url]="p.coverUrl" [sizes]="p.coverSizes" at="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw" [first]="$first" [icon]="32" />
                </div>
                <div class="flex flex-1 flex-col gap-2 p-4">
                  <div class="flex items-start justify-between gap-2">
                    <p class="font-semibold">{{ p.name }}</p>
                    <app-badge [tone]="statusClasses(p.status)">{{ 'PUBLISH_STATUS.' + p.status | translate }}</app-badge>
                  </div>
                  <p class="text-xs text-muted-foreground">{{ 'CATEGORY.' + p.category | translate }}</p>
                  <div class="mt-auto flex flex-wrap gap-2 text-xs">
                    @if (p.sale?.enabled) {
                      <span class="rounded bg-muted px-2 py-1">{{ 'PRODUCTS.SALE' | translate }} · {{ p.sale!.price | mad }} · {{ 'PRODUCTS.STOCK' | translate: { count: p.sale!.stock } }}</span>
                    }
                    @if (p.workshop?.enabled) {
                      <span class="rounded bg-muted px-2 py-1">{{ 'PRODUCTS.WORKSHOP' | translate }} · {{ p.workshop!.pricePerPerson | mad }}</span>
                    }
                  </div>
                  @if (p.hiddenAt) {
                    <p class="text-xs font-semibold text-red-700">{{ 'LISTING.HIDDEN' | translate }}</p>
                  }
                  @if (p.publishProblems.length) {
                    <p class="text-xs text-amber-700">{{ (p.status === 'PUBLISHED' ? 'LISTING.NOT_SOLD_ABROAD' : 'PRODUCTS.NOT_READY') | translate }}</p>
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
export class ProductsPage implements OnInit {
  private readonly artisans = inject(ArtisanService);
  private readonly router = inject(Router);

  readonly status = input<string>();
  protected readonly filter = linkedSignal(() => this.status() ?? '');
  protected readonly filters = ['', 'DRAFT', 'PUBLISHED', 'UNPUBLISHED'];
  protected readonly statusClasses = publishStatusClasses;
  protected readonly list = new PagedList<Product>((q) => this.artisans.products(q), () => ({ status: this.filter() }), 12);

  ngOnInit(): void {
    this.list.load();
  }

  protected setFilter(s: string): void {
    this.filter.set(s);
    void this.router.navigate([], { queryParams: { status: s || null }, replaceUrl: true });
    this.list.load();
  }
}
