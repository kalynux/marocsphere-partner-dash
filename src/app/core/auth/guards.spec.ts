import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { guestGuard, partnerGuard } from './guards';
import { Session } from './session';

/** Each guard run as the router runs it: an inject() after an await throws NG0203 here too. */
describe('guards of a signed-in artisan', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Session,
          useValue: { ready: async () => ({ role: 'ARTISAN' }), role: () => 'ARTISAN' },
        },
      ],
    }),
  );
  const run = (guard: CanActivateFn) =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url: '/products' } as RouterStateSnapshot),
    );

  it('lets them in', async () => {
    expect(await run(partnerGuard)).toBe(true);
  });

  it('sends them from the login to the overview', async () => {
    expect(String(await run(guestGuard))).toBe('/');
  });
});
