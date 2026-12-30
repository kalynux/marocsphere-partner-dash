import { Type } from '@angular/core';
import { openPage, partner } from '../../testing/pages';
import { OverviewPage } from './overview-page';

const departure = { id: 'd1', status: 'OPEN', title: 'Les potiers', city: 'Safi', meetingPoint: 'Atelier', startDate: '2999-03-14', startTime: '09:00', endDate: '2999-03-14', decideBy: '2999-03-10', minPeople: 4, maxPeople: 6, peopleCount: 1, past: false, paused: false };
const empty = { items: [], meta: { total: 0, page: 1, limit: 5, pages: 0 } };
const open = (role: 'GUIDE' | 'ARTISAN', answers: Record<string, unknown>) => openPage(OverviewPage as Type<unknown>, '/', answers, partner({ role }));

describe('the departures on the first page', () => {
  it('shows a guide the next ones, never those over', async () => {
    const page = await open('GUIDE', { 'GET /guide/departures': { ...empty, items: [{ ...departure, id: 'd0', title: 'Hier', past: true }, departure] } });
    expect(page.text()).toContain('Les potiers');
    expect(page.text()).toContain('OVERVIEW.MISSING');
    expect(page.text()).not.toContain('Hier');
  });

  it('shows an artisan those they receive, and nothing without one', async () => {
    const page = await open('ARTISAN', { 'GET /artisan/departures': [departure] });
    expect(page.text()).toContain('OVERVIEW.RECEIVED_DEPARTURES');
    expect(page.el.querySelector<HTMLAnchorElement>('app-next-departures a')!.href).toContain('/departures/d1');
  });

  it('says nothing to an artisan who receives none', async () => {
    const page = await open('ARTISAN', { 'GET /artisan/departures': [] });
    expect(page.text()).not.toContain('OVERVIEW.RECEIVED_DEPARTURES');
  });
});
