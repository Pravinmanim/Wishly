import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../features/auth/useAuth.ts';
import { PublishDialog } from '../features/builder/PublishDialog.tsx';
import { CountdownCardModal } from '../features/sharing/CountdownCardModal.tsx';
import {
  deleteSurprise,
  fetchCatalogues,
  fetchMySurprises,
  fetchMyUsage,
  publishSurprise,
  unpublishSurprise,
} from '../features/builder/api.ts';
import type { SurpriseStatus } from '../features/builder/schemas.ts';

const STATUS_LABELS: Record<SurpriseStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  unpublished: 'Unpublished',
  expired: 'Expired',
  disabled: 'Disabled',
};

export function DashboardPage() {
  const { profileState, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [countdownOpen, setCountdownOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [publishedInfo, setPublishedInfo] = useState<{
    shareUrl: string;
    expiresAt: string;
    recipientName: string;
  } | null>(null);

  const isLoaded = profileState.status === 'loaded';

  const usageQuery = useQuery({
    queryKey: ['my_usage'],
    queryFn: fetchMyUsage,
    enabled: isLoaded,
  });

  const surprisesQuery = useQuery({
    queryKey: ['surprises'],
    queryFn: fetchMySurprises,
    enabled: isLoaded,
  });

  const cataloguesQuery = useQuery({
    queryKey: ['catalogues'],
    queryFn: fetchCatalogues,
    enabled: isLoaded,
    staleTime: 5 * 60 * 1000,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSurprise,
    onSuccess: () => {
      setConfirmDeleteId(null);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['surprises'] });
      void queryClient.invalidateQueries({ queryKey: ['my_usage'] });
    },
    onError: (error) => {
      setActionError(
        error instanceof Error ? error.message : 'Could not delete surprise.',
      );
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (item: {
      id: string;
      recipient_name: string;
      letter_text: string;
    }) => {
      if (!item.letter_text.trim()) {
        throw new Error(
          'Please write a heartfelt letter in the builder before publishing.',
        );
      }
      const res = await publishSurprise(item.id);
      return {
        shareUrl: `${window.location.origin}${res.sharePath}`,
        expiresAt: res.expiresAt,
        recipientName: item.recipient_name,
      };
    },
    onSuccess: (info) => {
      setActionError(null);
      setPublishedInfo(info);
      void queryClient.invalidateQueries({ queryKey: ['surprises'] });
    },
    onError: (error) => {
      setActionError(
        error instanceof Error ? error.message : 'Could not publish surprise.',
      );
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: unpublishSurprise,
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['surprises'] });
    },
    onError: (error) => {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Could not unpublish surprise.',
      );
    },
  });

  const occasionMap = new Map(
    (cataloguesQuery.data?.occasions ?? []).map((o) => [o.id, o.label]),
  );

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12">
      <div className="rounded-xl border border-border-subtle bg-surface-elevated p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Dashboard
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Free during launch. Create and preview your surprises here.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCountdownOpen(true)}
              className="rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-surface-elevated"
            >
              Birthday Countdown
            </button>
            {isLoaded && usageQuery.data ? (
              usageQuery.data.surprises_left_today > 0 ? (
                <Link
                  to="/app/new"
                  className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition hover:opacity-90"
                >
                  Create surprise
                </Link>
              ) : (
                <span className="rounded-lg border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-ink-muted">
                  Daily limit reached
                </span>
              )
            ) : null}
          </div>
        </div>

        {profileState.status === 'loading' || profileState.status === 'idle' ? (
          <div
            role="status"
            className="mt-6 h-5 w-48 animate-pulse rounded bg-border-subtle"
          />
        ) : null}

        {profileState.status === 'loaded' ? (
          <dl className="mt-6 grid gap-3 border-t border-border-subtle pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-ink-muted">Display name</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {profileState.profile.display_name}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Account status</dt>
              <dd className="mt-0.5 flex items-center gap-2 font-medium text-ink">
                <span>Active</span>
                {usageQuery.data?.early_supporter ? (
                  <span className="rounded-full bg-brand/15 px-2 py-0.5 text-xs font-medium text-brand">
                    Early Supporter
                  </span>
                ) : null}
              </dd>
            </div>
            {usageQuery.data ? (
              <div>
                <dt className="text-ink-muted">Today&apos;s quota</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {usageQuery.data.surprises_left_today} of{' '}
                  {usageQuery.data.surprises_per_day} left &middot;{' '}
                  {usageQuery.data.max_photos} photos/surprise
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {usageQuery.data ? (
          <p className="mt-3 text-xs text-ink-muted">
            Published links stay active for {usageQuery.data.link_expiry_days}{' '}
            days.
          </p>
        ) : null}

        {profileState.status === 'pending_db' ||
        profileState.status === 'missing' ? (
          <div
            role="status"
            className="mt-6 rounded-lg border border-notice-border bg-notice-surface p-4 text-sm text-notice-ink"
          >
            <p className="font-medium">Profile setup pending</p>
            <p className="mt-1">{profileState.message}</p>
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="mt-3 font-medium underline hover:opacity-80"
            >
              Retry loading profile
            </button>
          </div>
        ) : null}

        {profileState.status === 'error' ? (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-danger-border bg-danger-surface p-4 text-sm text-danger-ink"
          >
            <p className="font-medium">Profile unavailable</p>
            <p className="mt-1">{profileState.message}</p>
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="mt-3 font-medium underline hover:opacity-80"
            >
              Retry
            </button>
          </div>
        ) : null}
      </div>

      {isLoaded ? (
        <div className="rounded-xl border border-border-subtle bg-surface-elevated p-6 shadow-xs">
          <h2 className="text-lg font-semibold text-ink">Your surprises</h2>

          {actionError ? (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-danger-border bg-danger-surface px-4 py-2 text-xs text-danger-ink"
            >
              {actionError}
            </div>
          ) : null}

          {surprisesQuery.isLoading ? (
            <div
              role="status"
              className="mt-4 h-20 animate-pulse rounded-lg bg-border-subtle"
            />
          ) : surprisesQuery.error ? (
            <p className="mt-4 text-sm text-danger-ink">
              {surprisesQuery.error instanceof Error
                ? surprisesQuery.error.message
                : 'Could not load surprises.'}
            </p>
          ) : (surprisesQuery.data ?? []).length === 0 ? (
            <p className="mt-4 text-sm text-ink-muted">
              No surprises yet. Create your first one to start building.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {(surprisesQuery.data ?? []).map((item) => {
                const canDelete =
                  item.status === 'draft' || item.status === 'unpublished';
                const occasionLabel =
                  occasionMap.get(item.occasion_id) ?? 'Surprise';

                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-4 py-3"
                  >
                    <div>
                      <p className="font-medium text-ink">
                        For {item.recipient_name}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {occasionLabel} &middot; {STATUS_LABELS[item.status]}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <Link
                        to={`/app/surprises/${item.id}`}
                        className="rounded-lg border border-border-subtle px-3 py-1.5 font-medium text-ink hover:bg-surface-elevated"
                      >
                        {item.status === 'disabled' ? 'View' : 'Edit'}
                      </Link>

                      {item.status === 'published' ? (
                        <button
                          type="button"
                          disabled={unpublishMutation.isPending}
                          onClick={() => unpublishMutation.mutate(item.id)}
                          className="rounded-lg border border-border-subtle px-3 py-1.5 font-medium text-ink hover:bg-surface-elevated disabled:opacity-50"
                        >
                          Unpublish
                        </button>
                      ) : item.status !== 'disabled' ? (
                        <button
                          type="button"
                          disabled={publishMutation.isPending}
                          onClick={() => publishMutation.mutate(item)}
                          className="rounded-lg bg-brand px-3 py-1.5 font-medium text-brand-ink hover:bg-brand-hover disabled:opacity-50"
                        >
                          {item.status === 'draft' ? 'Publish' : 'Republish'}
                        </button>
                      ) : null}

                      {canDelete ? (
                        confirmDeleteId === item.id ? (
                          <span className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deleteMutation.isPending}
                              onClick={() => deleteMutation.mutate(item.id)}
                              className="rounded-lg bg-danger-ink px-3 py-1.5 font-medium text-white disabled:opacity-50"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-border-subtle px-2.5 py-1.5 text-ink-muted"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="rounded-lg border border-danger-border px-3 py-1.5 font-medium text-danger-ink hover:bg-danger-surface"
                          >
                            Delete
                          </button>
                        )
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
      <PublishDialog
        open={Boolean(publishedInfo)}
        shareUrl={publishedInfo?.shareUrl ?? null}
        expiresAt={publishedInfo?.expiresAt ?? null}
        recipientName={publishedInfo?.recipientName ?? 'Friend'}
        onClose={() => setPublishedInfo(null)}
        onCreateStoryCard={() => setPublishedInfo(null)}
      />
      <CountdownCardModal
        open={countdownOpen}
        onClose={() => setCountdownOpen(false)}
      />
    </section>
  );
}
