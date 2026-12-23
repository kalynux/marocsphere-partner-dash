import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { API_ORIGIN } from './api-origin';
import { Session } from '../auth/session';

/**
 * Sends the session cookie (`ms_session`, httpOnly, D-40) with every API call, and treats any
 * `401` from a signed-in route as "the session is over". The token itself is never visible to
 * page scripts, so there is nothing else to attach.
 */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  const origin = inject(API_ORIGIN);
  if (!req.url.startsWith(origin)) return next(req);
  const session = inject(Session);
  return next(req.clone({ withCredentials: true })).pipe(
    tap({
      error: (e: unknown) => {
        if (e instanceof HttpErrorResponse && e.status === 401 && !req.url.includes('/api/auth/')) {
          session.ended();
        }
      },
    }),
  );
};
