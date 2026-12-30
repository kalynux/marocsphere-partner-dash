import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Departure } from '@core/models/departure';
import { DeparturesService } from '@core/services/departures.service';
import { Icon } from '@shared/ui/icon';
import { DayPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { departureStatusClasses } from '@shared/utils/status-styles';
import { environment } from '@env/environment';
import { DEPARTURE_ERRORS, DepartureForm } from './departure-form';

/** One departure (`/departures/new` opens one): who comes, what it is, leaving with fewer people, cancelling. */
@Component({
  selector: 'app-departure-page',
  imports: [RouterLink, TranslatePipe, DayPipe, DepartureForm, Icon, ReasonDialog, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/departures" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" class="rtl:rotate-180" /> {{ 'DEPARTURES.TITLE' | translate }}</a>
    @if (isNew()) {
      <h1 class="page-title mt-3">{{ 'DEPARTURES.NEW' | translate }}</h1>
      <p class="mb-5 mt-1 max-w-2xl text-sm text-muted-foreground">{{ 'DEPARTURES.NEW_HELP' | translate }}</p>
      <app-departure-form (saved)="opened($event)" />
    } @else if (departure(); as d) {
      <div class="mt-3 flex flex-wrap items-center gap-3">
        <h1 dir="auto" class="page-title min-w-0 break-words">{{ d.title }}</h1>
        <app-badge [tone]="statusClasses(d.past ? '' : d.status)">{{ 'DEPARTURE_STATUS.' + (d.past && d.status !== 'CANCELLED' ? 'OVER' : d.status) | translate }}</app-badge>
      </div>
      <p class="mt-1 text-sm">{{ 'DEPARTURES.PEOPLE' | translate: { count: d.peopleCount, min: d.minPeople, max: d.maxPeople } }}</p>
      @if (d.status === 'CANCELLED') {
        <p class="mt-3 rounded-lg bg-muted px-4 py-3 text-sm">{{ 'DEPARTURES.CAUSE_' + d.cancelCause | translate }} @if (d.cancelReason) { <span dir="auto" class="block whitespace-pre-line">{{ d.cancelReason }}</span> }</p>
      } @else if (d.status === 'PROPOSED') {
        <p class="mt-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ 'DEPARTURES.WAITS' | translate }}</p>
      } @else if (d.status === 'OPEN' && !d.past) {
        <p class="mt-3 text-sm text-muted-foreground">{{ 'DEPARTURES.DECIDED_ON' | translate: { date: (d.decideBy | day) } }}</p>
      }
      @if (d.seller; as s) { <p class="mt-3 rounded-lg bg-muted px-4 py-3 text-sm">{{ 'DEPARTURES.SOLD_BY' | translate: { name: s.name, licence: s.licenceNumber } }}</p> }
      @if (d.paused) { <p class="mt-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ 'DEPARTURES.PAUSED' | translate }}</p> }
      <div class="mt-4 flex flex-wrap gap-2">
        @if (d.status === 'OPEN' || d.status === 'CONFIRMED') {
          <a [href]="siteUrl + '/departures/' + d.id" target="_blank" rel="noopener" class="btn-ghost"><app-icon name="external" [size]="16" /> {{ 'COMMON.VIEW_ON_SITE' | translate }}</a>
        }
        @if (d.status === 'OPEN' && d.peopleCount > 0 && !d.past) {
          <button type="button" class="btn-primary" (click)="ask('confirm')">{{ 'DEPARTURES.CONFIRM' | translate }}</button>
        }
        @if (d.status !== 'CANCELLED' && !d.past) {
          <button type="button" class="btn-ghost" (click)="ask('cancel')">{{ 'DEPARTURES.CANCEL' | translate }}</button>
        }
      </div>
      <section class="card mt-6">
        <h2 class="section-title">{{ 'DEPARTURES.TRAVELLERS' | translate }}</h2>
        @if (seats.isLoading()) {
          <app-state kind="loading" />
        } @else if (seats.error()) {
          <app-state kind="error" [message]="seatsError()" (retry)="seats.reload()" />
        } @else if (!coming().length) {
          <p class="mt-2 text-sm text-muted-foreground">{{ 'DEPARTURES.NOBODY' | translate }}</p>
        } @else {
          <ul class="mt-2 divide-y divide-border">
            @for (s of coming(); track s.id) {
              <li class="py-3 text-sm"><bdi class="font-semibold">{{ s.name || ('DEPARTURES.A_TRAVELLER' | translate) }}</bdi> · {{ 'DEPARTURES.PLACES' | translate: { count: s.people } }}
                @if (s.status === 'WAITING') { <span class="text-muted-foreground">· {{ 'DEPARTURES.WAITING' | translate }}</span> } @else if (s.comingAt) { <span class="font-semibold text-green-800">· {{ 'DEPARTURES.STILL_COMES' | translate }}</span> }
                @if (s.note) { <span dir="auto" class="mt-1 block whitespace-pre-line break-words text-muted-foreground">{{ s.note }}</span> }</li>
            }
          </ul>
        }
      </section>
      @if (d.status !== 'CANCELLED' && !d.past) {
        <div class="mt-6">@for (key of [d.id + d.peopleCount]; track key) { <app-departure-form [departure]="d" (saved)="latest.set($event)" /> }</div>
      }
    } @else if (missing()) {
      <app-state kind="empty" message="DEPARTURES.ERROR_GONE" />
    } @else if (res.error()) {
      <app-state kind="error" [message]="failure()" (retry)="res.reload()" />
    } @else {
      <app-state kind="loading" />
    }
    @if (asked(); as a) {
      <app-reason-dialog
        [title]="a === 'cancel' ? 'DEPARTURES.CANCEL' : 'DEPARTURES.CONFIRM'"
        [text]="a === 'cancel' ? 'DEPARTURES.CANCEL_TEXT' : 'DEPARTURES.CONFIRM_TEXT'"
        [params]="{ count: departure()?.peopleCount }"
        [action]="a === 'cancel' ? 'DEPARTURES.CANCEL' : 'DEPARTURES.CONFIRM'"
        [needsReason]="a === 'cancel'" [danger]="a === 'cancel'" [busy]="busy()" [error]="error()"
        (confirm)="answered($event)" (cancel)="asked.set(null)" />
    }
  `,
})
export class DeparturePage {
  private readonly departures = inject(DeparturesService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly res = rxResource({
    params: () => (this.isNew() ? null : this.id()),
    stream: ({ params }) => (params ? this.departures.one(params) : of(null)),
  });
  protected readonly latest = linkedSignal<Departure | null>(() => valueOf(this.res) ?? null);
  protected readonly departure = computed(() => this.latest());
  protected readonly seats = rxResource({
    params: () => (this.isNew() ? null : this.id()),
    stream: ({ params }) => (params ? this.departures.seats(params) : of([])),
  });
  protected readonly coming = computed(() => (valueOf(this.seats) ?? []).filter((s) => s.status === 'JOINED' || s.status === 'WAITING'));
  protected readonly missing = computed(() => !!this.res.error() && ApiError.from(this.res.error()).status === 404);
  protected readonly failure = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly seatsError = computed(() => (this.seats.error() ? errorKey(this.seats.error()) : ''));
  protected readonly asked = signal<'confirm' | 'cancel' | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<Message>('');
  protected readonly statusClasses = departureStatusClasses;
  protected readonly siteUrl = environment.siteUrl;

  protected opened(d: Departure): void {
    void this.router.navigate(['/departures', d.id], { replaceUrl: true });
  }

  protected ask(what: 'confirm' | 'cancel'): void {
    this.error.set('');
    this.asked.set(what);
  }

  protected answered(reason: string): void {
    const what = this.asked();
    if (!what || this.busy()) return;
    this.busy.set(true);
    (what === 'cancel' ? this.departures.cancel(this.id(), reason) : this.departures.confirm(this.id())).subscribe({
      next: (d) => {
        this.busy.set(false);
        this.asked.set(null);
        this.latest.set(d);
        this.toasts.success(what === 'cancel' ? 'DEPARTURES.CANCELLED' : 'DEPARTURES.CONFIRMED');
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(errorKey(err, DEPARTURE_ERRORS));
      },
    });
  }
}
