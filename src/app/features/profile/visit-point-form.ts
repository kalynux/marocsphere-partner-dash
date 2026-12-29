import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, OnInit, afterRenderEffect, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import type * as Leaflet from 'leaflet';
import { Session } from '@core/auth/session';
import { VisitPoint } from '@core/models/partner';
import { ProviderService } from '@core/services/provider.service';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { textOrNull } from '@shared/utils/format';
import { Message } from '@shared/utils/message';

interface Position {
  latitude: number;
  longitude: number;
}
const MOROCCO: Position = { latitude: 31.8, longitude: -7.1 };

/**
 * Where travellers may come: the artisan's workshop, the guide's meeting point. The partner places the pin; nothing is
 * worked out from an address. Hidden until they agree to show it, because once shown everyone sees it.
 */
@Component({
  selector: 'app-visit-point-form',
  imports: [FormsModule, TranslatePipe, ReasonDialog, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state() === 'loading') {
      <app-state kind="loading" />
    } @else if (state() === 'error') {
      <app-state kind="error" (retry)="load()" />
    } @else {
      <form class="space-y-6" (ngSubmit)="save()">
        <section class="card space-y-4">
          <div class="flex flex-wrap items-center gap-3">
            <h2 class="section-title">{{ (isGuide() ? 'VISIT_POINT.TITLE_GUIDE' : 'VISIT_POINT.TITLE_ARTISAN') | translate }}</h2>
            <app-badge [tone]="saved()?.shownAt ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground'">
              {{ (saved() ? (saved()?.shownAt ? 'VISIT_POINT.SHOWN' : 'VISIT_POINT.HIDDEN') : 'VISIT_POINT.EMPTY') | translate }}
            </app-badge>
          </div>
          <p class="text-sm text-muted-foreground">{{ (isGuide() ? 'VISIT_POINT.INTRO_GUIDE' : 'VISIT_POINT.INTRO_ARTISAN') | translate }}</p>
          <p class="text-sm font-medium">{{ 'VISIT_POINT.HOW' | translate }}</p>

          @if (mapFailed()) {
            <p class="field-error">{{ 'VISIT_POINT.MAP_ERROR' | translate }}</p>
          }
          <div #map dir="ltr" class="relative isolate z-0 h-80 w-full overflow-hidden rounded-lg border border-border sm:h-96" role="application" [attr.aria-label]="'VISIT_POINT.MAP' | translate"></div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn-ghost" [disabled]="locating()" (click)="useMyLocation()">{{ (locating() ? 'VISIT_POINT.LOCATING' : 'VISIT_POINT.USE_LOCATION') | translate }}</button>
            <button type="button" class="btn-ghost" (click)="useCentre()">{{ 'VISIT_POINT.USE_CENTRE' | translate }}</button>
          </div>
          @if (locationRefused()) { <p class="hint">{{ 'VISIT_POINT.LOCATION_REFUSED' | translate }}</p> }
          @if (errors()['latitude'] || errors()['longitude']) { <p class="field-error">{{ 'VISIT_POINT.OUTSIDE' | translate }}</p> }
        </section>

        <section class="card space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label" for="directions">{{ 'VISIT_POINT.DIRECTIONS' | translate }}</label>
              <input id="directions" name="directions" class="input" maxlength="200" [(ngModel)]="form.directions" [placeholder]="'VISIT_POINT.DIRECTIONS_HINT' | translate" />
            </div>
            <div>
              <label class="label" for="hours">{{ 'VISIT_POINT.HOURS' | translate }}</label>
              <input id="hours" name="hours" class="input" maxlength="120" [(ngModel)]="form.hours" [placeholder]="'VISIT_POINT.HOURS_HINT' | translate" />
            </div>
          </div>
          <label class="flex items-start gap-3 text-sm">
            <input type="checkbox" name="shown" class="mt-0.5 accent-primary" [(ngModel)]="form.shown" />
            <span>{{ 'VISIT_POINT.SHOW' | translate }}<span class="hint block">{{ 'VISIT_POINT.SHOW_HINT' | translate }}</span></span>
          </label>
        </section>

        <div class="flex flex-wrap justify-end gap-2">
          @if (saved()) { <button type="button" class="btn-ghost" [disabled]="saving()" (click)="removing.set(true)">{{ 'VISIT_POINT.REMOVE' | translate }}</button> }
          <button type="submit" class="btn-primary" [disabled]="saving() || !pin()">{{ (saving() ? 'COMMON.SAVING' : 'COMMON.SAVE') | translate }}</button>
        </div>
      </form>

      @if (removing()) {
        <app-reason-dialog title="VISIT_POINT.REMOVE" text="VISIT_POINT.REMOVE_TEXT" action="VISIT_POINT.REMOVE" [danger]="true" [busy]="saving()" (confirm)="remove()" (cancel)="removing.set(false)" />
      }
    }
  `,
})
export class VisitPointForm implements OnInit, OnDestroy {
  private readonly provider = inject(ProviderService);
  private readonly session = inject(Session);
  private readonly toasts = inject(Toasts);

  protected readonly isGuide = computed(() => this.session.role() === 'GUIDE');
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly saved = signal<VisitPoint | null>(null);
  protected readonly pin = signal<Position | null>(null);
  protected readonly saving = signal(false);
  protected readonly removing = signal(false);
  protected readonly locating = signal(false);
  protected readonly locationRefused = signal(false);
  protected readonly mapFailed = signal(false);
  protected readonly errors = signal<Record<string, Message>>({});
  protected form = { directions: '', hours: '', shown: false };

  private readonly mapEl = viewChild<ElementRef<HTMLElement>>('map');
  private L?: typeof Leaflet;
  private map?: Leaflet.Map;
  private marker?: Leaflet.Marker;
  private city: string | null = null;
  private destroyed = false;

  constructor() {
    afterRenderEffect(() => {
      const el = this.mapEl()?.nativeElement;
      if (el) void this.openMap(el);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.map?.remove();
  }

  protected load(): void {
    this.state.set('loading');
    this.provider.visitPoint().subscribe({
      next: ({ city, visitPoint }) => {
        this.city = city;
        this.apply(visitPoint ?? null);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected save(): void {
    const at = this.pin();
    if (this.saving() || !at) return;
    this.saving.set(true);
    this.errors.set({});
    this.provider
      .saveVisitPoint({ ...at, directions: textOrNull(this.form.directions), hours: textOrNull(this.form.hours), shown: this.form.shown })
      .subscribe({
        next: (p) => {
          this.saving.set(false);
          this.apply(p);
          this.toasts.success('COMMON.SAVED');
        },
        error: (e: unknown) => this.failed(e),
      });
  }

  protected remove(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.provider.removeVisitPoint().subscribe({
      next: () => {
        this.saving.set(false);
        this.removing.set(false);
        this.apply(null);
        this.toasts.success('COMMON.SAVED');
      },
      error: (e: unknown) => {
        this.removing.set(false);
        this.failed(e);
      },
    });
  }

  /** Asked only here, on a click: standing at the door is the surest way to place the pin. */
  protected useMyLocation(): void {
    this.locationRefused.set(false);
    if (!('geolocation' in navigator)) {
      this.locationRefused.set(true);
      return;
    }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.locating.set(false);
        this.place({ latitude: coords.latitude, longitude: coords.longitude });
        this.map?.setView([coords.latitude, coords.longitude], 18);
      },
      () => {
        this.locating.set(false);
        this.locationRefused.set(true);
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  /** The way without a mouse: the arrow keys move the map, this button places the pin. */
  protected useCentre(): void {
    const c = this.map?.getCenter();
    if (c) this.place({ latitude: c.lat, longitude: c.lng });
  }

  private failed(e: unknown): void {
    this.saving.set(false);
    this.errors.set(fieldErrors(e));
    this.toasts.error(errorKey(e));
  }

  private apply(p: VisitPoint | null): void {
    this.saved.set(p);
    this.errors.set({});
    this.form = { directions: p?.directions ?? '', hours: p?.hours ?? '', shown: !!p?.shownAt };
    this.pin.set(p && { latitude: p.latitude, longitude: p.longitude });
    this.drawPin();
  }

  /** To the metre or so: more digits would only be noise. */
  private place({ latitude, longitude }: Position): void {
    const round = (n: number) => Math.round(n * 1e5) / 1e5;
    this.pin.set({ latitude: round(latitude), longitude: round(longitude) });
    this.drawPin();
  }

  private drawPin(): void {
    const { L, map } = this;
    if (!L || !map) return;
    const at = this.pin();
    if (!at) {
      this.marker?.remove();
      this.marker = undefined;
      return;
    }
    if (this.marker) {
      this.marker.setLatLng([at.latitude, at.longitude]);
      return;
    }
    const icon = L.divIcon({
      className: '',
      iconSize: [32, 40],
      iconAnchor: [16, 40],
      html: '<svg viewBox="0 0 32 40" width="32" height="40" aria-hidden="true"><path d="M16 39C16 39 30 25 30 15A14 14 0 0 0 2 15C2 25 16 39 16 39Z" fill="var(--primary)" stroke="#fff" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="#fff"/></svg>',
    });
    const marker = L.marker([at.latitude, at.longitude], { draggable: true, icon }).addTo(map);
    marker.on('dragend', () => {
      const p = marker.getLatLng();
      this.place({ latitude: p.lat, longitude: p.lng });
    });
    this.marker = marker;
  }

  /** Leaflet comes with this tab only: the other pages do not pay for it. */
  private async openMap(el: HTMLElement): Promise<void> {
    if (this.map) {
      if (this.map.getContainer() === el) return;
      this.map.remove();
      this.map = undefined;
      this.marker = undefined;
    }
    try {
      // Leaflet 1.9 is CommonJS: the production build puts it on `default`, the dev server on the module itself.
      const mod: typeof Leaflet & { default?: typeof Leaflet } = await import('leaflet');
      this.L = mod.default ?? mod;
    } catch {
      this.mapFailed.set(true);
      return;
    }
    if (this.destroyed || this.map || !el.isConnected) return;
    const at = this.pin();
    const start = at ?? MOROCCO;
    const map = this.L.map(el, { center: [start.latitude, start.longitude], zoom: at ? 17 : 5 });
    this.map = map;
    this.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map);
    map.on('click', (e) => this.place({ latitude: e.latlng.lat, longitude: e.latlng.lng }));
    this.drawPin();
    if (!at && this.city) {
      this.provider.cityCentre(this.city).subscribe({
        next: (c) => {
          if (c && !this.pin() && !this.destroyed) map.setView([c.latitude, c.longitude], 14);
        },
        // The whole country is a fine place to start from.
        error: () => undefined,
      });
    }
  }
}
