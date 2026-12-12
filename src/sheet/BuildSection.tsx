import { useState, type ReactNode } from 'react';
import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import { useDice } from '../dice/DiceContext';
import {
  changeAttribute,
  changeExtraSkill,
  changeSkill,
  changeSocial,
  type Budget,
  type ChangeResult,
  type PokemonSheet,
  type SheetDerived,
} from '../game/pokemonSheet';
import {
  POKEMON_ATTRIBUTES,
  POKEMON_SKILL_GROUPS,
  SOCIAL_ATTRIBUTES,
  type PokemonAttribute,
  type SocialAttribute,
} from '../rules';
import { RefusalArea, Stepper } from './Stepper';
import styles from './sheet.module.css';
import { displayName, type SheetView } from './useSheet';

type RollAttribute = PokemonAttribute | SocialAttribute;
type SkillGroup = keyof typeof POKEMON_SKILL_GROUPS;

/** The attribute a skill's roll starts with (a UI default; the player can pick another). */
const DEFAULT_ROLL_ATTRIBUTE: Record<SkillGroup | 'Extra', RollAttribute> = {
  Fight: 'Strength',
  Survival: 'Dexterity',
  Social: 'Insight',
  Extra: 'Strength',
};

function BudgetBlock({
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

/** A Roll button with the attribute to add to the skill. */
function SkillRoll({
  skill,
  value,
  initial,
  derived,
  name,
}: {
  skill: string;
  value: number;
  initial: RollAttribute;
  derived: SheetDerived;
  name: string;
}) {
  const dice = useDice();
  const [attribute, setAttribute] = useState<RollAttribute>(initial);
  const score = (a: RollAttribute) =>
    (POKEMON_ATTRIBUTES as readonly string[]).includes(a)
      ? derived.attributes[a as PokemonAttribute]
      : derived.social[a as SocialAttribute];
  return (
    <span className={styles.roll}>
      <select
        className={dex.chip}
        aria-label={`Attribute for ${skill}`}
        value={attribute}
        onChange={(e) => setAttribute(e.target.value as RollAttribute)}
      >
        <optgroup label="Attributes">
          {POKEMON_ATTRIBUTES.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </optgroup>
        <optgroup label="Social attributes">
          {SOCIAL_ATTRIBUTES.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </optgroup>
      </select>
      <button
        type="button"
        className={dex.chip}
        aria-label={`Roll ${skill}`}
        onClick={() =>
          dice.open({
            pool: score(attribute) + value + derived.extraSkillDice,
            label: `${name} · ${attribute} + ${skill}`,
          })
        }
      >
        Roll
      </button>
    </span>
  );
}

function AddSkill({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <form
      className={styles.addRow}
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() === '') return;
        onAdd(name.trim());
        setName('');
      }}
    >
      <input
        className={styles.input}
        aria-label="New skill name"
        placeholder="Skill name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button type="submit" className={dex.chip}>
        Add skill
      </button>
    </form>
  );
}

/** Attributes, social attributes, skills and extra skills, each with its point budget. */
export function BuildSection({ sheet, species, derived, update }: SheetView) {
  const name = displayName(sheet);
  const limit = derived.skillLimit;
  /** Applies a change to the latest sheet; returns its result on the sheet shown. */
  const apply = (change: (s: PokemonSheet) => ChangeResult): ChangeResult => {
    const result = change(sheet);
    if (result.ok) {
      update((s) => {
        const latest = change(s);
        return latest.ok ? latest.sheet : s;
      });
    }
    return result;
  };
  const { budgets } = derived;

  return (
    <Panel title="Build">
      <BudgetBlock title="Attributes" budget={budgets.attributes}>
        {POKEMON_ATTRIBUTES.map((a) => (
          <Stepper
            key={a}
            label={a}
            value={`${derived.attributes[a]} / ${derived.attributeCaps[a]}`}
            onStep={(d) => apply((s) => changeAttribute(s, species, a, d))}
          />
        ))}
      </BudgetBlock>

      <BudgetBlock title="Social attributes" budget={budgets.social}>
        {SOCIAL_ATTRIBUTES.map((a) => (
          <Stepper
            key={a}
            label={a}
            value={derived.social[a]}
            onStep={(d) => apply((s) => changeSocial(s, a, d))}
          />
        ))}
      </BudgetBlock>

      <BudgetBlock title="Skills" budget={budgets.skills}>
        {(Object.keys(POKEMON_SKILL_GROUPS) as SkillGroup[]).map((group) => (
          <div key={group} role="group" aria-label={group}>
            <h4 className={styles.groupHead}>{group}</h4>
            {POKEMON_SKILL_GROUPS[group].map((skill) => (
              <div key={skill} className={styles.skillRow}>
                <Stepper
                  label={skill}
                  value={`${sheet.skills[skill]} / ${limit}`}
                  onStep={(d) => apply((s) => changeSkill(s, skill, d))}
                />
                <SkillRoll
                  skill={skill}
                  value={sheet.skills[skill]}
                  initial={DEFAULT_ROLL_ATTRIBUTE[group]}
                  derived={derived}
                  name={name}
                />
              </div>
            ))}
          </div>
        ))}
        <div role="group" aria-label="Extra">
          <h4 className={styles.groupHead}>Extra</h4>
          {sheet.extraSkills.map((extra, i) => (
            <div key={i} className={styles.skillRow}>
              <Stepper
                label={extra.name}
                value={`${extra.value} / ${limit}`}
                onStep={(d) => apply((s) => changeExtraSkill(s, i, d))}
              />
              <SkillRoll
                skill={extra.name}
                value={extra.value}
                initial={DEFAULT_ROLL_ATTRIBUTE.Extra}
                derived={derived}
                name={name}
              />
              <button
                type="button"
                className={dex.chip}
                aria-label={`Remove ${extra.name}`}
                onClick={() =>
                  update((s) => ({ ...s, extraSkills: s.extraSkills.filter((_, j) => j !== i) }))
                }
              >
                Remove
              </button>
            </div>
          ))}
          <AddSkill
            onAdd={(skill) =>
              update((s) => ({ ...s, extraSkills: [...s.extraSkills, { name: skill, value: 0 }] }))
            }
          />
        </div>
      </BudgetBlock>
    </Panel>
  );
}
