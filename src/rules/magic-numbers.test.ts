// @vitest-environment node
import { ESLint } from 'eslint';
import { beforeAll, expect, it } from 'vitest';

const MESSAGE = /No magic numbers in game logic/;

// ESLint's first run loads the whole config and its plugins, which can take several seconds.
const COLD_START_TIMEOUT_MS = 60_000;
const eslint = new ESLint();
beforeAll(() => eslint.lintText('', { filePath: 'src/game/warmup.ts' }), COLD_START_TIMEOUT_MS);

async function magicNumberErrors(code: string, filePath: string) {
  const [r] = await eslint.lintText(code, { filePath });
  return r.messages.filter((m) => MESSAGE.test(m.message));
}

it('flags numeric literals in src/game, even when named locally', async () => {
  expect(await magicNumberErrors('export const limit = 5;\n', 'src/game/example.ts')).toHaveLength(
    1,
  );
});

it('flags numeric literals inside expressions in src/game', async () => {
  expect(
    await magicNumberErrors('export const f = (x: number) => x + 3;\n', 'src/game/example.ts'),
  ).toHaveLength(1);
});

it('allows 0, 1 and -1 in src/game', async () => {
  expect(
    await magicNumberErrors('export const a = [0, 1, -1];\n', 'src/game/example.ts'),
  ).toHaveLength(0);
});

it('allows numbers in src/rules', async () => {
  expect(await magicNumberErrors('export const LIMIT = 5;\n', 'src/rules/example.ts')).toHaveLength(
    0,
  );
});
