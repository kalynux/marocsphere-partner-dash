import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, map, tap } from 'rxjs';
import { Api } from '../api/api';
import { ApiError } from '../api/api-error';
import { Account, PartnerRole, SessionAnswer } from '../models/account';

/** True for the two roles this app serves. */
export function isPartner(role: string | null | undefined): role is PartnerRole {
  return role === 'ARTISAN' || role === 'GUIDE';
}

/**
 * Who is signed in. The session is an httpOnly cookie the page cannot read (D-40), shared with
 * the public site through the parent domain, so the truth is `GET /api/account/me`: asked once,
 * then kept in step by login, logout and any `401`.
 */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(Api);

  /** `null` while unknown or signed out; see {@link status}. */
  readonly user = signal<Account | null>(null);
  readonly status = signal<'unknown' | 'signed-in' | 'signed-out'>('unknown');
  /** `ARTISAN` or `GUIDE` for a partner; `null` otherwise. */
  readonly role = computed<PartnerRole | null>(() => {
    const role = this.user()?.role;
    return isPartner(role) ? role : null;
  });
  /** The path segment of the partner routes: `/api/artisan/…` or `/api/guide/…`. */
  readonly base = computed(() => (this.role() === 'GUIDE' ? '/guide' : '/artisan'));
  readonly displayName = computed(() => {
    const u = this.user();
    return u ? `${u.firstName} ${u.lastName}`.trim() : '';
  });

  private loading: Promise<Account | null> | null = null;

  /** Resolves once the session is known. */
  ready(): Promise<Account | null> {
    if (this.status() !== 'unknown') return Promise.resolve(this.user());
    this.loading ??= firstValueFrom(this.api.get<Account>('/account/me'))
      .then((account) => this.set(account))
      .catch((e: unknown) => {
        // A network failure is not "signed out", but there is nothing better to show.
        if (!ApiError.from(e).isUnauthorized) console.warn('Session check failed', e);
        return this.set(null);
      })
      .finally(() => (this.loading = null));
    return this.loading;
  }

  login(email: string, password: string): Observable<Account> {
    return this.api.post<SessionAnswer>('/auth/login', { email, password }).pipe(map((answer) => this.set(answer.user)!));
  }

  logout(): Observable<null> {
    return this.api.post<null>('/auth/logout').pipe(tap({ next: () => this.set(null), error: () => this.set(null) }));
  }

  /** Reads the account again (confirmed in another tab, changed elsewhere), then calls `done`; quiet on failure. */
  refresh(done: () => void = () => undefined): void {
    this.api.get<Account>('/account/me').subscribe({
      next: (account) => {
        this.set(account);
        done();
      },
      error: () => done(),
    });
  }

  /** Called on any `401`: the cookie is gone, expired or revoked. */
  ended(): void {
    if (this.status() === 'signed-in') this.set(null);
  }

  /** Keeps the displayed name in step after `PUT /api/account/me` or a password change. */
  updated(account: Account): void {
    this.set(account);
  }

  private set(account: Account | null): Account | null {
    this.user.set(account);
    this.status.set(account ? 'signed-in' : 'signed-out');
    return account;
  }
}
