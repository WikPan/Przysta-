import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { desktopProfile } from '../src/desktop/profile';
describe('desktop profile selection', () => {
  const appData = path.resolve('.test-data', 'appdata'),
    env = {
      PRZYSTAN_DATA_DIR: path.resolve('.test-data', 'desktop-e2e-missing'),
      PRZYSTAN_DESKTOP_TEST: '1',
    };
  it('ignores inherited test variables during an ordinary EXE launch', () => {
    expect(desktopProfile(appData, ['Przystan.exe'], env)).toEqual({
      test: false,
      directory: path.join(appData, 'Przystan'),
    });
  });
  it('ignores a custom data directory without an explicit test launch', () => {
    expect(
      desktopProfile(appData, [], { PRZYSTAN_DATA_DIR: env.PRZYSTAN_DATA_DIR }).directory,
    ).toBe(path.join(appData, 'Przystan'));
  });
  it('uses an isolated directory only with the explicit test flag and environment', () => {
    expect(desktopProfile(appData, ['Przystan.exe', '--przystan-test-profile'], env)).toEqual({
      test: true,
      directory: env.PRZYSTAN_DATA_DIR,
    });
  });
  it('requires a complete test configuration', () => {
    for (const incomplete of [
      {},
      { PRZYSTAN_DESKTOP_TEST: '1' },
      { PRZYSTAN_DATA_DIR: env.PRZYSTAN_DATA_DIR },
      { ...env, PRZYSTAN_DESKTOP_TEST: '0' },
    ])
      expect(desktopProfile(appData, ['--przystan-test-profile'], incomplete).test).toBe(false);
  });
});
