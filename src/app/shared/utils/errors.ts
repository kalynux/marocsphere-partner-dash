import { ApiError } from '@core/api/api-error';

/**
 * The translation key of a failure. Codes the pages handle themselves come first in `known`
 * (a map from error code to key); then the generic ones.
 */
export function errorKey(e: unknown, known: Record<string, string> = {}): string {
  const error = ApiError.from(e);
  if (known[error.code]) return known[error.code];
  switch (error.code) {
    case 'NETWORK_ERROR':
      return 'ERRORS.NETWORK';
    case 'CONFLICT':
      return 'ERRORS.CONFLICT';
    case 'VALIDATION_ERROR':
    case 'REQUEST_MALFORMED':
      return 'ERRORS.VALIDATION';
    case 'NOT_FOUND':
      return 'ERRORS.NOT_FOUND';
    case 'AUTH_FORBIDDEN':
      return 'ERRORS.FORBIDDEN';
    case 'AUTH_WRONG_PASSWORD':
      return 'ERRORS.WRONG_PASSWORD';
    case 'UPLOAD_NOT_AN_IMAGE':
      return 'IMAGES.ERROR_NOT_IMAGE';
    case 'UPLOAD_TOO_LARGE':
      return 'IMAGES.ERROR_TOO_LARGE';
    case 'PRODUCT_IMAGE_LIMIT_REACHED':
    case 'EXPERIENCE_IMAGE_LIMIT_REACHED':
      return 'IMAGES.ERROR_LIMIT';
    case 'STORAGE_UNAVAILABLE':
    case 'PAYMENT_UNAVAILABLE':
    case 'SHIPPING_UNAVAILABLE':
      return 'ERRORS.UNAVAILABLE';
    default:
      return 'ERRORS.GENERIC';
  }
}

/** The field messages of a `400 VALIDATION_ERROR` (the API's English sentences), or `{}`. */
export function fieldErrors(e: unknown): Record<string, string> {
  const error = ApiError.from(e);
  return error.code === 'VALIDATION_ERROR' ? error.fields : {};
}

/** The publish problems of a `409 …_NOT_PUBLISHABLE` (`details.problems`), or `[]`. */
export function problemsOf(e: unknown): string[] {
  const problems = ApiError.from(e).details?.['problems'];
  return Array.isArray(problems) ? problems.map(String) : [];
}
