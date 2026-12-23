import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Session } from '@core/auth/session';
import { LanguageService } from '@core/i18n/language.service';
import { NotificationsService } from '@core/services/notifications.service';
import { Icon } from '@shared/ui/icon';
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
  { path: '/private-tour', label: 'NAV.PRIVATE_TOUR', icon: 'clock' },
  { path: '/reservations', label: 'NAV.RESERVATIONS', icon: 'calendar' },
  { path: '/messages', label: 'NAV.MESSAGES', icon: 'chat' },
  { path: '/reviews', label: 'NAV.REVIEWS', icon: 'star' },
  { path: '/earnings', label: 'NAV.EARNINGS', icon: 'wallet' },
];

const LANGUAGES: Record<string, string> = { fr: 'Français', en: 'English', ar: 'العربية' };

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
})
export class Shell {
  protected readonly session = inject(Session);
  protected readonly bell = inject(NotificationsService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);
  protected readonly nav = computed(() => (this.session.role() === 'GUIDE' ? GUIDE : ARTISAN));
  protected readonly roleLabel = computed(() => (this.session.role() === 'GUIDE' ? 'ROLE.GUIDE' : 'ROLE.ARTISAN'));
  protected readonly languages = Object.entries(LANGUAGES);
  protected readonly lang = signal(this.translate.getCurrentLang() || 'fr');
  protected readonly siteUrl = environment.siteUrl;

  constructor() {
    this.bell.start();
  }

  protected setLanguage(lang: string): void {
    this.language.setLanguage(lang);
    this.lang.set(lang);
  }

  protected logout(): void {
    this.session.logout().subscribe({
      complete: () => this.leave(),
      error: () => this.leave(),
    });
  }

  private leave(): void {
    this.bell.stop();
    this.router.navigate(['/login']);
  }
}
