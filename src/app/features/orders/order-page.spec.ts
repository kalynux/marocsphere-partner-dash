import { ApiError } from '@core/api/api-error';
import { ArtisanOrder } from '@core/models/partner';
import { openPage } from '../../testing/pages';
import { OrderPage } from './order-page';

function order(over: Partial<ArtisanOrder> = {}): ArtisanOrder {
  return {
    id: 'o1',
    reference: 'MS-1',
    client: { id: 'c1', userId: '', firstName: 'Emma', lastName: 'Martin' },
    items: [],
    itemsSubtotal: 35_000,
    shippingFee: 5_000,
    total: 40_000,
    currency: 'MAD',
    commissionPercent: 10,
    shippingAddress: null,
    shipping: { carrier: 'fake', service: 'STANDARD', estimatedDays: 4, international: true },
    status: 'SHIPPED',
    paymentStatus: 'PAID',
    paidAt: '2026-12-25T10:00:00Z',
    shipBy: '2099-12-30T10:00:00Z',
    shippedAt: '2026-12-26T10:00:00Z',
    deliveredAt: null,
    tracking: { carrier: 'fake', service: 'STANDARD', trackingNumber: 'T1', status: 'LABEL_CREATED', events: [], pickupDate: null },
    refundedAmount: 0,
    cancellationReason: null,
    cancelledBy: null,
    createdAt: '2026-12-25T10:00:00Z',
    updatedAt: '2026-12-26T10:00:00Z',
    ...over,
  };
}

const GET = 'GET /artisan/orders/o1';
const open = (answers: Record<string, unknown>) => openPage(OrderPage, '/orders/o1', answers, undefined, 'orders/:id');

describe('an order', () => {
  it('offers the commercial invoice for a parcel that leaves Morocco only', async () => {
    const abroad = await open({ [GET]: order() });
    expect(abroad.button('ORDER.INVOICE')).toBeTruthy();
  });

  it('has only a label within Morocco', async () => {
    const home = await open({ [GET]: order({ shipping: { carrier: 'fake', service: 'STANDARD', estimatedDays: 2, international: false } }) });
    expect(home.button('ORDER.LABEL')).toBeTruthy();
    expect(home.text()).not.toContain('ORDER.INVOICE');
  });

  it('explains an order cancelled because it was not shipped in time', async () => {
    const page = await open({ [GET]: order({ status: 'CANCELLED', cancelledBy: 'SYSTEM', cancellationReason: 'Not shipped in time', tracking: null }) });
    expect(page.text()).toContain('ORDER.CANCELLED_DEADLINE');
    expect(page.text()).not.toContain('Not shipped in time');
  });

  it('leads to the profile without a pick-up address', async () => {
    const page = await open({
      [GET]: order({ status: 'TO_SHIP', tracking: null }),
      'POST /artisan/orders/o1/ship': new ApiError('ORDER_NO_PICKUP_ADDRESS', '', 409),
    });
    await page.press('ORDER.SHIP');
    expect(page.text()).toContain('ORDER.SET_PICKUP');
  });

  it('reads the order again when it changed meanwhile', async () => {
    const answers = [order({ status: 'TO_SHIP', tracking: null }), order({ status: 'CANCELLED', cancelledBy: 'CLIENT', tracking: null })];
    const page = await open({ [GET]: () => answers.shift(), 'POST /artisan/orders/o1/ship': new ApiError('ORDER_INVALID_STATUS', '', 409) });
    await page.press('ORDER.SHIP');
    await page.settle();
    expect(page.text()).toContain('ORDER_STATUS.CANCELLED');
  });
});
