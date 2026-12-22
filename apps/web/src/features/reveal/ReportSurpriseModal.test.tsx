import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportSurpriseModal } from './ReportSurpriseModal.tsx';

describe('ReportSurpriseModal', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test_key_123');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('submits a report and shows confirmation', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock;

    render(
      <ReportSurpriseModal
        open={true}
        token={'A'.repeat(43)}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'privacy' },
    });
    fireEvent.change(screen.getByLabelText('Additional details (optional)'), {
      target: { value: 'Used my photo without permission' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'Thank you. Your report has been received for review.',
        ),
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      token: 'A'.repeat(43),
      reason: 'privacy',
      details: 'Used my photo without permission',
    });
  });

  it('handles rate limit responses cleanly', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 429 }));

    render(
      <ReportSurpriseModal
        open={true}
        token={'A'.repeat(43)}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));

    await waitFor(() => {
      expect(
        screen.getByText('Too many reports sent. Please wait a moment.'),
      ).toBeInTheDocument();
    });
  });
});
