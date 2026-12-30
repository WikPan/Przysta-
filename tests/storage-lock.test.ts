import { expect, it, vi } from 'vitest';
import { retryFileLock } from '../src/server/storage';

it('retries Windows sharing failures without repeating the game command', async () => {
  const replace = vi
    .fn()
    .mockRejectedValueOnce({ code: 'EPERM' })
    .mockRejectedValueOnce({ code: 'EBUSY' })
    .mockResolvedValue(undefined);
  await retryFileLock(replace, true);
  expect(replace).toHaveBeenCalledTimes(3);
});

it('surfaces a persistent lock after a bounded wait', async () => {
  const error = Object.assign(new Error('locked'), { code: 'EPERM' });
  const replace = vi.fn().mockRejectedValue(error);
  await expect(retryFileLock(replace, true)).rejects.toBe(error);
  expect(replace).toHaveBeenCalledTimes(6);
});

it('does not retry unrelated errors or non-Windows permission errors', async () => {
  for (const [code, windows] of [
    ['ENOSPC', true],
    ['EPERM', false],
  ] as const) {
    const replace = vi.fn().mockRejectedValue({ code });
    await expect(retryFileLock(replace, windows)).rejects.toMatchObject({ code });
    expect(replace).toHaveBeenCalledTimes(1);
  }
});
