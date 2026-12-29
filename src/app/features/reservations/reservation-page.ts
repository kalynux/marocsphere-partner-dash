import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ProviderReservation } from '@core/models/partner';
import { ProviderService } from '@core/services/provider.service';
import { Icon } from '@shared/ui/icon';
import { LeftPipe, MadPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { fullName } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { bookingStatusClasses } from '@shared/utils/status-styles';
import { ApiError } from '@core/api/api-error';

type Action = 'accept' | 'reject' | 'cancel' | 'complete' | 'no-show';

/** What each action asks before it runs (the client reads the reason). */
const DIALOGS: Record<Action, { title: string; text: string; button: string; reason: boolean; danger: boolean; done: string }> = {
  accept: { title: 'RESERVATION.ACCEPT_TITLE', text: 'RESERVATION.ACCEPT_TEXT', button: 'RESERVATION.ACCEPT', reason: false, danger: false, done: 'RESERVATION.DONE_ACCEPT' },
  reject: { title: 'RESERVATION.REJECT_TITLE', text: 'RESERVATION.REJECT_TEXT', button: 'RESERVATION.REJECT', reason: true, danger: true, done: 'RESERVATION.DONE_REJECT' },
  cancel: { title: 'RESERVATION.CANCEL_TITLE', text: 'RESERVATION.CANCEL_TEXT', button: 'RESERVATION.CANCEL', reason: true, danger: true, done: 'RESERVATION.DONE_CANCEL' },
  complete: { title: 'RESERVATION.COMPLETE_TITLE', text: 'RESERVATION.COMPLETE_TEXT', button: 'RESERVATION.COMPLETE', reason: false, danger: false, done: 'RESERVATION.DONE_COMPLETE' },
  'no-show': { title: 'RESERVATION.NO_SHOW_TITLE', text: 'RESERVATION.NO_SHOW_TEXT', button: 'RESERVATION.NO_SHOW', reason: false, danger: true, done: 'RESERVATION.DONE_NO_SHOW' },
};

@Component({
  selector: 'app-reservation-page',
  imports: [RouterLink, TranslatePipe, Icon, LeftPipe, MadPipe, WhenPipe, ReasonDialog, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reservation-page.html',
})
export class ReservationPage {
  private readonly provider = inject(ProviderService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.provider.reservation(params) });
  /** The booking as last answered by an action, else as loaded. */
  private readonly changed = signal<ProviderReservation | null>(null);
  protected readonly r = computed(() => {
    const c = this.changed();
    const loaded = valueOf(this.res);
    return c && c.id === this.id() ? c : (loaded ?? null);
  });
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });

  protected readonly statusClasses = bookingStatusClasses;
  protected readonly fullName = fullName;
  protected readonly dialog = signal<Action | null>(null);
  protected readonly dialogs = DIALOGS;
  protected readonly busy = signal(false);
  protected readonly failure = signal<Message>('');
  protected readonly writing = signal(false);

  /** Before the end, a confirmed booking can be cancelled; after it, marked done or no-show. */
  protected readonly ended = computed(() => {
    const r = this.r();
    return !!r && new Date(r.endAt).getTime() <= Date.now();
  });
  /** The time to answer has passed: the API expires it within minutes. */
  protected readonly tooLate = computed(() => {
    const by = this.r()?.confirmBy;
    return !!by && new Date(by).getTime() <= Date.now();
  });
  /** What I am paid for it: what the client is not given back, less the commission recorded at booking. Null when nothing is due. */
  protected readonly share = computed(() => {
    const r = this.r();
    if (!r || r.commissionPercent === null || r.status === 'REJECTED' || r.status === 'EXPIRED') return null;
    if (r.status === 'CANCELLED' && r.refundAmount === null) return null;
    const kept = r.amount - (r.refundAmount ?? 0);
    if (kept <= 0) return null;
    const commission = Math.round((kept * r.commissionPercent) / 100);
    return { commission, net: kept - commission };
  });

  protected ask(action: Action | null): void {
    this.failure.set('');
    this.dialog.set(action);
  }

  protected run(action: Action, reason: string): void {
    const r = this.r();
    if (!r || this.busy()) return;
    this.busy.set(true);
    this.failure.set('');
    this.provider.act(r.id, action, DIALOGS[action].reason ? reason : undefined).subscribe({
      next: (updated) => {
        this.changed.set(updated);
        this.busy.set(false);
        this.dialog.set(null);
        this.toasts.success(DIALOGS[action].done);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const { code } = ApiError.from(e);
        // Worth another try: the window stays, with the reason typed.
        if (code !== 'BOOKING_INVALID_STATUS' && code !== 'NOT_FOUND') this.failure.set(errorKey(e));
        else {
          this.dialog.set(null);
          this.toasts.error(errorKey(e, { BOOKING_INVALID_STATUS: 'RESERVATION.ERROR_STATUS' }));
        }
        if (code === 'BOOKING_INVALID_STATUS' || code === 'NOT_FOUND' || code === 'CONFLICT') {
          this.res.reload();
          this.changed.set(null);
        }
      },
    });
  }

  /** Opens (or starts) the conversation with this client. */
  protected write(): void {
    const r = this.r();
    if (!r || this.writing()) return;
    this.writing.set(true);
    this.provider.openWith(r.client.id).subscribe({
      next: (c) => this.router.navigate(['/messages'], { queryParams: { conversation: c.id } }),
      error: (e: unknown) => {
        this.writing.set(false);
        this.toasts.error(errorKey(e, { MESSAGING_NOT_ALLOWED: 'MESSAGES.ERROR_NOT_ALLOWED' }));
      },
    });
  }
}
