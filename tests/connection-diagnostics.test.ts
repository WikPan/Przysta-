import { describe, it, expect } from 'vitest';
import {
  connectionProblem,
  inspectHost,
  SESSION_PROTOCOL,
  formatConnectionProblem,
} from '../src/shared/connection-diagnostics';
import { parsePreferences, appearanceThemes } from '../src/client/Preferences';
import { readFileSync } from 'node:fs';

describe('honest connection diagnostics', () => {
  it('distinguishes invitation and revocation without exposing the secret URL', () => {
    const url = 'http://127.0.0.1:3210/?join=secret-invitation-never-show';
    expect(connectionProblem(Error('Zaproszenie jest nieprawidłowe'), url).code).toBe('invitation');
    const revoked = connectionProblem(Error('DM cofnął zaproszenie'), url);
    expect(revoked.code).toBe('revoked');
    expect(revoked.terminal).toBe(true);
    expect(formatConnectionProblem(revoked)).not.toContain('secret-invitation');
  });
  it('gives actionable advice while not pretending to know whether a firewall caused the failure', () => {
    const missing = connectionProblem(
      new Error('fetch failed', { cause: { code: 'ENOTFOUND' } }),
      'http://host-misspelled:3210',
    );
    expect(missing.code).toBe('address');
    const refused = connectionProblem(
      new Error('fetch failed', { cause: { code: 'ECONNREFUSED' } }),
      'http://127.0.0.1:3210',
    );
    expect(refused.code).toBe('refused');
    expect(refused.steps.join(' ')).toContain('localhost');
    const timeout = connectionProblem(Error('TimeoutError'), 'http://10.1.1.1:3210');
    expect(timeout.code).toBe('timeout');
    expect(timeout.terminal).toBe(false);
    const unknown = connectionProblem(Error('websocket error'), 'http://10.1.1.1:3210');
    expect(unknown.message).toContain('Przyczyny nie da się ustalić');
  });
  it('detects protocol mismatches and unrelated HTTP services but accepts old health endpoints', async () => {
    const fetcher = (value: unknown) =>
      (async () => new Response(JSON.stringify(value), { status: 200 })) as typeof fetch;
    expect(
      await inspectHost('http://localhost:3210', fetcher({ ok: true, version: '0.3.0' })),
    ).toBeNull();
    expect(
      await inspectHost(
        'http://localhost:3210',
        fetcher({
          ok: true,
          app: 'przystan',
          protocol: SESSION_PROTOCOL,
          version: 'different-but-compatible',
        }),
      ),
    ).toBeNull();
    expect(
      (await inspectHost('http://localhost:3210', fetcher({ ok: true, protocol: 999 })))?.code,
    ).toBe('protocol');
    expect(
      (await inspectHost('http://localhost:3210', fetcher({ ok: true, app: 'other-service' })))
        ?.code,
    ).toBe('protocol');
    expect(
      (
        await inspectHost(
          'http://localhost:3210',
          (async () => new Response('<html>Some other service</html>')) as typeof fetch,
        )
      )?.code,
    ).toBe('protocol');
  });
});

describe('local themes', () => {
  it('keeps seven selectable themes and rejects invalid persisted settings', () => {
    expect(appearanceThemes).toHaveLength(7);
    expect(
      parsePreferences({
        theme: 'forest',
        animations: false,
        interfaceMotion: false,
        otherRolls: false,
      }),
    ).toEqual({
      theme: 'forest',
      animations: false,
      interfaceMotion: false,
      otherRolls: false,
      readingSize: 'comfortable',
    });
    expect(parsePreferences({ theme: 'not-a-theme', animations: 'false' })).toEqual({
      theme: 'graphite',
      readingSize: 'comfortable',
      animations: true,
      interfaceMotion: true,
      otherRolls: true,
    });
    expect(parsePreferences(null).theme).toBe('graphite');
  });
  it('gives each new theme readable text and muted text on its panel background', () => {
    const css = readFileSync('src/client/themes.css', 'utf8');
    const luminance = (hex: string) => {
      const rgb = hex
        .match(/\w\w/g)!
        .map((h) => parseInt(h, 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    };
    for (const id of ['midnight', 'forest', 'amethyst']) {
      const rules = css.match(new RegExp(`\\[data-theme='${id}'\\] \\{([^}]+)\\}`))![1];
      const color = (key: string) =>
        luminance(rules.match(new RegExp(`--${key}: #([a-f0-9]{6})`))![1]);
      for (const foreground of ['text', 'muted'])
        expect((color(foreground) + 0.05) / (color('surface-2') + 0.05)).toBeGreaterThanOrEqual(
          4.5,
        );
    }
  });
});
