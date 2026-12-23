import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { AppNotification } from '../models/partner';

const EVERY_MS = 60_000;

/** The bell and the notifications page (`/api/account/notifications`). There is no push: poll. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly api = inject(Api);
  readonly unread = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /** Counts now, then every minute while the tab is visible. */
  start(): void {
    if (this.timer) return;
    this.refresh();
    this.timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.refresh();
    }, EVERY_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.unread.set(0);
  }

  refresh(): void {
    this.api.get<{ count: number }>('/account/notifications/unread-count').subscribe({
      next: (r) => this.unread.set(r.count),
      error: () => undefined,
    });
  }

  list(query: Query): Observable<Page<AppNotification>> {
    return this.api.page('/account/notifications', query);
  }

  read(id: string): Observable<AppNotification> {
    return this.api.patch<AppNotification>(`/account/notifications/${id}/read`).pipe(tap(() => this.refresh()));
  }

  readAll(): Observable<{ updated: number }> {
    return this.api.patch<{ updated: number }>('/account/notifications/read-all').pipe(tap(() => this.unread.set(0)));
  }

  remove(id: string): Observable<null> {
    return this.api.delete<null>(`/account/notifications/${id}`).pipe(tap(() => this.refresh()));
  }
}
