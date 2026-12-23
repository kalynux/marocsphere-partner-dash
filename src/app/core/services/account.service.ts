import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Api } from '../api/api';
import { Session } from '../auth/session';
import { Account, AccountFields, SessionAnswer } from '../models/account';
import { OwnPlatformReview } from '../models/partner';

/** The signed-in user's identity, password and review of MarocSphere (`/api/account/…`). */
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
