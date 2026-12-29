import { Type } from '@angular/core';
import { ArtisanOrder, Earning, Payout, ProviderReservation } from '@core/models/partner';
import { openPage } from '../testing/pages';
import { EarningsPage } from './earnings/earnings-page';
import { OrdersPage } from './orders/orders-page';
import { ReservationsPage } from './reservations/reservations-page';

const list = <T>(...items: Partial<T>[]) => ({ items, meta: { total: items.length, page: 1, limit: 20, pages: 1 } });
const client = { id: 'c1', userId: 'u2', firstName: 'Emma', lastName: 'Martin', phone: null };

const order: Partial<ArtisanOrder> = { id: 'o1', reference: 'MS-O-1', status: 'TO_SHIP', client, items: [], itemsSubtotal: 45_000, paidAt: '2026-12-25T10:00:00Z', shipBy: '2099-01-09T09:00:00Z' };
const orders = list<ArtisanOrder>(order, { ...order, id: 'o2', status: 'SHIPPED' });
const bookings = list<ProviderReservation>({
  id: 'r1',
  reference: 'MS-B-1',
  title: 'Workshop',
  status: 'AWAITING_CONFIRMATION',
  client,
  participants: 2,
  hours: null,
  startAt: '2099-01-10T09:00:00Z',
  timezone: 'Africa/Casablanca',
  confirmBy: '2099-01-09T09:00:00Z',
  amount: 60_000,
});
const earnings = list<Earning>({
  id: 'e1',
  reference: 'MS-B-1',
  sourceType: 'BOOKING',
  reservationId: 'r1',
  status: 'HELD',
  holdUntil: '2099-01-09T09:00:00Z',
  gross: 60_000,
  commission: 6_000,
  commissionPercent: 10,
  net: 54_000,
  refunded: 0,
  createdAt: '2026-12-25T10:00:00Z',
});
const payouts = list<Payout>({ id: 'p1', reference: 'MS-V-1', status: 'PAID', amount: 54_000, createdAt: '2026-12-25T10:00:00Z', paidAt: null });

/** On a phone each row is a stacked item: its headings are no longer above it, so every cell carries its own. */
describe('a list on a phone', () => {
  const cases: [string, Type<unknown>, string, Record<string, unknown>][] = [
    ['orders', OrdersPage, '/orders', { 'GET /artisan/orders': orders }],
    ['bookings', ReservationsPage, '/reservations', { 'GET /artisan/reservations': bookings }],
    ['earnings', EarningsPage, '/earnings', { 'GET /artisan/earnings': earnings }],
    ['payouts', EarningsPage, '/earnings?tab=payouts', { 'GET /artisan/payouts': payouts }],
  ];

  it.each(cases)('says what each value is: %s', async (_, page, url, answers) => {
    const { el } = await openPage(page, url, answers);
    const headings = [...el.querySelectorAll('th')].map((h) => h.textContent);
    const rows = [...el.querySelectorAll('tbody tr')];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const cells = [...row.querySelectorAll('td')];
      expect(cells.length).toBe(headings.length);
      expect(row.querySelectorAll('.cell-title a').length).toBe(1);
      expect(row.querySelector('.cell-status')!.textContent).toContain('_STATUS.');
      cells.forEach((cell, i) => {
        if (!cell.matches('.cell-title, .cell-status')) expect(cell.dataset['label']).toBe(headings[i]);
      });
    }
  });

  it.each(cases)('stays a table for a screen reader, with one stop per row on the keyboard: %s', async (_, page, url, answers) => {
    const { el } = await openPage(page, url, answers);
    const roles = (selector: string) => [...new Set([...el.querySelectorAll(selector)].map((e) => e.getAttribute('role')))];
    expect([roles('table'), roles('thead, tbody'), roles('tr'), roles('th'), roles('td')]).toEqual([['table'], ['rowgroup'], ['row'], ['columnheader'], ['cell']]);
    expect(el.querySelectorAll('tr[tabindex="0"]').length).toBe(0);
  });

  it('leaves the deadline of an order already shipped empty, so that no line is shown for it', async () => {
    const { el } = await openPage(OrdersPage, '/orders', { 'GET /artisan/orders': orders });
    const deadlines = [...el.querySelectorAll('td[data-label="ORDERS.COL_DEADLINE"]')];
    expect(deadlines.map((d) => d.matches(':empty'))).toEqual([false, true]);
  });

  it('opens the page from anywhere on the item', async () => {
    const p = await openPage(OrdersPage, '/orders', { 'GET /artisan/orders': orders });
    p.el.querySelector<HTMLElement>('td[data-label="ORDERS.COL_CLIENT"]')!.click();
    await p.settle();
    expect(p.address()).toBe('/orders/o1');
  });
});
