import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Api } from '../api/api';
import { Session } from '../auth/session';
import { Account, AccountFields, EmailChange, EmailPreferences, SessionAnswer } from '../models/account';
import { OwnPlatformReview, Report } from '../models/partner';

/** The user's identity, address, password, emails and review of MarocSphere (`/api/account/…`), and the links of the mails. */
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly api = inject(Api);
  private readonly session = inject(Session);

  update(fields: AccountFields): Observable<Account> {
    return this.api.put<Account>('/account/me', fields).pipe(tap((a) => this.session.updated(a)));
  }

  /** Ends every other session; this browser gets a new cookie. */
  changePassword(currentPassword: string, newPassword: string): Observable<SessionAnswer> {
    return this.api
      .put<SessionAnswer>('/account/password', { currentPassword, newPassword })
      .pipe(tap((a) => this.session.updated(a.user)));
  }

  /** Sends a link to this address if an account has it; the answer never says so. */
  askPasswordReset(email: string): Observable<null> {
    return this.api.post('/auth/password-reset', { email });
  }

  /** Signs nobody in, and ends every session of the account. */
  resetPassword(token: string, newPassword: string): Observable<null> {
    return this.api.post('/auth/password-reset/confirm', { token, newPassword });
  }

  // ── The address ───────────────────────────────────────────────────────────

  /** With the link's token: the account it was sent to, which may not be the one signed in here. */
  confirmEmail(token: string): Observable<null> {
    return this.api.post('/auth/email-verification/confirm', { token });
  }

  /** `null`: a new link is on its way. A time: the address is confirmed already. */
  resendVerification(): Observable<{ emailVerifiedAt: string | null }> {
    return this.api.post('/account/email-verification');
  }

  emailChange(): Observable<EmailChange> {
    return this.api.get('/account/email/change');
  }

  /** Sends a link to the new address; the link before stops working. */
  changeEmail(newEmail: string, currentPassword: string): Observable<EmailChange> {
    return this.api.post('/account/email', { newEmail, currentPassword });
  }

  cancelEmailChange(): Observable<null> {
    return this.api.delete('/account/email/change');
  }

  confirmEmailChange(token: string): Observable<Account> {
    return this.api.post<Account>('/account/email/confirm', { token }).pipe(tap((a) => this.session.updated(a)));
  }

  emailPreferences(): Observable<EmailPreferences> {
    return this.api.get('/account/email-preferences');
  }

  saveEmailPreferences(preferences: EmailPreferences): Observable<EmailPreferences> {
    return this.api.put('/account/email-preferences', preferences);
  }

  /** Tells MarocSphere something is wrong; the answer comes later, as a notification. */
  report(report: Report): Observable<Report> {
    return this.api.post('/account/reports', report);
  }

  // ── My review of MarocSphere ──────────────────────────────────────────────

  platformReview(): Observable<OwnPlatformReview | null> {
    return this.api.get<OwnPlatformReview | null>('/account/platform-review');
  }

  savePlatformReview(rating: number, comment: string): Observable<OwnPlatformReview> {
    return this.api.post<OwnPlatformReview>('/account/platform-review', { rating, comment });
  }

  deletePlatformReview(): Observable<null> {
    return this.api.delete('/account/platform-review');
  }
}
