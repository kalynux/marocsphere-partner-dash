import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '@core/auth/session';
import { AccountForm } from './account-form';
import { ArtisanProfileForm } from './artisan-profile-form';
import { EmailForm } from './email-form';
import { GuideProfileForm } from './guide-profile-form';
import { PasswordForm } from './password-form';
import { PlatformReviewForm } from './platform-review-form';
import { VisitPointForm } from './visit-point-form';

type Tab = 'profile' | 'point' | 'account' | 'email' | 'password' | 'review';
const TABS: Tab[] = ['profile', 'point', 'account', 'email', 'password', 'review'];

/** Who I am: my public profile, my point on the map, my identity, my address and emails, my password, my review of MarocSphere. */
@Component({
  selector: 'app-profile-page',
  imports: [TranslatePipe, AccountForm, ArtisanProfileForm, EmailForm, GuideProfileForm, PasswordForm, PlatformReviewForm, VisitPointForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'PROFILE.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ session.user()?.email }}</p>

    <nav class="mt-6 flex gap-1 overflow-x-auto border-b border-border">
      @for (t of tabs; track t) {
        <button type="button" class="tab whitespace-nowrap" [class.tab-active]="active() === t" (click)="setTab(t)">{{ 'PROFILE.TAB_' + t.toUpperCase() | translate }}</button>
      }
    </nav>

    <div class="mt-6">
      @switch (active()) {
        @case ('profile') {
          @if (isGuide()) { <app-guide-profile-form /> } @else { <app-artisan-profile-form /> }
        }
        @case ('point') { <app-visit-point-form /> }
        @case ('account') { <app-account-form /> }
        @case ('email') { <app-email-form /> }
        @case ('password') { <app-password-form /> }
        @case ('review') { <app-platform-review-form /> }
      }
    </div>
  `,
})
export class ProfilePage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  readonly tab = input<string>();
  protected readonly tabs = TABS;
  protected readonly active = linkedSignal<Tab>(() => (TABS.includes(this.tab() as Tab) ? (this.tab() as Tab) : 'profile'));
  protected readonly isGuide = computed(() => this.session.role() === 'GUIDE');
  protected setTab(t: Tab): void {
    this.active.set(t);
    void this.router.navigate([], { queryParams: { tab: t === 'profile' ? null : t }, replaceUrl: true });
  }
}
