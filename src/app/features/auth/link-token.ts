import { Location } from '@angular/common';
import { Signal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

/**
 * The token of a mail's link (`#token=…`), taken out of the address bar as soon as it is read: it
 * stays in this page's memory only. `''` when there is none. Call it in a field of the page. A
 * newer link opened in the same tab replaces it, and `renewed` is called.
 */
export function linkToken(renewed: () => void): Signal<string> {
  const location = inject(Location);
  const token = signal('');
  inject(ActivatedRoute)
    .fragment.pipe(takeUntilDestroyed())
    .subscribe((fragment) => {
      const found = /(?:^|&)token=([^&]+)/.exec(fragment ?? '')?.[1];
      if (!found) return;
      const again = token() !== '';
      token.set(found);
      location.replaceState(location.path(false));
      if (again) renewed();
    });
  return token.asReadonly();
}
