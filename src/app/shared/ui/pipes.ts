import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { formatDate, formatDateTime, formatDuration, formatMad, localeOf } from '../utils/format';
import { Message, messageText } from '../utils/message';

// Impure: they follow the interface language, which can change while a page is open.

abstract class LocalePipe {
  private readonly translate = inject(TranslateService);
  protected get locale(): string {
    return localeOf(this.translate.getCurrentLang());
  }
}

/** Centimes as MAD: `{{ 45000 | mad }}` → `450 MAD`. */
@Pipe({ name: 'mad', pure: false })
export class MadPipe extends LocalePipe implements PipeTransform {
  transform(centimes: number | null | undefined): string {
    return formatMad(centimes, this.locale);
  }
}

/** A date and time in Morocco: `{{ r.startAt | when }}`. */
@Pipe({ name: 'when', pure: false })
export class WhenPipe extends LocalePipe implements PipeTransform {
  transform(iso: string | null | undefined, zone?: string): string {
    return formatDateTime(iso, this.locale, zone || undefined);
  }
}

/** A day: `{{ e.createdAt | day }}`, `{{ '2027-01-14' | day }}`. */
@Pipe({ name: 'day', pure: false })
export class DayPipe extends LocalePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    return formatDate(iso, this.locale);
  }
}

@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(minutes: number | null | undefined): string {
    return formatDuration(minutes);
  }
}

/** A {@link Message} with its values, and any wait in words: `{{ error() | say }}`. */
@Pipe({ name: 'say', pure: false })
export class SayPipe implements PipeTransform {
  private readonly translate = inject(TranslateService);
  transform(message: Message): string {
    return messageText(message, this.translate);
  }
}
