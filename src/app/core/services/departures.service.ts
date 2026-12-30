import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { Departure, DepartureRequest, DepartureSeat } from '../models/departure';

const MINE = '/guide/departures';

/** The guide's departures, and those an artisan receives (`docs/partner/departures.md`). */
@Injectable({ providedIn: 'root' })
export class DeparturesService {
  private readonly api = inject(Api);

  list(query: Query): Observable<Page<Departure>> {
    return this.api.page(MINE, query);
  }

  /** An artisan: those that come to their workshop with their cooperative, the soonest first. */
  received(): Observable<Departure[]> {
    return this.api.get('/artisan/departures');
  }

  one(id: string): Observable<Departure> {
    return this.api.get(`${MINE}/${id}`);
  }

  create(body: DepartureRequest): Observable<Departure> {
    return this.api.post(MINE, body);
  }

  update(id: string, body: DepartureRequest): Observable<Departure> {
    return this.api.put(`${MINE}/${id}`, body);
  }

  seats(id: string): Observable<DepartureSeat[]> {
    return this.api.get(`${MINE}/${id}/seats`);
  }

  confirm(id: string): Observable<Departure> {
    return this.api.post(`${MINE}/${id}/confirm`);
  }

  cancel(id: string, reason: string): Observable<Departure> {
    return this.api.post(`${MINE}/${id}/cancel`, { reason });
  }
}
