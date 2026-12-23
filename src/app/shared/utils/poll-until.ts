import { Observable, interval, startWith, switchMap, take, takeWhile } from 'rxjs';

/**
 * Asks `load` now, then every `everyMs`, until `done` says yes or `forMs` passes; emits each answer.
 * A payment moves the booking or order through the provider's webhook, usually within seconds.
 */
export function pollUntil<T>(load: () => Observable<T>, done: (value: T) => boolean, everyMs = 2000, forMs = 30000): Observable<T> {
  const tries = Math.max(1, Math.floor(forMs / everyMs));
  return interval(everyMs).pipe(
    startWith(-1),
    take(tries + 1),
    switchMap(() => load()),
    takeWhile((value) => !done(value), true),
  );
}
