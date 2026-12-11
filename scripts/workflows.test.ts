import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

/* eslint-disable @typescript-eslint/no-explicit-any -- workflow YAML is untyped */
const load = (name: string): any => parse(readFileSync(`.github/workflows/${name}`, 'utf8'));
const steps = (job: any): any[] => job.steps ?? [];
const stepWith = (job: any, uses: string) => steps(job).find((s) => s.uses?.startsWith(uses));
const runs = (job: any): string =>
  steps(job)
    .map((s) => s.run ?? '')
    .join('\n');

describe('deploy.yml', () => {
  const deploy = load('deploy.yml');
  const job = deploy.jobs.deploy;

  it('is gated on PAGES_ENABLED', () => expect(job.if).toContain("vars.PAGES_ENABLED == 'true'"));

  it('checks out submodules at the requested ref', () => {
    const checkout = stepWith(job, 'actions/checkout');
    expect(checkout.with.submodules).toBe('recursive');
    expect(checkout.with.ref).toBe('${{ inputs.ref || github.sha }}');
  });

  it('runs on push to main, by hand, and when called with a ref', () => {
    expect(deploy.on.push.branches).toEqual(['main']);
    expect(deploy.on).toHaveProperty('workflow_dispatch');
    expect(deploy.on.workflow_call.inputs.ref).toBeDefined();
  });

  it('tests and builds before publishing dist', () => {
    const run = runs(job);
    expect(run).toContain('npm test');
    expect(run).toContain('npm run build');
    expect(stepWith(job, 'actions/upload-pages-artifact').with.path).toBe('dist');
    expect(stepWith(job, 'actions/deploy-pages')).toBeDefined();
  });

  it('has Pages permissions', () =>
    expect(job.permissions).toEqual({ contents: 'read', pages: 'write', 'id-token': 'write' }));
});

describe('update-data.yml', () => {
  const update = load('update-data.yml');

  it('runs nightly and by hand', () => {
    expect(update.on.schedule[0].cron).toBe('0 9 * * *');
    expect(update.on).toHaveProperty('workflow_dispatch');
  });

  it('updates the submodule, then tests and builds before pushing', () => {
    const run = runs(update.jobs.update);
    expect(run).toContain('git submodule update --remote Pokerole-Data');
    expect(run).toContain('npm test');
    expect(run.indexOf('npm run build')).toBeGreaterThan(-1);
    expect(run.indexOf('npm run build')).toBeLessThan(run.indexOf('git push'));
  });

  it('can push commits', () => expect(update.jobs.update.permissions.contents).toBe('write'));

  it('calls deploy with the new sha only when the data changed', () => {
    const deploy = update.jobs.deploy;
    expect(deploy.uses).toBe('./.github/workflows/deploy.yml');
    expect(deploy.needs).toBe('update');
    expect(deploy.if).toBe("needs.update.outputs.sha != ''");
    expect(deploy.with.ref).toBe('${{ needs.update.outputs.sha }}');
  });
});

describe('.gitmodules', () => {
  it('pins the dataset submodule to its master branch for --remote updates', () => {
    const gitmodules = readFileSync('.gitmodules', 'utf8');
    expect(gitmodules).toMatch(/\[submodule "Pokerole-Data"\][^[]*branch = master/);
  });
});
