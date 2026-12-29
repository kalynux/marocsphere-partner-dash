import { ApiError } from '@core/api/api-error';
import { openPage, partner } from '../../testing/pages';
import { ChangeEmailPage } from './change-email-page';
import { ForgotPasswordPage } from './forgot-password-page';
import { LoginPage } from './login-page';
import { ResetPasswordPage } from './reset-password-page';
import { VerifyEmailPage } from './verify-email-page';

const LIMITED = new ApiError('RATE_LIMITED', '', 429, { retryAfterSeconds: 240 });
const DEAD_LINK = new ApiError('AUTH_EMAIL_LINK_INVALID', '', 400);

describe('/verify-email', () => {
  const CONFIRM = 'POST /auth/email-verification/confirm';

  it('takes the token out of the address, and confirms on the click only', async () => {
    const page = await openPage(VerifyEmailPage, '/verify-email#token=abc', { [CONFIRM]: null }, null);
    expect(page.address()).toBe('/verify-email');
    expect(page.api.sent(CONFIRM)).toEqual([]);
    await page.press('EMAIL_VERIFICATION.CONFIRM');
    expect(page.api.sent(CONFIRM)).toEqual([{ token: 'abc' }]);
    expect(page.text()).toContain('EMAIL_VERIFICATION.CONFIRMED');
    expect(page.el.querySelector('a.btn-primary')?.getAttribute('href')).toBe('/login');
  });

  it('offers a new link when this one is dead, to someone signed in who still waits', async () => {
    const page = await openPage(
      VerifyEmailPage,
      '/verify-email#token=old',
      { [CONFIRM]: DEAD_LINK, 'POST /account/email-verification': { emailVerifiedAt: null } },
      partner({ emailVerifiedAt: null }),
    );
    await page.press('EMAIL_VERIFICATION.CONFIRM');
    expect(page.text()).toContain('EMAIL_VERIFICATION.LINK_INVALID');
    await page.press('EMAIL_VERIFICATION.SEND_AGAIN');
    expect(page.text()).toContain('EMAIL_VERIFICATION.SENT');
  });

  it('keeps the link after too many tries, and says a missing one is dead', async () => {
    const page = await openPage(VerifyEmailPage, '/verify-email#token=abc', { [CONFIRM]: LIMITED }, null);
    await page.press('EMAIL_VERIFICATION.CONFIRM');
    expect(page.text()).toContain('ERRORS.RATE_LIMITED');
    expect(page.button('EMAIL_VERIFICATION.CONFIRM').disabled).toBe(true);
  });

  it('says that a link without a token is not valid', async () => {
    const page = await openPage(VerifyEmailPage, '/verify-email', {}, null);
    expect(page.text()).toContain('EMAIL_VERIFICATION.LINK_INVALID');
  });
});

describe('/reset-password', () => {
  const CONFIRM = 'POST /auth/password-reset/confirm';
  const fill = async (page: Awaited<ReturnType<typeof openPage>>, password: string) => {
    await page.type('#next', password);
    await page.type('#again', password);
  };

  it('sets the password, ends any session of this browser and leads to the sign-in', async () => {
    const page = await openPage(ResetPasswordPage, '/reset-password#token=abc', { [CONFIRM]: null, 'POST /auth/logout': null });
    expect(page.address()).toBe('/reset-password');
    expect(page.button('PASSWORD.SUBMIT').disabled).toBe(true);
    await fill(page, 'a new password');
    await page.press('PASSWORD.SUBMIT');
    expect(page.api.sent(CONFIRM)).toEqual([{ token: 'abc', newPassword: 'a new password' }]);
    expect(page.session.status()).toBe('signed-out');
    expect(page.text()).toContain('PASSWORD_RESET.DONE');
  });

  it('refuses here what the API would: too short, or over 72 bytes', async () => {
    const page = await openPage(ResetPasswordPage, '/reset-password#token=abc', {}, null);
    await fill(page, 'short');
    expect(page.button('PASSWORD.SUBMIT').disabled).toBe(true);
    await fill(page, 'é'.repeat(40));
    expect(page.button('PASSWORD.SUBMIT').disabled).toBe(true);
    expect(page.el.querySelector('#next-rule')?.className).toBe('field-error');
  });

  it('offers a new link when this one is dead', async () => {
    const page = await openPage(ResetPasswordPage, '/reset-password#token=old', { [CONFIRM]: new ApiError('AUTH_RESET_LINK_INVALID', '', 400) }, null);
    await fill(page, 'a new password');
    await page.press('PASSWORD.SUBMIT');
    expect(page.text()).toContain('PASSWORD_RESET.LINK_INVALID');
    expect(page.el.querySelector('a.btn-primary')?.getAttribute('href')).toBe('/forgot-password');
  });
});

describe('/forgot-password', () => {
  it('says the same for every address, and waits after too many', async () => {
    const ASK = 'POST /auth/password-reset';
    const page = await openPage(ForgotPasswordPage, '/forgot-password', { [ASK]: null }, null);
    await page.type('#email', ' nadia@example.com ');
    await page.press('PASSWORD_RESET.SEND');
    expect(page.api.sent(ASK)).toEqual([{ email: 'nadia@example.com' }]);
    expect(page.text()).toContain('PASSWORD_RESET.SENT');
    page.api.answers[ASK] = LIMITED;
    await page.press('PASSWORD_RESET.ASK_AGAIN');
    await page.press('PASSWORD_RESET.SEND');
    expect(page.text()).toContain('EMAIL_VERIFICATION.ERROR_RATE_LIMITED');
    expect(page.button('PASSWORD_RESET.SEND').disabled).toBe(true);
  });
});

describe('/change-email', () => {
  const CONFIRM = 'POST /account/email/confirm';

  it('signs in first, keeps the token meanwhile, then changes the address on the click', async () => {
    const changed = partner({ email: 'new@example.com' });
    const page = await openPage(ChangeEmailPage, '/change-email#token=abc', { 'POST /auth/login': { user: partner() }, [CONFIRM]: changed }, null);
    expect(page.address()).toBe('/change-email');
    expect(page.text()).toContain('EMAIL_CHANGE.SIGN_IN_FIRST');
    await page.type('#email', 'nadia@example.com');
    await page.type('#password', 'the password');
    await page.press('LOGIN.SUBMIT');
    expect(page.api.sent(CONFIRM)).toEqual([]);
    await page.press('EMAIL_CHANGE.CONFIRM');
    expect(page.api.sent(CONFIRM)).toEqual([{ token: 'abc' }]);
    expect(page.text()).toContain('EMAIL_CHANGE.CHANGED');
    expect(page.session.user()?.email).toBe('new@example.com');
  });

  it('reads the account again when the link is dead: it may have worked in another tab', async () => {
    const page = await openPage(ChangeEmailPage, '/change-email#token=abc', { [CONFIRM]: DEAD_LINK });
    page.api.answers['GET /account/me'] = partner({ email: 'new@example.com' });
    await page.press('EMAIL_CHANGE.CONFIRM');
    expect(page.text()).toContain('EMAIL_CHANGE.CHANGED');
  });

  it('says a dead link, and an address taken since', async () => {
    const page = await openPage(ChangeEmailPage, '/change-email#token=abc', { [CONFIRM]: DEAD_LINK });
    await page.press('EMAIL_CHANGE.CONFIRM');
    expect(page.text()).toContain('EMAIL_CHANGE.LINK_INVALID');
    page.api.answers[CONFIRM] = new ApiError('AUTH_EMAIL_TAKEN', '', 409);
    await page.settle();
    expect(page.el.querySelector('a.btn-primary')?.getAttribute('href')).toBe('/profile?tab=email');
  });
});

describe('/login', () => {
  it('keeps the button off for the email that must wait, not for another one', async () => {
    const page = await openPage(LoginPage, '/login', { 'POST /auth/login': LIMITED }, null);
    await page.type('#email', 'nadia@example.com');
    await page.type('#password', 'wrong');
    await page.press('LOGIN.SUBMIT');
    expect(page.text()).toContain('ERRORS.RATE_LIMITED');
    expect(page.button('LOGIN.SUBMIT').disabled).toBe(true);
    await page.type('#email', 'other@example.com');
    expect(page.button('LOGIN.SUBMIT').disabled).toBe(false);
  });
});
