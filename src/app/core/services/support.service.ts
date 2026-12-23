import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Query } from '../api/api';
import { Conversation, Message } from '../models/partner';

/** The conversation with the MarocSphere support team (`/api/account/support/…`). */
@Injectable({ providedIn: 'root' })
export class SupportService {
  private readonly api = inject(Api);

  /** My open support conversation, or a new one. */
  open(): Observable<Conversation> {
    return this.api.post('/account/support/conversations');
  }

  conversation(id: string): Observable<Conversation> {
    return this.api.get(`/account/support/conversations/${id}`);
  }

  messages(id: string, query: Query): Observable<Message[]> {
    return this.api.get(`/account/support/conversations/${id}/messages`, query);
  }

  send(id: string, body: string): Observable<Message> {
    return this.api.post(`/account/support/conversations/${id}/messages`, { body });
  }
}
