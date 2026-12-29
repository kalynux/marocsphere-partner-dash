import { Message } from './message';

/**
 * The API's English sentences for a wrong field follow a few patterns ("X is required", "Y is 1 to
 * 300 cm"), read here in order.
 */
const PATTERNS: [RegExp, string][] = [
  [/written in English/i, 'FIELD.ENGLISH'],
  [/\brequired\b|cannot be empty|must not be (?:blank|null|empty)/i, 'FIELD.REQUIRED'],
  [/quarter hour/i, 'FIELD.QUARTER_HOUR'],
  [/end after it starts/i, 'FIELD.WINDOW_ORDER'],
  [/shorter than one session \((?<min>\d+) min/i, 'FIELD.WINDOW_SHORT'],
  [/^Overlaps/i, 'FIELD.WINDOW_OVERLAPS'],
  [/(?<min>\d+) to (?<max>\d+) digits/i, 'FIELD.DIGITS_RANGE'],
  [/(?<count>\d+) digits/i, 'FIELD.DIGITS'],
  [/(?<min>\d+) to (?<max>\d+) characters/i, 'FIELD.LENGTH_RANGE'],
  [/at most (?<max>\d+) characters/i, 'FIELD.LENGTH_MAX'],
  [/too long/i, 'FIELD.TOO_LONG'],
  [/\((?<min>\d+)(?:\.00)? MAD\)/i, 'FIELD.AMOUNT_MIN'],
  [/too high/i, 'FIELD.AMOUNT_MAX'],
  [/cannot be negative/i, 'FIELD.NOT_NEGATIVE'],
  [/must be in Morocco|in Morocco \(MA\)/i, 'FIELD.MOROCCO'],
  [/2-letter/i, 'FIELD.COUNTRY'],
  [/tag like/i, 'FIELD.LANGUAGE'],
  [/\b(?<min>\d+) to (?<max>\d+(?: (?:kg|cm|g)\b)?)/i, 'FIELD.RANGE'],
  [/at most (?<max>\d+(?: (?:kg|km|cm|g)\b)?)/i, 'FIELD.MAX'],
  [/at least (?<min>\d+(?: (?:kg|km|cm|g)\b)?)/i, 'FIELD.MIN'],
];

/** One of those sentences as our own text; one that matches no pattern is only "to correct". */
export function fieldMessage(sentence: string): Message {
  for (const [pattern, key] of PATTERNS) {
    const found = pattern.exec(sentence);
    if (found) return found.groups ? { key, params: { ...found.groups } } : key;
  }
  return 'FIELD.INVALID';
}
