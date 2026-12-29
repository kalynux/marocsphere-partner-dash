import { ApiError } from '@core/api/api-error';
import { Conversation } from '@core/models/partner';
import { openPage } from '../../testing/pages';
import { MessagesPage } from './messages-page';

const conversation = (id: string, name: string | null = 'Emma Martin'): Conversation => ({
  id,
  type: 'DIRECT',
  with: { type: 'CLIENT', id: 'c1', name },
  lastMessagePreview: 'Hello',
  lastMessageAt: '2026-12-29T10:00:00Z',
  lastMessageMine: false,
  unread: 0,
  open: true,
  closedAt: null,
  createdAt: '2026-12-29T10:00:00Z',
});
const received = { id: 'm1', conversationId: 'v1', senderRole: 'CLIENT', senderName: 'Emma Martin', mine: false, body: 'Hello', createdAt: '2026-12-29T10:00:00Z' };
const mine = { ...received, id: 'm2', senderRole: 'ARTISAN', senderName: 'Nadia Berrada', mine: true, body: 'Welcome' };
const page = (...items: Conversation[]) => ({ items, meta: { total: items.length, page: 1, limit: 50, pages: 1 } });

const SEND = 'POST /artisan/conversations/v1/messages';
const REPORT = 'POST /account/reports';
const usual = {
  'GET /artisan/conversations': page(conversation('v1'), conversation('v2', 'Paul Roy')),
  'GET /artisan/conversations/v1/messages': [received, mine],
  'GET /artisan/conversations/v2/messages': [],
};

const choose = (el: HTMLElement, reason: string) =>
  [...el.querySelectorAll('dialog label')].find((l) => l.textContent?.trim() === `REPORT.REASON.${reason}`)!.querySelector('input')!.click();

describe('messages', () => {
  it('goes back to the inbox from a conversation that is not mine', async () => {
    const p = await openPage(MessagesPage, '/messages?conversation=other', usual);
    await p.settle();
    expect(p.address()).toBe('/messages');
    expect(p.text()).toContain('MESSAGES.PICK');
  });

  it('keeps what is written when the answer is refused, for this conversation only', async () => {
    const p = await openPage(MessagesPage, '/messages?conversation=v1', { ...usual, [SEND]: new ApiError('RATE_LIMITED', '', 429, { retryAfterSeconds: 40 }) });
    const box = () => p.el.querySelector<HTMLTextAreaElement>('textarea[name=body]')!.value;
    const open = async (name: string) => {
      [...p.el.querySelectorAll<HTMLButtonElement>('aside button')].find((b) => b.textContent!.includes(name))!.click();
      await p.settle();
      await p.settle();
    };
    await p.type('textarea[name=body]', 'It is ready');
    await p.press('CHAT.SEND');
    expect(box()).toBe('It is ready');
    expect(p.text()).toContain('CHAT.ERROR_TOO_FAST');
    await open('Paul Roy');
    expect(box()).toBe('');
    await open('Emma Martin');
    expect(box()).toBe('It is ready');
  });

  it('hides the box once the client closed their account', async () => {
    const p = await openPage(MessagesPage, '/messages?conversation=v1', { ...usual, [SEND]: new ApiError('ACCOUNT_CLOSED', '', 409) });
    await p.type('textarea[name=body]', 'Hello?');
    await p.press('CHAT.SEND');
    expect(p.el.querySelector('textarea')).toBeNull();
    expect(p.text()).toContain('MESSAGES.CLIENT_CLOSED');
  });

  it('reports a message received, never one of mine', async () => {
    const p = await openPage(MessagesPage, '/messages?conversation=v1', { ...usual, [REPORT]: {} });
    expect([...p.el.querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'REPORT.ACTION')).toHaveLength(1);
    await p.press('REPORT.ACTION');
    expect(p.text()).toContain('REPORT.CONVERSATION_READ');
    choose(p.el, 'OTHER');
    await p.settle();
    expect(p.button('REPORT.SEND').disabled).toBe(true);
    await p.type('#report-note', ' They want my address ');
    await p.press('REPORT.SEND');
    expect(p.api.sent(REPORT)).toEqual([{ itemType: 'MESSAGE', itemId: 'm1', reason: 'OTHER', note: 'They want my address' }]);
    expect(p.el.querySelector('dialog')).toBeNull();
  });

  it('says it when the message was reported already', async () => {
    const p = await openPage(MessagesPage, '/messages?conversation=v1', { ...usual, [REPORT]: new ApiError('REPORT_ALREADY_OPEN', '', 409) });
    await p.press('REPORT.ACTION');
    choose(p.el, 'SPAM');
    await p.settle();
    await p.press('REPORT.SEND');
    expect(p.text()).toContain('REPORT.ERROR_ALREADY_OPEN');
  });
});
