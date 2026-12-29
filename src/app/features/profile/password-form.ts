import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { AccountService } from '@core/services/account.service';
import { ApiError } from '@core/api/api-error';
import { NewPasswordFields } from '@shared/ui/new-password-fields';
import { Toasts } from '@shared/ui/toast';
import { Cooldown } from '@shared/utils/cooldown';
import { errorKey } from '@shared/utils/errors';

/** Changing the password signs out every other browser; this one stays signed in. */
@Component({
  selector: 'app-password-form',
  imports: [FormsModule, TranslatePipe, NewPasswordFields],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card max-w-md space-y-4" (ngSubmit)="save()">
      <p class="text-sm text-muted-foreground">{{ 'PASSWORD.HINT' | translate }}</p>
      <div>
        <label class="label" for="current">{{ 'PASSWORD.CURRENT' | translate }}</label>
        <input id="current" name="current" type="password" class="input" autocomplete="current-password" maxlength="200" [(ngModel)]="current" />
        @if (wrong()) { <p class="field-error" role="alert">{{ 'ERRORS.WRONG_PASSWORD' | translate }}</p> }
      </div>
      <app-new-password-fields [refused]="refused()" />
      <div class="flex justify-end">
        <button type="submit" class="btn-primary" [disabled]="saving() || cooldown.active() || !current() || !fields().valid()">{{ (saving() ? 'COMMON.SAVING' : 'PASSWORD.SUBMIT') | translate }}</button>
      </div>
    </form>
  `,
})
export class PasswordForm {
  private readonly account = inject(AccountService);
  private readonly toasts = inject(Toasts);

  protected readonly current = signal('');
  protected readonly fields = viewChild.required(NewPasswordFields);
  protected readonly saving = signal(false);
  protected readonly wrong = signal(false);
  protected readonly refused = signal(false);
  protected readonly cooldown = new Cooldown();

  protected save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.wrong.set(false);
    this.refused.set(false);
    this.account.changePassword(this.current(), this.fields().value()).subscribe({
      next: () => {
        this.saving.set(false);
        this.current.set('');
        this.fields().clear();
        this.toasts.success('PASSWORD.CHANGED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        const { code, fields } = ApiError.from(e);
        this.wrong.set(code === 'AUTH_WRONG_PASSWORD');
        if (this.wrong()) this.current.set('');
        this.refused.set(!!fields['newPassword']);
        this.cooldown.startIfLimited(e);
        this.toasts.error(errorKey(e));
      },
    });
  }
}
