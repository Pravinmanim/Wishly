import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiWishModal } from './AiWishModal.tsx';

function renderModal(
  overrides: Partial<React.ComponentProps<typeof AiWishModal>> = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AiWishModal
        open={true}
        surpriseId="10000000-0000-4000-8000-000000000001"
        relationshipSlug="friend"
        occasionSlug="birthday"
        language="ta"
        recipientName="Priya"
        senderName="Arjun"
        aiLeftToday={5}
        aiPerDay={5}
        onClose={vi.fn()}
        onApply={vi.fn()}
        {...overrides}
      />
    </QueryClientProvider>,
  );
}

describe('AiWishModal', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('generates a wish and applies it to the letter without losing state', async () => {
    const requestWish = vi.fn().mockResolvedValue({
      letterText: 'இனிய பிறந்தநாள் வாழ்த்துகள் Priya!',
      closingMessage: 'என்றும் அன்புடன், Arjun',
    });
    const onApply = vi.fn();
    const onClose = vi.fn();

    renderModal({ requestWish, onApply, onClose });

    fireEvent.click(screen.getByRole('button', { name: 'Poetic' }));
    fireEvent.change(screen.getByLabelText(/Optional memory or detail/i), {
      target: { value: 'Filter coffee talks' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Generate wish' }));

    await waitFor(() => {
      expect(requestWish).toHaveBeenCalledWith({
        surpriseId: '10000000-0000-4000-8000-000000000001',
        relationshipSlug: 'friend',
        occasionSlug: 'birthday',
        language: 'ta',
        style: 'poetic',
        recipientName: 'Priya',
        senderName: 'Arjun',
        memoryHint: 'Filter coffee talks',
      });
    });

    expect(
      await screen.findByText('இனிய பிறந்தநாள் வாழ்த்துகள் Priya!'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Use this wish' }));
    expect(onApply).toHaveBeenCalledWith({
      letterText: 'இனிய பிறந்தநாள் வாழ்த்துகள் Priya!',
      closingMessage: 'என்றும் அன்புடன், Arjun',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables generation when daily AI quota is 0 and shows errors cleanly', async () => {
    renderModal({ aiLeftToday: 0 });
    expect(
      screen.getByRole('button', { name: 'Generate wish' }),
    ).toBeDisabled();
    expect(
      screen.getByText(/Daily AI wish limit reached \(5 per day\)/i),
    ).toBeInTheDocument();

    cleanup();

    const requestWish = vi
      .fn()
      .mockRejectedValue(
        new Error('AI wish generation is temporarily paused.'),
      );
    renderModal({ requestWish });

    fireEvent.click(screen.getByRole('button', { name: 'Generate wish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'AI wish generation is temporarily paused.',
    );
  });
});
