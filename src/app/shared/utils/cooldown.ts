import { DestroyRef, inject, signal } from '@angular/core';
import { ApiError } from '@core/api/api-error';

/**
 * Keeps a button off after a `429 RATE_LIMITED`, for the time the API gave. Create it as a field
 * of a component: it stops with it.
 */
export class Cooldown {
  readonly active = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /** Starts when the failure is a `429`; any other failure changes nothing. */
  startIfLimited(e: unknown): void {
    const seconds = ApiError.from(e).retryAfterSeconds;
    if (seconds === null) return;
    this.stop();
    this.active.set(true);
    this.timer = setTimeout(() => this.active.set(false), seconds * 1000);
  }

  private stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
