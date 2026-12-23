import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Api } from '@core/api/api';
import { ApiError } from '@core/api/api-error';
import { Availability, Experience, ImageRef } from '@core/models/partner';
import { imageRoutes } from '@core/services/artisan.service';
import { GuideService } from '@core/services/guide.service';
import { AvailabilityEditor } from '@shared/ui/availability-editor';
import { Icon } from '@shared/ui/icon';
import { ImageManager } from '@shared/ui/image-manager';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, problemsOf } from '@shared/utils/errors';
import { valueOf } from '@shared/utils/resource';
import { publishStatusClasses } from '@shared/utils/status-styles';
import { environment } from '@env/environment';
import { ExperienceForm } from './experience-form';

type Tab = 'details' | 'images' | 'availability';
const TABS: Tab[] = ['details', 'images', 'availability'];

/** One experience (`/experiences/new` creates one): details, photos, session times. */
@Component({
  selector: 'app-experience-page',
  imports: [RouterLink, TranslatePipe, AvailabilityEditor, ExperienceForm, Icon, ImageManager, ReasonDialog, StateView, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './experience-page.html',
})
export class ExperiencePage {
  private readonly guides = inject(GuideService);
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();
  readonly tab = input<string>();

  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly res = rxResource({
    params: () => (this.isNew() ? null : this.id()),
    stream: ({ params }) => (params ? this.guides.experience(params) : of(null)),
  });
  private readonly latest = linkedSignal<Experience | null>(() => valueOf(this.res) ?? null);
  protected readonly experience = computed(() => this.latest());
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });

  protected readonly tabs = TABS;
  protected readonly active = linkedSignal<Tab>(() => (TABS.includes(this.tab() as Tab) ? (this.tab() as Tab) : 'details'));
  protected readonly statusClasses = publishStatusClasses;
  protected readonly busy = signal(false);
  protected readonly confirmDelete = signal(false);
  protected readonly publishProblems = signal<string[]>([]);
  protected readonly images = computed(() => imageRoutes(this.api, `/guide/experiences/${this.id()}`));
  protected readonly loadAvailability = () => this.guides.availability(this.id());
  protected readonly saveAvailability = (a: Availability) => this.guides.saveAvailability(this.id(), a);
  protected readonly publicUrl = computed(() => `${environment.siteUrl}/experiences/${this.id()}`);

  protected setTab(t: Tab): void {
    this.active.set(t);
    void this.router.navigate([], { queryParams: { tab: t === 'details' ? null : t }, replaceUrl: true });
  }

  protected saved(e: Experience): void {
    if (this.isNew()) {
      void this.router.navigate(['/experiences', e.id], { queryParams: { tab: 'images' }, replaceUrl: true });
      return;
    }
    this.latest.set(e);
  }

  protected imagesChanged(list: ImageRef[]): void {
    const e = this.latest();
    if (e) this.latest.set({ ...e, images: list, coverUrl: list.find((i) => i.cover)?.url ?? null });
  }

  protected publish(publish: boolean): void {
    const e = this.experience();
    if (!e || this.busy()) return;
    this.busy.set(true);
    this.publishProblems.set([]);
    this.guides.publish(e.id, publish).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.latest.set(updated);
        this.toasts.success(publish ? 'PRODUCT.PUBLISHED' : 'PRODUCT.UNPUBLISHED');
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.publishProblems.set(problemsOf(err));
        this.toasts.error(errorKey(err, { EXPERIENCE_NOT_PUBLISHABLE: 'PRODUCT.ERROR_NOT_PUBLISHABLE' }));
      },
    });
  }

  protected remove(): void {
    const e = this.experience();
    if (!e || this.busy()) return;
    this.busy.set(true);
    this.guides.remove(e.id).subscribe({
      next: () => {
        this.toasts.success('EXPERIENCE.DELETED');
        void this.router.navigate(['/experiences']);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.confirmDelete.set(false);
        this.toasts.error(errorKey(err));
      },
    });
  }
}
