import { Component, Type } from '@angular/core';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, defer, of, throwError } from 'rxjs';
import { Api, Query } from '@core/api/api';
import { ApiError } from '@core/api/api-error';
import { Session } from '@core/auth/session';
import { LanguageService } from '@core/i18n/language.service';
import { Account } from '@core/models/account';

/**
 * The API as a page meets it, with its answers written in the test: `{ 'GET /account/me': account }`.
 * An {@link ApiError} is refused with, a function is given the body (or the query), and a route
 * without an answer is a `404`. `calls` keeps what was asked.
 */
export class FakeApi {
  readonly calls: { route: string; sent: unknown }[] = [];
  constructor(readonly answers: Record<string, unknown>) {}

  readonly url = (path: string) => path;
  readonly get = (path: string, query?: Query) => this.answer('GET', path, query);
  readonly page = (path: string, query?: Query) => this.answer('GET', path, query);
  readonly post = (path: string, body?: unknown) => this.answer('POST', path, body);
  readonly put = (path: string, body?: unknown) => this.answer('PUT', path, body);
  readonly patch = (path: string, body?: unknown) => this.answer('PATCH', path, body);
  readonly delete = (path: string) => this.answer('DELETE', path, undefined);
  readonly blob = (path: string) => this.answer('GET', path, undefined);

  /** What was sent to a route, call by call. */
  sent(route: string): unknown[] {
    return this.calls.filter((c) => c.route === route).map((c) => c.sent);
  }

  private answer(method: string, path: string, sent: unknown): Observable<unknown> {
    return defer(() => {
      const route = `${method} ${path}`;
      this.calls.push({ route, sent });
      const planned = route in this.answers ? this.answers[route] : new ApiError('NOT_FOUND', route, 404);
      const answer = typeof planned === 'function' ? planned(sent) : planned;
      return answer instanceof ApiError ? throwError(() => answer) : of(answer);
    });
  }
}

export function partner(over: Partial<Account> = {}): Account {
  return {
    id: 'u1',
    email: 'nadia@example.com',
    emailVerifiedAt: '2026-12-25T10:00:00Z',
    role: 'ARTISAN',
    firstName: 'Nadia',
    lastName: 'Berrada',
    phone: null,
    nationality: null,
    preferredLanguage: 'fr',
    profileId: 'a1',
    createdAt: '2026-12-25T10:00:00Z',
    ...over,
  };
}

@Component({ template: 'elsewhere' })
class Elsewhere {}

/**
 * A page opened by the router at `url`, signed in as `user` (or signed out). Texts are their keys.
 * `route` is its route when it has a parameter (`products/:id`).
 */
export async function openPage(page: Type<unknown>, url: string, answers: Record<string, unknown>, user: Account | null = partner(), route = '') {
  const api = new FakeApi({ 'GET /account/me': user ?? new ApiError('AUTH_MISSING_TOKEN', '', 401), ...answers });
  const path = route || url.replace(/^\//, '').replace(/[?#].*/, '');
  TestBed.configureTestingModule({
    providers: [
      provideTranslateService(),
      provideRouter([{ path, component: page }, { path: '**', component: Elsewhere }], withComponentInputBinding()),
      { provide: Api, useValue: api },
      { provide: LanguageService, useValue: { setLanguage: () => undefined } },
    ],
  });
  await TestBed.inject(Session).ready();
  const harness = await RouterTestingHarness.create();
  harness.fixture.autoDetectChanges();
  await harness.navigateByUrl(url);
  await harness.fixture.whenStable();
  const el = harness.fixture.nativeElement as HTMLElement;
  const settle = () => harness.fixture.whenStable();
  const button = (text: string) => {
    const found = [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text);
    if (!found) throw new Error(`No button "${text}" in: ${el.textContent}`);
    return found;
  };
  return {
    api,
    el,
    button,
    settle,
    session: TestBed.inject(Session),
    address: () => TestBed.inject(Location).path(true),
    text: () => (el.textContent ?? '').replace(/\s+/g, ' '),
    press: async (text: string) => {
      button(text).click();
      await settle();
    },
    type: async (selector: string, value: string) => {
      const field = el.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector);
      if (!field) throw new Error(`No field ${selector}`);
      field.value = value;
      field.dispatchEvent(new Event('input'));
      field.dispatchEvent(new Event('change'));
      await settle();
    },
  };
}
