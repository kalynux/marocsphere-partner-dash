import { ApiError } from '@core/api/api-error';
import { Departure } from '@core/models/departure';
import { openPage, partner } from '../../testing/pages';
import { DeparturePage } from './departure-page';
import { DeparturesPage } from './departures-page';

const guide = partner({ role: 'GUIDE' });
const departure = (over: Partial<Departure> = {}): Departure => ({
  id: 'd1', status: 'OPEN', title: 'Vallée', description: 'Marche', city: 'Marrakech', meetingPoint: 'Place', startDate: '2999-03-14', startTime: '09:00', endDate: '2999-03-14', decideBy: '2999-03-10',
  minPeople: 4, maxPeople: 6, peopleCount: 0, pricePerPerson: 45_000, included: ['Guide'], programme: [{ day: 1, title: 'Marche', details: null }], languages: ['fr'], past: false, seller: null, paused: false, cancelCause: null, cancelReason: null, ...over,
});
const one = (d: Departure, seats: unknown[] = []) => ({ 'GET /guide/departures/d1': d, 'GET /guide/departures/d1/seats': seats });
const open = (answers: Record<string, unknown>, id = 'd1') => openPage(DeparturePage, `/departures/${id}`, answers, guide, 'departures/:id');

describe('the departures of a guide', () => {
  it('lists them', async () => {
    const page = await openPage(DeparturesPage, '/departures', { 'GET /guide/departures': { items: [departure()], meta: { total: 1, page: 1, limit: 12, pages: 1 } } }, guide);
    expect(page.el.querySelector('li a')?.getAttribute('href')).toBe('/departures/d1');
  });

  it('opens one: the price in centimes, one day when the last is left empty', async () => {
    const page = await open({ 'POST /guide/departures': departure({ status: 'PROPOSED' }), ...one(departure({ status: 'PROPOSED' })) }, 'new');
    for (const [field, value] of [['title', 'Vallée'], ['description', 'Marche'], ['city', 'Marrakech'], ['meeting', 'Place'], ['included', 'Guide\nThé'], ['languages', 'FR, en'], ['start', '2999-03-14'], ['decide', '2999-03-10'], ['price', '450'], ['step0', 'Marche']]) {
      await page.type(`#${field}`, value);
    }
    page.el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await page.settle();
    expect(page.api.sent('POST /guide/departures')).toEqual([
      expect.objectContaining({ pricePerPerson: 45_000, startDate: '2999-03-14', endDate: '2999-03-14', startTime: '09:00', included: ['Guide', 'Thé'], languages: ['fr', 'en'], programme: [{ day: 1, title: 'Marche', details: null }] }),
    ]);
    expect(page.address()).toBe('/departures/d1');
    expect(page.text()).toContain('DEPARTURES.WAITS');
  });

  it('no longer changes what the travellers agreed to, and shows who comes', async () => {
    const seat = { id: 's1', name: 'Emma M.', people: 2, note: 'Végétarienne', status: 'JOINED', since: '2026-12-30T10:00:00Z' };
    const page = await open(one(departure({ peopleCount: 2 }), [seat, { ...seat, id: 's2', name: 'Paul L.', status: 'LEFT' }]));
    expect(page.text()).toContain('Végétarienne');
    expect(page.text()).not.toContain('Paul L.');
    expect(page.el.querySelector<HTMLInputElement>('#price')!.disabled).toBe(true);
    expect(page.el.querySelector<HTMLInputElement>('#title')!.disabled).toBe(false);
  });

  it('cancels only with a reason, and keeps it when the server refuses', async () => {
    const page = await open({ ...one(departure()), 'POST /guide/departures/d1/cancel': new ApiError('DEPARTURE_CLOSED', '', 409) });
    await page.press('DEPARTURES.CANCEL');
    await page.type('#reason', 'Malade');
    [...page.el.querySelectorAll<HTMLButtonElement>('dialog button')].find((b) => b.textContent?.trim() === 'DEPARTURES.CANCEL')!.click();
    await page.settle();
    expect(page.api.sent('POST /guide/departures/d1/cancel')).toEqual([{ reason: 'Malade' }]);
    expect(page.text()).toContain('DEPARTURES.ERROR_CLOSED');
    expect(page.el.querySelector<HTMLTextAreaElement>('#reason')!.value).toBe('Malade');
  });
});
