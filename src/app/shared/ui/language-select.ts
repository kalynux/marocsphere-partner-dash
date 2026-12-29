import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LanguageService } from '@core/i18n/language.service';
import { Icon } from './icon';

/** The interface language: in the header, and on the pages of someone who is not signed in. */
@Component({
  selector: 'app-language-select',
  imports: [TranslatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="flex items-center gap-1 text-sm text-muted-foreground">
      <app-icon name="globe" [size]="18" />
      <span class="sr-only">{{ 'SHELL.LANGUAGE' | translate }}</span>
      <select class="bg-transparent text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" (change)="set($any($event.target).value)">
        @for (l of languages; track l[0]) {
          <option [value]="l[0]" [selected]="l[0] === lang()">{{ l[1] }}</option>
        }
      </select>
    </label>
  `,
})
export class LanguageSelect {
  private readonly language = inject(LanguageService);
  protected readonly languages = Object.entries({ fr: 'Français', en: 'English', ar: 'العربية' });
  protected readonly lang = signal(inject(TranslateService).getCurrentLang() || 'fr');

  protected set(lang: string): void {
    this.language.setLanguage(lang);
    this.lang.set(lang);
  }
}
