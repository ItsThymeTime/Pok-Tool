import type { ReactNode } from 'react';
import type { Budget } from '../game/budget';
import { RefusalArea } from './Stepper';
import styles from './sheet.module.css';

/** A budget's heading ("N points left", or "over by N") over its steppers and their refusals. */
export function BudgetBlock({
  title,
  budget,
  children,
}: {
  title: string;
  budget: Budget;
  children: ReactNode;
}) {
  return (
    <div className={styles.budget}>
      <h3 className={styles.budgetHead}>
        {title}{' '}
        {budget.left < 0 ? (
          <span className={styles.over}>over by {-budget.left}</span>
        ) : (
          <span className={styles.left}>
            {budget.left} {budget.left === 1 ? 'point' : 'points'} left
          </span>
        )}
      </h3>
      <RefusalArea>{children}</RefusalArea>
    </div>
  );
}
