import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import {
  changeAttribute,
  changeExtraSkill,
  changeSkill,
  changeSocial,
  type ChangeResult,
  type PokemonSheet,
} from '../game/pokemonSheet';
import {
  POKEMON_ATTRIBUTES,
  POKEMON_SKILL_GROUPS,
  SOCIAL_ATTRIBUTES,
  type PokemonAttribute,
  type SocialAttribute,
} from '../rules';
import { AddRow } from './AddRow';
import { BudgetBlock } from './BudgetBlock';
import { SkillRoll } from './SkillRoll';
import { Stepper } from './Stepper';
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

/** Attributes, social attributes, skills and extra skills, each with its point budget. */
export function BuildSection({ sheet, species, derived, update }: SheetView) {
  const name = displayName(sheet);
  const limit = derived.skillLimit;
  // Switching a battle form off restores the original build, so it can't be changed in one.
  const formLocked = sheet.battleForm !== undefined;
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
  const rollGroups = [
    { label: 'Attributes', scores: derived.attributes },
    { label: 'Social attributes', scores: derived.social },
  ];

  return (
    <Panel title="Build">
      <BudgetBlock title="Attributes" budget={budgets.attributes}>
        {formLocked && <p className={styles.hint}>Switch off to change its build.</p>}
        {POKEMON_ATTRIBUTES.map((a) => (
          <Stepper
            key={a}
            label={a}
            value={`${derived.attributes[a]} / ${derived.attributeCaps[a]}`}
            onStep={(d) => apply((s) => changeAttribute(s, species, a, d))}
            disabled={formLocked}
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
                  who={name}
                  skill={skill}
                  value={sheet.skills[skill]}
                  extraDice={derived.extraSkillDice}
                  initial={DEFAULT_ROLL_ATTRIBUTE[group]}
                  groups={rollGroups}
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
                who={name}
                skill={extra.name}
                value={extra.value}
                extraDice={derived.extraSkillDice}
                initial={DEFAULT_ROLL_ATTRIBUTE.Extra}
                groups={rollGroups}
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
          <AddRow
            label="New skill name"
            placeholder="Skill name"
            button="Add skill"
            onAdd={(skill) =>
              update((s) => ({ ...s, extraSkills: [...s.extraSkills, { name: skill, value: 0 }] }))
            }
          />
        </div>
      </BudgetBlock>
    </Panel>
  );
}
