import { Link } from 'react-router';
import { DEFENSE_OPTIONS, type DefenseOption } from '../rules/options';
import { useSave } from '../save/SaveContext';
import { DataBoundary } from '../dex/DataBoundary';
import dex from '../dex/dex.module.css';
import { backupHref } from '../dex/links';
import { About } from './About';

const DEFENSE_LABELS: Record<DefenseOption, string> = {
  'vitality-both': 'Option 1: Defense and Sp. Defense both use Vitality',
  'vitality-insight': 'Option 2: Defense uses Vitality, Sp. Defense uses Insight',
};

function OptionsForm() {
  const { data, setOptions } = useSave();
  const { options } = data;
  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <fieldset>
        <legend>Defense (p.27)</legend>
        {DEFENSE_OPTIONS.map((id) => (
          <label key={id} style={{ display: 'block' }}>
            <input
              type="radio"
              name="defense"
              checked={options.defense === id}
              onChange={() => setOptions({ ...options, defense: id })}
            />{' '}
            {DEFENSE_LABELS[id]}
          </label>
        ))}
      </fieldset>
      <label style={{ display: 'block', marginTop: 12 }}>
        <input
          type="checkbox"
          checked={options.lethalDamage}
          onChange={(event) => setOptions({ ...options, lethalDamage: event.target.checked })}
        />{' '}
        Lethal damage (optional rule, p.27)
      </label>
    </form>
  );
}

/** Optional rules for the group (changes save at once), then About. */
export function OptionsScreen() {
  return (
    <section>
      <h1 className="screen-title">Options</h1>
      <DataBoundary>
        <OptionsForm />
      </DataBoundary>
      <p>
        <Link to={backupHref} className={dex.chip}>
          Backup
        </Link>
      </p>
      <DataBoundary>
        <About />
      </DataBoundary>
    </section>
  );
}
