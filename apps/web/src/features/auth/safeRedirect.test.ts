import { describe, expect, it } from 'vitest';
import { getSafeRedirectPath } from './safeRedirect.ts';

describe('getSafeRedirectPath', () => {
  it('allows /app and nested /app paths', () => {
    expect(getSafeRedirectPath('/app')).toBe('/app');
    expect(getSafeRedirectPath('/app/settings?tab=profile')).toBe(
      '/app/settings?tab=profile',
    );
  });

  it('falls back to /app for unsafe or external redirect targets', () => {
    expect(getSafeRedirectPath(null)).toBe('/app');
    expect(getSafeRedirectPath(undefined)).toBe('/app');
    expect(getSafeRedirectPath('')).toBe('/app');
    expect(getSafeRedirectPath('https://evil.example/app')).toBe('/app');
    expect(getSafeRedirectPath('//evil.example/app')).toBe('/app');
    expect(getSafeRedirectPath('/\\evil.example/app')).toBe('/app');
    expect(getSafeRedirectPath('/app/%5cevil')).toBe('/app');
    expect(getSafeRedirectPath('/apple')).toBe('/app');
    expect(getSafeRedirectPath('/login')).toBe('/app');
  });
});
