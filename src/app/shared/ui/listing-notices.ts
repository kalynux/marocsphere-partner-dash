import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Listing } from '@core/models/partner';
import { problemsOf } from '../utils/errors';
import { problemKeys } from '../utils/publish-problems';
import { DayPipe } from './pipes';
import { ResendVerification } from './resend-verification';

/**
 * Why a product or an experience is not (fully) on the site: hidden by MarocSphere, an address
 * not confirmed yet, something missing. `refused` is what the last "Publish" answered.
 */
@Component({
  selector: 'app-listing-notices',
  imports: [RouterLink, TranslatePipe, DayPipe, ResendVerification],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (listing().hiddenAt; as since) {
      <div class="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="status">
        <p class="font-semibold">{{ 'LISTING.HIDDEN_SINCE' | translate: { date: since | day } }}</p>
        @if (listing().hiddenReason) {
          <p class="mt-2 whitespace-pre-line" dir="auto">{{ listing().hiddenReason }}</p>
        }
        <p class="mt-2">{{ 'LISTING.HIDDEN_TEXT' | translate }} <a routerLink="/support" class="font-semibold underline">{{ 'EMAIL_VERIFICATION.WRITE_SUPPORT' | translate }}</a></p>
      </div>
    }
    @if (unconfirmed()) {
      <div class="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
        <p class="font-semibold">{{ 'EMAIL_VERIFICATION.REFUSED' | translate }}</p>
        <app-resend-verification />
      </div>
    }
    @if (problems().length) {
      <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <p class="font-semibold">{{ (listing().status === 'PUBLISHED' ? 'LISTING.NOT_SOLD_ABROAD' : 'PRODUCT.PUBLISH_NEEDS') | translate }}</p>
        <ul class="mt-1 list-disc ps-5">
          @for (problem of problems(); track problem) {
            <li>{{ problem | translate }}</li>
          }
        </ul>
      </div>
    }
  `,
})
export class ListingNotices {
  readonly listing = input.required<Listing>();
  readonly refused = input<ApiError | null>(null);

  protected readonly unconfirmed = computed(() => this.refused()?.code === 'EMAIL_NOT_VERIFIED');
  protected readonly problems = computed(() => {
    const refused = problemsOf(this.refused());
    return problemKeys(refused.length ? refused : this.listing().publishProblems);
  });
}
