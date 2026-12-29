import { addMinutes, windowProblems } from './availability-editor';

describe('addMinutes', () => {
  it('moves a time forward on the 15-minute grid', () => {
    expect(addMinutes('09:00', 60)).toBe('10:00');
    expect(addMinutes('09:45', 30)).toBe('10:15');
  });

  it('stops at the last slot of the day', () => {
    expect(addMinutes('23:00', 120)).toBe('23:45');
  });
});

describe('windowProblems', () => {
  const at = (dayOfWeek: number, start: string, end: string) => ({ dayOfWeek, start, end });

  it('finds what overlaps on the same day only', () => {
    expect(windowProblems([at(1, '09:00', '12:00'), at(1, '12:00', '14:00'), at(2, '09:00', '12:00')])).toEqual([]);
    expect(windowProblems([at(1, '09:00', '12:00'), at(1, '11:45', '14:00')]).map((p) => p.key)).toEqual(['FIELD.WINDOW_OVERLAPS']);
  });

  it('finds a window that ends before it starts, or without a time', () => {
    expect(windowProblems([at(1, '14:00', '12:00'), at(3, '', '12:00')]).map((p) => p.key)).toEqual(['FIELD.WINDOW_ORDER', 'FIELD.REQUIRED']);
  });
});
