import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../api/api-error';
import { API_ORIGIN } from '../api/api-origin';
import { ErrorReporter, reportBlocked } from './error-reporter';
import { ERROR_REPORTER, ReportingErrorHandler, reportFailuresInterceptor } from './report-errors';

type Sent = Record<string, unknown>;

function reporter(hosted = true, release: string | undefined = 'sha-1a2b3c4') {
  const sent: Sent[] = [];
  return { sent, reporter: new ErrorReporter((body) => sent.push(body as Sent), hosted, release) };
}

describe('ErrorReporter', () => {
  it('cuts what the API would refuse as too long', () => {
    const { sent, reporter: r } = reporter();
    r.report({ name: 'N'.repeat(200), message: 'm'.repeat(3000), stack: 's'.repeat(20_000), requestId: 'not an id' });
    const [body] = sent;
    expect([body['name'], body['message'], body['stack']].map((x) => (x as string).length)).toEqual([100, 2000, 16_000]);
    expect(body).toMatchObject({ app: 'PARTNER', page: location.pathname, release: 'sha-1a2b3c4', requestId: undefined });
  });

  it('tells the same error once', () => {
    const { sent, reporter: r } = reporter();
    r.report({ name: 'TypeError', message: 'x is undefined' });
    r.report({ name: 'TypeError', message: 'x is undefined' });
    r.report({ name: 'TypeError', message: 'y is undefined' });
    expect(sent).toHaveLength(2);
  });

  it('tells nothing from a developer’s computer', () => {
    const { sent, reporter: r } = reporter(false);
    r.report({ name: 'TypeError' });
    expect(sent).toEqual([]);
  });
});

describe('reportBlocked', () => {
  const blocked = (over: Partial<SecurityPolicyViolationEvent>) =>
    ({ sourceFile: '', blockedURI: 'https://evil.example/collect?name=Nadia', effectiveDirective: 'connect-src', ...over }) as SecurityPolicyViolationEvent;

  it('names the address without its path', () => {
    const { sent, reporter: r } = reporter();
    reportBlocked(blocked({}), r);
    reportBlocked(blocked({ blockedURI: 'inline', effectiveDirective: 'script-src-elem' }), r);
    expect(sent.map((s) => s['message'])).toEqual(['connect-src blocked https://evil.example', 'script-src-elem blocked inline']);
  });

  it('leaves the visitor’s extensions out', () => {
    const { sent, reporter: r } = reporter();
    reportBlocked(blocked({ sourceFile: 'chrome-extension://abc/x.js' }), r);
    reportBlocked(blocked({ blockedURI: 'moz-extension://abc' }), r);
    expect(sent).toEqual([]);
  });
});

describe('what is told', () => {
  function setUp() {
    const { sent, reporter: r } = reporter();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([reportFailuresInterceptor])),
        provideHttpClientTesting(),
        { provide: API_ORIGIN, useValue: 'https://api.example' },
        { provide: ERROR_REPORTER, useValue: r },
        { provide: ErrorHandler, useClass: ReportingErrorHandler },
      ],
    });
    const ask = (path: string, status: number, body: object) => {
      TestBed.inject(HttpClient).get(`https://api.example${path}`).subscribe({ error: () => undefined });
      TestBed.inject(HttpTestingController).expectOne(`https://api.example${path}`).flush(body, { status, statusText: 'x' });
    };
    return { sent, ask, handler: TestBed.inject(ErrorHandler) };
  }

  it('is a failure of the API, by route and with its reference; never a refusal', () => {
    const { sent, ask } = setUp();
    ask('/api/artisan/orders/6b2e446030a1b2a0d4b9fddc/label', 500, { requestId: 'r-1', error: { code: 'INTERNAL_ERROR' } });
    ask('/api/artisan/orders/6b2e446030a1b2a0d4b9fddc', 404, { requestId: 'r-2', error: { code: 'NOT_FOUND' } });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ name: 'ApiError', message: '500 INTERNAL_ERROR GET /api/artisan/orders/{id}/label', requestId: 'r-1' });
  });

  it('is an exception, not an answer nobody read', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { sent, handler } = setUp();
    handler.handleError(new ApiError('NOT_FOUND', '', 404));
    handler.handleError(new DOMException('gone', 'AbortError'));
    handler.handleError(new TypeError('x is undefined'));
    expect(sent.map((s) => `${s['name']}: ${s['message']}`)).toEqual(['TypeError: x is undefined']);
    quiet.mockRestore();
  });
});
