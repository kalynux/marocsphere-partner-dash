import { TranslateService } from '@ngx-translate/core';
import { AppNotification } from '@core/models/partner';
import { formatDateTime, formatMad, localeOf } from './format';

/** The kinds artisans and guides receive, translated here (`NOTIF_KIND.<kind>.TITLE` / `.MESSAGE`). */
export const PARTNER_KINDS = [
  'PROVIDER_BOOKING_TO_ANSWER',
  'PROVIDER_BOOKING_EXPIRED',
  'PROVIDER_BOOKING_CANCELLED',
  'PROVIDER_ORDER_TO_SHIP',
  'PROVIDER_ORDER_CANCELLED',
  'PROVIDER_ORDER_RETURNED',
  'PROVIDER_REVIEW_RECEIVED',
  'PROVIDER_PAYOUT_PAID',
  'PAYOUT_ACCOUNT_CHANGED',
  'MESSAGE_RECEIVED',
  'SUPPORT_CONVERSATION_CLOSED',
] as const;

const TIMES = ['startAt', 'confirmBy', 'shipBy'];
const AMOUNTS = ['amount', 'refundAmount'];

/**
 * A notification's title and text in the interface language, from its `kind` and `data`, with
 * times shown in Morocco and amounts in MAD; the API's stored French text for a kind this app
 * does not know yet.
 */
export function notificationText(n: AppNotification, translate: TranslateService): { title: string; message: string } {
  const locale = localeOf(translate.getCurrentLang());
  const data = (n.data ?? {}) as Record<string, unknown>;
  const params: Record<string, unknown> = { ...data };
  for (const key of TIMES) if (typeof data[key] === 'string') params[key] = formatDateTime(data[key] as string, locale, (data['timezone'] as string) || undefined);
  for (const key of AMOUNTS) if (typeof data[key] === 'number') params[key] = formatMad(data[key] as number, locale);
  if (typeof data['cancelledBy'] === 'string') params['cancelledBy'] = translate.instant(`CANCELLED_BY.${data['cancelledBy']}`);
  const base = `NOTIF_KIND.${n.kind}`;
  const title = translate.instant(`${base}.TITLE`, params) as string;
  if (title === `${base}.TITLE`) return { title: n.title, message: n.message };
  const message = translate.instant(`${base}.MESSAGE`, params) as string;
  return { title, message: message === `${base}.MESSAGE` ? n.message : message };
}

/** Where a click on a notification goes in this app, if anywhere. */
export function notificationLink(n: AppNotification): { path: string[]; query?: Record<string, string> } | null {
  switch (n.refType) {
    case 'RESERVATION':
      return n.refId ? { path: ['/reservations', n.refId] } : null;
    case 'ORDER':
      return n.refId ? { path: ['/orders', n.refId] } : null;
    case 'REVIEW':
      return { path: ['/reviews'] };
    case 'PAYOUT':
      return n.refId ? { path: ['/payouts', n.refId] } : null;
    case 'PAYOUT_ACCOUNT':
      return { path: ['/payout-account'] };
    case 'CONVERSATION':
      if (n.data?.['conversationType'] === 'SUPPORT' || n.kind === 'SUPPORT_CONVERSATION_CLOSED') return { path: ['/support'] };
      return n.refId ? { path: ['/messages'], query: { conversation: n.refId } } : null;
    default:
      return null;
  }
}
