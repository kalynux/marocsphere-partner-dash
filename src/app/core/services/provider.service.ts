import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { Session } from '../auth/session';
import {
  Conversation,
  Earning,
  EarningSummary,
  Message,
  Payout,
  PayoutAccount,
  ProviderReservation,
  ProviderReview,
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
