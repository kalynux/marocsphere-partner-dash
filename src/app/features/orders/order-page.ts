import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { ArtisanOrder } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { ProviderService } from '@core/services/provider.service';
import { Icon } from '@shared/ui/icon';
import { Photo } from '@shared/ui/photo';
import { DayPipe, LeftPipe, MadPipe, SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { fullName, numberOrNull } from '@shared/utils/format';
import { valueOf } from '@shared/utils/resource';
import { orderStatusClasses } from '@shared/utils/status-styles';
import { Message } from '@shared/utils/message';

/** One order: what to send, where, the parcel and its tracking. */
@Component({
  selector: 'app-order-page',
  imports: [FormsModule, RouterLink, TranslatePipe, SayPipe, Icon, Photo, DayPipe, LeftPipe, MadPipe, WhenPipe, ReasonDialog, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './order-page.html',
})
export class OrderPage {
  private readonly artisans = inject(ArtisanService);
  private readonly provider = inject(ProviderService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.artisans.order(params) });
  private readonly latest = linkedSignal<ArtisanOrder | null>(() => valueOf(this.res) ?? null);
  protected readonly o = computed(() => this.latest());
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly events = computed(() => [...(this.o()?.tracking?.events ?? [])].reverse());
  protected readonly net = computed(() => {
    const o = this.o();
    if (!o) return null;
    const gross = Math.max(0, o.itemsSubtotal - o.refundedAmount);
    return gross - Math.round((gross * (o.commissionPercent ?? 0)) / 100);
  });

  protected readonly statusClasses = orderStatusClasses;
  protected readonly fullName = fullName;
  protected readonly busy = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly customParcel = signal(false);
  protected readonly parcelErrors = signal<Record<string, Message>>({});
  protected readonly noPickup = signal(false);
  protected readonly cancelFailure = signal<Message>('');
  protected parcel = { weightGrams: null as number | null, lengthCm: null as number | null, widthCm: null as number | null, heightCm: null as number | null };

  protected country(code: string | null | undefined): string {
    if (!code) return '';
    try {
      return new Intl.DisplayNames([this.translate.getCurrentLang() || 'fr'], { type: 'region' }).of(code) ?? code;
    } catch {
      return code;
    }
  }

  protected ship(): void {
    const o = this.o();
    if (!o || this.busy()) return;
    const p = this.parcel;
    const parcel = this.customParcel()
      ? { weightGrams: numberOrNull(p.weightGrams) ?? 0, lengthCm: numberOrNull(p.lengthCm) ?? 0, widthCm: numberOrNull(p.widthCm) ?? 0, heightCm: numberOrNull(p.heightCm) ?? 0 }
      : null;
    this.busy.set(true);
    this.parcelErrors.set({});
    this.noPickup.set(false);
    this.artisans.ship(o.id, parcel).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.latest.set(updated);
        this.toasts.success('ORDER.SHIPPED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.parcelErrors.set(fieldErrors(e));
        const code = ApiError.from(e).code;
        if (code === 'ORDER_NO_PICKUP_ADDRESS') this.noPickup.set(true);
        if (code === 'ORDER_INVALID_STATUS' || code === 'CONFLICT') this.res.reload();
        this.toasts.error(errorKey(e, { ORDER_NO_PICKUP_ADDRESS: 'ORDER.ERROR_NO_PICKUP', ORDER_INVALID_STATUS: 'ORDER.ERROR_STATUS' }));
      },
    });
  }

  /** The label, or the commercial invoice of a parcel sent abroad: a PDF opened in a new tab to print, never kept. */
  protected print(paper: 'label' | 'commercial-invoice'): void {
    const o = this.o();
    if (!o) return;
    const tab = window.open('', '_blank');
    this.artisans.paper(o.id, paper).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        if (tab) tab.location.href = url;
        else window.location.assign(url);
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: (e: unknown) => {
        tab?.close();
        this.toasts.error(errorKey(e, { NOT_FOUND: 'ORDER.ERROR_NO_PAPER' }));
      },
    });
  }

  protected cancel(reason: string): void {
    const o = this.o();
    if (!o || this.busy()) return;
    this.busy.set(true);
    this.cancelFailure.set('');
    this.artisans.cancelOrder(o.id, reason).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.cancelling.set(false);
        this.latest.set(updated);
        this.toasts.success('ORDER.CANCELLED');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const { code } = ApiError.from(e);
        // Worth another try: the window stays, with the reason typed.
        if (code !== 'ORDER_INVALID_STATUS' && code !== 'NOT_FOUND') this.cancelFailure.set(errorKey(e));
        else {
          this.cancelling.set(false);
          this.toasts.error(errorKey(e, { ORDER_INVALID_STATUS: 'ORDER.ERROR_STATUS' }));
        }
        if (code === 'ORDER_INVALID_STATUS' || code === 'NOT_FOUND' || code === 'CONFLICT') this.res.reload();
      },
    });
  }

  protected write(): void {
    const client = this.o()?.client;
    if (!client) return;
    this.provider.openWith(client.id).subscribe({
      next: (c) => this.router.navigate(['/messages'], { queryParams: { conversation: c.id } }),
      error: (e: unknown) => this.toasts.error(errorKey(e, { MESSAGING_NOT_ALLOWED: 'MESSAGES.ERROR_NOT_ALLOWED' })),
    });
  }
}
