import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Session } from '@core/auth/session';
import { VisitPoint, VisitPointRequest } from '@core/models/partner';
import { ProviderService } from '@core/services/provider.service';
import { VisitPointForm } from './visit-point-form';

const POINT: VisitPoint = { latitude: 34.066, longitude: -4.9716, directions: 'Porte bleue', hours: null, shownAt: '2026-12-28T10:00:00Z' };

/** The screen with the API's answers played here; `sent` keeps what it saves. */
async function open(visitPoint: VisitPoint | null | undefined) {
  const sent: VisitPointRequest[] = [];
  let removed = 0;
  const provider = {
    visitPoint: () => of({ city: 'Fès', visitPoint }),
    cityCentre: () => of({ latitude: 34.0617, longitude: -4.984 }),
    saveVisitPoint: (body: VisitPointRequest) => {
      sent.push(body);
      return of({ ...body, shownAt: body.shown ? '2026-12-28T10:00:00Z' : null });
    },
    removeVisitPoint: () => {
      removed++;
      return of(null);
    },
  };
  TestBed.configureTestingModule({
    imports: [VisitPointForm],
    providers: [provideTranslateService(), { provide: ProviderService, useValue: provider }, { provide: Session, useValue: { role: () => 'ARTISAN' } }],
  });
  const fixture = TestBed.createComponent(VisitPointForm);
  fixture.autoDetectChanges();
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement;
  await vi.waitFor(() => expect(el.querySelector('.leaflet-map-pane')).not.toBeNull());
  await fixture.whenStable();
  const press = async (text: string) => {
    const button = [...el.querySelectorAll('button')].filter((b) => b.textContent?.trim() === text).at(-1);
    if (!button) throw new Error(`No button ${text}`);
    button.click();
    await fixture.whenStable();
  };
  const submit = () => el.querySelector<HTMLButtonElement>('button[type=submit]')!;
  return { el, sent, press, submit, removed: () => removed };
}

describe('VisitPointForm', () => {
  it('saves nothing without a pin, and shows a new point to nobody unless asked', async () => {
    const { sent, press, submit } = await open(undefined);
    expect(submit().disabled).toBe(true);
    await press('VISIT_POINT.USE_CENTRE');
    expect(submit().disabled).toBe(false);
    await press('COMMON.SAVE');
    expect(sent).toHaveLength(1);
    expect(sent[0].shown).toBe(false);
    expect(sent[0].directions).toBeNull();
    expect(sent[0].latitude).toBeCloseTo(34.0617, 3);
  });

  it('keeps a saved point, its words and the agreement', async () => {
    const { el, sent, press } = await open(POINT);
    expect(el.querySelector('.leaflet-marker-pane')?.children.length).toBe(1);
    await press('COMMON.SAVE');
    expect(sent[0]).toEqual({ latitude: 34.066, longitude: -4.9716, directions: 'Porte bleue', hours: null, shown: true });
  });

  it('asks before removing the point, then takes the pin away', async () => {
    const { el, press, submit, removed } = await open(POINT);
    await press('VISIT_POINT.REMOVE');
    expect(removed()).toBe(0);
    await press('VISIT_POINT.REMOVE');
    expect(removed()).toBe(1);
    expect(el.querySelector('.leaflet-marker-pane')?.children.length).toBe(0);
    expect(submit().disabled).toBe(true);
  });
});
