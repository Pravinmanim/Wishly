import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PublishDialog } from './PublishDialog.tsx';
import { StepThemeMusic } from './steps/StepThemeMusic.tsx';

describe('Premium interest buttons', () => {
  it('renders and records premium_themes interest in StepThemeMusic', () => {
    const onRequestPremiumThemes = vi.fn();
    render(
      <StepThemeMusic
        values={{
          recipient_name: 'Priya',
          sender_name: 'Pravin',
          relationship_id: 'rel-1',
          occasion_id: 'occ-1',
          template_id: 'tpl-1',
          music_track_id: null,
          language: 'en',
          letter_text: 'Happy birthday!',
          closing_message: '',
        }}
        templates={[
          {
            id: 'tpl-1',
            slug: 'midnight-gold',
            name: 'Midnight Gold',
            sort_order: 1,
            config: {
              palette: { bg: '#1B1035', accent: '#FFB84D', text: '#FFFFFF' },
              scene: [
                'welcome',
                'gift',
                'opening',
                'gallery',
                'letter',
                'celebration',
                'final',
              ],
              giftbox: {
                style: 'classic',
                ribbon: '#FFB84D',
                openAnimation: 'lid-pop',
              },
              celebration: { type: 'confetti', durationMs: 4000 },
              fonts: { heading: 'Poppins', body: 'Inter' },
            },
          },
        ]}
        musicTracks={[]}
        disabled={false}
        interestedInPremiumThemes={false}
        onChange={vi.fn()}
        onRequestPremiumThemes={onRequestPremiumThemes}
      />,
    );

    const tile = screen.getByRole('button', {
      name: /More themes — not available yet/i,
    });
    fireEvent.click(tile);
    expect(onRequestPremiumThemes).toHaveBeenCalledTimes(1);
  });

  it('renders and records longer_link and remove_footer interest in PublishDialog', () => {
    const onRecordInterest = vi.fn();
    render(
      <PublishDialog
        open={true}
        shareUrl="https://wishly.test/s/token"
        expiresAt="2027-01-20T00:00:00Z"
        recipientName="Priya"
        interestedFeatures={[]}
        onClose={vi.fn()}
        onCreateStoryCard={vi.fn()}
        onRecordInterest={onRecordInterest}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Need it to last longer? Tell us.' }),
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove the Made with Wishly footer? Tell us.',
      }),
    );

    expect(onRecordInterest).toHaveBeenNthCalledWith(1, 'longer_link');
    expect(onRecordInterest).toHaveBeenNthCalledWith(2, 'remove_footer');
  });
});
