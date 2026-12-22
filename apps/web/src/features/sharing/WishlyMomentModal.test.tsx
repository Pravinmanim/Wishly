import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WishlyMomentModal } from './WishlyMomentModal.tsx';
import { MOMENT_MESSAGE_PRESETS, type ShareCardSpec } from './types.ts';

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

describe('WishlyMomentModal', () => {
  beforeEach(() => {
    stubReducedMotion(false);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:moment-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('defaults recipientFirstName opt-in to OFF and allows explicit opt-in', async () => {
    const capturedSpecs: ShareCardSpec[] = [];
    const events: string[] = [];
    const renderCard = vi.fn(async (spec: ShareCardSpec) => {
      capturedSpecs.push(spec);
      return new Blob(['png'], { type: 'image/png' });
    });

    render(
      <WishlyMomentModal
        open={true}
        occasion="birthday"
        defaultTheme="midnight-gold"
        recipientFirstName="Priya"
        onClose={vi.fn()}
        onEvent={(name) => events.push(name)}
        renderCard={renderCard}
      />,
    );

    await screen.findByAltText('Wishly Moment 9:16 preview');

    expect(capturedSpecs[0]).toMatchObject({
      kind: 'moment',
      theme: 'midnight-gold',
      occasion: 'birthday',
      message: MOMENT_MESSAGE_PRESETS[0],
      recipientFirstName: undefined,
    });
    expect(events).toContain('moment_generated');

    const checkbox = screen.getByLabelText(
      'Include my first name (Priya) on the card',
    );
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);

    await waitFor(() => {
      expect(capturedSpecs.length).toBeGreaterThanOrEqual(2);
    });
    expect(capturedSpecs[capturedSpecs.length - 1]).toMatchObject({
      recipientFirstName: 'Priya',
    });
  });

  it('allows preset selection, custom editing, theme switching, and blocks private paths', async () => {
    const capturedSpecs: ShareCardSpec[] = [];
    const renderCard = vi.fn(async (spec: ShareCardSpec) => {
      capturedSpecs.push(spec);
      return new Blob(['png'], { type: 'image/png' });
    });

    render(
      <WishlyMomentModal
        open={true}
        occasion="anniversary"
        defaultTheme="warm-rose"
        onClose={vi.fn()}
        renderCard={renderCard}
      />,
    );

    await screen.findByAltText('Wishly Moment 9:16 preview');

    fireEvent.click(screen.getByRole('button', { name: 'Midnight Gold' }));
    fireEvent.click(
      screen.getByRole('button', { name: MOMENT_MESSAGE_PRESETS[3] }),
    );

    await waitFor(() => {
      expect(capturedSpecs[capturedSpecs.length - 1]).toMatchObject({
        theme: 'midnight-gold',
        message: MOMENT_MESSAGE_PRESETS[3],
      });
    });

    const input = screen.getByLabelText(/Your appreciation message/i);
    fireEvent.change(input, {
      target: {
        value:
          'https://example.supabase.co/storage/v1/object/sign/surprise-media/a/b.webp?token=secret',
      },
    });

    expect(
      await screen.findByText(/cannot contain private media paths or tokens/i),
    ).toBeInTheDocument();
  });

  it('disables Copy link when no public URL exists and fires download/share events', async () => {
    const events: string[] = [];
    vi.stubGlobal('navigator', {
      canShare: vi.fn().mockReturnValue(false),
      share: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
      () => undefined,
    );
    stubReducedMotion(true);

    const onClose = vi.fn();
    render(
      <WishlyMomentModal
        open={true}
        occasion="birthday"
        defaultTheme="midnight-gold"
        onClose={onClose}
        onEvent={(e) => events.push(e)}
        renderCard={vi
          .fn()
          .mockResolvedValue(new Blob(['png'], { type: 'image/png' }))}
      />,
    );

    await screen.findByAltText('Wishly Moment 9:16 preview');

    const copyBtn = screen.getByRole('button', { name: 'Copy link' });
    expect(copyBtn).toBeDisabled();
    expect(
      screen.getByText(
        'Link sharing will be available once public surprise links are enabled.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Download PNG (1080×1920)' }),
    );
    expect(events).toContain('moment_downloaded');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
