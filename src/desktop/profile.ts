import path from 'node:path';
/** Test overrides require an explicit launch flag so inherited environment cannot redirect user saves. */
export function desktopProfile(
  appData: string,
  argv: readonly string[],
  env: Record<string, string | undefined>,
) {
  const test =
    argv.includes('--przystan-test-profile') &&
    env.PRZYSTAN_DESKTOP_TEST === '1' &&
    !!env.PRZYSTAN_DATA_DIR?.trim();
  return {
    test,
    directory: test ? path.resolve(env.PRZYSTAN_DATA_DIR!) : path.join(appData, 'Przystan'),
  };
}
