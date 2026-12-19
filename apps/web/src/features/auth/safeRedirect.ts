import { AUTH_NEXT_STORAGE_KEY, DEFAULT_AUTHENTICATED_PATH } from './types.ts';

const INTERNAL_BASE_ORIGIN = 'https://wishly.invalid';

/**
 * Allows only relative in-app paths rooted at /app so OAuth redirects
 * cannot become open redirects to external origins or auth pages.
 */
export function getSafeRedirectPath(
  candidate: string | null | undefined,
): string {
  if (!candidate || typeof candidate !== 'string') {
    return DEFAULT_AUTHENTICATED_PATH;
  }

  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/')) {
    return DEFAULT_AUTHENTICATED_PATH;
  }

  if (
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /%5c/i.test(trimmed) ||
    trimmed.split('').some((ch) => {
      const code = ch.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    return DEFAULT_AUTHENTICATED_PATH;
  }

  try {
    const parsed = new URL(trimmed, INTERNAL_BASE_ORIGIN);
    if (parsed.origin !== INTERNAL_BASE_ORIGIN) {
      return DEFAULT_AUTHENTICATED_PATH;
    }

    const isAllowedPath =
      parsed.pathname === DEFAULT_AUTHENTICATED_PATH ||
      parsed.pathname.startsWith(`${DEFAULT_AUTHENTICATED_PATH}/`);

    if (!isAllowedPath) {
      return DEFAULT_AUTHENTICATED_PATH;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return DEFAULT_AUTHENTICATED_PATH;
  }
}

export function savePendingRedirect(
  candidate: string | null | undefined,
): string {
  const safePath = getSafeRedirectPath(candidate);
  try {
    window.sessionStorage.setItem(AUTH_NEXT_STORAGE_KEY, safePath);
  } catch {
    // Ignore restricted storage environments; fallback path is /app.
  }
  return safePath;
}

export function consumePendingRedirect(): string {
  try {
    const stored = window.sessionStorage.getItem(AUTH_NEXT_STORAGE_KEY);
    window.sessionStorage.removeItem(AUTH_NEXT_STORAGE_KEY);
    return getSafeRedirectPath(stored);
  } catch {
    return DEFAULT_AUTHENTICATED_PATH;
  }
}

export function clearPendingRedirect(): void {
  try {
    window.sessionStorage.removeItem(AUTH_NEXT_STORAGE_KEY);
  } catch {
    // Ignore restricted storage environments.
  }
}
