import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageSelect } from '@shared/ui/language-select';

/** The frame of the pages outside the dashboard: the sign-in, and those the mails open. */
@Component({
  selector: 'app-auth-frame',
  imports: [TranslatePipe, LanguageSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="flex min-h-screen flex-col px-4 py-6">
      <div class="flex justify-end"><app-language-select /></div>
      <div class="m-auto w-full max-w-sm py-6">
        <div class="mb-6 text-center">
          <img src="pics/LOGOPRINCIPALE.png" alt="MarocSphere" class="mx-auto h-14 w-14 object-contain" />
          <h1 class="mt-3 text-2xl font-bold">{{ title() | translate }}</h1>
          @if (subtitle()) {
            <p class="mt-1 text-sm text-muted-foreground">{{ subtitle() | translate }}</p>
          }
        </div>
        <ng-content />
      </div>
    </main>
  `,
})
export class AuthFrame {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
