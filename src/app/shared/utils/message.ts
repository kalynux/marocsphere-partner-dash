import { TranslateService } from '@ngx-translate/core';
import { localeOf } from './format';

/** A text for the screen: a translation key, with its values when it has some. */
export type Message = string | { key: string; params: Record<string, unknown> };

/** A wait in words, rounded up: `40 seconds`, `4 minutes`, `1 hour`. */
export function formatWait(seconds: number, locale = 'fr-FR'): string {
  const inUnit = (value: number, unit: string) => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(value);
  const s = Math.max(1, Math.ceil(seconds));
  if (s < 60) return inUnit(s, 'second');
  const minutes = Math.ceil(s / 60);
  return minutes < 60 ? inUnit(minutes, 'minute') : inUnit(Math.ceil(minutes / 60), 'hour');
}

/** The words of a message in the interface language. `retryAfterSeconds` reaches the text as `{{wait}}`. */
export function messageText(message: Message, translate: TranslateService): string {
  if (!message) return '';
  if (typeof message === 'string') return translate.instant(message) as string;
  const params = { ...message.params };
  const seconds = params['retryAfterSeconds'];
  if (typeof seconds === 'number') params['wait'] = formatWait(seconds, localeOf(translate.getCurrentLang()));
  return translate.instant(message.key, params) as string;
}
