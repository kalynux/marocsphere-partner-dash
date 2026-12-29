import { ApiError } from '@core/api/api-error';
import { openPage, partner } from '../../testing/pages';
import { EmailForm } from './email-form';

const NONE = { newEmail: null, askedAt: null, expiresAt: null };
const WAITING = { newEmail: 'new@example.com', askedAt: '2026-12-27T14:05:12Z', expiresAt: '2026-12-27T15:05:12Z' };
const open = (over: Record<string, unknown> = {}, user = partner()) =>
  openPage(EmailForm, '/email', {
    'GET /account/email/change': NONE,
    'GET /artisan/me': { account: { emailUndeliverableAt: null } },
    'GET /account/email-preferences': { reviews: true, messages: true },
    ...over,
  }, user);

describe('EmailForm', () => {
  it('sends the link and shows the change that waits; the address stays', async () => {
    const page = await open({ 'POST /account/email': WAITING });
    await page.type('#new-email', 'new@example.com');
    await page.type('#email-password', 'the password');
    await page.press('PASSWORD_RESET.SEND');
    expect(page.api.sent('POST /account/email')).toEqual([{ newEmail: 'new@example.com', currentPassword: 'the password' }]);
    expect(page.text()).toContain('EMAIL_CHANGE.WAITING');
    expect(page.text()).toContain('nadia@example.com');
  });

  it('cancels the change that waits', async () => {
    const page = await open({ 'GET /account/email/change': WAITING, 'DELETE /account/email/change': null });
    await page.press('EMAIL_CHANGE.CANCEL');
    expect(page.text()).not.toContain('EMAIL_CHANGE.WAITING');
  });

  it('says what is wrong under its field, and keeps the address after a wrong password', async () => {
    const page = await open({ 'POST /account/email': new ApiError('AUTH_WRONG_PASSWORD', '', 400) });
    await page.type('#new-email', 'new@example.com');
    await page.type('#email-password', 'wrong');
    await page.press('PASSWORD_RESET.SEND');
    expect(page.text()).toContain('ERRORS.WRONG_PASSWORD');
    expect(page.el.querySelector<HTMLInputElement>('#new-email')?.value).toBe('new@example.com');
    page.api.answers['POST /account/email'] = new ApiError('AUTH_EMAIL_TAKEN', '', 409);
    await page.type('#email-password', 'the password');
    await page.press('PASSWORD_RESET.SEND');
    expect(page.text()).toContain('EMAIL_CHANGE.ERROR_TAKEN');
    expect(page.text()).not.toContain('ERRORS.WRONG_PASSWORD');
  });

  it('offers the link again until the address is confirmed, and says when it receives nothing', async () => {
    const page = await open(
      { 'GET /artisan/me': { account: { emailUndeliverableAt: '2026-12-26T10:00:00Z' } }, 'POST /account/email-verification': new ApiError('EMAIL_UNDELIVERABLE', '', 409) },
      partner({ emailVerifiedAt: null }),
    );
    expect(page.text()).toContain('EMAIL_CHANGE.UNDELIVERABLE');
    await page.press('EMAIL_VERIFICATION.SEND_AGAIN');
    expect(page.text()).toContain('EMAIL_VERIFICATION.ERROR_UNDELIVERABLE');
    expect([...page.el.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain('/support');
  });
});

describe('EmailPreferencesForm', () => {
  const SAVE = 'PUT /account/email-preferences';

  it('sends both switches at each click, and puts one back when it is refused', async () => {
    const page = await open({ [SAVE]: (body: unknown) => body });
    const boxes = () => [...page.el.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    boxes()[1].click();
    await page.settle();
    expect(page.api.sent(SAVE)).toEqual([{ reviews: true, messages: false }]);
    page.api.answers[SAVE] = new ApiError('INTERNAL_SERVER_ERROR', '', 500);
    boxes()[0].click();
    await page.settle();
    expect(boxes().map((b) => b.checked)).toEqual([true, false]);
  });
});
