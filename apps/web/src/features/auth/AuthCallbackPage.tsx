import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { supabase } from '../../lib/supabase.ts';
import {
  clearPendingRedirect,
  consumePendingRedirect,
} from './safeRedirect.ts';
import {
  AUTH_ERROR_MESSAGES,
  mapOAuthErrorParam,
  type AuthErrorCode,
} from './types.ts';

interface ExchangeOutcome {
  ok: boolean;
  errorCode: AuthErrorCode | null;
}

// Single-flight guard keyed by authorization code prevents duplicate
// exchangeCodeForSession calls under React StrictMode remounts.
const inFlightExchanges = new Map<string, Promise<ExchangeOutcome>>();

function exchangeCodeOnce(code: string): Promise<ExchangeOutcome> {
  const existing = inFlightExchanges.get(code);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<ExchangeOutcome> => {
    if (!supabase) {
      return { ok: false, errorCode: 'auth_not_configured' };
    }

    try {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data.session) {
        return { ok: false, errorCode: 'code_exchange_failed' };
      }
      return { ok: true, errorCode: null };
    } catch {
      return { ok: false, errorCode: 'code_exchange_failed' };
    }
  })().finally(() => {
    // Allow future unrelated sign-ins while keeping synchronous StrictMode
    // remounts deduplicated on the same Promise instance.
    queueMicrotask(() => {
      inFlightExchanges.delete(code);
    });
  });

  inFlightExchanges.set(code, promise);
  return promise;
}

interface CallbackParams {
  code: string | null;
  errorParam: string | null;
}

function readInitialCallbackParams(): CallbackParams {
  const params = new URLSearchParams(window.location.search);
  return {
    code: params.get('code'),
    errorParam: params.get('error'),
  };
}

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [callbackParams] = useState<CallbackParams>(readInitialCallbackParams);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);

  useEffect(() => {
    let active = true;
    const { code, errorParam } = callbackParams;

    const stripQueryParams = () => {
      if (window.location.search) {
        window.history.replaceState({}, '', '/auth/callback');
      }
    };

    // Parameters are already captured in state on initial mount; clear
    // authorization codes/errors from the URL immediately before async calls.
    stripQueryParams();

    if (!supabase) {
      clearPendingRedirect();
      queueMicrotask(() => {
        if (active) {
          setErrorCode('auth_not_configured');
        }
      });
      return () => {
        active = false;
      };
    }

    if (errorParam) {
      clearPendingRedirect();
      queueMicrotask(() => {
        if (active) {
          setErrorCode(mapOAuthErrorParam(errorParam));
        }
      });
      return () => {
        active = false;
      };
    }

    if (!code) {
      clearPendingRedirect();
      queueMicrotask(() => {
        if (active) {
          setErrorCode('missing_code');
        }
      });
      return () => {
        active = false;
      };
    }

    void exchangeCodeOnce(code).then((outcome) => {
      if (!active) {
        return;
      }

      if (!outcome.ok) {
        clearPendingRedirect();
        setErrorCode(outcome.errorCode ?? 'code_exchange_failed');
        return;
      }

      const destination = consumePendingRedirect();
      void navigate(destination, { replace: true });
    });

    return () => {
      active = false;
    };
  }, [callbackParams, navigate]);

  if (errorCode) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-16">
        <div
          role="alert"
          className="rounded-xl border border-danger-border bg-danger-surface p-6 text-sm text-danger-ink"
        >
          <h1 className="text-lg font-semibold">Sign-in could not finish</h1>
          <p className="mt-2">{AUTH_ERROR_MESSAGES[errorCode]}</p>
          <Link
            to="/login"
            className="mt-4 inline-flex font-medium underline hover:opacity-80"
          >
            Back to sign in
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-md px-4 py-16 text-center"
    >
      <h1 className="text-lg font-semibold text-ink">Finishing sign-in...</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Please wait while we verify your session securely.
      </p>
    </section>
  );
}
