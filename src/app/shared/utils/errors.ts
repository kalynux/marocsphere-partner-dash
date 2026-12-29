import { ApiError } from '@core/api/api-error';
import { fieldMessage } from './field-message';
import { Message } from './message';

/**
 * What to say of a failure. Codes the pages handle themselves come first in `known` (a map from
 * error code to key); then the generic ones. A `429` carries the time to wait, and a server bug
 * the reference that finds it in the server's logs: show the answer with the `say` pipe or a toast.
 */
export function errorKey(e: unknown, known: Record<string, string> = {}): Message {
  const error = ApiError.from(e);
  if (error.retryAfterSeconds !== null) {
    return { key: known[error.code] ?? 'ERRORS.RATE_LIMITED', params: { retryAfterSeconds: error.retryAfterSeconds } };
  }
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
    case 'EMAIL_NOT_VERIFIED':
      return 'EMAIL_VERIFICATION.REFUSED';
    case 'UPLOAD_NOT_AN_IMAGE':
      return 'IMAGES.ERROR_NOT_IMAGE';
    case 'UPLOAD_TOO_LARGE':
      return 'IMAGES.ERROR_TOO_LARGE';
    case 'UPLOAD_IMAGE_UNREADABLE':
      return 'IMAGES.ERROR_UNREADABLE';
    case 'UPLOAD_IMAGE_TOO_MANY_PIXELS':
      return { key: 'IMAGES.ERROR_TOO_MANY_PIXELS', params: error.details ?? {} };
    case 'UPLOAD_BUSY':
      return 'IMAGES.ERROR_BUSY';
    case 'PRODUCT_IMAGE_LIMIT_REACHED':
    case 'EXPERIENCE_IMAGE_LIMIT_REACHED':
      return 'IMAGES.ERROR_LIMIT';
    case 'STORAGE_UNAVAILABLE':
    case 'PAYMENT_UNAVAILABLE':
    case 'SHIPPING_UNAVAILABLE':
    case 'SYSTEM_NOT_READY':
      return 'ERRORS.UNAVAILABLE';
    default:
      if (error.status >= 500 && error.requestId) return { key: 'ERRORS.GENERIC_REFERENCE', params: { requestId: error.requestId } };
      return 'ERRORS.GENERIC';
  }
}

/** What to say under each wrong field of a `400 VALIDATION_ERROR`, by the field's path; else `{}`. */
export function fieldErrors(e: unknown): Record<string, Message> {
  const error = ApiError.from(e);
  if (error.code !== 'VALIDATION_ERROR') return {};
  const said = Object.entries(error.fields).map(([path, sentence]) => [path, fieldMessage(sentence)] as const);
  // An entry of a list (`languages[1]`) is told under the list too: it has one field on the screen.
  const lists = said.filter(([path]) => path.endsWith(']')).map(([path, message]) => [path.replace(/\[\d+\]$/, ''), message] as const);
  return Object.fromEntries([...lists, ...said]);
}

/** The publish problems of a `409 …_NOT_PUBLISHABLE` (`details.problems`), or `[]`. */
export function problemsOf(e: unknown): string[] {
  const problems = ApiError.from(e).details?.['problems'];
  return Array.isArray(problems) ? problems.map(String) : [];
}
