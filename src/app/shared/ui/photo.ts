import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { PhotoSizes } from '@core/models/partner';
import { Icon } from './icon';

/**
 * A photo of a product or an experience, filling its box. The browser takes the smallest of the
 * API's sizes that is sharp in `at`, the width of the photo on the page. Without sizes (a photo
 * sent before they existed, an order's line) the address alone is shown; without a photo, or when
 * it fails, an icon.
 */
@Component({
  selector: 'app-photo',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full w-full items-center justify-center bg-muted text-muted-foreground' },
  template: `
    @if (url() && !failed()) {
      <img
        [attr.loading]="first() ? null : 'lazy'"
        [attr.fetchpriority]="first() ? 'high' : null"
        decoding="async"
        [attr.sizes]="srcset() ? at() : null"
        [attr.srcset]="srcset()"
        [attr.width]="sizes()?.card?.width"
        [attr.height]="sizes()?.card?.height"
        [src]="sizes()?.card?.url ?? url()"
        [alt]="alt()"
        class="h-full w-full object-cover"
        (error)="failed.set(true)"
      />
    } @else {
      <app-icon name="image" [size]="icon()" />
    }
  `,
})
export class Photo {
  readonly url = input.required<string | null>();
  readonly sizes = input<PhotoSizes | null | undefined>(null);
  /** The width of the photo on the page, as an `<img sizes>`. */
  readonly at = input.required<string>();
  readonly alt = input('');
  /** The photo people wait for: loaded at once. */
  readonly first = input(false);
  readonly icon = input(24);

  /** Another address deserves another try. */
  protected readonly failed = linkedSignal({ source: this.url, computation: () => false });
  protected readonly srcset = computed(() => {
    const s = this.sizes();
    if (!s) return null;
    // A small photo is never enlarged: two sizes can then be the same file, listed once.
    const byWidth = new Map([s.card, s.page, s.full].map((p) => [p.width, p.url]));
    return [...byWidth].map(([width, url]) => `${url} ${width}w`).join(', ');
  });
}
