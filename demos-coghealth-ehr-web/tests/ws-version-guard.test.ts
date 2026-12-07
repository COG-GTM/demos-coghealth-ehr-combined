import { readFileSync } from 'fs';
import { join } from 'path';

// CVE-2026-140009: ws memory exhaustion, fixed in 8.23.0, 7.5.14, 6.2.7 and 5.2.8.
const FIXED_BY_MAJOR: Record<number, [number, number, number]> = {
  8: [8, 23, 0],
  7: [7, 5, 14],
  6: [6, 2, 7],
  5: [5, 2, 8],
};

const isPatched = (version: string): boolean => {
  const parts = version.split(/[.+-]/).slice(0, 3).map(Number);
  const fixed = parts[0] > 8 ? [parts[0], 0, 0] : FIXED_BY_MAJOR[parts[0]];
  if (!fixed) return false;
  for (let i = 0; i < 3; i++) {
    if (parts[i] !== fixed[i]) return parts[i] > fixed[i];
  }
  return !version.split('+')[0].includes('-');
};

describe('ws lockfile guard (CVE-2026-140009)', () => {
  const lock = JSON.parse(readFileSync(join(__dirname, '..', 'package-lock.json'), 'utf8'));
  const wsEntries = Object.entries(lock.packages as Record<string, { version: string }>)
    .filter(([path]) => path === 'node_modules/ws' || path.endsWith('/node_modules/ws'));

  test('lockfile resolves ws', () => {
    expect(wsEntries.length).toBeGreaterThan(0);
  });

  test.each(wsEntries)('%s is a patched ws release', (_path, entry) => {
    expect(isPatched(entry.version)).toBe(true);
  });

  test('version check rejects vulnerable releases', () => {
    expect(['8.19.0', '8.22.2', '7.5.13', '6.2.6', '5.2.7', '4.1.0', '8.23.0-rc.1'].some(isPatched)).toBe(false);
    expect(['8.23.0', '8.23.1', '7.5.14', '6.2.7', '5.2.8', '9.0.0', '8.24.0-rc.1', '8.23.0+build-1'].every(isPatched)).toBe(true);
  });
});
