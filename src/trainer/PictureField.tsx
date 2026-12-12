import { useId, useState } from 'react';
import dex from '../dex/dex.module.css';
import sheet from '../sheet/sheet.module.css';
import { shrinkPicture } from './picture';
import styles from './trainer.module.css';
import { trainerName, type TrainerView } from './useTrainer';

/** The trainer's picture, with an upload input and a Remove button. */
export function PictureField({ trainer, update }: Pick<TrainerView, 'trainer' | 'update'>) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className={styles.picture}>
      {trainer.picture && (
        <img className={styles.pictureImage} src={trainer.picture} alt={trainerName(trainer)} />
      )}
      <label htmlFor={id}>Picture</label>
      <input
        id={id}
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          const picture = await shrinkPicture(file);
          input.value = '';
          if (picture === null) {
            setError("That picture couldn't be read.");
            return;
          }
          setError(null);
          update((t) => ({ ...t, picture }));
        }}
      />
      {trainer.picture && (
        <button
          type="button"
          className={dex.chip}
          onClick={() => update((t) => ({ ...t, picture: null }))}
        >
          Remove picture
        </button>
      )}
      {error && (
        <p role="status" className={sheet.refusal}>
          {error}
        </p>
      )}
    </div>
  );
}
