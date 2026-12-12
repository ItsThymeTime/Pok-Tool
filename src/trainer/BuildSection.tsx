import { Panel } from '../dex/components/Panel';
import dex from '../dex/dex.module.css';
import {
  changeTrainerAttribute,
  changeTrainerExtraSkill,
  changeTrainerSkill,
  changeTrainerSocial,
  type ChangeResult,
  type TrainerSheet,
} from '../game/trainerSheet';
import { SOCIAL_ATTRIBUTES, TRAINER_ATTRIBUTES, TRAINER_SKILL_GROUPS } from '../rules';
import { AddRow } from '../sheet/AddRow';
import { BudgetBlock } from '../sheet/BudgetBlock';
import { SkillRoll } from '../sheet/SkillRoll';
import { Stepper } from '../sheet/Stepper';
import sheet from '../sheet/sheet.module.css';
import { trainerName, type TrainerView } from './useTrainer';

type SkillGroup = keyof typeof TRAINER_SKILL_GROUPS;

/** The attribute a skill's roll starts with (a UI default; the player can pick another). */
const DEFAULT_ROLL_ATTRIBUTE: Record<SkillGroup | 'Extra', string> = {
  Fight: 'Strength',
  Survival: 'Dexterity',
  Social: 'Insight',
  Knowledge: 'Insight',
  Extra: 'Strength',
};

/** Attributes, social attributes, skills and extra skills, each with its point budget. */
export function BuildSection({ trainer, derived, update }: TrainerView) {
  const who = trainerName(trainer);
  const limit = derived.skillLimit;
  const { budgets } = derived;
  const rollGroups = [
    { label: 'Attributes', scores: derived.attributes },
    { label: 'Social attributes', scores: derived.social },
  ];
  /** Applies a change to the latest trainer; returns its result on the trainer shown. */
  const apply = (
    change: (t: TrainerSheet) => ChangeResult<TrainerSheet>,
  ): ChangeResult<TrainerSheet> => {
    const result = change(trainer);
    if (result.ok) {
      update((t) => {
        const latest = change(t);
        return latest.ok ? latest.sheet : t;
      });
    }
    return result;
  };

  return (
    <Panel title="Build">
      <BudgetBlock title="Attributes" budget={budgets.attributes}>
        {TRAINER_ATTRIBUTES.map((a) => (
          <Stepper
            key={a}
            label={a}
            value={`${derived.attributes[a]} / ${derived.attributeCap}`}
            onStep={(d) => apply((t) => changeTrainerAttribute(t, a, d))}
          />
        ))}
      </BudgetBlock>

      <BudgetBlock title="Social attributes" budget={budgets.social}>
        {SOCIAL_ATTRIBUTES.map((a) => (
          <Stepper
            key={a}
            label={a}
            value={derived.social[a]}
            onStep={(d) => apply((t) => changeTrainerSocial(t, a, d))}
          />
        ))}
      </BudgetBlock>

      <BudgetBlock title="Skills" budget={budgets.skills}>
        {(Object.keys(TRAINER_SKILL_GROUPS) as SkillGroup[]).map((group) => (
          <div key={group} role="group" aria-label={group}>
            <h4 className={sheet.groupHead}>{group}</h4>
            {TRAINER_SKILL_GROUPS[group].map((skill) => (
              <div key={skill} className={sheet.skillRow}>
                <Stepper
                  label={skill}
                  value={`${trainer.skills[skill]} / ${limit}`}
                  onStep={(d) => apply((t) => changeTrainerSkill(t, skill, d))}
                />
                <SkillRoll
                  who={who}
                  skill={skill}
                  value={trainer.skills[skill]}
                  extraDice={derived.extraSkillDice}
                  initial={DEFAULT_ROLL_ATTRIBUTE[group]}
                  groups={rollGroups}
                />
              </div>
            ))}
          </div>
        ))}
        <div role="group" aria-label="Extra">
          <h4 className={sheet.groupHead}>Extra</h4>
          {trainer.extraSkills.map((extra, i) => (
            <div key={i} className={sheet.skillRow}>
              <Stepper
                label={extra.name}
                value={`${extra.value} / ${limit}`}
                onStep={(d) => apply((t) => changeTrainerExtraSkill(t, i, d))}
              />
              <SkillRoll
                who={who}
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
                  update((t) => ({ ...t, extraSkills: t.extraSkills.filter((_, j) => j !== i) }))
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
            onAdd={(name) =>
              update((t) => ({ ...t, extraSkills: [...t.extraSkills, { name, value: 0 }] }))
            }
          />
        </div>
      </BudgetBlock>
    </Panel>
  );
}
