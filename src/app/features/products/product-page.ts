import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Api } from '@core/api/api';
import { ApiError } from '@core/api/api-error';
import { Availability, ImageRef, Product, Sustainability } from '@core/models/partner';
import { ArtisanService, imageRoutes } from '@core/services/artisan.service';
import { AvailabilityEditor } from '@shared/ui/availability-editor';
import { Icon } from '@shared/ui/icon';
import { ImageManager } from '@shared/ui/image-manager';
import { ListingNotices } from '@shared/ui/listing-notices';
import { Photo } from '@shared/ui/photo';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { valueOf } from '@shared/utils/resource';
import { publishStatusClasses } from '@shared/utils/status-styles';
import { environment } from '@env/environment';
import { ProductForm } from './product-form';
import { SustainabilityFormView } from './sustainability-form';

type Tab = 'details' | 'images' | 'availability' | 'sustainability';
const TABS: Tab[] = ['details', 'images', 'availability', 'sustainability'];

/** One product (`/products/new` creates one): details, photos, workshop times, sustainability. */
@Component({
  selector: 'app-product-page',
  imports: [RouterLink, TranslatePipe, AvailabilityEditor, Icon, ImageManager, ListingNotices, Photo, ProductForm, ReasonDialog, StateView, StatusBadge, SustainabilityFormView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-page.html',
})
export class ProductPage {
  private readonly artisans = inject(ArtisanService);
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();
  readonly tab = input<string>();

  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly res = rxResource({
    params: () => (this.isNew() ? null : this.id()),
    stream: ({ params }) => (params ? this.artisans.product(params) : of(null)),
  });
  /** The product as the last call answered it (a save, a publish), else as loaded. */
  private readonly latest = linkedSignal<Product | null>(() => valueOf(this.res) ?? null);
  protected readonly product = computed(() => this.latest());
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });

  protected readonly tabs = TABS;
  protected readonly active = linkedSignal<Tab>(() => (TABS.includes(this.tab() as Tab) ? (this.tab() as Tab) : 'details'));
  protected readonly statusClasses = publishStatusClasses;
  protected readonly busy = signal(false);
  protected readonly confirmDelete = signal(false);
  /** What the last "Publish" was refused with. */
  protected readonly refused = signal<ApiError | null>(null);
  protected readonly images = computed(() => imageRoutes(this.api, `/artisan/products/${this.id()}`));
  protected readonly loadAvailability = () => this.artisans.availability(this.id());
  protected readonly saveAvailability = (a: Availability) => this.artisans.saveAvailability(this.id(), a);
  protected readonly publicUrl = computed(() => `${environment.siteUrl}/products/${this.id()}`);

  protected setTab(t: Tab): void {
    this.active.set(t);
    void this.router.navigate([], { queryParams: { tab: t === 'details' ? null : t }, replaceUrl: true });
  }

  protected saved(p: Product): void {
    if (this.isNew()) {
      void this.router.navigate(['/products', p.id], { queryParams: { tab: 'images' }, replaceUrl: true });
      return;
    }
    this.latest.set(p);
  }

  protected imagesChanged(list: ImageRef[]): void {
    const p = this.latest();
    const cover = list.find((i) => i.cover);
    if (p) this.latest.set({ ...p, images: list, coverUrl: cover?.url ?? null, coverSizes: cover?.sizes ?? null });
  }

  protected sustainabilitySaved(s: Sustainability): void {
    const p = this.latest();
    if (p) this.latest.set({ ...p, sustainability: s });
  }

  protected publish(publish: boolean): void {
    const p = this.product();
    if (!p || this.busy()) return;
    this.busy.set(true);
    this.refused.set(null);
    this.artisans.publish(p.id, publish).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.latest.set(updated);
        this.toasts.success(publish ? 'PRODUCT.PUBLISHED' : 'PRODUCT.UNPUBLISHED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.refused.set(ApiError.from(e));
        // Hidden since this page was opened: the reason is in the product.
        if (this.refused()?.code === 'PRODUCT_HIDDEN') this.res.reload();
        this.toasts.error(errorKey(e, { PRODUCT_NOT_PUBLISHABLE: 'PRODUCT.ERROR_NOT_PUBLISHABLE', PRODUCT_HIDDEN: 'LISTING.ERROR_HIDDEN' }));
      },
    });
  }

  protected remove(): void {
    const p = this.product();
    if (!p || this.busy()) return;
    this.busy.set(true);
    this.artisans.remove(p.id).subscribe({
      next: () => {
        this.toasts.success('PRODUCT.DELETED');
        void this.router.navigate(['/products']);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.confirmDelete.set(false);
        this.toasts.error(errorKey(e));
      },
    });
  }
}
