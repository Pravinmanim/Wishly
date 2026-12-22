import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type SurpriseFormValues,
  type SurpriseSummary,
  surpriseFormSchema,
} from './schemas.ts';

export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface UseDebouncedAutosaveOptions {
  surpriseId: string | null;
  disabled?: boolean;
  delayMs?: number;
  onCreateDraft: (values: SurpriseFormValues) => Promise<SurpriseSummary>;
  onUpdateDraft: (
    id: string,
    values: SurpriseFormValues,
  ) => Promise<SurpriseSummary>;
  onCreated?: (created: SurpriseSummary) => void;
}

export function useDebouncedAutosave({
  surpriseId,
  disabled = false,
  delayMs = 800,
  onCreateDraft,
  onUpdateDraft,
  onCreated,
}: UseDebouncedAutosaveOptions) {
  const [status, setStatus] = useState<AutosaveStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestValuesRef = useRef<SurpriseFormValues | null>(null);
  const surpriseIdRef = useRef<string | null>(surpriseId);
  const createInFlightRef = useRef<Promise<string | null> | null>(null);
  const createRevisionRef = useRef(0);
  const saveChainRef = useRef<Promise<string | null>>(
    Promise.resolve(surpriseId),
  );
  const revisionRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    surpriseIdRef.current = surpriseId;
  }, [surpriseId]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (isDirty || status === 'saving') {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty, status]);

  const performUpdate = useCallback(
    async (
      targetId: string,
      values: SurpriseFormValues,
      revision: number,
    ): Promise<string | null> => {
      if (disabled) {
        return targetId;
      }
      const parsed = surpriseFormSchema.safeParse(values);
      if (!parsed.success) {
        return targetId;
      }

      if (isMountedRef.current) {
        setStatus('saving');
        setError(null);
      }

      try {
        await onUpdateDraft(targetId, parsed.data);
        if (isMountedRef.current) {
          setIsDirty(revisionRef.current > revision);
          setStatus('saved');
          setError(null);
        }
        return targetId;
      } catch (err: unknown) {
        if (isMountedRef.current) {
          setStatus('error');
          setError(
            err instanceof Error ? err.message : 'Failed to save changes.',
          );
        }
        return targetId;
      }
    },
    [disabled, onUpdateDraft],
  );

  const executeSave = useCallback(
    (values: SurpriseFormValues, revision: number): Promise<string | null> => {
      if (disabled) {
        return Promise.resolve(surpriseIdRef.current);
      }

      const parsed = surpriseFormSchema.safeParse(values);
      if (!parsed.success) {
        return Promise.resolve(surpriseIdRef.current);
      }

      const currentId = surpriseIdRef.current;

      // Single-flight draft creation: serialize so rapid edits never insert 2 drafts.
      if (!currentId) {
        if (createInFlightRef.current) {
          return createInFlightRef.current.then((createdId) => {
            if (!createdId) return null;
            if (
              revisionRef.current > createRevisionRef.current &&
              latestValuesRef.current
            ) {
              const nextRev = revisionRef.current;
              createRevisionRef.current = nextRev;
              return performUpdate(createdId, latestValuesRef.current, nextRev);
            }
            return createdId;
          });
        }

        createRevisionRef.current = revision;
        if (isMountedRef.current) {
          setStatus('saving');
          setError(null);
        }

        const createPromise = onCreateDraft(parsed.data)
          .then((created) => {
            surpriseIdRef.current = created.id;
            onCreated?.(created);
            if (isMountedRef.current) {
              setIsDirty(revisionRef.current > revision);
              setStatus('saved');
              setError(null);
            }
            return created.id;
          })
          .catch((err: unknown) => {
            if (isMountedRef.current) {
              setStatus('error');
              setError(
                err instanceof Error ? err.message : 'Failed to save draft.',
              );
            }
            return null;
          })
          .finally(() => {
            createInFlightRef.current = null;
          });

        createInFlightRef.current = createPromise;
        saveChainRef.current = createPromise;
        return createPromise;
      }

      saveChainRef.current = saveChainRef.current.then(() =>
        performUpdate(currentId, parsed.data, revision),
      );

      return saveChainRef.current;
    },
    [disabled, onCreateDraft, onCreated, performUpdate],
  );

  const scheduleSave = useCallback(
    (values: SurpriseFormValues) => {
      if (disabled) return;
      latestValuesRef.current = values;
      revisionRef.current += 1;
      const rev = revisionRef.current;
      setIsDirty(true);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void executeSave(values, rev);
      }, delayMs);
    },
    [delayMs, disabled, executeSave],
  );

  const flushNow = useCallback(
    async (overrideValues?: SurpriseFormValues): Promise<string | null> => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (overrideValues) {
        latestValuesRef.current = overrideValues;
        revisionRef.current += 1;
      }
      if (!latestValuesRef.current) {
        return surpriseIdRef.current;
      }
      return executeSave(latestValuesRef.current, revisionRef.current);
    },
    [executeSave],
  );

  return {
    status,
    error,
    isDirty,
    scheduleSave,
    flushNow,
  };
}
