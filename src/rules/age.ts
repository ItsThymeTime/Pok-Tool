/** Trainer age groups — corebook p.41 ("Age Matters"). */
export const AGE_GROUPS = ['Child', 'Teen', 'Adult', 'Senior'] as const;

export type AgeGroup = (typeof AGE_GROUPS)[number];

/** Attribute / Social Attribute points granted by age (p.41). */
// prettier-ignore
export const AGE_TABLE: Record<AgeGroup, { attributePoints: number; socialPoints: number }> = {
  Child:  { attributePoints: 0, socialPoints: 0 },
  Teen:   { attributePoints: 2, socialPoints: 2 },
  Adult:  { attributePoints: 4, socialPoints: 4 },
  Senior: { attributePoints: 3, socialPoints: 6 },
};
