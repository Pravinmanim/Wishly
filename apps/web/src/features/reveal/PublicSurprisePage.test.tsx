import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

import PublicSurprisePage from './PublicSurprisePage.tsx';
import * as publicApi from './publicApi.ts';
import { getSamplePreset } from './sampleData.ts';

const VALID_TOKEN = 'A'.repeat(43);

function renderPublicRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/s/:token" element={<PublicSurprisePage />} />
        <Route path="/" element={<div>Home Landing</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('PublicSurprisePage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows unavailable screen immediately for malformed tokens without calling API', () => {
    const fetchSpy = vi.spyOn(publicApi, 'fetchPublicSurprise');
    renderPublicRoute('/s/too-short');

    expect(
      screen.getByRole('heading', { name: 'Surprise unavailable' }),
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('renders RevealPlayer for valid published surprise and sets noindex meta tag', async () => {
    const sample = getSamplePreset('birthday').data;
    vi.spyOn(publicApi, 'fetchPublicSurprise').mockResolvedValue({
      status: 'ok',
      data: sample,
      showFooter: true,
    });

    const { unmount } = renderPublicRoute(`/s/${VALID_TOKEN}`);

    expect(
      await screen.findByRole('heading', { name: 'A surprise for Priya' }),
    ).toBeInTheDocument();
    const meta = document.querySelector('meta[name="robots"]');
    expect(meta).toHaveAttribute('content', 'noindex, nofollow');

    unmount();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('shows safe unavailable screen when link is expired or revoked', async () => {
    vi.spyOn(publicApi, 'fetchPublicSurprise').mockResolvedValue({
      status: 'unavailable',
    });

    renderPublicRoute(`/s/${VALID_TOKEN}`);

    expect(
      await screen.findByRole('heading', { name: 'Surprise unavailable' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Create your own surprise' }),
    ).toHaveAttribute('href', '/');
  });
});
