import { describe, expect, it } from 'vitest';
import { BACKUP_REMIND_AFTER_DAYS, BACKUP_SNOOZE_DAYS } from './limits';
import { backupDue, snoozeUntil } from './reminder';

const NOW = Date.parse('2026-12-16T12:00:00.000Z');
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

describe('backupDue', () => {
  it('never without unsaved changes', () => {
    expect(backupDue(undefined, NOW)).toBe(false);
    expect(backupDue({ exportedAt: daysAgo(400) }, NOW)).toBe(false);
  });

  it('once the first change is old enough', () => {
    expect(backupDue({ changedAt: daysAgo(BACKUP_REMIND_AFTER_DAYS - 1) }, NOW)).toBe(false);
    expect(backupDue({ changedAt: daysAgo(BACKUP_REMIND_AFTER_DAYS) }, NOW)).toBe(true);
  });

  it('not while it is snoozed', () => {
    const changedAt = daysAgo(90);
    expect(backupDue({ changedAt, snoozedUntil: daysAgo(-1) }, NOW)).toBe(false);
    expect(backupDue({ changedAt, snoozedUntil: daysAgo(1) }, NOW)).toBe(true);
  });

  it('not for a date it cannot read', () => {
    expect(backupDue({ changedAt: 'long ago' }, NOW)).toBe(false);
  });
});

describe('snoozeUntil', () => {
  it('is a number of days from now', () => {
    expect(snoozeUntil(NOW)).toBe(daysAgo(-BACKUP_SNOOZE_DAYS));
  });
});
