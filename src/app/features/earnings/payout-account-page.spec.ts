import { ApiError } from '@core/api/api-error';
import { openPage } from '../../testing/pages';
import { PayoutAccountPage } from './payout-account-page';

const PUT = 'PUT /artisan/payout-account';

async function fill(answers: Record<string, unknown>) {
  const page = await openPage(PayoutAccountPage, '/payout-account', { 'GET /artisan/payout-account': null, ...answers });
  await page.type('#holder', 'Nadia Berrada');
  await page.type('#bank', 'A bank');
  await page.type('#rib', '9990 0000 0000 0000 0000 0171');
  await page.type('#password', 'the password');
  await page.press('COMMON.SAVE');
  return page;
}

describe('the bank account', () => {
  it('says under the RIB that a digit is wrong', async () => {
    const page = await fill({ [PUT]: new ApiError('PAYOUT_ACCOUNT_RIB_INVALID', '', 400) });
    expect(page.el.querySelector('#rib')!.parentElement!.textContent).toContain('PAYOUT_ACCOUNT.ERROR_RIB');
    expect(page.api.sent(PUT)).toEqual([
      { holderName: 'Nadia Berrada', bankName: 'A bank', rib: '999000000000000000000171', currentPassword: 'the password' },
    ]);
  });

  it('says under the password that it is wrong, and empties it', async () => {
    const page = await fill({ [PUT]: new ApiError('AUTH_WRONG_PASSWORD', '', 400) });
    const field = page.el.querySelector<HTMLInputElement>('#password')!;
    expect(field.parentElement!.textContent).toContain('ERRORS.WRONG_PASSWORD');
    expect(field.value).toBe('');
  });
});
