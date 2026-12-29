import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { EmailPreferences } from '@core/models/account';
import { AccountService } from '@core/services/account.service';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';

/** The two kinds of emails that can be switched off. The bell is not affected. Each click is saved at once. */
@Component({
  selector: 'app-email-preferences-form',
  imports: [TranslatePipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (failure()) {
      <app-state kind="error" [message]="failure()" (retry)="load()" />
    } @else if (preferences(); as p) {
      <section class="card space-y-4">
        <h2 class="section-title">{{ 'EMAIL_PREFERENCES.TITLE' | translate }}</h2>
        <p class="text-sm text-muted-foreground">{{ 'EMAIL_PREFERENCES.HINT' | translate }}</p>
        @for (kind of kinds; track kind) {
          <label class="flex items-start gap-3 text-sm">
            <input type="checkbox" class="mt-0.5 accent-primary" [checked]="p[kind]" [disabled]="saving()" (change)="set(kind, $any($event.target))" />
            <span>
              {{ (kind === 'reviews' ? 'EMAIL_PREFERENCES.REVIEWS' : 'EMAIL_PREFERENCES.MESSAGES') | translate }}
              <span class="hint block">{{ (kind === 'reviews' ? 'EMAIL_PREFERENCES.REVIEWS_HINT' : 'EMAIL_PREFERENCES.MESSAGES_HINT') | translate }}</span>
            </span>
          </label>
        }
      </section>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class EmailPreferencesForm implements OnInit {
  private readonly account = inject(AccountService);
  private readonly toasts = inject(Toasts);

  protected readonly kinds = ['reviews', 'messages'] as const;
  protected readonly preferences = signal<EmailPreferences | null>(null);
  protected readonly failure = signal<Message>('');
  protected readonly saving = signal(false);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.failure.set('');
    this.account.emailPreferences().subscribe({
      next: (p) => this.preferences.set(p),
      error: (e: unknown) => this.failure.set(errorKey(e)),
    });
  }

  protected set(kind: keyof EmailPreferences, box: HTMLInputElement): void {
    const before = this.preferences();
    if (!before) return;
    this.saving.set(true);
    this.account.saveEmailPreferences({ ...before, [kind]: box.checked }).subscribe({
      next: (p) => {
        this.saving.set(false);
        this.preferences.set(p);
        this.toasts.success('COMMON.SAVED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        box.checked = before[kind];
        this.toasts.error(errorKey(e));
      },
    });
  }
}
