import { createContext, use, useState, type ReactNode } from 'react';
import type { ChangeResult, Refusal } from '../game/budget';
import styles from './sheet.module.css';

const REFUSAL_MESSAGES: Record<Refusal, string> = {
  'no-points': "You don't have enough points to spend.",
  'at-limit': "That's already at its limit.",
  'at-minimum': "That can't go any lower.",
};

/** Where the Steppers inside a RefusalArea report a refusal (null clears it). */
const RefusalTarget = createContext<((message: string | null) => void) | null>(null);

/** Shows the refusals of every Stepper inside it in one status line, under its children. */
export function RefusalArea({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <RefusalTarget value={setMessage}>
      {children}
      {message && (
        <p role="status" className={styles.refusal}>
          {message}
        </p>
      )}
    </RefusalTarget>
  );
}

interface StepperProps {
  label: string;
  value: string | number;
  /** Called with +1 or −1. A refused ChangeResult shows its message. */
  onStep: (delta: 1 | -1) => ChangeResult<unknown> | void;
  /** Both buttons off (e.g. the build while a battle form is on). */
  disabled?: boolean;
}

/**
 * "Label value" with − and + buttons. A refusal shows in the surrounding
 * RefusalArea, or under the stepper when there isn't one.
 */
export function Stepper({ label, value, onStep, disabled = false }: StepperProps) {
  const area = use(RefusalTarget);
  const [own, setOwn] = useState<string | null>(null);
  const report = area ?? setOwn;
  const step = (delta: 1 | -1) => {
    const result = onStep(delta);
    report(result && !result.ok ? REFUSAL_MESSAGES[result.reason] : null);
  };
  return (
    <div className={styles.stepper}>
      <span className={styles.stepText}>
        {label} {value}
      </span>
      <button
        type="button"
        className={styles.stepButton}
        aria-label={`Lower ${label}`}
        disabled={disabled}
        onClick={() => step(-1)}
      >
        −
      </button>
      <button
        type="button"
        className={styles.stepButton}
        aria-label={`Raise ${label}`}
        disabled={disabled}
        onClick={() => step(1)}
      >
        +
      </button>
      {!area && own && (
        <p role="status" className={styles.refusal}>
          {own}
        </p>
      )}
    </div>
  );
}
