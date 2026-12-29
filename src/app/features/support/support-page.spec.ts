import { ApiError } from '@core/api/api-error';
import { openPage } from '../../testing/pages';
import { SupportPage } from './support-page';

const OPEN = 'POST /account/support/conversations';
const conversation = (id: string) => ({ id, type: 'SUPPORT', with: { type: 'SUPPORT', id: null, name: null }, open: true, closedAt: null, unread: 0 });

describe('support', () => {
  it('keeps what I was writing when the team closed the request, and goes on in a new one', async () => {
    const opened = [conversation('s1'), conversation('s2')];
    const p = await openPage(SupportPage, '/support', {
      [OPEN]: () => opened.shift(),
      'GET /account/support/conversations/s1/messages': [],
      'GET /account/support/conversations/s2/messages': [],
      'POST /account/support/conversations/s1/messages': new ApiError('SUPPORT_CONVERSATION_CLOSED', '', 409),
    });
    await p.type('textarea[name=body]', 'My transfer is late');
    await p.press('CHAT.SEND');
    expect(p.text()).toContain('SUPPORT.CLOSED_DRAFT');
    await p.press('SUPPORT.NEW');
    expect(p.el.querySelector<HTMLTextAreaElement>('textarea[name=body]')!.value).toBe('My transfer is late');
    expect(p.text()).toContain('SUPPORT.WAITING');
  });

  it('asks again when two tabs opened a request at once', async () => {
    const answers = [new ApiError('CONFLICT', '', 409), conversation('s1')];
    const p = await openPage(SupportPage, '/support', { [OPEN]: () => answers.shift(), 'GET /account/support/conversations/s1/messages': [] });
    expect(p.text()).toContain('SUPPORT.EMPTY');
  });

  it('has no report entry', async () => {
    const message = { id: 'm1', conversationId: 's1', senderRole: 'SUPPORT', senderName: null, mine: false, body: 'Hello', createdAt: '2026-12-29T10:00:00Z' };
    const p = await openPage(SupportPage, '/support', { [OPEN]: conversation('s1'), 'GET /account/support/conversations/s1/messages': [message] });
    expect(p.text()).toContain('Hello');
    expect(p.text()).not.toContain('REPORT.ACTION');
  });
});
