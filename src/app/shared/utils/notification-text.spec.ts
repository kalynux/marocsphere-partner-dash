import { TranslateService } from '@ngx-translate/core';
import { AppNotification } from '@core/models/partner';
import { notificationLink, notificationText } from './notification-text';

const DICT: Record<string, string> = {
  'NOTIF_KIND.PROVIDER_BOOKING_CANCELLED.TITLE': 'Booking cancelled',
  'NOTIF_KIND.PROVIDER_BOOKING_CANCELLED.MESSAGE': 'Cancelled by {{cancelledBy}}, {{refundAmount}} refunded',
  'CANCELLED_BY.CLIENT': 'the client',
  'NOTIF_KIND.REPORT_DECIDED_ACTION_TAKEN.TITLE': 'We acted',
  'NOTIF_KIND.REPORT_DECIDED_ACTION_TAKEN.MESSAGE': 'Thank you',
  'NOTIF_KIND.MESSAGE_RECEIVED.TITLE': 'New message',
  'NOTIF_KIND.MESSAGE_RECEIVED.MESSAGE': '{{senderName}}: {{preview}}',
  'NOTIFICATIONS.SUPPORT_TEAM': 'Support',
};

const translate = {
  getCurrentLang: () => 'en',
  instant: (key: string, params: Record<string, unknown> = {}) =>
    key in DICT ? DICT[key].replace(/\{\{(\w+)\}\}/g, (_, p: string) => String(params[p])) : key,
} as unknown as TranslateService;

function notification(over: Partial<AppNotification>): AppNotification {
  return {
    id: 'n1',
    kind: 'PROVIDER_BOOKING_CANCELLED',
    category: 'BOOKING',
    title: 'Réservation annulée',
    message: 'Texte du serveur',
    data: null,
    refType: null,
    refId: null,
    read: false,
    readAt: null,
    createdAt: '2027-01-01T00:00:00Z',
    ...over,
  };
}

describe('notificationText', () => {
  it('translates a known kind with amounts and who cancelled', () => {
    const t = notificationText(notification({ data: { cancelledBy: 'CLIENT', refundAmount: 45050 } }), translate);
    expect(t).toEqual({ title: 'Booking cancelled', message: 'Cancelled by the client, 450.50 MAD refunded' });
  });

  it('has one text per outcome of a report', () => {
    const t = notificationText(notification({ kind: 'REPORT_DECIDED', data: { outcome: 'ACTION_TAKEN' } }), translate);
    expect(t).toEqual({ title: 'We acted', message: 'Thank you' });
  });

  it('names support, which writes under no name', () => {
    const t = notificationText(notification({ kind: 'MESSAGE_RECEIVED', data: { preview: 'Hello' } }), translate);
    expect(t.message).toBe('Support: Hello');
  });

  it('falls back to the stored text for an unknown kind', () => {
    const t = notificationText(notification({ kind: 'SOMETHING_NEW' }), translate);
    expect(t).toEqual({ title: 'Réservation annulée', message: 'Texte du serveur' });
  });
});

describe('notificationLink', () => {
  it('opens the thing the notification is about', () => {
    expect(notificationLink(notification({ refType: 'ORDER', refId: 'o1' }))).toEqual({ path: ['/orders', 'o1'] });
    expect(notificationLink(notification({ refType: 'CONVERSATION', refId: 'c1' }))).toEqual({
      path: ['/messages'],
      query: { conversation: 'c1' },
    });
    expect(notificationLink(notification({ refType: 'CONVERSATION', refId: 'c1', data: { conversationType: 'SUPPORT' } }))).toEqual({
      path: ['/support'],
    });
    expect(notificationLink(notification({ refType: 'RESERVATION', refId: null }))).toBeNull();
    expect(notificationLink(notification({ refType: 'PRODUCT', refId: 'p1' }))).toEqual({ path: ['/products', 'p1'] });
    expect(notificationLink(notification({ refType: 'EXPERIENCE', refId: 'e1' }))).toEqual({ path: ['/experiences', 'e1'] });
    expect(notificationLink(notification({ refType: 'USER' }))).toBeNull();
    expect(notificationLink(notification({ kind: 'REPORT_DECIDED', refType: 'REVIEW', refId: 'r1' }))).toBeNull();
  });
});
