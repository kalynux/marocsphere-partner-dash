import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { AppNotification } from '@core/models/partner';
import { NotificationsService } from '@core/services/notifications.service';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey } from '@shared/utils/errors';
import { notificationLink, notificationText } from '@shared/utils/notification-text';
import { PagedList } from '@shared/utils/paged-list';

@Component({
  selector: 'app-notifications-page',
  imports: [TranslatePipe, Icon, Pager, WhenPipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="page-title">{{ 'NOTIFICATIONS.TITLE' | translate }}</h1>
      <div class="flex gap-2">
        <button type="button" class="chip" [class.chip-active]="unreadOnly()" (click)="toggleUnread()">{{ 'NOTIFICATIONS.UNREAD_ONLY' | translate }}</button>
        <button type="button" class="btn-ghost" [disabled]="!bell.unread()" (click)="readAll()">{{ 'NOTIFICATIONS.READ_ALL' | translate }}</button>
      </div>
    </div>

    <div class="mt-5">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" message="NOTIFICATIONS.EMPTY" />
      } @else {
        <ul class="card divide-y divide-border p-0">
          @for (n of list.items(); track n.id) {
            <li class="flex items-start gap-3 p-4" [class.bg-amber-50/40]="!n.read">
              <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" [class.bg-primary]="!n.read"></span>
              <button type="button" class="min-w-0 flex-1 text-start" (click)="open(n)">
                <p class="text-sm font-semibold">{{ text(n).title }}</p>
                <p class="mt-0.5 text-sm text-muted-foreground">{{ text(n).message }}</p>
                <p class="mt-1 text-xs text-muted-foreground">{{ n.createdAt | when }}</p>
              </button>
              <button type="button" class="rounded p-1 text-muted-foreground hover:bg-muted" (click)="remove(n)" [attr.aria-label]="'COMMON.DELETE' | translate">
                <app-icon name="trash" [size]="16" />
              </button>
            </li>
          }
        </ul>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class NotificationsPage implements OnInit {
  protected readonly bell = inject(NotificationsService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  protected readonly unreadOnly = signal(false);
  protected readonly list = new PagedList<AppNotification>((q) => this.bell.list(q), () => ({ unread: this.unreadOnly() || null }));

  ngOnInit(): void {
    this.list.load();
    this.bell.refresh();
  }

  protected text(n: AppNotification) {
    return notificationText(n, this.translate);
  }

  protected toggleUnread(): void {
    this.unreadOnly.update((v) => !v);
    this.list.load();
  }

  protected open(n: AppNotification): void {
    if (!n.read) {
      this.bell.read(n.id).subscribe({ next: (updated) => this.list.replace(updated, (a, b) => a.id === b.id), error: () => undefined });
    }
    const link = notificationLink(n);
    if (link) void this.router.navigate(link.path, { queryParams: link.query });
  }

  protected readAll(): void {
    this.bell.readAll().subscribe({ next: () => this.list.reload(), error: (e: unknown) => this.toasts.error(errorKey(e)) });
  }

  protected remove(n: AppNotification): void {
    this.bell.remove(n.id).subscribe({
      next: () => this.list.reload(),
      // Deleted already, in another tab: the list says so.
      error: (e: unknown) => (ApiError.from(e).status === 404 ? this.list.reload() : this.toasts.error(errorKey(e))),
    });
  }
}
