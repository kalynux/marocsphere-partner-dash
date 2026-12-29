import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import {
  ArtisanOrder,
  ArtisanProfile,
  ArtisanProfileRequest,
  Availability,
  CooperativeRef,
  ImageRef,
  Parcel,
  Product,
  ProductRequest,
  Sustainability,
  SustainabilityDashboard,
  SustainabilityForm,
} from '../models/partner';

/** The artisan's own routes (`/api/artisan/…`): profile, products, workshops, orders. */
@Injectable({ providedIn: 'root' })
export class ArtisanService {
  private readonly api = inject(Api);

  me(): Observable<ArtisanProfile> {
    return this.api.get('/artisan/me');
  }

  updateMe(body: ArtisanProfileRequest): Observable<ArtisanProfile> {
    return this.api.put('/artisan/me', body);
  }

  cooperatives(q: string): Observable<CooperativeRef[]> {
    return this.api.get('/public/cooperatives/search', { q });
  }

  // ── Products ──────────────────────────────────────────────────────────────

  products(query: Query): Observable<Page<Product>> {
    return this.api.page('/artisan/products', query);
  }

  product(id: string): Observable<Product> {
    return this.api.get(`/artisan/products/${id}`);
  }

  create(body: ProductRequest): Observable<Product> {
    return this.api.post('/artisan/products', body);
  }

  update(id: string, body: ProductRequest): Observable<Product> {
    return this.api.put(`/artisan/products/${id}`, body);
  }

  remove(id: string): Observable<null> {
    return this.api.delete(`/artisan/products/${id}`);
  }

  publish(id: string, publish: boolean): Observable<Product> {
    return this.api.post(`/artisan/products/${id}/${publish ? 'publish' : 'unpublish'}`);
  }

  sustainability(id: string, form: SustainabilityForm): Observable<Sustainability> {
    return this.api.put(`/artisan/products/${id}/sustainability`, form);
  }

  dashboard(): Observable<SustainabilityDashboard> {
    return this.api.get('/artisan/sustainability/dashboard');
  }

  availability(id: string): Observable<Availability> {
    return this.api.get(`/artisan/products/${id}/availability`);
  }

  saveAvailability(id: string, body: Availability): Observable<Availability> {
    return this.api.put(`/artisan/products/${id}/availability`, body);
  }

  // ── Orders ────────────────────────────────────────────────────────────────

  orders(query: Query): Observable<Page<ArtisanOrder>> {
    return this.api.page('/artisan/orders', query);
  }

  order(id: string): Observable<ArtisanOrder> {
    return this.api.get(`/artisan/orders/${id}`);
  }

  /** Books the parcel; without `parcel` the API computes it from the products. */
  ship(id: string, parcel: Parcel | null): Observable<ArtisanOrder> {
    return this.api.post(`/artisan/orders/${id}/ship`, parcel ? { parcel } : {});
  }

  /** A PDF to print: the label, or the commercial invoice of a parcel sent abroad. Kept 90 days by the API. */
  paper(id: string, paper: 'label' | 'commercial-invoice'): Observable<Blob> {
    return this.api.blob(`/artisan/orders/${id}/${paper}`);
  }

  cancelOrder(id: string, reason: string): Observable<ArtisanOrder> {
    return this.api.post(`/artisan/orders/${id}/cancel`, { reason });
  }
}

/** The image routes of a product or an experience: same rules, same shapes. */
export interface ImageRoutes {
  list(): Observable<ImageRef[]>;
  upload(file: File, cover: boolean): Observable<ImageRef>;
  replace(imageId: string, file: File): Observable<ImageRef>;
  remove(imageId: string): Observable<null>;
  cover(imageId: string): Observable<ImageRef[]>;
  order(imageIds: string[]): Observable<ImageRef[]>;
}

/** `base` is `/artisan/products/{id}` or `/guide/experiences/{id}`. */
export function imageRoutes(api: Api, base: string): ImageRoutes {
  const form = (file: File) => {
    const f = new FormData();
    f.append('file', file);
    return f;
  };
  return {
    list: () => api.get(`${base}/images`),
    upload: (file, cover) => api.post(`${base}/images?cover=${cover}`, form(file)),
    replace: (imageId, file) => api.put(`${base}/images/${imageId}`, form(file)),
    remove: (imageId) => api.delete(`${base}/images/${imageId}`),
    cover: (imageId) => api.put(`${base}/images/${imageId}/cover`),
    order: (imageIds) => api.put(`${base}/images/order`, { imageIds }),
  };
}
