import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '../../app/DashboardPage.tsx';
import { AuthContext, type AuthContextValue } from '../auth/auth-context.ts';
import BuilderPage from './BuilderPage.tsx';
import * as builderApi from './api.ts';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REL_ID = '10000000-0000-4000-8000-000000000001';
const OCC_ID = '20000000-0000-4000-8000-000000000002';
const TPL_ID = '30000000-0000-4000-8000-000000000003';
const DRAFT_ID = '40000000-0000-4000-8000-000000000004';

const MOCK_CATALOGUES = {
  relationships: [
    { id: REL_ID, slug: 'friend', label: 'Friend', sort_order: 1 },
  ],
  occasions: [
    { id: OCC_ID, slug: 'birthday', label: 'Birthday', sort_order: 1 },
  ],
  templates: [
    {
      id: TPL_ID,
      slug: 'midnight-gold',
      name: 'Midnight Gold',
      sort_order: 1,
      config: {
        palette: { bg: '#1B1035', accent: '#FFB84D', text: '#FFFFFF' },
        scene: [
          'welcome',
          'giftbox',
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
  ],
  musicTracks: [],
};

const MOCK_USAGE = {
  early_supporter: true,
  max_photos: 5,
  surprises_per_day: 10,
  ai_per_day: 5,
  link_expiry_days: 30,
  show_footer: true,
  surprises_left_today: 9,
  ai_left_today: 5,
  interested_features: [],
};

function makeAuthValue(): AuthContextValue {
  return {
    status: 'authenticated',
    session: {
      user: { id: '10000000-0000-4000-8000-000000000099' },
    } as AuthContextValue['session'],
    user: {
      id: '10000000-0000-4000-8000-000000000099',
    } as AuthContextValue['user'],
    profileState: {
      status: 'loaded',
      profile: {
        id: '10000000-0000-4000-8000-000000000099',
        display_name: 'Pravin Kumar M',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      message: null,
    },
    configError: null,
    signInWithGoogle: vi.fn().mockResolvedValue(null),
    signOut: vi.fn().mockResolvedValue(null),
    refreshProfile: vi.fn().mockResolvedValue(undefined),
  };
}

function renderWithProviders(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={makeAuthValue()}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/app" element={<DashboardPage />} />
            <Route path="/app/new" element={<BuilderPage />} />
            <Route path="/app/surprises/:id" element={<BuilderPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('DashboardPage and BuilderPage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows quota, Early Supporter badge, and deletes draft surprises only', async () => {
    vi.spyOn(builderApi, 'fetchCatalogues').mockResolvedValue(MOCK_CATALOGUES);
    vi.spyOn(builderApi, 'fetchMyUsage').mockResolvedValue(MOCK_USAGE);
    vi.spyOn(builderApi, 'fetchMySurprises').mockResolvedValue([
      {
        id: DRAFT_ID,
        recipient_name: 'Priya',
        sender_name: 'Arjun',
        status: 'draft',
        occasion_id: OCC_ID,
        template_id: TPL_ID,
        relationship_id: REL_ID,
        music_track_id: null,
        language: 'en',
        letter_text: '',
        closing_message: '',
        published_at: null,
        expires_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: '50000000-0000-4000-8000-000000000005',
        recipient_name: 'Kavya',
        sender_name: 'Arjun',
        status: 'published',
        occasion_id: OCC_ID,
        template_id: TPL_ID,
        relationship_id: REL_ID,
        music_track_id: null,
        language: 'en',
        letter_text: '',
        closing_message: '',
        published_at: new Date().toISOString(),
        expires_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]);
    const deleteSpy = vi
      .spyOn(builderApi, 'deleteSurprise')
      .mockResolvedValue(undefined);
    const unpublishSpy = vi
      .spyOn(builderApi, 'unpublishSurprise')
      .mockResolvedValue(undefined);

    renderWithProviders('/app');

    expect(await screen.findByText('Early Supporter')).toBeInTheDocument();
    expect(screen.getByText('For Priya')).toBeInTheDocument();
    expect(screen.getByText('For Kavya')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    await waitFor(() => {
      expect(unpublishSpy).toHaveBeenCalledWith(
        '50000000-0000-4000-8000-000000000005',
        expect.anything(),
      );
    });

    // Only the draft row has a Delete button (published row does not).
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    expect(deleteButtons).toHaveLength(1);

    fireEvent.click(deleteButtons[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(DRAFT_ID, expect.anything());
    });
  });

  it('creates draft after valid Step 1, records more_photos vote, and opens preview', async () => {
    vi.spyOn(builderApi, 'fetchCatalogues').mockResolvedValue(MOCK_CATALOGUES);
    vi.spyOn(builderApi, 'fetchMyUsage').mockResolvedValue(MOCK_USAGE);
    const createSpy = vi
      .spyOn(builderApi, 'createSurpriseDraft')
      .mockResolvedValue({
        id: DRAFT_ID,
        recipient_name: 'Priya',
        sender_name: 'Arjun',
        status: 'draft',
        occasion_id: OCC_ID,
        template_id: TPL_ID,
        relationship_id: REL_ID,
        music_track_id: null,
        language: 'en',
        letter_text: '',
        closing_message: '',
        published_at: null,
        expires_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    vi.spyOn(builderApi, 'updateSurpriseDraft').mockResolvedValue({
      id: DRAFT_ID,
      recipient_name: 'Priya',
      sender_name: 'Arjun',
      status: 'draft',
      occasion_id: OCC_ID,
      template_id: TPL_ID,
      relationship_id: REL_ID,
      music_track_id: null,
      language: 'en',
      letter_text: 'Happy Birthday!',
      closing_message: '',
      published_at: null,
      expires_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    const voteSpy = vi
      .spyOn(builderApi, 'recordMorePhotosInterest')
      .mockResolvedValue(undefined);

    renderWithProviders('/app/new');

    await screen.findByText('Who is this surprise for?');

    // Cannot advance Step 1 with empty names.
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('Recipient name is required.'),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Recipient name'), {
      target: { value: 'Priya' },
    });
    fireEvent.change(screen.getByLabelText('From (your name)'), {
      target: { value: 'Arjun' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText('Choose a theme & music'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Background music tracks are coming soon/i),
    ).toBeInTheDocument();

    // Advance to Photos step and vote for more_photos
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('Add photos (optional)'),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Request more photos' }),
    );
    await waitFor(() => {
      expect(voteSpy).toHaveBeenCalledTimes(1);
    });

    // Advance to Letter step and open live RevealPlayer preview
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('Write your letter & preview'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Preview surprise' }));
    expect(
      await screen.findByRole('dialog', { name: 'Surprise preview' }),
    ).toBeInTheDocument();
  });
});
