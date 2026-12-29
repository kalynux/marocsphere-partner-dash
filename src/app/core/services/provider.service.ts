import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { Session } from '../auth/session';
import { AccountSummary } from '../models/account';
import {
  Conversation,
  Earning,
  EarningSummary,
  Message,
  Payout,
  PayoutAccount,
  ProviderReservation,
  ProviderReview,
  VisitPoint,
  VisitPointRequest,
} from '../models/partner';

/**
 * The routes artisans and guides share, under `/api/artisan/…` or `/api/guide/…` depending on
 * who is signed in: bookings, reviews, conversations, earnings and payouts.
 */
@Injectable({ providedIn: 'root' })
export class ProviderService {
  private readonly api = inject(Api);
  private readonly session = inject(Session);

  private path(rest: string): string {
    return `${this.session.base()}${rest}`;
  }

  /** What the API knows of my account besides my identity: whether my address receives mail. */
  account(): Observable<AccountSummary> {
    return this.api.get<{ account: AccountSummary }>(this.path('/me')).pipe(map((p) => p.account));
  }

  // ── Where travellers may come ─────────────────────────────────────────────

  /** My point and my city. */
  visitPoint(): Observable<{ city: string | null; visitPoint?: VisitPoint | null }> {
    return this.api.get(this.path('/me'));
  }

  saveVisitPoint(body: VisitPointRequest): Observable<VisitPoint> {
    return this.api.put(this.path('/visit-point'), body);
  }

  removeVisitPoint(): Observable<null> {
    return this.api.delete(this.path('/visit-point'));
  }

  /** A known place of my city, to open the map there. */
  cityCentre(city: string): Observable<{ latitude: number; longitude: number } | null> {
    return this.api
      .page<{ latitude: number; longitude: number }>('/public/landmarks', { zone: city, limit: 1 })
      .pipe(map((p) => p.items[0] ?? null));
  }

  // ── Bookings ──────────────────────────────────────────────────────────────

  reservations(query: Query): Observable<Page<ProviderReservation>> {
    return this.api.page(this.path('/reservations'), query);
  }

  reservation(id: string): Observable<ProviderReservation> {
    return this.api.get(this.path(`/reservations/${id}`));
  }

  /** `accept`, `complete` and `no-show` take no body; `reject` and `cancel` a required reason. */
  act(id: string, action: 'accept' | 'reject' | 'cancel' | 'complete' | 'no-show', reason?: string): Observable<ProviderReservation> {
    return this.api.post(this.path(`/reservations/${id}/${action}`), reason === undefined ? {} : { reason });
  }

  // ── Reviews ───────────────────────────────────────────────────────────────

  reviews(query: Query): Observable<Page<ProviderReview>> {
    return this.api.page(this.path('/reviews'), query);
  }

  // ── Conversations with clients ────────────────────────────────────────────

  conversations(query: Query): Observable<Page<Conversation>> {
    return this.api.page(this.path('/conversations'), query);
  }

  conversation(id: string): Observable<Conversation> {
    return this.api.get(this.path(`/conversations/${id}`));
  }

  /** Finds or starts the conversation with a client who booked me (or ordered from me). */
  openWith(clientId: string): Observable<Conversation> {
    return this.api.post(this.path('/conversations'), { clientId });
  }

  messages(id: string, query: Query): Observable<Message[]> {
    return this.api.get(this.path(`/conversations/${id}/messages`), query);
  }

  send(id: string, body: string): Observable<Message> {
    return this.api.post(this.path(`/conversations/${id}/messages`), { body });
  }

  // ── Earnings and payouts ──────────────────────────────────────────────────

  summary(): Observable<EarningSummary[]> {
    return this.api.get(this.path('/earnings/summary'));
  }

  earnings(query: Query): Observable<Page<Earning>> {
    return this.api.page(this.path('/earnings'), query);
  }

  payouts(query: Query): Observable<Page<Payout>> {
    return this.api.page(this.path('/payouts'), query);
  }

  payout(id: string): Observable<Payout> {
    return this.api.get(this.path(`/payouts/${id}`));
  }

  payoutAccount(): Observable<PayoutAccount | null> {
    return this.api.get(this.path('/payout-account'));
  }

  savePayoutAccount(body: { holderName: string; bankName: string; rib: string; currentPassword: string }): Observable<PayoutAccount> {
    return this.api.put(this.path('/payout-account'), body);
  }
}
