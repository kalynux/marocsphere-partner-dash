import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '@core/auth/session';
import { NotificationsService } from '@core/services/notifications.service';
import { Icon } from '@shared/ui/icon';
import { LanguageSelect } from '@shared/ui/language-select';
import { ResendVerification } from '@shared/ui/resend-verification';
import { environment } from '@env/environment';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  exact?: boolean;
}

const ARTISAN: NavItem[] = [
  { path: '/', label: 'NAV.OVERVIEW', icon: 'home', exact: true },
  { path: '/products', label: 'NAV.PRODUCTS', icon: 'box' },
  { path: '/orders', label: 'NAV.ORDERS', icon: 'truck' },
  { path: '/reservations', label: 'NAV.RESERVATIONS_WORKSHOPS', icon: 'calendar' },
  { path: '/sustainability', label: 'NAV.SUSTAINABILITY', icon: 'leaf' },
  { path: '/messages', label: 'NAV.MESSAGES', icon: 'chat' },
  { path: '/reviews', label: 'NAV.REVIEWS', icon: 'star' },
  { path: '/earnings', label: 'NAV.EARNINGS', icon: 'wallet' },
];

const GUIDE: NavItem[] = [
  { path: '/', label: 'NAV.OVERVIEW', icon: 'home', exact: true },
  { path: '/experiences', label: 'NAV.EXPERIENCES', icon: 'map' },
  { path: '/departures', label: 'DEPARTURES.TITLE', icon: 'user' },
  { path: '/private-tour', label: 'NAV.PRIVATE_TOUR', icon: 'clock' },
  { path: '/reservations', label: 'NAV.RESERVATIONS', icon: 'calendar' },
  { path: '/messages', label: 'NAV.MESSAGES', icon: 'chat' },
  { path: '/reviews', label: 'NAV.REVIEWS', icon: 'star' },
  { path: '/earnings', label: 'NAV.EARNINGS', icon: 'wallet' },
];

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, Icon, LanguageSelect, ResendVerification],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  host: { '(window:focus)': 'recheck()' },
})
export class Shell {
  protected readonly session = inject(Session);
  protected readonly bell = inject(NotificationsService);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);
  protected readonly nav = computed(() => (this.session.role() === 'GUIDE' ? GUIDE : ARTISAN));
  protected readonly roleLabel = computed(() => (this.session.role() === 'GUIDE' ? 'ROLE.GUIDE' : 'ROLE.ARTISAN'));
  protected readonly unconfirmed = computed(() => !!this.session.user() && !this.session.user()?.emailVerifiedAt);
  protected readonly siteUrl = environment.siteUrl;

  constructor() {
    this.bell.start();
    // Signed out, here or by a `401`: nothing to count any more.
    inject(DestroyRef).onDestroy(() => this.bell.stop());
  }

  /** The link that confirms the address is often opened in another tab or on a phone. */
  protected recheck(): void {
    if (this.unconfirmed()) this.session.refresh();
  }

  protected logout(): void {
    this.session.logout().subscribe({
      complete: () => this.leave(),
      error: () => this.leave(),
    });
  }

  private leave(): void {
    void this.router.navigate(['/login']);
  }
}
