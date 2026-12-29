import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { GuideProfile } from '@core/models/partner';
import { GuideService } from '@core/services/guide.service';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { numberOrNull, splitList, textOrNull } from '@shared/utils/format';
import { SayPipe } from '@shared/ui/pipes';
import { Message } from '@shared/utils/message';

/**
 * The guide's public profile. Visitors see the guide only when certified by MarocSphere, switched
 * available, and enabled; a new licence number sends the certification back to review.
 */
@Component({
  selector: 'app-guide-profile-form',
  imports: [FormsModule, TranslatePipe, SayPipe, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state() === 'loading') {
      <app-state kind="loading" />
    } @else if (state() === 'error') {
      <app-state kind="error" (retry)="load()" />
    } @else if (profile(); as p) {
      <form class="space-y-6" (ngSubmit)="save()">
        <section class="card space-y-3">
          <div class="flex flex-wrap items-center gap-3">
            <h2 class="section-title">{{ 'GUIDE_PROFILE.CERTIFICATION' | translate }}</h2>
            <app-badge [tone]="p.certificationStatus === 'CERTIFIED' ? 'bg-emerald-100 text-emerald-800' : p.certificationStatus === 'REJECTED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'">
              {{ 'CERTIFICATION.' + p.certificationStatus | translate }}
            </app-badge>
            <app-badge [tone]="p.listed ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground'">{{ (p.listed ? 'GUIDE_PROFILE.LISTED' : 'GUIDE_PROFILE.NOT_LISTED') | translate }}</app-badge>
          </div>
          <p class="text-sm text-muted-foreground">{{ 'GUIDE_PROFILE.CERTIFICATION_TEXT_' + p.certificationStatus | translate }}</p>
          <label class="flex items-start gap-3 text-sm" [class.opacity-50]="p.certificationStatus !== 'CERTIFIED'">
            <input type="checkbox" name="available" class="mt-0.5 accent-primary" [disabled]="p.certificationStatus !== 'CERTIFIED'" [(ngModel)]="form.available" />
            <span>{{ 'GUIDE_PROFILE.AVAILABLE' | translate }}<span class="hint block">{{ 'GUIDE_PROFILE.AVAILABLE_HINT' | translate }}</span></span>
          </label>
        </section>

        <section class="card space-y-4">
          <h2 class="section-title">{{ 'ARTISAN_PROFILE.PUBLIC' | translate }}</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label" for="city">{{ 'ARTISAN_PROFILE.CITY' | translate }}</label>
              <input id="city" name="city" class="input" maxlength="80" [(ngModel)]="form.city" />
            </div>
            <div>
              <label class="label" for="years">{{ 'GUIDE_PROFILE.YEARS' | translate }}</label>
              <input id="years" name="years" type="number" min="0" max="80" class="input" [(ngModel)]="form.yearsOfExperience" />
              @if (err('yearsOfExperience')) { <p class="field-error">{{ err('yearsOfExperience') | say }}</p> }
            </div>
            <div>
              <label class="label" for="languages">{{ 'GUIDE_PROFILE.LANGUAGES' | translate }}</label>
              <input id="languages" name="languages" class="input" [(ngModel)]="form.languages" placeholder="fr, en, ar" />
              <p class="hint">{{ 'EXPERIENCE.LANGUAGES_HINT' | translate }}</p>
              @if (err('languages')) { <p class="field-error">{{ err('languages') | say }}</p> }
            </div>
            <div>
              <label class="label" for="specialties">{{ 'GUIDE_PROFILE.SPECIALTIES' | translate }}</label>
              <input id="specialties" name="specialties" class="input" [(ngModel)]="form.specialties" />
              <p class="hint">{{ 'GUIDE_PROFILE.SPECIALTIES_HINT' | translate }}</p>
              @if (err('specialties')) { <p class="field-error">{{ err('specialties') | say }}</p> }
            </div>
            <div class="sm:col-span-2">
              <label class="label" for="bio">{{ 'ARTISAN_PROFILE.BIO' | translate }}</label>
              <textarea id="bio" name="bio" class="input min-h-28" maxlength="2000" [(ngModel)]="form.bio"></textarea>
            </div>
            <div>
              <label class="label" for="licence">{{ 'GUIDE_PROFILE.LICENCE' | translate }}</label>
              <input id="licence" name="licence" class="input" maxlength="60" [(ngModel)]="form.licenseNumber" />
              @if (p.certificationStatus === 'CERTIFIED') { <p class="hint text-amber-700">{{ 'GUIDE_PROFILE.LICENCE_WARNING' | translate }}</p> }
            </div>
          </div>
        </section>

        <div class="flex justify-end">
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ (saving() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}</button>
        </div>
      </form>
    }
  `,
})
export class GuideProfileForm implements OnInit {
  private readonly guides = inject(GuideService);
  private readonly toasts = inject(Toasts);

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly profile = signal<GuideProfile | null>(null);
  protected readonly saving = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});
  protected form = { bio: '', city: '', languages: '', specialties: '', yearsOfExperience: null as number | null, licenseNumber: '', available: false };

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.guides.me().subscribe({
      next: (p) => {
        this.apply(p);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  /** The API names list entries `languages[1]`: shown under the list. */
  protected err(field: string): Message {
    const errors = this.errors();
    return errors[field] ?? Object.entries(errors).find(([k]) => k.startsWith(`${field}[`))?.[1] ?? '';
  }

  protected save(): void {
    if (this.saving()) return;
    const before = this.profile();
    this.saving.set(true);
    this.errors.set({});
    this.guides
      .updateMe({
        bio: textOrNull(this.form.bio),
        city: textOrNull(this.form.city),
        languages: splitList(this.form.languages, /,/).map((l) => l.toLowerCase()),
        specialties: splitList(this.form.specialties, /,/),
        yearsOfExperience: numberOrNull(this.form.yearsOfExperience),
        licenseNumber: textOrNull(this.form.licenseNumber),
        available: this.form.available,
      })
      .subscribe({
        next: (p) => {
          this.saving.set(false);
          this.apply(p);
          const reset = before?.certificationStatus === 'CERTIFIED' && p.certificationStatus === 'PENDING';
          this.toasts.success(reset ? 'GUIDE_PROFILE.SAVED_RECERTIFY' : 'COMMON.SAVED');
        },
        error: (e: unknown) => {
          this.saving.set(false);
          this.errors.set(fieldErrors(e));
          this.toasts.error(errorKey(e, { GUIDE_NOT_CERTIFIED: 'GUIDE_PROFILE.ERROR_NOT_CERTIFIED' }));
        },
      });
  }

  private apply(p: GuideProfile): void {
    this.profile.set(p);
    this.form = {
      bio: p.bio ?? '',
      city: p.city ?? '',
      languages: p.languages.join(', '),
      specialties: p.specialties.join(', '),
      yearsOfExperience: p.yearsOfExperience,
      licenseNumber: p.licenseNumber ?? '',
      available: p.available,
    };
  }
}
