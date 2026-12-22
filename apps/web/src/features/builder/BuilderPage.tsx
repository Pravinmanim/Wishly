import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '../auth/useAuth.ts';
import { RevealPlayer } from '../reveal/RevealPlayer.tsx';
import { SenderStoryModal } from '../sharing/SenderStoryModal.tsx';
import { AiWishModal } from './AiWishModal.tsx';
import { PublishDialog } from './PublishDialog.tsx';
import {
  type PremiumFeatureKey,
  createSurpriseDraft,
  deleteSurpriseMedia,
  fetchCatalogues,
  fetchMyUsage,
  fetchSurpriseWithMedia,
  publishSurprise,
  recordMorePhotosInterest,
  recordPremiumInterest,
  updateSurpriseDraft,
  updateSurpriseMedia,
} from './api.ts';
import { type UploadQueueItem, runPhotoUploadQueue } from './photoUpload.ts';
import {
  type SurpriseFormValues,
  type SurpriseMediaItem,
  type SurpriseSummary,
  mapBuilderToRevealData,
  surpriseDetailsSchema,
} from './schemas.ts';
import { StepDetails } from './steps/StepDetails.tsx';
import { StepLetterPreview } from './steps/StepLetterPreview.tsx';
import { StepPhotos } from './steps/StepPhotos.tsx';
import { StepThemeMusic } from './steps/StepThemeMusic.tsx';
import { useDebouncedAutosave } from './useDebouncedAutosave.ts';

const STEP_LABELS = ['Details', 'Theme', 'Photos', 'Letter'] as const;

export default function BuilderPage() {
  const { id: routeId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [createdDraftId, setCreatedDraftId] = useState<string | null>(null);
  const draftId = routeId ?? createdDraftId;
  const [step, setStep] = useState(0);
  const [formOverride, setFormOverride] = useState<SurpriseFormValues | null>(
    null,
  );
  const [detailsErrors, setDetailsErrors] = useState<
    Partial<Record<'recipient_name' | 'sender_name', string>>
  >({});
  const [mediaOverride, setMediaOverride] = useState<
    SurpriseMediaItem[] | null
  >(null);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [publishedInfo, setPublishedInfo] = useState<{
    shareUrl: string;
    expiresAt: string;
  } | null>(null);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);

  const objectUrlsRef = useRef<string[]>([]);

  const revokeQueueUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      revokeQueueUrls();
    };
  }, [revokeQueueUrls]);

  const cataloguesQuery = useQuery({
    queryKey: ['catalogues'],
    queryFn: fetchCatalogues,
    staleTime: 5 * 60 * 1000,
  });

  const usageQuery = useQuery({
    queryKey: ['my_usage'],
    queryFn: fetchMyUsage,
  });

  const surpriseQuery = useQuery({
    queryKey: ['surprise', routeId],
    queryFn: () => fetchSurpriseWithMedia(routeId!),
    enabled: Boolean(routeId),
  });

  const initialForm = useMemo<SurpriseFormValues | null>(() => {
    if (!cataloguesQuery.data) return null;

    if (routeId) {
      if (!surpriseQuery.data) return null;
      const s = surpriseQuery.data.surprise;
      return {
        relationship_id: s.relationship_id,
        occasion_id: s.occasion_id,
        template_id: s.template_id,
        music_track_id: s.music_track_id,
        recipient_name: s.recipient_name,
        sender_name: s.sender_name,
        language: s.language,
        letter_text: s.letter_text,
        closing_message: s.closing_message,
      };
    }

    const { relationships, occasions, templates } = cataloguesQuery.data;
    if (!relationships[0] || !occasions[0] || !templates[0]) {
      return null;
    }

    return {
      relationship_id: relationships[0].id,
      occasion_id: occasions[0].id,
      template_id: templates[0].id,
      music_track_id: null,
      recipient_name: '',
      sender_name: '',
      language: 'en',
      letter_text: '',
      closing_message: '',
    };
  }, [cataloguesQuery.data, routeId, surpriseQuery.data]);

  const form = formOverride ?? initialForm;
  const media = useMemo(
    () => mediaOverride ?? surpriseQuery.data?.media ?? [],
    [mediaOverride, surpriseQuery.data?.media],
  );

  const isDisabled = surpriseQuery.data?.surprise.status === 'disabled';

  const handleCreated = useCallback(
    (created: SurpriseSummary) => {
      setCreatedDraftId(created.id);
      queryClient.setQueryData(['surprise', created.id], {
        surprise: created,
        media: [],
      });
      void queryClient.invalidateQueries({ queryKey: ['surprises'] });
      void queryClient.invalidateQueries({ queryKey: ['my_usage'] });
      if (!routeId) {
        void navigate(`/app/surprises/${created.id}`, { replace: true });
      }
    },
    [navigate, queryClient, routeId],
  );

  const handleUpdateDraft = useCallback(
    async (id: string, values: SurpriseFormValues) => {
      const updated = await updateSurpriseDraft(id, values);
      void queryClient.invalidateQueries({ queryKey: ['surprises'] });
      return updated;
    },
    [queryClient],
  );

  const autosave = useDebouncedAutosave({
    surpriseId: draftId,
    disabled: isDisabled,
    onCreateDraft: createSurpriseDraft,
    onUpdateDraft: handleUpdateDraft,
    onCreated: handleCreated,
  });

  const handleFormChange = (patch: Partial<SurpriseFormValues>) => {
    if (!form || isDisabled) return;
    const next = { ...form, ...patch };
    setFormOverride(next);
    setDetailsErrors({});
    setActionError(null);
    autosave.scheduleSave(next);
  };

  const handleStepSelect = async (targetStep: number) => {
    if (!form) return;
    if (targetStep > 0 && step === 0) {
      const check = surpriseDetailsSchema.safeParse(form);
      if (!check.success) {
        const nextErrors: Partial<
          Record<'recipient_name' | 'sender_name', string>
        > = {};
        for (const issue of check.error.issues) {
          const field = issue.path[0];
          if (field === 'recipient_name' || field === 'sender_name') {
            nextErrors[field] = issue.message;
          }
        }
        setDetailsErrors(nextErrors);
        return;
      }
      if (!draftId) {
        const createdId = await autosave.flushNow(form);
        if (!createdId) return;
      }
    }
    setStep(targetStep);
  };

  const handleSelectFiles = async (files: File[]) => {
    if (!userId || !draftId || !usageQuery.data || isDisabled) return;
    setActionError(null);
    revokeQueueUrls();

    const remaining = Math.max(0, usageQuery.data.max_photos - media.length);
    const chosen = files.slice(0, remaining);
    if (chosen.length === 0) return;

    const initialQueue: UploadQueueItem[] = chosen.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(previewUrl);
      return {
        localId: `${Date.now()}-${idx}`,
        fileName: file.name,
        previewUrl,
        status: 'queued',
        error: null,
        media: null,
      };
    });
    setUploadQueue(initialQueue);

    const uploaded = await runPhotoUploadQueue({
      userId,
      surpriseId: draftId,
      files: chosen,
      existingCount: media.length,
      maxPhotos: usageQuery.data.max_photos,
      onItemStatus: (idx, patch) => {
        setUploadQueue((prev) =>
          prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
        );
      },
    });

    if (uploaded.length > 0) {
      setMediaOverride([...media, ...uploaded]);
      void queryClient.invalidateQueries({ queryKey: ['surprise', draftId] });
    }
  };

  const handleUpdatePhotoMeta = async (
    mediaId: string,
    patch: { alt_text: string; caption: string; sort_order: number },
  ) => {
    setActionError(null);
    try {
      await updateSurpriseMedia(mediaId, patch);
      setMediaOverride(
        media.map((m) => (m.id === mediaId ? { ...m, ...patch } : m)),
      );
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Could not update photo.',
      );
    }
  };

  const handleMovePhoto = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= media.length) return;
    setActionError(null);

    const reordered = [...media];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const normalized = reordered.map((item, idx) => ({
      ...item,
      sort_order: idx,
    }));
    setMediaOverride(normalized);

    try {
      await Promise.all(
        normalized.map((item) =>
          updateSurpriseMedia(item.id, {
            alt_text: item.alt_text,
            caption: item.caption,
            sort_order: item.sort_order,
          }),
        ),
      );
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Could not reorder photos.',
      );
    }
  };

  const handleDeletePhoto = async (item: SurpriseMediaItem) => {
    setActionError(null);
    try {
      await deleteSurpriseMedia(item.id, item.storage_path);
      const remaining = media
        .filter((m) => m.id !== item.id)
        .map((m, idx) => ({ ...m, sort_order: idx }));
      setMediaOverride(remaining);
      await Promise.all(
        remaining.map((m) =>
          updateSurpriseMedia(m.id, {
            alt_text: m.alt_text,
            caption: m.caption,
            sort_order: m.sort_order,
          }),
        ),
      );
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Could not remove photo.',
      );
    }
  };

  const morePhotosMutation = useMutation({
    mutationFn: recordMorePhotosInterest,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my_usage'] });
    },
    onError: (error) => {
      setActionError(
        error instanceof Error ? error.message : 'Could not save vote.',
      );
    },
  });

  const premiumInterestMutation = useMutation({
    mutationFn: ({
      featureKey,
      source,
    }: {
      featureKey: PremiumFeatureKey;
      source: string;
    }) => recordPremiumInterest(featureKey, source),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my_usage'] });
    },
    onError: (error) => {
      setActionError(
        error instanceof Error ? error.message : 'Could not save vote.',
      );
    },
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (!form) {
        throw new Error('Surprise details are incomplete.');
      }
      const id = (await autosave.flushNow(form)) ?? draftId;
      if (!id) {
        throw new Error('Please complete Step 1 details before publishing.');
      }
      return publishSurprise(id);
    },
    onSuccess: (res) => {
      const fullUrl = `${window.location.origin}${res.sharePath}`;
      setPublishedInfo({ shareUrl: fullUrl, expiresAt: res.expiresAt });
      setPublishDialogOpen(true);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['surprises'] });
      void queryClient.invalidateQueries({
        queryKey: ['surprise', res.surpriseId],
      });
    },
    onError: (error) => {
      setActionError(
        error instanceof Error ? error.message : 'Could not publish surprise.',
      );
    },
  });

  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPreviewOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewOpen]);

  const revealPreviewData = useMemo(() => {
    if (!form || !cataloguesQuery.data) return null;
    const occasion = cataloguesQuery.data.occasions.find(
      (o) => o.id === form.occasion_id,
    );
    const template = cataloguesQuery.data.templates.find(
      (t) => t.id === form.template_id,
    );
    if (!occasion || !template) return null;

    return mapBuilderToRevealData({
      surpriseId: draftId ?? '00000000-0000-4000-8000-000000000001',
      form,
      occasionSlug: occasion.slug,
      templateConfig: template.config,
      photos: media
        .filter((m) => Boolean(m.signedUrl))
        .map((m, idx) => ({
          id: m.id,
          url: m.signedUrl!,
          alt: m.alt_text || `Memory ${idx + 1}`,
          caption: m.caption || undefined,
        })),
    });
  }, [cataloguesQuery.data, draftId, form, media]);

  if (
    cataloguesQuery.isLoading ||
    usageQuery.isLoading ||
    (routeId && surpriseQuery.isLoading)
  ) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-12">
        <div
          role="status"
          className="h-48 animate-pulse rounded-xl border border-border-subtle bg-surface-elevated"
        />
      </section>
    );
  }

  const loadError =
    cataloguesQuery.error || usageQuery.error || surpriseQuery.error;
  if (loadError) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-12">
        <div
          role="alert"
          className="rounded-xl border border-danger-border bg-danger-surface p-6 text-sm text-danger-ink"
        >
          <p className="font-medium">Could not open builder</p>
          <p className="mt-1">
            {loadError instanceof Error ? loadError.message : 'Load error.'}
          </p>
          <Link to="/app" className="mt-4 inline-block font-medium underline">
            Back to dashboard
          </Link>
        </div>
      </section>
    );
  }

  if (
    !routeId &&
    !draftId &&
    usageQuery.data &&
    usageQuery.data.surprises_left_today === 0
  ) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-12">
        <div className="rounded-xl border border-notice-border bg-notice-surface p-6 text-sm text-notice-ink">
          <p className="font-medium">Daily surprise limit reached</p>
          <p className="mt-1">
            You have used all {usageQuery.data.surprises_per_day} surprise
            creations for today. Come back tomorrow to create another.
          </p>
          <Link to="/app" className="mt-4 inline-block font-medium underline">
            Back to dashboard
          </Link>
        </div>
      </section>
    );
  }

  if (!form || !cataloguesQuery.data || !usageQuery.data) {
    return null;
  }

  const usage = usageQuery.data;
  const catalogues = cataloguesQuery.data;
  const interestedInMorePhotos =
    usage.interested_features.includes('more_photos');

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/app"
            className="text-sm font-medium text-ink-muted hover:text-ink"
          >
            &larr; Dashboard
          </Link>
          <h1 className="text-xl font-semibold text-ink">
            {draftId ? 'Edit surprise' : 'New surprise'}
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {autosave.status === 'saving' ? (
            <span className="text-ink-muted">Saving...</span>
          ) : null}
          {autosave.status === 'saved' && !autosave.isDirty ? (
            <span className="text-ink-muted">Saved</span>
          ) : null}
          {autosave.status === 'error' ? (
            <button
              type="button"
              onClick={() => void autosave.flushNow()}
              className="font-medium text-danger-ink underline"
            >
              {autosave.error ?? 'Save failed'} — Retry
            </button>
          ) : null}
        </div>
      </div>

      {isDisabled ? (
        <div
          role="status"
          className="rounded-lg border border-danger-border bg-danger-surface px-4 py-3 text-sm text-danger-ink"
        >
          This surprise has been disabled and is read-only.
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-lg border border-danger-border bg-danger-surface px-4 py-3 text-sm text-danger-ink"
        >
          {actionError}
        </div>
      ) : null}

      <nav aria-label="Builder steps" className="grid grid-cols-4 gap-2">
        {STEP_LABELS.map((label, idx) => {
          const active = idx === step;
          return (
            <button
              key={label}
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => void handleStepSelect(idx)}
              className={`rounded-lg border px-2 py-2 text-center text-xs font-medium transition sm:text-sm ${
                active
                  ? 'border-brand bg-brand text-brand-ink'
                  : 'border-border-subtle bg-surface-elevated text-ink-muted hover:text-ink'
              }`}
            >
              {idx + 1}. {label}
            </button>
          );
        })}
      </nav>

      <div className="rounded-xl border border-border-subtle bg-surface-elevated p-5 shadow-xs sm:p-6">
        {step === 0 ? (
          <StepDetails
            values={form}
            relationships={catalogues.relationships}
            occasions={catalogues.occasions}
            disabled={isDisabled}
            errors={detailsErrors}
            onChange={handleFormChange}
          />
        ) : null}

        {step === 1 ? (
          <StepThemeMusic
            values={form}
            templates={catalogues.templates}
            musicTracks={catalogues.musicTracks}
            disabled={isDisabled}
            interestedInPremiumThemes={usage.interested_features.includes(
              'premium_themes',
            )}
            isRecordingThemeInterest={
              premiumInterestMutation.isPending &&
              premiumInterestMutation.variables?.featureKey === 'premium_themes'
            }
            onChange={handleFormChange}
            onRequestPremiumThemes={() =>
              premiumInterestMutation.mutate({
                featureKey: 'premium_themes',
                source: 'theme_step',
              })
            }
          />
        ) : null}

        {step === 2 ? (
          <StepPhotos
            surpriseId={draftId}
            media={media}
            uploadQueue={uploadQueue}
            maxPhotos={usage.max_photos}
            disabled={isDisabled}
            interestedInMorePhotos={interestedInMorePhotos}
            isRecordingInterest={morePhotosMutation.isPending}
            onSelectFiles={(files) => void handleSelectFiles(files)}
            onUpdateMeta={(mediaId, patch) =>
              void handleUpdatePhotoMeta(mediaId, patch)
            }
            onMovePhoto={(idx, dir) => void handleMovePhoto(idx, dir)}
            onDeletePhoto={(item) => void handleDeletePhoto(item)}
            onRequestMorePhotos={() => morePhotosMutation.mutate()}
          />
        ) : null}

        {step === 3 ? (
          <StepLetterPreview
            values={form}
            disabled={isDisabled}
            canPreview={Boolean(revealPreviewData)}
            canPublish={
              !isDisabled &&
              Boolean(draftId) &&
              form.letter_text.trim().length > 0
            }
            isPublishing={publishMutation.isPending}
            aiLeftToday={usage.ai_left_today}
            onChange={handleFormChange}
            onOpenAiModal={() => setAiOpen(true)}
            onOpenPreview={() => {
              void autosave.flushNow(form);
              setPreviewOpen(true);
            }}
            onOpenStoryCard={() => {
              void autosave.flushNow(form);
              setStoryOpen(true);
            }}
            onPublish={() => publishMutation.mutate()}
          />
        ) : null}

        <div className="mt-8 flex items-center justify-between border-t border-border-subtle pt-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-ink hover:bg-surface disabled:opacity-40"
          >
            Back
          </button>

          {step < STEP_LABELS.length - 1 ? (
            <button
              type="button"
              onClick={() => void handleStepSelect(step + 1)}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:opacity-90"
            >
              Next
            </button>
          ) : (
            <Link
              to="/app"
              onClick={() => {
                void autosave.flushNow(form);
              }}
              className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-ink hover:bg-surface"
            >
              Done
            </Link>
          )}
        </div>
      </div>

      {previewOpen && revealPreviewData ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Surprise preview"
          className="fixed inset-0 z-50 flex flex-col bg-black/95"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
            <span className="text-sm font-medium">
              Preview (recipient view)
            </span>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="rounded-lg border border-white/25 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
            >
              Close preview
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <RevealPlayer
              data={revealPreviewData}
              showFooter={usage.show_footer}
              onCreateYours={() => setPreviewOpen(false)}
            />
          </div>
        </div>
      ) : null}

      {storyOpen && revealPreviewData ? (
        <SenderStoryModal
          open={storyOpen}
          occasion={revealPreviewData.occasion}
          defaultTheme={
            revealPreviewData.templateConfig.palette.bg.toUpperCase() ===
            '#2B1325'
              ? 'warm-rose'
              : 'midnight-gold'
          }
          recipientName={form.recipient_name}
          senderName={form.sender_name}
          closingMessage={form.closing_message}
          media={media}
          publicShareUrl={publishedInfo?.shareUrl}
          onClose={() => setStoryOpen(false)}
        />
      ) : null}

      <PublishDialog
        open={publishDialogOpen}
        shareUrl={publishedInfo?.shareUrl ?? null}
        expiresAt={publishedInfo?.expiresAt ?? null}
        recipientName={form.recipient_name}
        interestedFeatures={usage.interested_features}
        recordingFeature={
          premiumInterestMutation.isPending
            ? (premiumInterestMutation.variables?.featureKey ?? null)
            : null
        }
        onClose={() => setPublishDialogOpen(false)}
        onCreateStoryCard={() => {
          setPublishDialogOpen(false);
          setStoryOpen(true);
        }}
        onRecordInterest={(featureKey) =>
          premiumInterestMutation.mutate({
            featureKey,
            source: 'publish_dialog',
          })
        }
      />

      <AiWishModal
        open={aiOpen}
        surpriseId={draftId}
        relationshipSlug={
          catalogues.relationships.find((r) => r.id === form.relationship_id)
            ?.slug ?? 'friend'
        }
        occasionSlug={
          catalogues.occasions.find((o) => o.id === form.occasion_id)?.slug ??
          'birthday'
        }
        language={form.language}
        recipientName={form.recipient_name}
        senderName={form.sender_name}
        aiLeftToday={usage.ai_left_today}
        aiPerDay={usage.ai_per_day}
        onClose={() => setAiOpen(false)}
        onApply={(wish) => {
          handleFormChange({
            letter_text: wish.letterText,
            ...(wish.closingMessage
              ? { closing_message: wish.closingMessage }
              : {}),
          });
        }}
      />
    </section>
  );
}
