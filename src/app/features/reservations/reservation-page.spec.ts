import { ApiError } from '@core/api/api-error';
import { ProviderReservation } from '@core/models/partner';
import { openPage, partner } from '../../testing/pages';
import { ReservationPage } from './reservation-page';

const booking = (over: Partial<ProviderReservation> = {}): ProviderReservation => ({
  id: 'r1',
  reference: 'MS-R-1',
  offeringType: 'GUIDE',
  offeringId: 'g1',
  status: 'AWAITING_CONFIRMATION',
  startAt: '2099-01-10T09:00:00Z',
  endAt: '2099-01-10T12:00:00Z',
  timezone: 'Africa/Casablanca',
  participants: 2,
  hours: 3,
  title: 'Private tour',
  unit: 'HOUR',
  unitPrice: 20_000,
  amount: 60_000,
  currency: 'MAD',
  commissionPercent: 10,
  client: { id: 'c1', firstName: 'Emma', lastName: 'Martin', phone: null },
  message: null,
  confirmBy: '2099-01-09T09:00:00Z',
  rejectionReason: null,
  cancellationReason: null,
  cancelledBy: null,
  refundAmount: null,
  createdAt: '2026-12-25T10:00:00Z',
  updatedAt: '2026-12-25T10:00:00Z',
  ...over,
});
const GET = 'GET /guide/reservations/r1';
const REJECT = 'POST /guide/reservations/r1/reject';
const open = (answers: Record<string, unknown>) =>
  openPage(ReservationPage, '/reservations/r1', answers, partner({ role: 'GUIDE' }), 'reservations/:id');

describe('a booking', () => {
  it('keeps the reason typed when the payment service is away', async () => {
    const p = await open({ [GET]: booking(), [REJECT]: new ApiError('PAYMENT_UNAVAILABLE', '', 503) });
    await p.press('RESERVATION.REJECT');
    await p.type('#reason', 'I am ill');
    [...p.el.querySelectorAll<HTMLButtonElement>('dialog button')].at(-1)!.click();
    await p.settle();
    expect(p.text()).toContain('ERRORS.UNAVAILABLE');
    expect(p.el.querySelector<HTMLTextAreaElement>('#reason')!.value).toBe('I am ill');
    expect(p.api.sent(REJECT)).toEqual([{ reason: 'I am ill' }]);
  });

  it('offers no answer once the time has passed', async () => {
    const p = await open({ [GET]: booking({ confirmBy: '2020-01-01T09:00:00Z' }) });
    expect(p.text()).toContain('RESERVATION.EXPIRED_TEXT');
    expect(() => p.button('RESERVATION.ACCEPT')).toThrow();
  });

  it('promises no money when everything is given back', async () => {
    const p = await open({ [GET]: booking({ status: 'CANCELLED', cancelledBy: 'CLIENT', refundAmount: 60_000 }) });
    expect(p.text()).not.toContain('RESERVATION.NET');
  });

  it('counts my share of a late cancellation', async () => {
    const p = await open({ [GET]: booking({ status: 'CANCELLED', cancelledBy: 'CLIENT', refundAmount: 0 }) });
    expect(p.text()).toContain('540 MAD');
  });
});
