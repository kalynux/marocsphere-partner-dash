import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { OwnPlatformReview } from '@core/models/partner';
import { AccountService } from '@core/services/account.service';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { ApiError } from '@core/api/api-error';

/** My review of MarocSphere: shown on the public site once the team approves it. */
@Component({
  selector: 'app-platform-review-form',
  imports: [FormsModule, TranslatePipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state() === 'loading') {
      <app-state kind="loading" />
    } @else if (state() === 'error') {
      <app-state kind="error" (retry)="load()" />
    } @else {
      <form class="card max-w-xl space-y-4" (ngSubmit)="save()">
        <p class="text-sm text-muted-foreground">{{ 'PLATFORM_REVIEW.HINT' | translate }}</p>
        @if (review(); as r) {
          <div class="flex flex-wrap items-center gap-2 text-sm">
            <app-badge [tone]="r.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : r.status === 'REJECTED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'">
              {{ 'PLATFORM_REVIEW.STATUS_' + r.status | translate }}
            </app-badge>
            @if (r.rejectionReason) { <span class="text-muted-foreground">{{ r.rejectionReason }}</span> }
          </div>
        }
        <fieldset>
          <legend class="label">{{ 'PLATFORM_REVIEW.RATING' | translate }}</legend>
          <div class="flex gap-1">
            @for (n of [1, 2, 3, 4, 5]; track n) {
              <button type="button" class="text-3xl leading-none" [class.text-accent]="n <= rating()" [class.text-border]="n > rating()" (click)="rating.set(n)" [attr.aria-label]="'REVIEWS.RATING' | translate: { rating: n }" [attr.aria-pressed]="n === rating()">★</button>
            }
          </div>
        </fieldset>
        <div>
          <label class="label" for="comment">{{ 'PLATFORM_REVIEW.COMMENT' | translate }}</label>
          <textarea id="comment" name="comment" class="input min-h-28" maxlength="2000" [(ngModel)]="comment"></textarea>
        </div>
        <div class="flex flex-wrap justify-end gap-2">
          @if (review()) {
            <button type="button" class="btn-ghost text-destructive" [disabled]="saving()" (click)="remove()">{{ 'COMMON.DELETE' | translate }}</button>
          }
          <button type="submit" class="btn-primary" [disabled]="saving() || !rating() || !comment.trim()">{{ (saving() ? 'COMMON.SAVING' : 'PLATFORM_REVIEW.SUBMIT') | translate }}</button>
        </div>
        @if (review()) { <p class="hint">{{ 'PLATFORM_REVIEW.RESUBMIT_HINT' | translate }}</p> }
      </form>
    }
  `,
})
export class PlatformReviewForm implements OnInit {
  private readonly account = inject(AccountService);
  private readonly toasts = inject(Toasts);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly review = signal<OwnPlatformReview | null>(null);
  protected readonly rating = signal(0);
  protected readonly saving = signal(false);
  protected comment = '';

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.account.platformReview().subscribe({
      next: (r) => {
        this.apply(r);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.account.savePlatformReview(this.rating(), this.comment.trim()).subscribe({
      next: (r) => {
        this.saving.set(false);
        this.apply(r);
        this.toasts.success('PLATFORM_REVIEW.SAVED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.toasts.error(errorKey(e));
      },
    });
  }

  protected remove(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.account.deletePlatformReview().subscribe({
      next: () => {
        this.saving.set(false);
        this.apply(null);
        this.toasts.success('PLATFORM_REVIEW.DELETED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        // Deleted already, in another tab.
        if (ApiError.from(e).status === 404) return this.apply(null);
        this.toasts.error(errorKey(e));
      },
    });
  }

  private apply(r: OwnPlatformReview | null): void {
    this.review.set(r);
    this.rating.set(r?.rating ?? 0);
    this.comment = r?.comment ?? '';
  }
}
