import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

const MIN_LENGTH = 8;
/** The API counts bytes: an accented or Arabic letter takes two. */
const MAX_BYTES = 72;

/** A new password typed twice, with the API's rules: in the profile, and after a reset link. */
@Component({
  selector: 'app-new-password-fields',
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-4' },
  template: `
    <div>
      <label class="label" for="next">{{ 'PASSWORD.NEW' | translate }}</label>
      <input id="next" type="password" class="input" autocomplete="new-password" aria-describedby="next-rule" [ngModelOptions]="{ standalone: true }" [(ngModel)]="value" />
      <p id="next-rule" [class]="tooLong() || refused() ? 'field-error' : 'hint'">{{ 'PASSWORD.RULE' | translate }}</p>
    </div>
    <div>
      <label class="label" for="again">{{ 'PASSWORD.AGAIN' | translate }}</label>
      <input id="again" type="password" class="input" autocomplete="new-password" [ngModelOptions]="{ standalone: true }" [(ngModel)]="again" />
      @if (again() && again() !== value()) { <p class="field-error">{{ 'PASSWORD.MISMATCH' | translate }}</p> }
    </div>
  `,
})
export class NewPasswordFields {
  /** The API refused the new password: the rule turns red. */
  readonly refused = input(false);
  readonly value = signal('');
  protected readonly again = signal('');
  protected readonly tooLong = computed(() => new TextEncoder().encode(this.value()).length > MAX_BYTES);
  readonly valid = computed(() => this.value().length >= MIN_LENGTH && !this.tooLong() && this.value() === this.again());

  clear(): void {
    this.value.set('');
    this.again.set('');
  }
}
