import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { ErrorHandler, Injectable, InjectionToken, inject } from '@angular/core';
import { tap } from 'rxjs';
import { ApiError } from '../api/api-error';
import { API_ORIGIN } from '../api/api-origin';
import { ErrorReporter, errorReporter } from './error-reporter';

export const ERROR_REPORTER = new InjectionToken<ErrorReporter>('ERROR_REPORTER', { providedIn: 'root', factory: () => errorReporter });

/** Angular's last resort: exceptions, and promises nobody caught. */
@Injectable()
export class ReportingErrorHandler extends ErrorHandler {
  private readonly reporter = inject(ERROR_REPORTER);

  override handleError(error: unknown): void {
    super.handleError(error);
    // The API's refusals are answers, and its failures are told by the interceptor. A call given up is no error.
    if (error instanceof ApiError || error instanceof HttpErrorResponse) return;
    if (error instanceof DOMException && error.name === 'AbortError') return;
    if (error instanceof Error) this.reporter.report({ name: error.name, message: error.message, stack: error.stack });
    else this.reporter.report({ name: 'Error', message: String(error) });
  }
}

/** Tells the API's answers `500` to `599`, by route: the ids in it would make each one a new problem. */
export const reportFailuresInterceptor: HttpInterceptorFn = (req, next) => {
  const origin = inject(API_ORIGIN);
  const reporter = inject(ERROR_REPORTER);
  if (!req.url.startsWith(origin)) return next(req);
  return next(req).pipe(
    tap({
      error: (e: unknown) => {
        if (!(e instanceof HttpErrorResponse) || e.status < 500 || e.status > 599) return;
        const { code, requestId } = ApiError.from(e);
        const route = req.url.slice(origin.length).replace(/\/[0-9a-f]{24}(?=\/|$)/g, '/{id}');
        reporter.report({ name: 'ApiError', message: `${e.status} ${code} ${req.method} ${route}`, requestId });
      },
    }),
  );
};
