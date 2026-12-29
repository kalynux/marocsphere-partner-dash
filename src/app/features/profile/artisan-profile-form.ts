import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Address } from '@core/models/account';
import { ArtisanProfile, CRAFTS, CooperativeRef } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { AddressFields, emptyAddress } from '@shared/ui/address-fields';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { textOrNull } from '@shared/utils/format';
import { SayPipe } from '@shared/ui/pipes';
import { Message } from '@shared/utils/message';

type Coop = { mode: 'none' } | { mode: 'existing'; ref: CooperativeRef } | { mode: 'new'; name: string };

/** The artisan's public profile, cooperative and the address the carrier collects parcels from. */
@Component({
  selector: 'app-artisan-profile-form',
  imports: [FormsModule, TranslatePipe, SayPipe, AddressFields, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './artisan-profile-form.html',
})
export class ArtisanProfileForm implements OnInit {
  private readonly artisans = inject(ArtisanService);
  private readonly toasts = inject(Toasts);

  protected readonly crafts = CRAFTS;
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly profile = signal<ArtisanProfile | null>(null);
  protected readonly saving = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly coop = signal<Coop>({ mode: 'none' });
  protected readonly coopQuery = signal('');
  protected readonly coopResults = signal<CooperativeRef[]>([]);
  protected readonly coopError = signal<Message>('');
  protected readonly hasPickup = signal(false);
  protected pickup: Address = emptyAddress();
  protected form = { craftCategory: '', bio: '', city: '', exportEligible: false };
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.artisans.me().subscribe({
      next: (p) => {
        this.apply(p);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  /** Looks for cooperatives as the artisan types (at least 2 letters or digits). */
  protected search(q: string): void {
    this.coopQuery.set(q);
    this.coopError.set('');
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (q.replace(/[^\p{L}\p{N}]/gu, '').length < 2) {
      this.coopResults.set([]);
      return;
    }
    this.searchTimer = setTimeout(() => {
      this.artisans.cooperatives(q).subscribe({
        next: (list) => q === this.coopQuery() && this.coopResults.set(list),
        error: (e: unknown) => {
          this.coopResults.set([]);
          this.coopError.set(errorKey(e));
        },
      });
    }, 250);
  }

  protected choose(ref: CooperativeRef): void {
    this.coop.set({ mode: 'existing', ref });
    this.coopQuery.set('');
    this.coopResults.set([]);
  }

  protected createNamed(): void {
    const name = this.coopQuery().trim();
    if (name) this.coop.set({ mode: 'new', name });
    this.coopQuery.set('');
    this.coopResults.set([]);
  }

  protected independent(): void {
    this.coop.set({ mode: 'none' });
  }

  protected save(): void {
    if (this.saving()) return;
    const c = this.coop();
    this.saving.set(true);
    this.errors.set({});
    this.artisans
      .updateMe({
        craftCategory: this.form.craftCategory,
        bio: textOrNull(this.form.bio),
        city: textOrNull(this.form.city),
        cooperativeId: c.mode === 'existing' ? c.ref.id : null,
        cooperativeName: c.mode === 'new' ? c.name : null,
        exportEligible: this.form.exportEligible,
        pickupAddress: this.hasPickup() ? { ...this.pickup, countryCode: 'MA' } : null,
      })
      .subscribe({
        next: (p) => {
          this.saving.set(false);
          this.apply(p);
          this.toasts.success('COMMON.SAVED');
        },
        error: (e: unknown) => {
          this.saving.set(false);
          this.errors.set(fieldErrors(e));
          this.toasts.error(errorKey(e));
        },
      });
  }

  private apply(p: ArtisanProfile): void {
    this.profile.set(p);
    this.form = { craftCategory: p.craftCategory ?? '', bio: p.bio ?? '', city: p.city ?? '', exportEligible: p.exportEligible };
    this.coop.set(p.cooperative ? { mode: 'existing', ref: p.cooperative } : { mode: 'none' });
    this.hasPickup.set(!!p.pickupAddress);
    this.pickup = p.pickupAddress ? { ...p.pickupAddress } : emptyAddress();
  }
}
