import test from 'node:test';
import assert from 'node:assert/strict';
import { availableDays, endTime } from '../services/widgetSchedule.js';

const schedule = { timezone: 'Asia/Kuala_Lumpur', start: '09:00', end: '11:00', minutes: 30, days: [1, 2, 3, 4, 5] };

test('uses the business date across UTC midnight, excluding weekends and elapsed slots', () => {
  const days = availableDays(schedule, [], new Date('2026-12-17T23:45:00Z'));
  assert.equal(Object.keys(days)[0], '2026-12-18');
  assert.deepEqual(days['2026-12-19'], []);
  const later = availableDays(schedule, [], new Date('2026-12-18T01:30:00Z'));
  assert.deepEqual(later['2026-12-18'], ['10:00', '10:30']);
});

test('blocks overlapping events but permits adjacent appointments and excludes partial final slots', () => {
  const days = availableDays({ ...schedule, end: '10:50' }, [
    { event_date: '2026-12-18', event_time: '09:15:00' },
  ], new Date('2026-12-18T00:00:00Z'));
  assert.deepEqual(days['2026-12-18'], ['10:00']);
  assert.equal(endTime('10:00', 30), '10:30');
  assert.deepEqual(days['2026-12-21'], ['09:00', '09:30', '10:00']);
});

test('invalid configuration never generates invented slots', () => {
  assert.throws(() => availableDays({ ...schedule, days: [] }, []));
  assert.throws(() => availableDays({ ...schedule, minutes: 0 }, []));
  assert.throws(() => availableDays({ ...schedule, timezone: 'Not/AZone' }, []));
});
