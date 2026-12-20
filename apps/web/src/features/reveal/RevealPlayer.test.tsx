import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const confettiMock = vi.fn();
const confettiResetMock = vi.fn();

vi.mock('canvas-confetti', () => ({
  default: Object.assign((...args: unknown[]) => confettiMock(...args), {
    reset: (...args: unknown[]) => confettiResetMock(...args),
  }),
}));

import { RevealPlayer } from './RevealPlayer.tsx';
import { getSamplePreset } from './sampleData.ts';
import type { RevealSurpriseData } from './types.ts';

function stubReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? matches : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

function renderPlayer(
  data: RevealSurpriseData,
  options?: {
    showFooter?: boolean;
    onEvent?: (name: string) => void;
    onCreateYours?: () => void;
  },
) {
  return render(
    <MemoryRouter>
      <RevealPlayer
        data={data}
        showFooter={options?.showFooter}
        onEvent={options?.onEvent}
        onCreateYours={options?.onCreateYours}
      />
    </MemoryRouter>,
  );
}

describe('RevealPlayer', () => {
  beforeEach(() => {
    confettiMock.mockReset();
    confettiResetMock.mockReset();
    stubReducedMotion(false);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('plays through all 7 steps, fires confetti, shows footer, and replays', async () => {
    const events: string[] = [];
    const onCreateYours = vi.fn();
    renderPlayer(getSamplePreset('birthday').data, {
      showFooter: true,
      onEvent: (e) => events.push(e),
      onCreateYours,
    });

    // Welcome
    expect(
      screen.getByRole('heading', { name: 'A surprise for Priya' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mute sound' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    // Gift (shake peek interaction keeps box closed until user taps the box)
    fireEvent.click(
      await screen.findByRole('button', { name: 'Shake for a peek' }),
    );
    expect(
      await screen.findByText('Something bright is hiding inside...'),
    ).toBeInTheDocument();
    expect(events).not.toContain('gift_opened');

    const giftButton = await screen.findByRole('button', {
      name: 'Tap to open your gift',
    });
    fireEvent.click(giftButton);
    expect(events).toContain('gift_opened');

    // Opening (skip)
    const skipButton = await screen.findByRole('button', { name: 'Skip' });
    fireEvent.click(skipButton);

    // Gallery (lazy loading + heart reaction + navigation)
    const img = await screen.findByRole('img', {
      name: 'Illustrated sunset hills postcard',
    });
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    const loveButton = screen.getByRole('button', { name: 'Love this memory' });
    fireEvent.click(loveButton);
    expect(
      screen.getByRole('button', { name: 'Remove heart reaction' }),
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(await screen.findByText('2 / 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // Letter (progressive reveal)
    expect(
      await screen.findByText('Happy Birthday, Priya!'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show full letter' }));
    expect(
      await screen.findByText('Always cheering for you.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    // Celebration (birthday cake + confetti + bonus burst on candle blow)
    expect(
      await screen.findByRole('heading', { name: 'Happy Birthday, Priya!' }),
    ).toBeInTheDocument();
    expect(confettiMock).toHaveBeenCalledTimes(1);
    fireEvent.click(
      screen.getByRole('button', { name: 'Tap to blow out candles' }),
    );
    expect(confettiMock).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByRole('heading', { name: 'Wish made for Priya!' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    // Final
    expect(
      await screen.findByRole('heading', {
        name: 'Wishing you the brightest year ahead, Priya.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Pop more confetti' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pop more confetti' }));
    expect(confettiMock).toHaveBeenCalledTimes(3);
    expect(screen.getByText('Made with Wishly')).toBeInTheDocument();
    expect(events).toContain('reveal_completed');

    fireEvent.click(
      screen.getByRole('link', { name: 'Create your own surprise' }),
    );
    expect(onCreateYours).toHaveBeenCalledTimes(1);
    expect(events).toContain('create_yours_clicked');

    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(
      await screen.findByRole('heading', { name: 'A surprise for Priya' }),
    ).toBeInTheDocument();
  });

  it('skips gallery when there are no photos and hides footer when showFooter is false', async () => {
    renderPlayer(getSamplePreset('tanglish-no-photos').data, {
      showFooter: false,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Tap to open your gift' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Skip' }));

    expect(
      await screen.findByText('Happy Anniversary da, Kavya!'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Favorite memories')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));

    expect(
      await screen.findByRole('button', { name: 'Replay' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Made with Wishly')).not.toBeInTheDocument();
  });

  it('renders user text strictly as plain text (no HTML / XSS execution)', async () => {
    const xssPayload = '<script>alert("xss")</script>';
    const imgPayload = '<img src=x onerror="alert(1)">';
    const base = getSamplePreset('tanglish-no-photos').data;

    renderPlayer({
      ...base,
      letterText: `${xssPayload}\n${imgPayload}`,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Tap to open your gift' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Skip' }));

    expect(await screen.findByText(xssPayload)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show full letter' }));
    expect(await screen.findByText(imgPayload)).toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });

  it('disables confetti under prefers-reduced-motion and auto-advances opening and celebration', async () => {
    stubReducedMotion(true);
    const base = getSamplePreset('tanglish-no-photos').data;
    const fastData: RevealSurpriseData = {
      ...base,
      templateConfig: {
        ...base.templateConfig,
        celebration: {
          ...base.templateConfig.celebration,
          durationMs: 1000,
        },
      },
    };

    renderPlayer(fastData);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Tap to open your gift' }),
    );
    expect(
      await screen.findByText('Opening your surprise...'),
    ).toBeInTheDocument();

    // Opening auto-advances cleanly (~450ms under reduced motion) and skips gallery.
    expect(
      await screen.findByText(
        'Happy Anniversary da, Kavya!',
        {},
        { timeout: 2500 },
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('Celebrating you, Kavya!'),
    ).toBeInTheDocument();
    expect(confettiMock).not.toHaveBeenCalled();

    // Celebration auto-advances to final after durationMs.
    expect(
      await screen.findByRole('button', { name: 'Replay' }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Pop more confetti' }),
    ).not.toBeInTheDocument();
  });
});
