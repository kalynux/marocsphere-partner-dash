import { TranslateService } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { errorKey } from './errors';
import { formatWait, messageText } from './message';

const translate = {
  getCurrentLang: () => 'en',
  instant: (key: string, params: Record<string, unknown> = {}) => `${key} ${params['wait'] ?? ''}`.trim(),
} as unknown as TranslateService;

describe('formatWait', () => {
  it('says a wait in words, rounded up', () => {
    expect(formatWait(40, 'en-GB')).toBe('40 seconds');
    expect(formatWait(60, 'en-GB')).toBe('1 minute');
    expect(formatWait(185, 'en-GB')).toBe('4 minutes');
    expect(formatWait(3570, 'en-GB')).toBe('1 hour');
    expect(formatWait(240, 'fr-FR').replace(/\s/g, ' ')).toBe('4 minutes');
    expect(formatWait(240, 'ar-MA')).toContain('دقائق');
  });
});

describe('a refusal with a wait', () => {
  const limited = new ApiError('RATE_LIMITED', '', 429, { retryAfterSeconds: 240 });

  it('carries the time, with the text of the page when it has one', () => {
    expect(messageText(errorKey(limited), translate)).toBe('ERRORS.RATE_LIMITED 4 minutes');
    expect(messageText(errorKey(limited, { RATE_LIMITED: 'CHAT.ERROR_TOO_FAST' }), translate)).toBe('CHAT.ERROR_TOO_FAST 4 minutes');
  });

  it('waits a minute when the answer does not say', () => {
    expect(new ApiError('RATE_LIMITED', '', 429).retryAfterSeconds).toBe(60);
    expect(new ApiError('CONFLICT', '', 409).retryAfterSeconds).toBeNull();
  });
});

describe('a server bug', () => {
  it('gives the reference that finds it in the logs', () => {
    expect(errorKey(new ApiError('INTERNAL_SERVER_ERROR', '', 500, null, 'r1'))).toEqual({ key: 'ERRORS.GENERIC_REFERENCE', params: { requestId: 'r1' } });
  });
});
