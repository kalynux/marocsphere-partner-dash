import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { Availability, Window } from '@core/models/partner';
import { errorKey, fieldErrors } from '../utils/errors';
import { localeOf } from '../utils/format';
import { Message, messageText } from '../utils/message';
import { DayPipe } from './pipes';
import { Icon } from './icon';
import { StateView } from './state';
import { Toasts } from './toast';

/** Monday first, as a week is read in Morocco and in Europe; `dayOfWeek` is JavaScript's (0 Sunday). */
const DAYS = [1, 2, 3, 4, 5, 6, 0];

interface Row {
  start: string;
  end: string;
}

/**
 * The weekly opening windows of a workshop, an experience or the private tour, and the days
 * off. Times are Morocco time, on the quarter hour. `PUT` replaces the whole week.
 */
@Component({
  selector: 'app-availability-editor',
  imports: [FormsModule, TranslatePipe, DayPipe, Icon, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './availability-editor.html',
})
export class AvailabilityEditor implements OnInit {
  private readonly translate = inject(TranslateService);
  private readonly toasts = inject(Toasts);

  readonly load = input.required<() => Observable<Availability>>();
  readonly save = input.required<(a: Availability) => Observable<Availability>>();
  /** One session's length, in minutes: a window must hold at least one. */
  readonly sessionMinutes = input<number | null>(null);

  protected readonly days = DAYS;
  protected readonly week = signal<Record<number, Row[]>>(emptyWeek());
  protected readonly blocked = signal<string[]>([]);
  protected readonly newBlocked = signal('');
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly saving = signal(false);
  protected readonly problems = signal<string[]>([]);
  /** No opening hours at all: nothing can be booked. */
  protected readonly closed = computed(() => DAYS.every((day) => !this.week()[day].length));
  protected readonly today = new Date().toISOString().slice(0, 10);

  protected readonly dayNames = computed(() => {
    const locale = localeOf(this.translate.getCurrentLang());
    const f = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    // 2027-01-03 is a Sunday.
    return Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, f.format(new Date(Date.UTC(2027, 0, 3 + d)))]));
  });

  ngOnInit(): void {
    this.fetch();
  }

  protected fetch(): void {
    this.state.set('loading');
    this.load()().subscribe({
      next: (a) => {
        this.apply(a);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected addWindow(day: number): void {
    const rows = this.week()[day];
    const last = rows.at(-1);
    const start = last ? last.end : '09:00';
    const end = addMinutes(start, Math.max(60, this.sessionMinutes() ?? 60));
    this.setRows(day, [...rows, { start, end: end > start ? end : '23:45' }]);
  }

  protected removeWindow(day: number, index: number): void {
    this.setRows(day, this.week()[day].filter((_, i) => i !== index));
  }

  protected setTime(day: number, index: number, key: keyof Row, value: string): void {
    this.setRows(day, this.week()[day].map((r, i) => (i === index ? { ...r, [key]: value } : r)));
  }

  protected addBlocked(): void {
    const d = this.newBlocked();
    if (!d || this.blocked().includes(d)) return;
    this.blocked.update((list) => [...list, d].sort());
    this.newBlocked.set('');
  }

  protected removeBlocked(d: string): void {
    this.blocked.update((list) => list.filter((x) => x !== d));
  }

  protected submit(): void {
    if (this.saving()) return;
    const weekly: Window[] = DAYS.flatMap((day) => this.week()[day].map((r) => ({ dayOfWeek: day, start: r.start, end: r.end })));
    const wrong = windowProblems(weekly);
    if (wrong.length) {
      this.problems.set(wrong.map(({ window, key }) => this.sentence(window, key)));
      return;
    }
    this.saving.set(true);
    this.problems.set([]);
    this.save()({ weekly, blockedDates: this.blocked() }).subscribe({
      next: (a) => {
        this.apply(a);
        this.saving.set(false);
        this.toasts.success('AVAILABILITY.SAVED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        const fields = fieldErrors(e);
        // `weekly[3].end` → "Wednesday 09:00–10:00: shorter than one session (120 min)".
        this.problems.set(
          Object.entries(fields).map(([path, message]) => {
            const m = /^weekly\[(\d+)\]/.exec(path);
            return this.sentence(m ? weekly[Number(m[1])] : undefined, message);
          }),
        );
        if (!Object.keys(fields).length) this.toasts.error(errorKey(e));
      },
    });
  }

  private sentence(w: Window | undefined, message: Message): string {
    const text = messageText(message, this.translate);
    return w ? `${this.dayNames()[w.dayOfWeek]} ${w.start}–${w.end}: ${text}` : text;
  }

  private apply(a: Availability): void {
    const week = emptyWeek();
    for (const w of a.weekly) week[w.dayOfWeek].push({ start: w.start, end: w.end });
    this.week.set(week);
    this.blocked.set([...a.blockedDates].sort());
  }

  private setRows(day: number, rows: Row[]): void {
    this.week.update((w) => ({ ...w, [day]: rows }));
  }
}

function emptyWeek(): Record<number, Row[]> {
  return { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
}

/** The windows that end before they start, or that overlap the one before on the same day. `HH:mm` compares as text. */
export function windowProblems(weekly: Window[]): { window: Window; key: string }[] {
  return weekly.flatMap((window, i) => {
    if (!window.start || !window.end) return [{ window, key: 'FIELD.REQUIRED' }];
    if (window.end <= window.start) return [{ window, key: 'FIELD.WINDOW_ORDER' }];
    const overlaps = weekly.slice(0, i).some((w) => w.dayOfWeek === window.dayOfWeek && w.start < window.end && window.start < w.end);
    return overlaps ? [{ window, key: 'FIELD.WINDOW_OVERLAPS' }] : [];
  });
}

/** `HH:mm` plus minutes, kept within the day. */
export function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = Math.min(23 * 60 + 45, h * 60 + m + minutes);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
