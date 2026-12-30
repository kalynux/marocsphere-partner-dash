import { TranslateService } from '@ngx-translate/core';
import { AppNotification } from '@core/models/partner';
import { formatDateTime, formatMad, localeOf } from './format';

const TIMES = ['startAt', 'confirmBy', 'shipBy'];
const AMOUNTS = ['amount', 'refundAmount'];

/**
 * A notification's title and text in the interface language, from its `kind` and `data`, with
 * times shown in Morocco and amounts in MAD; the API's stored French text for a kind this app
 * does not know yet. The kinds this app translates are listed in `scripts/check-i18n.mjs`
 * (`PARTNER_KINDS`), so the translation check sees their keys.
 */
export function notificationText(n: AppNotification, translate: TranslateService): { title: string; message: string } {
  const locale = localeOf(translate.getCurrentLang());
  const data = (n.data ?? {}) as Record<string, unknown>;
  const params: Record<string, unknown> = { ...data };
  for (const key of TIMES) if (typeof data[key] === 'string') params[key] = formatDateTime(data[key] as string, locale, (data['timezone'] as string) || undefined);
  for (const key of AMOUNTS) if (typeof data[key] === 'number') params[key] = formatMad(data[key] as number, locale);
  if (typeof data['cancelledBy'] === 'string') params['cancelledBy'] = translate.instant(`CANCELLED_BY.${data['cancelledBy']}`);
  // Support writes under no name.
  if (n.kind === 'MESSAGE_RECEIVED' && !data['senderName']) params['senderName'] = translate.instant('NOTIFICATIONS.SUPPORT_TEAM');
  const base = `NOTIF_KIND.${textKey(n.kind, data)}`;
  const title = translate.instant(`${base}.TITLE`, params) as string;
  if (title === `${base}.TITLE`) return { title: n.title, message: n.message };
  const message = translate.instant(`${base}.MESSAGE`, params) as string;
  return { title, message: message === `${base}.MESSAGE` ? n.message : message };
}

/** One text per outcome of a report, and per cause of a cancelled departure. */
function textKey(kind: string, data: Record<string, unknown>): string {
  if (kind === 'REPORT_DECIDED') return `${kind}_${data['outcome']}`;
  return kind === 'PROVIDER_DEPARTURE_CANCELLED' ? `${kind}_${data['cause']}` : kind;
}

/** Where a click on a notification goes in this app, if anywhere. */
export function notificationLink(n: AppNotification): { path: string[]; query?: Record<string, string> } | null {
  // What was reported may have been hidden, and is not the person's own.
  if (n.kind === 'REPORT_DECIDED') return null;
  switch (n.refType) {
    case 'PRODUCT':
      return n.refId ? { path: ['/products', n.refId] } : null;
    case 'EXPERIENCE':
      return n.refId ? { path: ['/experiences', n.refId] } : null;
    case 'RESERVATION':
      return n.refId ? { path: ['/reservations', n.refId] } : null;
    case 'DEPARTURE':
      return n.refId ? { path: ['/departures', n.refId] } : null;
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
