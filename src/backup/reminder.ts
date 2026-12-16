import type { BackupInfo } from '../save/types';
import { BACKUP_REMIND_AFTER_DAYS, BACKUP_SNOOZE_DAYS } from './limits';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whether to remind the player: the first change since the last backup is old, and not snoozed. */
export function backupDue(backup: BackupInfo | undefined, now: number): boolean {
  if (!backup?.changedAt) return false;
  // An unreadable date gives NaN, which is never due.
  const due = now - Date.parse(backup.changedAt) >= BACKUP_REMIND_AFTER_DAYS * MS_PER_DAY;
  const snoozed = backup.snoozedUntil !== undefined && now < Date.parse(backup.snoozedUntil);
  return due && !snoozed;
}

/** The ISO date that "Later" hides the reminder until. */
export function snoozeUntil(now: number): string {
  return new Date(now + BACKUP_SNOOZE_DAYS * MS_PER_DAY).toISOString();
}
