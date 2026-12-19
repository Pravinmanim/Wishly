import { beforeEach, describe, expect, it, vi } from 'vitest';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

const maybeSingleMock = vi.fn();

vi.mock('../../lib/supabase.ts', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: (...args: unknown[]) => maybeSingleMock(...args),
        }),
      }),
    }),
  },
  supabaseConfigError: null,
}));

import { fetchOwnProfile } from './profile.ts';

describe('fetchOwnProfile', () => {
  beforeEach(() => {
    maybeSingleMock.mockReset();
  });

  it('returns loaded profile when returned id matches requested userId', async () => {
    maybeSingleMock.mockResolvedValue({
      data: {
        id: USER_A,
        display_name: 'Alice',
        created_at: '2026-12-19T00:00:00Z',
        updated_at: '2026-12-19T00:00:00Z',
      },
      error: null,
    });

    const result = await fetchOwnProfile(USER_A);

    expect(result).toEqual({
      status: 'loaded',
      profile: {
        id: USER_A,
        display_name: 'Alice',
        created_at: '2026-12-19T00:00:00Z',
        updated_at: '2026-12-19T00:00:00Z',
      },
      message: null,
    });
  });

  it('rejects a mismatched profile id without exposing it', async () => {
    maybeSingleMock.mockResolvedValue({
      data: {
        id: USER_B,
        display_name: 'Other User',
        created_at: '2026-12-19T00:00:00Z',
        updated_at: '2026-12-19T00:00:00Z',
      },
      error: null,
    });

    const result = await fetchOwnProfile(USER_A);

    expect(result.status).toBe('error');
    expect(result.profile).toBeNull();
    expect(result.message).not.toContain(USER_B);
    expect(result.message).not.toContain('Other User');
  });
});
