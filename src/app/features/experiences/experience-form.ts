import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { EXPERIENCE_CATEGORIES, Experience, ExperienceCategory, ExperienceRequest } from '@core/models/partner';
import { GuideService } from '@core/services/guide.service';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors, problemsOf } from '@shared/utils/errors';
import { fromCentimes, numberOrNull, splitList, textOrNull, toCentimes } from '@shared/utils/format';
import { problemKeys } from '@shared/utils/publish-problems';
import { SayPipe } from '@shared/ui/pipes';
import { Message } from '@shared/utils/message';

interface Draft {
  title: string;
  description: string;
  category: ExperienceCategory;
  city: string;
  meetingPoint: string;
  durationMinutes: number | null;
  languages: string;
  included: string;
  notIncluded: string;
  program: string;
  maxParticipants: number | null;
  pricePerPerson: string;
  minNoticeHours: number | null;
}

function draftOf(e: Experience | null): Draft {
  return {
    title: e?.title ?? '',
    description: e?.description ?? '',
    category: e?.category ?? 'CULTURAL',
    city: e?.city ?? '',
    meetingPoint: e?.meetingPoint ?? '',
    durationMinutes: e?.durationMinutes ?? null,
    languages: (e?.languages ?? []).join(', '),
    included: (e?.included ?? []).join('\n'),
    notIncluded: (e?.notIncluded ?? []).join('\n'),
    program: e?.program ?? '',
    maxParticipants: e?.maxParticipants ?? null,
    pricePerPerson: fromCentimes(e?.pricePerPerson),
    minNoticeHours: e?.minNoticeHours ?? 24,
  };
}

/** An experience's description. A draft needs a title and a category only; publishing needs the rest. */
@Component({
  selector: 'app-experience-form',
  imports: [FormsModule, TranslatePipe, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './experience-form.html',
})
export class ExperienceForm implements OnInit {
  private readonly guides = inject(GuideService);
  private readonly toasts = inject(Toasts);

  readonly experience = input<Experience | null>(null);
  readonly saved = output<Experience>();

  protected readonly categories = EXPERIENCE_CATEGORIES;
  protected draft: Draft = draftOf(null);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly problems = signal<string[]>([]);
  protected readonly saving = signal(false);

  ngOnInit(): void {
    this.draft = draftOf(this.experience());
  }

  /** The API names list entries `included[2]`: shown under the list. */
  protected err(field: string): Message {
    const errors = this.errors();
    return errors[field] ?? Object.entries(errors).find(([k]) => k.startsWith(`${field}[`))?.[1] ?? '';
  }

  protected submit(): void {
    if (this.saving()) return;
    const d = this.draft;
    const price = toCentimes(d.pricePerPerson);
    if (d.pricePerPerson.trim() && price === null) {
      this.errors.set({ pricePerPerson: 'COMMON.AMOUNT_INVALID' });
      return;
    }
    const body: ExperienceRequest = {
      title: d.title.trim(),
      description: textOrNull(d.description),
      category: d.category,
      city: textOrNull(d.city),
      meetingPoint: textOrNull(d.meetingPoint),
      durationMinutes: numberOrNull(d.durationMinutes),
      languages: splitList(d.languages, /,/).map((l) => l.toLowerCase()),
      included: splitList(d.included, /\n/),
      notIncluded: splitList(d.notIncluded, /\n/),
      program: textOrNull(d.program),
      maxParticipants: numberOrNull(d.maxParticipants),
      pricePerPerson: price,
      minNoticeHours: numberOrNull(d.minNoticeHours),
    };
    const e = this.experience();
    this.saving.set(true);
    this.errors.set({});
    this.problems.set([]);
    (e ? this.guides.update(e.id, body) : this.guides.create(body)).subscribe({
      next: (exp) => {
        this.saving.set(false);
        this.toasts.success(e ? 'COMMON.SAVED' : 'EXPERIENCE.CREATED');
        this.saved.emit(exp);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.errors.set(fieldErrors(err));
        this.problems.set(problemKeys(problemsOf(err)));
        this.toasts.error(errorKey(err, { EXPERIENCE_NOT_PUBLISHABLE: 'EXPERIENCE.ERROR_MUST_STAY_PUBLISHABLE' }));
      },
    });
  }
}
