import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Availability, PrivateTour } from '@core/models/partner';
import { GuideService } from '@core/services/guide.service';
import { AvailabilityEditor } from '@shared/ui/availability-editor';
import { ResendVerification } from '@shared/ui/resend-verification';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { fromCentimes, numberOrNull, toCentimes } from '@shared/utils/format';
import { SayPipe } from '@shared/ui/pipes';
import { Message } from '@shared/utils/message';

/** The private tour: the guide's own offer, booked by the hour, and its weekly times. */
@Component({
  selector: 'app-private-tour-page',
  imports: [FormsModule, TranslatePipe, SayPipe, AvailabilityEditor, ResendVerification, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'PRIVATE_TOUR.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'PRIVATE_TOUR.SUBTITLE' | translate }}</p>

    @if (state() === 'loading') {
      <app-state kind="loading" />
    } @else if (state() === 'error') {
      <app-state kind="error" (retry)="load()" />
    } @else {
      <form class="card mt-6 space-y-4" (ngSubmit)="save()">
        <label class="flex items-center gap-3">
          <input type="checkbox" name="enabled" class="h-4 w-4 accent-primary" [(ngModel)]="form.enabled" />
          <span>
            <span class="section-title block">{{ 'PRIVATE_TOUR.ENABLED' | translate }}</span>
            <span class="hint block">{{ 'PRIVATE_TOUR.ENABLED_HINT' | translate }}</span>
          </span>
        </label>
        <div class="grid gap-4 sm:grid-cols-4">
          <div>
            <label class="label" for="price">{{ 'PRIVATE_TOUR.PRICE_PER_HOUR' | translate }}</label>
            <input id="price" name="price" class="input" inputmode="decimal" [(ngModel)]="form.price" />
            @if (err('pricePerHour')) { <p class="field-error">{{ err('pricePerHour') | say }}</p> }
          </div>
          <div>
            <label class="label" for="min">{{ 'PRIVATE_TOUR.MIN_HOURS' | translate }}</label>
            <input id="min" name="min" type="number" min="1" max="12" class="input" [(ngModel)]="form.minHours" />
            @if (err('minHours')) { <p class="field-error">{{ err('minHours') | say }}</p> }
          </div>
          <div>
            <label class="label" for="max">{{ 'PRIVATE_TOUR.MAX_HOURS' | translate }}</label>
            <input id="max" name="max" type="number" min="1" max="12" class="input" [(ngModel)]="form.maxHours" />
            @if (err('maxHours')) { <p class="field-error">{{ err('maxHours') | say }}</p> }
          </div>
          <div>
            <label class="label" for="notice">{{ 'PRODUCT.MIN_NOTICE' | translate }}</label>
            <input id="notice" name="notice" type="number" min="0" max="168" class="input" [(ngModel)]="form.minNoticeHours" />
            @if (err('minNoticeHours')) { <p class="field-error">{{ err('minNoticeHours') | say }}</p> }
          </div>
        </div>
        @if (unconfirmed()) {
          <div class="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
            <p class="font-semibold">{{ 'EMAIL_VERIFICATION.REFUSED' | translate }}</p>
            <app-resend-verification />
          </div>
        }
        <div class="flex justify-end">
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ (saving() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}</button>
        </div>
      </form>

      <section class="card mt-6">
        <h2 class="section-title mb-3">{{ 'PRIVATE_TOUR.AVAILABILITY' | translate }}</h2>
        <app-availability-editor [load]="loadAvailability" [save]="saveAvailability" [sessionMinutes]="(numberOrNull(form.minHours) ?? 1) * 60" />
      </section>
    }
  `,
})
export class PrivateTourPage implements OnInit {
  private readonly guides = inject(GuideService);
  private readonly toasts = inject(Toasts);

  protected form = { enabled: false, price: '', minHours: 2 as number | null, maxHours: 6 as number | null, minNoticeHours: 24 as number | null };
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly saving = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});
  /** Switching the tour on was refused: the address waits for its confirmation. */
  protected readonly unconfirmed = signal(false);
  protected readonly numberOrNull = numberOrNull;
  protected readonly loadAvailability = () => this.guides.privateTourAvailability();
  protected readonly saveAvailability = (a: Availability) => this.guides.savePrivateTourAvailability(a);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.guides.privateTour().subscribe({
      next: (t) => {
        this.apply(t);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected save(): void {
    if (this.saving()) return;
    const price = toCentimes(this.form.price);
    if (this.form.price.trim() && price === null) {
      this.errors.set({ pricePerHour: 'COMMON.AMOUNT_INVALID' });
      return;
    }
    const body: PrivateTour = {
      enabled: this.form.enabled,
      pricePerHour: price,
      minHours: numberOrNull(this.form.minHours) ?? 0,
      maxHours: numberOrNull(this.form.maxHours) ?? 0,
      minNoticeHours: numberOrNull(this.form.minNoticeHours) ?? 0,
    };
    this.saving.set(true);
    this.errors.set({});
    this.unconfirmed.set(false);
    this.guides.savePrivateTour(body).subscribe({
      next: (t) => {
        this.saving.set(false);
        this.apply(t);
        this.toasts.success('COMMON.SAVED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.errors.set(fieldErrors(e));
        this.unconfirmed.set(ApiError.from(e).code === 'EMAIL_NOT_VERIFIED');
        this.toasts.error(errorKey(e));
      },
    });
  }

  private apply(t: PrivateTour | null): void {
    this.form = {
      enabled: t?.enabled ?? false,
      price: fromCentimes(t?.pricePerHour),
      minHours: t?.minHours ?? 2,
      maxHours: t?.maxHours ?? 6,
      minNoticeHours: t?.minNoticeHours ?? 24,
    };
  }
}
