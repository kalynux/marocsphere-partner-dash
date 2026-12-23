import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { Availability, Experience, ExperienceRequest, GuideProfile, GuideProfileRequest, PrivateTour } from '../models/partner';

/** The guide's own routes (`/api/guide/…`): profile, private tour, experiences. */
@Injectable({ providedIn: 'root' })
export class GuideService {
  private readonly api = inject(Api);

  me(): Observable<GuideProfile> {
    return this.api.get('/guide/me');
  }

  updateMe(body: GuideProfileRequest): Observable<GuideProfile> {
    return this.api.put('/guide/me', body);
  }

  privateTour(): Observable<PrivateTour> {
    return this.api.get('/guide/private-tour');
  }

  savePrivateTour(body: PrivateTour): Observable<PrivateTour> {
    return this.api.put('/guide/private-tour', body);
  }

  privateTourAvailability(): Observable<Availability> {
    return this.api.get('/guide/private-tour/availability');
  }

  savePrivateTourAvailability(body: Availability): Observable<Availability> {
    return this.api.put('/guide/private-tour/availability', body);
  }

  experiences(query: Query): Observable<Page<Experience>> {
    return this.api.page('/guide/experiences', query);
  }

  experience(id: string): Observable<Experience> {
    return this.api.get(`/guide/experiences/${id}`);
  }

  create(body: ExperienceRequest): Observable<Experience> {
    return this.api.post('/guide/experiences', body);
  }

  update(id: string, body: ExperienceRequest): Observable<Experience> {
    return this.api.put(`/guide/experiences/${id}`, body);
  }

  remove(id: string): Observable<null> {
    return this.api.delete(`/guide/experiences/${id}`);
  }

  publish(id: string, publish: boolean): Observable<Experience> {
    return this.api.post(`/guide/experiences/${id}/${publish ? 'publish' : 'unpublish'}`);
  }

  availability(id: string): Observable<Availability> {
    return this.api.get(`/guide/experiences/${id}/availability`);
  }

  saveAvailability(id: string, body: Availability): Observable<Availability> {
    return this.api.put(`/guide/experiences/${id}/availability`, body);
  }
}
