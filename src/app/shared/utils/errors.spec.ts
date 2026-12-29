import { HttpErrorResponse } from '@angular/common/http';
import { errorKey, fieldErrors, problemsOf } from './errors';

function apiError(status: number, code: string, details?: Record<string, unknown>) {
  return new HttpErrorResponse({
    status,
    error: { success: false, requestId: 'r', error: { code, message: code, statusCode: status, details } },
  });
}

describe('errorKey', () => {
  it('prefers the codes a page knows', () => {
    expect(errorKey(apiError(409, 'BOOKING_INVALID_STATUS'), { BOOKING_INVALID_STATUS: 'RESERVATION.ERROR_STATUS' })).toBe(
      'RESERVATION.ERROR_STATUS',
    );
  });

  it('maps generic codes', () => {
    expect(errorKey(new HttpErrorResponse({ status: 0 }))).toBe('ERRORS.NETWORK');
    expect(errorKey(apiError(400, 'VALIDATION_ERROR'))).toBe('ERRORS.VALIDATION');
    expect(errorKey(apiError(413, 'UPLOAD_TOO_LARGE'))).toBe('IMAGES.ERROR_TOO_LARGE');
    expect(errorKey(apiError(400, 'SOMETHING_NEW'))).toBe('ERRORS.GENERIC');
    expect(errorKey(apiError(500, 'INTERNAL_SERVER_ERROR'))).toEqual({ key: 'ERRORS.GENERIC_REFERENCE', params: { requestId: 'r' } });
  });
});

describe('fieldErrors and problemsOf', () => {
  it('reads field messages of a validation error only', () => {
    expect(fieldErrors(apiError(400, 'VALIDATION_ERROR', { fields: { price: 'A price is required' } }))).toEqual({
      price: 'FIELD.REQUIRED',
    });
    expect(fieldErrors(apiError(409, 'CONFLICT', { fields: { price: 'x' } }))).toEqual({});
  });

  it('reads publish problems', () => {
    expect(problemsOf(apiError(409, 'PRODUCT_NOT_PUBLISHABLE', { problems: ['an image', 'a price'] }))).toEqual([
      'an image',
      'a price',
    ]);
    expect(problemsOf(apiError(409, 'PRODUCT_NOT_PUBLISHABLE'))).toEqual([]);
  });
});
