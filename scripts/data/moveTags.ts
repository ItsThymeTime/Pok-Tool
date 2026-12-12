/** The few move `Attributes` that one-tap move rolls use. The rest are Foundry-only (DDL.md). */
import type { MoveRollTags } from '../../src/data/types.ts';

/** The roll tags in a move's raw `Attributes`, or undefined when it has none. */
export function rollTags(attributes: unknown): MoveRollTags | undefined {
  if (typeof attributes !== 'object' || attributes === null) return undefined;
  const a = attributes as Record<string, unknown>;
  const tags: MoveRollTags = {};
  if (typeof a.AccuracyReduction === 'number') tags.AccuracyReduction = a.AccuracyReduction;
  if (a.NeverMiss === true) tags.NeverMiss = true;
  if (a.AlwaysCrit === true) tags.AlwaysCrit = true;
  if (a.IgnoreDefenses === true) tags.IgnoreDefenses = true;
  return Object.keys(tags).length > 0 ? tags : undefined;
}
