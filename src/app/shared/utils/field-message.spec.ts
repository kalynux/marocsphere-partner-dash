import { fieldMessage } from './field-message';

describe('fieldMessage', () => {
  it.each([
    ['Stock is required to sell the product', 'FIELD.REQUIRED'],
    ['A material cannot be empty', 'FIELD.REQUIRED'],
    ['must not be blank', 'FIELD.REQUIRED'],
    ['The customs description is written in English', 'FIELD.ENGLISH'],
    ['City is too long', 'FIELD.TOO_LONG'],
    ['The workshop takes place in Morocco (MA)', 'FIELD.MOROCCO'],
    ['Overlaps another window of the same day', 'FIELD.WINDOW_OVERLAPS'],
    ['start is HH:mm on a quarter hour, e.g. 09:00', 'FIELD.QUARTER_HOUR'],
    ['Something nobody wrote yet', 'FIELD.INVALID'],
  ])('%s', (sentence, key) => expect(fieldMessage(sentence)).toBe(key));

  it.each([
    ['Width is 1 to 300 cm', 'FIELD.RANGE', { min: '1', max: '300 cm' }],
    ['Duration is 15 to 720 minutes', 'FIELD.RANGE', { min: '15', max: '720' }],
    ['Weight is at most 70 kg', 'FIELD.MAX', { max: '70 kg' }],
    ['At most 10 materials', 'FIELD.MAX', { max: '10' }],
    ['At least 1 participant', 'FIELD.MIN', { min: '1' }],
    ['Price is at least 100 (1.00 MAD)', 'FIELD.AMOUNT_MIN', { min: '1' }],
    ['The HS code is 6 to 10 digits', 'FIELD.DIGITS_RANGE', { min: '6', max: '10' }],
    ['rib must be 24 digits', 'FIELD.DIGITS', { count: '24' }],
    ['An entry is at most 200 characters', 'FIELD.LENGTH_MAX', { max: '200' }],
    ['The window is shorter than one session (120 min)', 'FIELD.WINDOW_SHORT', { min: '120' }],
  ])('%s', (sentence, key, params) => expect(fieldMessage(sentence)).toEqual({ key, params }));
});
