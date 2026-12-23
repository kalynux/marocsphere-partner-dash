import { addMinutes } from './availability-editor';

describe('addMinutes', () => {
  it('moves a time forward on the 15-minute grid', () => {
    expect(addMinutes('09:00', 60)).toBe('10:00');
    expect(addMinutes('09:45', 30)).toBe('10:15');
  });

  it('stops at the last slot of the day', () => {
    expect(addMinutes('23:00', 120)).toBe('23:45');
  });
});
