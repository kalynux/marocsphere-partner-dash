import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { environment } from '@env/environment';
import { PartnerRole } from '../models/account';
import { Session, isPartner } from './session';

/** Where someone who is not an artisan or a guide works instead (D-36). */
export function elsewhere(role: string): string {
  return role === 'CLIENT' ? `${environment.siteUrl}/account` : environment.adminDashUrl;
}

/**
 * The dashboard: a signed-in ARTISAN or GUIDE. A visitor goes to the login, which brings them
 * back (`?next=`); a client or a staff member goes to their own app.
 */
export const partnerGuard: CanActivateFn = async (_route, state) => {
  const router = inject(Router);
  const user = await inject(Session).ready();
  if (!user) return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
  if (isPartner(user.role)) return true;
  window.location.assign(elsewhere(user.role));
  return false;
};

/** A page of one role only (products are the artisan's, experiences the guide's). */
export function roleGuard(role: PartnerRole): CanActivateFn {
  return () => {
    const session = inject(Session);
    return session.role() === role || inject(Router).parseUrl('/');
  };
}

/** The login: someone already signed in goes on. */
export const guestGuard: CanActivateFn = async () => {
  // inject() before the await: after it the injection context is gone (NG0203).
  const router = inject(Router);
  const user = await inject(Session).ready();
  if (!user) return true;
  if (isPartner(user.role)) return router.parseUrl('/');
  window.location.assign(elsewhere(user.role));
  return false;
};
