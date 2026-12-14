import { _electron as electron, expect } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = path.join(process.env.APPDATA, 'Przystan', 'tables'),
  index = JSON.parse(await readFile(path.join(root, 'index.json'), 'utf8'));
const campaigns = await Promise.all(
  index.campaigns.map(async (c) => ({
    id: c.id,
    hash: createHash('sha256')
      .update(await readFile(path.join(root, 'campaigns', c.id, 'campaign.json')))
      .digest('hex'),
  })),
);
const env = {
  ...process.env,
  PRZYSTAN_DESKTOP_TEST: '1',
  PRZYSTAN_DATA_DIR: path.resolve('.test-data', 'inherited-profile-must-not-be-used'),
};
delete env.ELECTRON_RUN_AS_NODE;
const application = await electron.launch({
  ...(process.env.PRZYSTAN_EXE
    ? { executablePath: path.resolve(process.env.PRZYSTAN_EXE), args: [] }
    : { args: ['.'] }),
  env,
  timeout: 60000,
});
try {
  const page = await application.firstWindow();
  await expect(page.getByRole('heading', { name: 'Dobry wieczór, podróżniku.' })).toBeVisible({
    timeout: 30000,
  });
  const state = await page.evaluate(() => window.przystanDesktop.state());
  expect(path.resolve(state.dataDirectory)).toBe(path.resolve(root));
  expect(state.campaigns.map((c) => c.id)).toEqual(index.campaigns.map((c) => c.id));
  expect(
    await application.evaluate(({ app }) => app.commandLine.hasSwitch('przystan-test-profile')),
  ).toBe(false);
  expect(state.runtimeDirectory).toBeUndefined();
  await expect(page.evaluate(() => window.przystanDesktop.finishTest())).rejects.toThrow(
    'tylko w izolowanym teście',
  );
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/desktop-profil-uzytkownika.png' });
  console.log(
    `Zwykły EXE ${state.version}: właściwy profil użytkownika, ${campaigns.length} kampanii zachowanych, odziedziczony folder testowy zignorowany.`,
  );
} finally {
  await application.close();
}
for (const c of campaigns)
  expect(
    createHash('sha256')
      .update(await readFile(path.join(root, 'campaigns', c.id, 'campaign.json')))
      .digest('hex'),
  ).toBe(c.hash);
