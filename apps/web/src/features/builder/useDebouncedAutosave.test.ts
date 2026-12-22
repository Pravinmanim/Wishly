import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SurpriseFormValues, SurpriseSummary } from './schemas.ts';
import { useDebouncedAutosave } from './useDebouncedAutosave.ts';

const VALID_VALUES: SurpriseFormValues = {
  relationship_id: '10000000-0000-4000-8000-000000000001',
  occasion_id: '20000000-0000-4000-8000-000000000002',
  template_id: '30000000-0000-4000-8000-000000000003',
  music_track_id: null,
  recipient_name: 'Priya',
  sender_name: 'Arjun',
  language: 'en',
  letter_text: 'Happy birthday!',
  closing_message: 'Best wishes!',
};

function makeSummary(id: string): SurpriseSummary {
  return {
    ...VALID_VALUES,
    id,
    status: 'draft',
    published_at: null,
    expires_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

describe('useDebouncedAutosave', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('coalesces rapid edits and serializes single-flight draft creation', async () => {
    vi.useFakeTimers();

    let resolveCreate!: (value: SurpriseSummary) => void;
    const onCreateDraft = vi.fn(
      () =>
        new Promise<SurpriseSummary>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    const onUpdateDraft = vi
      .fn()
      .mockResolvedValue(makeSummary('40000000-0000-4000-8000-000000000004'));
    const onCreated = vi.fn();

    const { result } = renderHook(() =>
      useDebouncedAutosave({
        surpriseId: null,
        delayMs: 300,
        onCreateDraft,
        onUpdateDraft,
        onCreated,
      }),
    );

    act(() => {
      result.current.scheduleSave(VALID_VALUES);
      result.current.scheduleSave({ ...VALID_VALUES, letter_text: 'Updated' });
    });

    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    // While creation is in-flight, a concurrent flushNow must NOT fire a 2nd INSERT.
    let flushPromise!: Promise<string | null>;
    act(() => {
      flushPromise = result.current.flushNow({
        ...VALID_VALUES,
        letter_text: 'Updated again',
      });
    });

    expect(onCreateDraft).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreate(makeSummary('40000000-0000-4000-8000-000000000004'));
      await flushPromise;
    });

    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(onUpdateDraft).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('saved');
  });

  it('does not create a draft when Step 1 details are invalid', async () => {
    vi.useFakeTimers();
    const onCreateDraft = vi.fn();

    const { result } = renderHook(() =>
      useDebouncedAutosave({
        surpriseId: null,
        delayMs: 200,
        onCreateDraft,
        onUpdateDraft: vi.fn(),
      }),
    );

    await act(async () => {
      await result.current.flushNow({ ...VALID_VALUES, recipient_name: '  ' });
    });

    expect(onCreateDraft).not.toHaveBeenCalled();
  });
});
