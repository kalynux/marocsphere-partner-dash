import { environment } from '@env/environment';

/** The version of the app, given when its image is built (Dockerfile, `--define`); absent elsewhere. */
declare const APP_RELEASE: string | undefined;

/** What went wrong. Never a name, an email, or anything a person typed. */
export interface ErrorReport {
  name: string;
  message?: string;
  stack?: string;
  requestId?: string | null;
}

/**
 * Tells the API what the code did not expect, and the team is warned (`docs/partner/error-reports.md`).
 * The person sees nothing. An error that repeats is told once per page; a report that fails is forgotten.
 */
export class ErrorReporter {
  private readonly told = new Set<string>();

  constructor(
    private readonly send: (body: unknown) => void,
    /** A developer's computer tells nothing. */
    private readonly hosted: boolean,
    private readonly release: string | undefined,
  ) {}

  report({ name, message, stack, requestId }: ErrorReport): void {
    if (!this.hosted) return;
    const page = location.pathname.slice(0, 500);
    const same = `${page} ${name} ${message}`;
    if (this.told.has(same)) return;
    this.told.add(same);
    this.send({
      app: 'PARTNER',
      name: name.trim().slice(0, 100) || 'Error',
      message: message?.slice(0, 2000),
      stack: stack?.slice(0, 16_000),
      page,
      requestId: requestId && /^[\w.-]{1,64}$/.test(requestId) ? requestId : undefined,
      release: this.release || undefined,
    });
  }
}

export const errorReporter = new ErrorReporter(
  (body) => {
    fetch(`${environment.apiUrl}/api/public/error-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'omit',
      // Still sent when the person leaves the page.
      keepalive: true,
    }).catch(() => undefined);
  },
  environment.production && location.protocol === 'https:',
  typeof APP_RELEASE === 'string' ? APP_RELEASE : undefined,
);

/** Tells what the Content-Security-Policy blocks: a new address the app needs, or a script nobody wants. */
export function reportBlocked(e: SecurityPolicyViolationEvent, reporter: ErrorReporter = errorReporter): void {
  const extension = /^(chrome|moz|safari-web)-extension/;
  if (extension.test(e.sourceFile) || extension.test(e.blockedURI)) return;
  // The address without its path: it may hold something personal.
  const blocked = URL.canParse(e.blockedURI) ? new URL(e.blockedURI).origin : e.blockedURI;
  reporter.report({ name: 'ContentSecurityPolicyViolation', message: `${e.effectiveDirective} blocked ${blocked}` });
}
